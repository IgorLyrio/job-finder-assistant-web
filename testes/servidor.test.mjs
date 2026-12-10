/*
 * Testes da lógica do servidor: revisão de cobertura, seleção,
 * links de busca, profile_truth.md, resposta da IA e processamento completo.
 * Usa um candidato fictício e fontes simuladas (sem internet).
 *
 * Como rodar: node testes/servidor.test.mjs
 */

import assert from "node:assert/strict";

import {
  avaliarPorPalavrasChave,
  vagaExcluida,
} from "../supabase/functions/_compartilhado/compatibilidade.js";
import { validarRespostaDaIa } from "../supabase/functions/_compartilhado/ia.js";
import { montarLinksDeBusca } from "../supabase/functions/_compartilhado/links-de-busca.js";
import { gerarProfileTruth } from "../supabase/functions/_compartilhado/perfil-markdown.js";
import { processarUsuario } from "../supabase/functions/_compartilhado/processamento.js";
import { selecionarVagas } from "../supabase/functions/_compartilhado/selecao.js";
import { limparHtml, normalizar } from "../supabase/functions/_compartilhado/texto.js";

let aprovados = 0;

async function teste(nome, funcao) {
  try {
    await funcao();
    aprovados += 1;
    console.log(`  ✔ ${nome}`);
  } catch (erro) {
    console.error(`  ✘ ${nome}\n    ${erro.stack}`);
    process.exitCode = 1;
  }
}

/* ---------------------------------------------------------
   Dados fictícios
   --------------------------------------------------------- */

const AGORA = new Date("2026-12-10T12:00:00Z").getTime();
const ONTEM = new Date(AGORA - 24 * 60 * 60 * 1000).toISOString();
const MES_PASSADO = new Date(AGORA - 30 * 24 * 60 * 60 * 1000).toISOString();

const PERFIL = {
  id: "usuario-1",
  nome: "Ana Exemplo",
  plano_id: "gratuito",
  receber_email: true,
  senioridade_e_areas: "5 anos em atendimento ao cliente",
  direcao_de_carreira: [{ area: "Atendimento", cargos: "Analista de atendimento" }],
  modalidades: ["remoto"],
  contato: { email: "ana@exemplo.com", cidade: "Belo Horizonte", uf: "MG" },
  experiencias: [
    {
      empresa: "Empresa Fictícia",
      cargo: "Agente de atendimento",
      inicio: "2021-01",
      atual: true,
      responsabilidades:
        "Atendimento ao cliente por chat e telefone\nTratamento de reclamações",
      ferramentas: "Salesforce, Excel",
      resultados: [
        {
          texto: "40 atendimentos por dia",
          marcacao: "medido",
          fonte: "registros no CRM",
        },
      ],
      nao_fiz: "Não tinha acesso de administrador",
    },
  ],
  formacao: [
    { curso: "Administração", instituicao: "Faculdade Exemplo", status: "em_andamento" },
  ],
  competencias: {
    domino: [],
    uso: ["Salesforce", "Excel"],
    estudei: ["HTML", "SQL"],
    outras: [],
  },
  projetos: [],
  idiomas: [
    { idioma: "Português", nivel: "Nativo" },
    { idioma: "Inglês", nivel: "B2", evidencia: "reuniões diárias" },
  ],
  lacunas: ["Python", "Zendesk"],
  regras_de_comunicacao: { nunca_incluir: ["documentos de identidade"] },
  exclusoes: { empresas: ["Empresa Bloqueada"], palavras: ["apostas"] },
};

const FAMILIA = {
  id: "familia-1",
  nome: "Atendimento",
  termos_de_busca: ["analista de atendimento"],
  palavras_chave: [],
  modalidades: ["remoto"],
  idiomas_da_vaga: ["pt"],
  fontes: ["fonte_teste", "linkedin", "infojobs"],
  pontuacao_minima: 40,
};

function vaga(id, extras = {}) {
  return {
    id: `vaga-${id}`,
    fonte: "fonte_teste",
    id_externo: String(id),
    titulo: "Analista de Atendimento",
    empresa: "Empresa Boa",
    modalidade: "remoto",
    url: `https://exemplo.com/vaga/${id}`,
    descricao:
      "Atendimento ao cliente por chat. Experiência com Salesforce. Inglês avançado.",
    publicada_em: ONTEM,
    ...extras,
  };
}

console.log("Lógica do servidor");

/* ---------------------------------------------------------
   Texto
   --------------------------------------------------------- */

await teste("normaliza acentos e maiúsculas", () => {
  assert.equal(normalizar("  Comunicação  EM  Inglês "), "comunicacao em ingles");
});

await teste("limpa HTML das descrições", () => {
  const texto = limparHtml("<p>Requisitos:</p><ul><li>Excel&nbsp;avançado</li></ul>");
  assert.match(texto, /Requisitos:/);
  assert.match(texto, /• Excel avançado/);
  assert.doesNotMatch(texto, /</);
});

/* ---------------------------------------------------------
   Revisão de cobertura por palavras-chave
   --------------------------------------------------------- */

await teste("classifica cobertura forte, parcial e lacunas", () => {
  const resultado = avaliarPorPalavrasChave(
    PERFIL,
    FAMILIA,
    vaga(1, {
      descricao:
        "Atendimento ao cliente por chat. Salesforce. Inglês avançado. Zendesk. Desejável SQL e Python.",
    }),
  );

  const fortes = resultado.cobertura_forte.map((item) => item.requisito);
  const parciais = resultado.cobertura_parcial.map((item) => item.requisito);

  assert.ok(fortes.includes("Salesforce"));
  assert.ok(fortes.includes("Atendimento ao cliente"));
  assert.ok(fortes.includes("Inglês"), "inglês B2 conta como forte");
  assert.ok(parciais.includes("SQL"), "SQL só estudado conta como parcial");
  assert.ok(
    resultado.lacunas.includes("Zendesk"),
    "lacuna declarada nunca vira evidência",
  );
  assert.ok(resultado.lacunas.includes("Python"));
  assert.equal(resultado.metodo, "palavras_chave");
  assert.match(resultado.resumo, /sem IA/);
});

await teste("cita de onde vem cada evidência", () => {
  const resultado = avaliarPorPalavrasChave(PERFIL, FAMILIA, vaga(2));
  const salesforce = resultado.cobertura_forte.find(
    (item) => item.requisito === "Salesforce",
  );
  assert.match(salesforce.evidencia, /Agente de atendimento — Empresa Fictícia/);
});

await teste("vaga sem requisitos conhecidos usa o título como sinal", () => {
  const combina = avaliarPorPalavrasChave(
    PERFIL,
    FAMILIA,
    vaga(3, { descricao: "Venha fazer parte!" }),
  );
  const naoCombina = avaliarPorPalavrasChave(
    PERFIL,
    FAMILIA,
    vaga(4, { titulo: "Motorista", descricao: "Venha fazer parte!" }),
  );
  assert.equal(combina.pontuacao, 60);
  assert.equal(naoCombina.pontuacao, 30);
});

await teste("respeita as exclusões do candidato", () => {
  assert.equal(
    vagaExcluida(vaga(5, { empresa: "Empresa Bloqueada S.A." }), PERFIL),
    true,
  );
  assert.equal(
    vagaExcluida(vaga(6, { descricao: "Casa de apostas online" }), PERFIL),
    true,
  );
  assert.equal(vagaExcluida(vaga(7), PERFIL), false);
});

/* ---------------------------------------------------------
   Seleção
   --------------------------------------------------------- */

await teste("entrega no máximo o que resta do limite diário", async () => {
  const vagas = [1, 2, 3, 4, 5].map((id) => vaga(id));
  const escolhidas = await selecionarVagas({
    perfil: PERFIL,
    familia: FAMILIA,
    vagas,
    jaEntregues: new Set(),
    restantes: 3,
    agora: AGORA,
  });
  assert.equal(escolhidas.length, 3);
});

await teste(
  "descarta vagas antigas, repetidas, já entregues e de outra modalidade",
  async () => {
    const vagas = [
      vaga(1),
      vaga(1),
      vaga(2, { publicada_em: MES_PASSADO }),
      vaga(3),
      vaga(4, { modalidade: "presencial" }),
    ];
    const escolhidas = await selecionarVagas({
      perfil: PERFIL,
      familia: FAMILIA,
      vagas,
      jaEntregues: new Set(["vaga-3"]),
      restantes: 3,
      agora: AGORA,
    });
    assert.deepEqual(
      escolhidas.map((item) => item.vaga.id),
      ["vaga-1"],
    );
  },
);

await teste("não entrega vagas abaixo da pontuação mínima", async () => {
  const escolhidas = await selecionarVagas({
    perfil: PERFIL,
    familia: { ...FAMILIA, pontuacao_minima: 95 },
    vagas: [vaga(1, { descricao: "Python, Zendesk, Java, Docker" })],
    jaEntregues: new Set(),
    restantes: 3,
    agora: AGORA,
  });
  assert.equal(escolhidas.length, 0);
});

await teste(
  "usa a IA nas melhores vagas e volta às palavras-chave se ela falhar",
  async () => {
    let chamadas = 0;

    const ia = async (vagaAvaliada) => {
      chamadas += 1;

      if (vagaAvaliada.id === "vaga-2") {
        throw new Error("tempo esgotado");
      }

      return validarRespostaDaIa({
        pontuacao: 95,
        cobertura_forte: [
          { requisito: "Atendimento", evidencia: "Agente de atendimento" },
        ],
        lacunas: [],
        resumo: "Boa vaga.",
      });
    };

    const escolhidas = await selecionarVagas({
      perfil: PERFIL,
      familia: FAMILIA,
      // Descrição com uma lacuna: por palavras-chave a nota fica abaixo dos 95 da IA.
      vagas: [1, 2, 3, 4, 5, 6, 7].map((id) =>
        vaga(id, { descricao: "Atendimento ao cliente. Python." }),
      ),
      jaEntregues: new Set(),
      restantes: 2,
      agora: AGORA,
      avaliarComIa: ia,
    });

    assert.equal(chamadas, 4, "avalia só o limite + 2 de folga");
    assert.equal(escolhidas.length, 2);
    assert.ok(escolhidas.every((item) => item.avaliacao.metodo === "ia"));

    // A vaga em que a IA falhou mantém a avaliação por palavras-chave.
    const todas = await selecionarVagas({
      perfil: PERFIL,
      familia: FAMILIA,
      vagas: [vaga(2)],
      jaEntregues: new Set(),
      restantes: 1,
      agora: AGORA,
      avaliarComIa: ia,
    });
    assert.equal(todas[0].avaliacao.metodo, "palavras_chave");
    assert.match(todas[0].avaliacao.resumo, /A IA não respondeu/);
  },
);

/* ---------------------------------------------------------
   IA, links e profile_truth.md
   --------------------------------------------------------- */

await teste("limpa e limita a resposta da IA", () => {
  const resultado = validarRespostaDaIa({
    pontuacao: 140,
    cobertura_forte: [{ requisito: "Excel" }, { sem: "requisito" }],
    lacunas: ["Python", null],
    resumo: "ok",
  });
  assert.equal(resultado.pontuacao, 100);
  assert.equal(resultado.cobertura_forte.length, 1);
  assert.deepEqual(resultado.lacunas, ["Python"]);
  assert.throws(() => validarRespostaDaIa({ pontuacao: "alta" }));
});

await teste("monta links de busca prontos sem coletar dos sites", () => {
  const links = montarLinksDeBusca(FAMILIA);
  const linkedin = links.find((link) => link.site === "LinkedIn");

  assert.equal(links.length, 2, "um link por site com link e por termo");
  assert.match(linkedin.url, /keywords=analista\+de\+atendimento/);
  assert.match(linkedin.url, /f_TPR=r86400/);
  assert.match(linkedin.url, /f_WT=2/);
});

await teste("gera o profile_truth.md com as seções e marcações", () => {
  const markdown = gerarProfileTruth(PERFIL);

  for (const trecho of [
    "# profile_truth.md — Ana Exemplo",
    "## Identidade profissional",
    "## Experiência (mais recente primeiro)",
    "40 atendimentos por dia [medido] (registros no CRM)",
    "O que NÃO fiz neste cargo: Não tinha acesso de administrador",
    "Estudei, sem experiência profissional: HTML, SQL",
    "## Lacunas conhecidas",
    "- Python",
    "Nunca incluir: documentos de identidade",
  ]) {
    assert.ok(markdown.includes(trecho), `faltou: ${trecho}`);
  }
});

/* ---------------------------------------------------------
   Processamento completo (banco, fontes e e-mail simulados)
   --------------------------------------------------------- */

function criarAmbienteSimulado({ usadasHoje = 0, fonteFalha = false } = {}) {
  const registro = { entregas: [], emails: [], consultasNaFonte: 0, cache: new Map() };

  const banco = {
    lerCache: async (chave) => registro.cache.get(chave) ?? null,
    gravarCache: async (chave, vagas) =>
      registro.cache.set(chave, { vagas, buscado_em: new Date(AGORA).toISOString() }),
    salvarVagas: async (vagas) =>
      vagas.map((item) => ({ ...item, id: `vaga-${item.id_externo}` })),
    idsJaEntregues: async () => new Set(),
    contarEntregasHoje: async (familiaId) =>
      usadasHoje +
      registro.entregas.filter((entrega) => entrega.familia_id === familiaId).length,
    limiteDoPlano: async () => 3,
    familiasAtivas: async () => [
      FAMILIA,
      { ...FAMILIA, id: "familia-2", nome: "Administrativo", fontes: ["fonte_quebrada"] },
    ],
    registrarEntrega: async (entrega) => {
      const daFamilia = registro.entregas.filter(
        (item) => item.familia_id === entrega.familia_id,
      );
      if (usadasHoje + daFamilia.length >= 3) throw new Error("Limite de 3 envios");
      registro.entregas.push(entrega);
      return `entrega-${registro.entregas.length}`;
    },
    marcarEmailEnviado: async () => {},
    emailDeLogin: async () => "ana@exemplo.com",
  };

  const fontes = {
    fonte_teste: {
      buscar: async () => {
        registro.consultasNaFonte += 1;
        return [1, 2, 3, 4, 5].map((id) => {
          const { id: _ignorado, ...semId } = vaga(id);
          return semId;
        });
      },
    },
    fonte_quebrada: {
      buscar: async () => {
        if (fonteFalha) throw new Error("fora do ar");
        return [];
      },
    },
  };

  const dependencias = {
    banco,
    fontes,
    agora: () => AGORA,
    urlDoPainel: "https://exemplo.github.io/painel.html",
    email: { enviar: async (mensagem) => registro.emails.push(mensagem) },
  };

  return { dependencias, registro };
}

await teste("processa o candidato, respeita o limite e envia o e-mail", async () => {
  const { dependencias, registro } = criarAmbienteSimulado({ fonteFalha: true });
  const resultado = await processarUsuario(dependencias, PERFIL);

  assert.equal(resultado.entregues, 3);
  assert.equal(resultado.emailEnviado, true);
  assert.equal(registro.emails.length, 1);
  assert.match(
    resultado.falhas.join(),
    /fonte_quebrada .*fora do ar/,
    "a falha de uma fonte é registrada",
  );

  const email = registro.emails[0];
  assert.equal(email.para, "ana@exemplo.com");
  assert.match(
    email.html,
    /https:\/\/exemplo\.com\/vaga\/1/,
    "o e-mail traz o link da vaga",
  );
  assert.match(
    email.html,
    /Atendimento ao cliente por chat/,
    "o e-mail traz a descrição",
  );
  assert.match(email.html, /Lacunas:/);
  assert.match(
    email.html,
    /linkedin\.com\/jobs\/search/,
    "o e-mail traz os links de busca prontos",
  );
  assert.match(email.texto, /Link: https:\/\/exemplo\.com\/vaga\/1/);
});

await teste("não entrega nada quando o limite do dia já foi usado", async () => {
  const { dependencias, registro } = criarAmbienteSimulado({ usadasHoje: 3 });
  const resultado = await processarUsuario(dependencias, PERFIL);

  assert.equal(resultado.entregues, 0);
  assert.equal(resultado.emailEnviado, false);
  assert.equal(registro.consultasNaFonte, 0, "nem consulta as fontes");
});

await teste("reaproveita o cache e não consulta a fonte de novo", async () => {
  const { dependencias, registro } = criarAmbienteSimulado();
  await processarUsuario(dependencias, PERFIL);
  registro.entregas.length = 0;
  await processarUsuario(dependencias, { ...PERFIL, id: "usuario-2" });

  assert.equal(registro.consultasNaFonte, 1);
});

console.log(`\n${aprovados} testes aprovados.`);
