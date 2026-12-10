/*
 * Job Finder Assistant (web) — fontes de vagas com consulta pública
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Cada fonte recebe um termo de busca e devolve vagas no mesmo formato:
 *   { fonte, id_externo, titulo, empresa, local, modalidade, url, descricao, publicada_em }
 *
 * Só entram aqui fontes que permitem consulta sem login.
 * Sites que proíbem coleta automática (como o LinkedIn) ficam em
 * links-de-busca.js: o candidato recebe o link da busca pronta.
 *
 * Sumário
 *   1. Utilitários de requisição
 *   2. Gupy
 *   3. Jobgether
 *   4. Remotive
 *   5. Jobicy
 *   6. Catálogo das fontes
 */

import { limparHtml } from "./texto.js";

/* =========================================================
   1. Utilitários de requisição
   ========================================================= */

const IDENTIFICACAO = "JobFinderAssistant/1.0 (busca de vagas para candidatos)";
const TEMPO_LIMITE_MS = 15000;

async function buscarJson(url) {
  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);

  try {
    const resposta = await fetch(url, {
      signal: controle.signal,
      headers: { Accept: "application/json", "User-Agent": IDENTIFICACAO },
    });

    if (!resposta.ok) {
      throw new Error(`${new URL(url).hostname} respondeu ${resposta.status}`);
    }

    return await resposta.json();
  } finally {
    clearTimeout(temporizador);
  }
}

// Converte os vários jeitos de dizer "remoto/híbrido/presencial" num só padrão.
function padronizarModalidade(valor) {
  const texto = String(valor ?? "").toLowerCase();

  if (!texto) return null;
  if (texto.includes("hybrid") || texto.includes("hibrid") || texto.includes("híbrid"))
    return "hibrido";
  if (texto.includes("remot") || texto.includes("home")) return "remoto";
  if (
    texto.includes("on-site") ||
    texto.includes("onsite") ||
    texto.includes("presencial")
  )
    return "presencial";

  return null;
}

function dataOuNulo(valor) {
  const data = valor ? new Date(valor) : null;
  return data && !Number.isNaN(data.getTime()) ? data.toISOString() : null;
}

/* =========================================================
   2. Gupy — portal público de vagas (empresas brasileiras)
   ========================================================= */

export async function buscarNaGupy(termo, filtros = {}) {
  const parametros = new URLSearchParams({ jobName: termo, limit: "20", offset: "0" });

  if (filtros.somenteRemoto) {
    parametros.set("workplaceType", "remote");
  }

  const dados = await buscarJson(`https://portal.api.gupy.io/api/v1/jobs?${parametros}`);

  return (dados?.data ?? []).map((vaga) => ({
    fonte: "gupy",
    id_externo: String(vaga.id),
    titulo: vaga.name,
    empresa: vaga.careerPageName ?? null,
    local: [vaga.city, vaga.state].filter(Boolean).join(", ") || null,
    modalidade:
      padronizarModalidade(vaga.workplaceType) ?? (vaga.isRemoteWork ? "remoto" : null),
    url: vaga.jobUrl,
    descricao: limparHtml(vaga.description),
    publicada_em: dataOuNulo(vaga.publishedDate),
  }));
}

/* =========================================================
   3. Jobgether — API pública de vagas remotas e híbridas
   A resposta não traz a descrição completa; usamos as funções da vaga.
   ========================================================= */

export async function buscarNoJobgether(termo, filtros = {}) {
  const montarUrl = (comLocal) => {
    const parametros = new URLSearchParams({ keyword: termo, sort: "date", limit: "25" });

    if (comLocal && filtros.paisJobgether) {
      parametros.set("locations", filtros.paisJobgether);
    }

    if (filtros.incluirHibrido) {
      parametros.set("includeHybrid", "true");
    }

    return `https://jobgether.com/api/v1/jobs?${parametros}`;
  };

  let dados;

  try {
    dados = await buscarJson(montarUrl(true));
  } catch {
    // Local desconhecido gera erro 400: tenta de novo sem o filtro de local.
    dados = await buscarJson(montarUrl(false));
  }

  return (dados?.jobs ?? []).map((vaga) => ({
    fonte: "jobgether",
    id_externo: String(vaga.id),
    titulo: vaga.title,
    empresa: typeof vaga.company === "object" ? vaga.company?.name : vaga.company,
    local: Array.isArray(vaga.location)
      ? vaga.location.join(", ")
      : (vaga.location ?? null),
    modalidade: padronizarModalidade(vaga.remote) ?? "remoto",
    url: vaga.url,
    descricao: [
      (vaga.jobFunctions ?? []).join(", "),
      vaga.experience ? `Experiência: ${vaga.experience}` : null,
      vaga.contractType ? `Contrato: ${vaga.contractType}` : null,
      vaga.salaryRange ? `Salário: ${JSON.stringify(vaga.salaryRange)}` : null,
    ]
      .filter(Boolean)
      .join("\n"),
    publicada_em: dataOuNulo(vaga.postedAt),
  }));
}

/* =========================================================
   4. Remotive — API pública de vagas remotas
   Pede poucas consultas por dia e que a fonte seja citada. Por isso o
   servidor baixa a lista completa uma vez (sem termo) e filtra localmente.
   ========================================================= */

export async function buscarNoRemotive(termo) {
  const parametros = termo ? `?${new URLSearchParams({ search: termo })}` : "";
  const dados = await buscarJson(`https://remotive.com/api/remote-jobs${parametros}`);

  return (dados?.jobs ?? []).map((vaga) => ({
    fonte: "remotive",
    id_externo: String(vaga.id),
    titulo: vaga.title,
    empresa: vaga.company_name ?? null,
    local: vaga.candidate_required_location ?? null,
    modalidade: "remoto",
    url: vaga.url,
    descricao: limparHtml(vaga.description),
    publicada_em: dataOuNulo(vaga.publication_date),
  }));
}

/* =========================================================
   5. Jobicy — API pública de vagas remotas
   ========================================================= */

export async function buscarNoJobicy(termo) {
  const parametros = new URLSearchParams({ count: "20", tag: termo });
  const dados = await buscarJson(`https://jobicy.com/api/v2/remote-jobs?${parametros}`);

  return (dados?.jobs ?? []).map((vaga) => ({
    fonte: "jobicy",
    id_externo: String(vaga.id),
    titulo: vaga.jobTitle,
    empresa: vaga.companyName ?? null,
    local: vaga.jobGeo ?? null,
    modalidade: "remoto",
    url: vaga.url,
    descricao: limparHtml(vaga.jobDescription || vaga.jobExcerpt),
    publicada_em: dataOuNulo(vaga.pubDate),
  }));
}

/* =========================================================
   6. Catálogo das fontes
   ========================================================= */

export const FONTES_AUTOMATICAS = {
  gupy: { nome: "Gupy", buscar: buscarNaGupy },
  jobgether: { nome: "Jobgether", buscar: buscarNoJobgether },
  remotive: { nome: "Remotive", buscar: buscarNoRemotive },
  jobicy: { nome: "Jobicy", buscar: buscarNoJobicy },
};
