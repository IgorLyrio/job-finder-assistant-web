/*
 * Job Finder Assistant (web) — revisão de cobertura por palavras-chave
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Compara a vaga com o perfil sem usar IA, seguindo as mesmas regras
 * do método: só conta como evidência o que está no perfil, e o que
 * a vaga pede e o perfil não comprova vira lacuna.
 *
 * Sumário
 *   1. Requisitos da vaga
 *   2. Evidências do perfil
 *   3. Pontuação e resultado
 *   4. Filtros (exclusões e modalidade)
 */

import { REQUISITOS } from "./requisitos.js";
import { contemTermo, normalizar } from "./texto.js";

/* =========================================================
   1. Requisitos da vaga
   ========================================================= */

// Junta os requisitos do dicionário com as palavras-chave da família.
function listarRequisitosConhecidos(familia) {
  const daFamilia = (familia?.palavras_chave ?? []).map((palavra) => ({
    nome: palavra,
    area: "familia",
    sinonimos: [palavra],
  }));

  const nomesDoDicionario = new Set(
    REQUISITOS.map((requisito) => normalizar(requisito.nome)),
  );
  const novos = daFamilia.filter((item) => !nomesDoDicionario.has(normalizar(item.nome)));

  return [...REQUISITOS, ...novos];
}

// Encontra quais requisitos aparecem no título ou na descrição da vaga.
export function extrairRequisitosDaVaga(vaga, familia) {
  const textoDaVaga = normalizar(`${vaga.titulo} \n ${vaga.descricao}`);

  return listarRequisitosConhecidos(familia).filter((requisito) =>
    requisito.sinonimos.some((sinonimo) => contemTermo(textoDaVaga, sinonimo)),
  );
}

/* =========================================================
   2. Evidências do perfil
   ========================================================= */

const NIVEIS_DE_IDIOMA_FORTES = [
  "b2",
  "c1",
  "c2",
  "avancado",
  "fluente",
  "nativo",
  "advanced",
  "fluent",
  "native",
];

// Monta os textos do perfil, cada um com a força da evidência que representa.
function montarFontesDeEvidencia(perfil) {
  const fontes = [];
  const competencias = perfil.competencias ?? {};

  const adicionar = (texto, forca, origem) => {
    if (texto) {
      fontes.push({ texto: normalizar(texto), forca, origem });
    }
  };

  // Experiências profissionais: evidência forte.
  for (const experiencia of perfil.experiencias ?? []) {
    const origem = `${experiencia.cargo || "Cargo"} — ${experiencia.empresa || "empresa"}`;
    const textoDaExperiencia = [
      experiencia.cargo,
      experiencia.contexto,
      experiencia.responsabilidades,
      experiencia.ferramentas,
      ...(experiencia.resultados ?? []).map((resultado) => resultado.texto),
    ].join(" \n ");

    adicionar(textoDaExperiencia, "forte", origem);
  }

  // Competências declaradas.
  adicionar((competencias.domino ?? []).join(", "), "forte", "Competências: domino");
  adicionar(
    (competencias.uso ?? []).join(", "),
    "forte",
    "Competências: uso com frequência",
  );
  adicionar(
    (competencias.estudei ?? []).join(", "),
    "parcial",
    "Competências: estudei, sem experiência profissional",
  );
  adicionar((competencias.outras ?? []).join(", "), "parcial", "Competências: outras");

  // Projetos e formação: evidência parcial (não é experiência profissional).
  for (const projeto of perfil.projetos ?? []) {
    adicionar(
      [projeto.nome, projeto.descricao, projeto.tecnologias].join(" "),
      "parcial",
      `Projeto: ${projeto.nome || "sem nome"}`,
    );
  }

  for (const curso of perfil.formacao ?? []) {
    const origem = `Formação: ${curso.curso || "curso"}`;
    // Curso em andamento conta como "cursando" e como ensino superior parcial.
    const palavrasDoStatus =
      curso.status === "em_andamento"
        ? "cursando estudante de graduacao"
        : "ensino superior graduacao bacharelado";
    const texto = [curso.curso, curso.instituicao, palavrasDoStatus].join(" ");
    adicionar(texto, curso.status === "concluido" ? "forte" : "parcial", origem);
  }

  for (const certificacao of perfil.certificacoes ?? []) {
    adicionar(certificacao.nome, "forte", `Certificação: ${certificacao.nome}`);
  }

  return fontes;
}

// Idiomas têm regra própria: o nível declarado define se a evidência é forte.
function avaliarIdioma(requisito, perfil) {
  const idioma = (perfil.idiomas ?? []).find((item) =>
    requisito.sinonimos.some((sinonimo) =>
      contemTermo(normalizar(item.idioma), sinonimo),
    ),
  );

  if (!idioma) {
    return null;
  }

  const nivel = normalizar(idioma.nivel);
  const forte = NIVEIS_DE_IDIOMA_FORTES.some((termo) => nivel.includes(termo));
  const evidencia = `Idiomas: ${idioma.idioma} ${idioma.nivel || ""}`.trim();

  return { forca: forte ? "forte" : "parcial", evidencia };
}

// Procura a melhor evidência do perfil para um requisito.
function buscarEvidencia(requisito, perfil, fontes) {
  // Lacunas declaradas pelo candidato nunca viram evidência.
  const ehLacunaDeclarada = (perfil.lacunas ?? []).some((lacuna) =>
    requisito.sinonimos.some((sinonimo) => contemTermo(normalizar(lacuna), sinonimo)),
  );

  if (ehLacunaDeclarada) {
    return null;
  }

  if (requisito.area === "idiomas") {
    return avaliarIdioma(requisito, perfil);
  }

  let melhor = null;

  for (const fonte of fontes) {
    const encontrou = requisito.sinonimos.some((sinonimo) =>
      contemTermo(fonte.texto, sinonimo),
    );

    if (!encontrou) {
      continue;
    }

    if (fonte.forca === "forte") {
      return { forca: "forte", evidencia: fonte.origem };
    }

    melhor ??= { forca: "parcial", evidencia: fonte.origem };
  }

  return melhor;
}

/* =========================================================
   3. Pontuação e resultado
   ========================================================= */

// O título da vaga combina com algum cargo procurado pela família?
function tituloCombinaComFamilia(vaga, familia) {
  const titulo = normalizar(vaga.titulo);

  return (familia?.termos_de_busca ?? []).some((termo) => {
    const palavras = normalizar(termo)
      .split(" ")
      .filter((palavra) => palavra.length > 2);

    return palavras.length > 0 && palavras.every((palavra) => titulo.includes(palavra));
  });
}

export function avaliarPorPalavrasChave(perfil, familia, vaga) {
  const requisitos = extrairRequisitosDaVaga(vaga, familia);
  const fontes = montarFontesDeEvidencia(perfil);

  const coberturaForte = [];
  const coberturaParcial = [];
  const lacunas = [];

  for (const requisito of requisitos) {
    const resultado = buscarEvidencia(requisito, perfil, fontes);

    if (!resultado) {
      lacunas.push(requisito.nome);
    } else if (resultado.forca === "forte") {
      coberturaForte.push({ requisito: requisito.nome, evidencia: resultado.evidencia });
    } else {
      coberturaParcial.push({
        requisito: requisito.nome,
        evidencia: resultado.evidencia,
      });
    }
  }

  const combinaTitulo = tituloCombinaComFamilia(vaga, familia);
  let pontuacao;

  if (requisitos.length === 0) {
    // Sem requisitos reconhecidos, o título é o único sinal disponível.
    pontuacao = combinaTitulo ? 60 : 30;
  } else {
    const pesoObtido = coberturaForte.length + coberturaParcial.length * 0.5;
    pontuacao = Math.round((pesoObtido / requisitos.length) * 100);

    if (combinaTitulo) {
      pontuacao += 15;
    }
  }

  pontuacao = Math.max(0, Math.min(100, pontuacao));

  return {
    pontuacao,
    metodo: "palavras_chave",
    cobertura_forte: coberturaForte,
    cobertura_parcial: coberturaParcial,
    lacunas,
    resumo: montarResumo(
      pontuacao,
      coberturaForte,
      coberturaParcial,
      lacunas,
      combinaTitulo,
    ),
  };
}

function montarResumo(pontuacao, forte, parcial, lacunas, combinaTitulo) {
  const partes = [`Compatibilidade estimada de ${pontuacao}%`];

  if (forte.length) {
    partes.push(`${forte.length} requisito(s) com evidência forte no perfil`);
  }

  if (parcial.length) {
    partes.push(`${parcial.length} com evidência parcial`);
  }

  if (lacunas.length) {
    partes.push(`${lacunas.length} lacuna(s)`);
  }

  if (combinaTitulo) {
    partes.push("título alinhado aos cargos da família");
  }

  return `${partes.join(", ")}. Comparação por palavras-chave, sem IA.`;
}

/* =========================================================
   4. Filtros (exclusões e modalidade)
   ========================================================= */

// Vaga cai em alguma exclusão do candidato (empresa ou palavra)?
export function vagaExcluida(vaga, perfil) {
  const exclusoes = perfil.exclusoes ?? {};
  const empresa = normalizar(vaga.empresa);
  const texto = normalizar(`${vaga.titulo} ${vaga.descricao}`);

  const empresaExcluida = (exclusoes.empresas ?? []).some(
    (nome) => normalizar(nome) && empresa.includes(normalizar(nome)),
  );
  const palavraExcluida = (exclusoes.palavras ?? []).some((palavra) =>
    contemTermo(texto, palavra),
  );

  return empresaExcluida || palavraExcluida;
}

// A modalidade da vaga é aceita pela família? Vagas sem modalidade informada passam.
export function modalidadeAceita(vaga, familia) {
  if (!vaga.modalidade) {
    return true;
  }

  const aceitas = familia?.modalidades ?? [];
  return aceitas.length === 0 || aceitas.includes(vaga.modalidade);
}
