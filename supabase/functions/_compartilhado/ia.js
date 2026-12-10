/*
 * Job Finder Assistant (web) — revisão de cobertura com IA
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Usa qualquer provedor de IA compatível com o padrão de "chat completions"
 * (o formato criado pela OpenAI e adotado por vários provedores).
 * Configuração por variáveis de ambiente no Supabase:
 *   IA_URL    endereço do endpoint de chat completions
 *   IA_CHAVE  chave de API do provedor
 *   IA_MODELO nome do modelo
 *
 * Se a IA não estiver configurada ou falhar, quem chama usa a
 * comparação por palavras-chave (compatibilidade.js).
 */

import { resumirTexto } from "./texto.js";

const LIMITE_DA_DESCRICAO = 6000;
const TEMPO_LIMITE_MS = 25000;

const INSTRUCOES = `Você faz a revisão de cobertura entre uma vaga de emprego e o perfil de um candidato.

Regras obrigatórias:
1. O perfil (profile_truth.md) é a ÚNICA fonte de fatos sobre o candidato. Não afirme nada que não esteja nele.
2. Nunca invente métricas, tecnologias, cargos, certificações ou datas.
3. Liste os requisitos que a VAGA pede (obrigatórios e desejáveis) e classifique cada um:
   - cobertura_forte: há evidência direta no perfil (experiência profissional, competência que domina ou usa com frequência, certificação, formação concluída).
   - cobertura_parcial: há evidência indireta (estudo sem experiência profissional, projeto acadêmico, curso em andamento, nível de idioma abaixo do pedido).
   - lacunas: a vaga pede e o perfil não comprova. Itens da seção "Lacunas conhecidas" do perfil são sempre lacunas.
4. Para cada cobertura, cite a evidência indicando a seção ou o cargo do perfil de onde ela vem.
5. Respeite as "Regras de comunicação" do perfil.
6. A pontuação (0 a 100) mede o quanto o perfil cobre os requisitos da vaga, dando mais peso aos obrigatórios.
7. O resumo tem no máximo 3 frases, em português, e diz se vale a pena se candidatar e por quê.

Responda SOMENTE com um JSON neste formato:
{"pontuacao": 0, "cobertura_forte": [{"requisito": "", "evidencia": ""}], "cobertura_parcial": [{"requisito": "", "evidencia": ""}], "lacunas": [""], "resumo": ""}`;

export function iaConfigurada(configuracao) {
  return Boolean(configuracao?.url && configuracao?.chave && configuracao?.modelo);
}

// Lê a configuração da IA das variáveis de ambiente (no servidor Deno).
export function lerConfiguracaoDaIa(lerVariavel) {
  return {
    url: lerVariavel("IA_URL"),
    chave: lerVariavel("IA_CHAVE"),
    modelo: lerVariavel("IA_MODELO"),
  };
}

function montarMensagemDaVaga(vaga) {
  return [
    `Título: ${vaga.titulo}`,
    `Empresa: ${vaga.empresa || "não informada"}`,
    `Local: ${vaga.local || "não informado"} | Modalidade: ${vaga.modalidade || "não informada"}`,
    "",
    "Descrição:",
    resumirTexto(vaga.descricao || "(sem descrição)", LIMITE_DA_DESCRICAO),
  ].join("\n");
}

// Algumas IAs devolvem o JSON dentro de ```json ... ```: isto extrai só o objeto.
function extrairJson(texto) {
  const inicio = texto.indexOf("{");
  const fim = texto.lastIndexOf("}");

  if (inicio === -1 || fim === -1) {
    throw new Error("A IA não devolveu um JSON.");
  }

  return JSON.parse(texto.slice(inicio, fim + 1));
}

// Confere e limpa a resposta, para nunca gravar algo fora do formato esperado.
export function validarRespostaDaIa(resposta) {
  const pontuacao = Number(resposta?.pontuacao);

  if (!Number.isFinite(pontuacao)) {
    throw new Error("Resposta da IA sem pontuação válida.");
  }

  const limparCoberturas = (itens) =>
    (Array.isArray(itens) ? itens : [])
      .filter((item) => item && item.requisito)
      .map((item) => ({
        requisito: String(item.requisito).slice(0, 200),
        evidencia: String(item.evidencia ?? "").slice(0, 300),
      }));

  return {
    pontuacao: Math.max(0, Math.min(100, Math.round(pontuacao))),
    metodo: "ia",
    cobertura_forte: limparCoberturas(resposta.cobertura_forte),
    cobertura_parcial: limparCoberturas(resposta.cobertura_parcial),
    lacunas: (Array.isArray(resposta.lacunas) ? resposta.lacunas : [])
      .filter(Boolean)
      .map((lacuna) => String(lacuna).slice(0, 200)),
    resumo: String(resposta.resumo ?? "").slice(0, 600),
  };
}

export async function avaliarComIa(configuracao, profileTruth, vaga) {
  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);

  try {
    const resposta = await fetch(configuracao.url, {
      method: "POST",
      signal: controle.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${configuracao.chave}`,
      },
      body: JSON.stringify({
        model: configuracao.modelo,
        temperature: 0,
        messages: [
          { role: "system", content: INSTRUCOES },
          {
            role: "user",
            content: `PERFIL DO CANDIDATO:\n\n${profileTruth}\n\nVAGA:\n\n${montarMensagemDaVaga(vaga)}`,
          },
        ],
      }),
    });

    if (!resposta.ok) {
      throw new Error(`IA respondeu com erro ${resposta.status}.`);
    }

    const dados = await resposta.json();
    const conteudo = dados?.choices?.[0]?.message?.content ?? "";

    return validarRespostaDaIa(extrairJson(conteudo));
  } finally {
    clearTimeout(temporizador);
  }
}
