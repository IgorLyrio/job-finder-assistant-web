/*
 * ARQUIVO GERADO por scripts/empacotar-funcao.mjs — não edite à mão.
 * Job Finder Assistant (web) — função buscar-vagas em um único arquivo,
 * para publicar pelo editor do painel do Supabase.
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * A verificação de tipos é feita no código organizado (buscar-vagas/index.ts);
 * aqui ela é desligada porque os módulos em JavaScript não têm tipos.
 */
// @ts-nocheck

// supabase/functions/buscar-vagas/index.ts
import { createClient } from "npm:@supabase/supabase-js@2";

// supabase/functions/_compartilhado/texto.js
function normalizar(texto) {
  return String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
function limparHtml(html) {
  const entidades = {
    "&nbsp;": " ",
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'"
  };
  return String(html ?? "").replace(/<\s*(br|\/p|\/li|\/div|\/h\d)\s*\/?>/gi, "\n").replace(/<li[^>]*>/gi, "\u2022 ").replace(/<[^>]+>/g, "").replace(/&[a-z#0-9]+;/gi, (entidade) => entidades[entidade.toLowerCase()] ?? " ").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();
}
function contemTermo(textoNormalizado, termo) {
  const termoNormalizado = normalizar(termo);
  if (!termoNormalizado) {
    return false;
  }
  const escapado = termoNormalizado.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const padrao = new RegExp(`(^|[^a-z0-9#+])${escapado}($|[^a-z0-9#+])`);
  return padrao.test(textoNormalizado);
}
function resumirTexto(texto, limite = 600) {
  const limpo = String(texto ?? "").trim();
  if (limpo.length <= limite) {
    return limpo;
  }
  const cortado = limpo.slice(0, limite);
  const ultimoEspaco = cortado.lastIndexOf(" ");
  return `${cortado.slice(0, ultimoEspaco > 0 ? ultimoEspaco : limite)}\u2026`;
}

// supabase/functions/_compartilhado/fontes.js
var IDENTIFICACAO = "JobFinderAssistant/1.0 (busca de vagas para candidatos)";
var TEMPO_LIMITE_MS = 15e3;
async function buscarJson(url) {
  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS);
  try {
    const resposta = await fetch(url, {
      signal: controle.signal,
      headers: { Accept: "application/json", "User-Agent": IDENTIFICACAO }
    });
    if (!resposta.ok) {
      throw new Error(`${new URL(url).hostname} respondeu ${resposta.status}`);
    }
    return await resposta.json();
  } finally {
    clearTimeout(temporizador);
  }
}
function padronizarModalidade(valor) {
  const texto = String(valor ?? "").toLowerCase();
  if (!texto) return null;
  if (texto.includes("hybrid") || texto.includes("hibrid") || texto.includes("h\xEDbrid"))
    return "hibrido";
  if (texto.includes("remot") || texto.includes("home")) return "remoto";
  if (texto.includes("on-site") || texto.includes("onsite") || texto.includes("presencial"))
    return "presencial";
  return null;
}
function dataOuNulo(valor) {
  const data = valor ? new Date(valor) : null;
  return data && !Number.isNaN(data.getTime()) ? data.toISOString() : null;
}
async function buscarNaGupy(termo, filtros = {}) {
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
    modalidade: padronizarModalidade(vaga.workplaceType) ?? (vaga.isRemoteWork ? "remoto" : null),
    url: vaga.jobUrl,
    descricao: limparHtml(vaga.description),
    publicada_em: dataOuNulo(vaga.publishedDate)
  }));
}
async function buscarNoJobgether(termo, filtros = {}) {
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
    dados = await buscarJson(montarUrl(false));
  }
  return (dados?.jobs ?? []).map((vaga) => ({
    fonte: "jobgether",
    id_externo: String(vaga.id),
    titulo: vaga.title,
    empresa: typeof vaga.company === "object" ? vaga.company?.name : vaga.company,
    local: Array.isArray(vaga.location) ? vaga.location.join(", ") : vaga.location ?? null,
    modalidade: padronizarModalidade(vaga.remote) ?? "remoto",
    url: vaga.url,
    descricao: [
      (vaga.jobFunctions ?? []).join(", "),
      vaga.experience ? `Experi\xEAncia: ${vaga.experience}` : null,
      vaga.contractType ? `Contrato: ${vaga.contractType}` : null,
      vaga.salaryRange ? `Sal\xE1rio: ${JSON.stringify(vaga.salaryRange)}` : null
    ].filter(Boolean).join("\n"),
    publicada_em: dataOuNulo(vaga.postedAt)
  }));
}
async function buscarNoRemotive(termo) {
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
    publicada_em: dataOuNulo(vaga.publication_date)
  }));
}
async function buscarNoJobicy(termo) {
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
    publicada_em: dataOuNulo(vaga.pubDate)
  }));
}
var FONTES_AUTOMATICAS = {
  gupy: { nome: "Gupy", buscar: buscarNaGupy },
  jobgether: { nome: "Jobgether", buscar: buscarNoJobgether },
  remotive: { nome: "Remotive", buscar: buscarNoRemotive },
  jobicy: { nome: "Jobicy", buscar: buscarNoJobicy }
};

// supabase/functions/_compartilhado/ia.js
var LIMITE_DA_DESCRICAO = 6e3;
var TEMPO_LIMITE_MS2 = 25e3;
var INSTRUCOES = `Voc\xEA faz a revis\xE3o de cobertura entre uma vaga de emprego e o perfil de um candidato.

Regras obrigat\xF3rias:
1. O perfil (profile_truth.md) \xE9 a \xDANICA fonte de fatos sobre o candidato. N\xE3o afirme nada que n\xE3o esteja nele.
2. Nunca invente m\xE9tricas, tecnologias, cargos, certifica\xE7\xF5es ou datas.
3. Liste os requisitos que a VAGA pede (obrigat\xF3rios e desej\xE1veis) e classifique cada um:
   - cobertura_forte: h\xE1 evid\xEAncia direta no perfil (experi\xEAncia profissional, compet\xEAncia que domina ou usa com frequ\xEAncia, certifica\xE7\xE3o, forma\xE7\xE3o conclu\xEDda).
   - cobertura_parcial: h\xE1 evid\xEAncia indireta (estudo sem experi\xEAncia profissional, projeto acad\xEAmico, curso em andamento, n\xEDvel de idioma abaixo do pedido).
   - lacunas: a vaga pede e o perfil n\xE3o comprova. Itens da se\xE7\xE3o "Lacunas conhecidas" do perfil s\xE3o sempre lacunas.
4. Para cada cobertura, cite a evid\xEAncia indicando a se\xE7\xE3o ou o cargo do perfil de onde ela vem.
5. Respeite as "Regras de comunica\xE7\xE3o" do perfil.
6. A pontua\xE7\xE3o (0 a 100) mede o quanto o perfil cobre os requisitos da vaga, dando mais peso aos obrigat\xF3rios.
7. O resumo tem no m\xE1ximo 3 frases, em portugu\xEAs, e diz se vale a pena se candidatar e por qu\xEA.

Responda SOMENTE com um JSON neste formato:
{"pontuacao": 0, "cobertura_forte": [{"requisito": "", "evidencia": ""}], "cobertura_parcial": [{"requisito": "", "evidencia": ""}], "lacunas": [""], "resumo": ""}`;
function iaConfigurada(configuracao) {
  return Boolean(configuracao?.url && configuracao?.chave && configuracao?.modelo);
}
function lerConfiguracaoDaIa(lerVariavel) {
  return {
    url: lerVariavel("IA_URL"),
    chave: lerVariavel("IA_CHAVE"),
    modelo: lerVariavel("IA_MODELO")
  };
}
function montarMensagemDaVaga(vaga) {
  return [
    `T\xEDtulo: ${vaga.titulo}`,
    `Empresa: ${vaga.empresa || "n\xE3o informada"}`,
    `Local: ${vaga.local || "n\xE3o informado"} | Modalidade: ${vaga.modalidade || "n\xE3o informada"}`,
    "",
    "Descri\xE7\xE3o:",
    resumirTexto(vaga.descricao || "(sem descri\xE7\xE3o)", LIMITE_DA_DESCRICAO)
  ].join("\n");
}
function extrairJson(texto) {
  const inicio = texto.indexOf("{");
  const fim = texto.lastIndexOf("}");
  if (inicio === -1 || fim === -1) {
    throw new Error("A IA n\xE3o devolveu um JSON.");
  }
  return JSON.parse(texto.slice(inicio, fim + 1));
}
function validarRespostaDaIa(resposta) {
  const pontuacao = Number(resposta?.pontuacao);
  if (!Number.isFinite(pontuacao)) {
    throw new Error("Resposta da IA sem pontua\xE7\xE3o v\xE1lida.");
  }
  const limparCoberturas = (itens) => (Array.isArray(itens) ? itens : []).filter((item) => item && item.requisito).map((item) => ({
    requisito: String(item.requisito).slice(0, 200),
    evidencia: String(item.evidencia ?? "").slice(0, 300)
  }));
  return {
    pontuacao: Math.max(0, Math.min(100, Math.round(pontuacao))),
    metodo: "ia",
    cobertura_forte: limparCoberturas(resposta.cobertura_forte),
    cobertura_parcial: limparCoberturas(resposta.cobertura_parcial),
    lacunas: (Array.isArray(resposta.lacunas) ? resposta.lacunas : []).filter(Boolean).map((lacuna) => String(lacuna).slice(0, 200)),
    resumo: String(resposta.resumo ?? "").slice(0, 600)
  };
}
async function avaliarComIa(configuracao, profileTruth, vaga) {
  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TEMPO_LIMITE_MS2);
  try {
    const resposta = await fetch(configuracao.url, {
      method: "POST",
      signal: controle.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${configuracao.chave}`
      },
      body: JSON.stringify({
        model: configuracao.modelo,
        temperature: 0,
        messages: [
          { role: "system", content: INSTRUCOES },
          {
            role: "user",
            content: `PERFIL DO CANDIDATO:

${profileTruth}

VAGA:

${montarMensagemDaVaga(vaga)}`
          }
        ]
      })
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

// supabase/functions/_compartilhado/email.js
var NOMES_DAS_FONTES = {
  gupy: "Gupy",
  jobgether: "Jobgether",
  remotive: "Remotive",
  jobicy: "Jobicy"
};
function escapar(texto) {
  return String(texto ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function rotuloDoMetodo(metodo) {
  return metodo === "ia" ? "revis\xE3o com IA" : "compara\xE7\xE3o por palavras-chave";
}
function htmlDaVaga({ vaga, avaliacao }) {
  const fortes = avaliacao.cobertura_forte.map((item) => item.requisito).join(", ") || "\u2014";
  const parciais = avaliacao.cobertura_parcial.map((item) => item.requisito).join(", ") || "\u2014";
  const lacunas = avaliacao.lacunas.join(", ") || "nenhuma identificada";
  const fonte = NOMES_DAS_FONTES[vaga.fonte] ?? vaga.fonte;
  const detalhes = [
    vaga.empresa || "Empresa n\xE3o informada",
    vaga.local || vaga.modalidade || "local n\xE3o informado",
    `via ${fonte}`
  ].join(" \xB7 ");
  return `
    <div style="border:1px solid #ddd5c6;border-radius:10px;padding:16px;margin:0 0 14px">
      <div style="font-size:17px;font-weight:700;margin-bottom:4px">${escapar(vaga.titulo)}</div>
      <div style="color:#5d5a53;font-size:14px;margin-bottom:10px">
        ${escapar(detalhes)}
      </div>
      <div style="font-size:14px;margin-bottom:10px">
        <b>Compatibilidade: ${avaliacao.pontuacao}%</b> <span style="color:#5d5a53">(${rotuloDoMetodo(avaliacao.metodo)})</span><br>
        <b>Cobertura forte:</b> ${escapar(fortes)}<br>
        <b>Cobertura parcial:</b> ${escapar(parciais)}<br>
        <b>Lacunas:</b> ${escapar(lacunas)}
      </div>
      <div style="font-size:14px;color:#333;white-space:pre-line;margin-bottom:12px">${escapar(resumirTexto(vaga.descricao, 700))}</div>
      <a href="${escapar(vaga.url)}" style="display:inline-block;background:#b4441c;color:#fff;padding:9px 16px;border-radius:8px;text-decoration:none;font-weight:600">Ver vaga e me candidatar</a>
    </div>`;
}
function htmlDosLinks(links) {
  if (!links.length) {
    return "";
  }
  const itens = links.map(
    (link) => `<li><a href="${escapar(link.url)}">${escapar(link.site)}: ${escapar(link.termo)}</a></li>`
  ).join("");
  return `
    <p style="font-size:14px;margin:12px 0 4px"><b>Busque tamb\xE9m (links prontos, vagas das \xFAltimas 24 h):</b></p>
    <ul style="font-size:14px;margin:0 0 8px;padding-left:20px">${itens}</ul>`;
}
function montarEmail({ nome, familias, urlDoPainel }) {
  const totalDeVagas = familias.reduce(
    (soma, familia) => soma + familia.selecionadas.length,
    0
  );
  const saudacao = nome ? `Ol\xE1, ${escapar(nome.split(" ")[0])}!` : "Ol\xE1!";
  const blocos = familias.map(
    (familia) => `
      <h2 style="font-size:19px;margin:26px 0 10px;border-bottom:2px solid #1c1b19;padding-bottom:4px">${escapar(familia.nome)}</h2>
      ${familia.selecionadas.map(htmlDaVaga).join("") || '<p style="font-size:14px;color:#5d5a53">Nenhuma vaga nova acima da pontua\xE7\xE3o m\xEDnima hoje.</p>'}
      ${htmlDosLinks(familia.links)}`
  ).join("");
  const html = `
  <div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:0 auto;color:#1c1b19">
    <p style="font-size:15px">${saudacao}</p>
    <p style="font-size:15px">Separei <b>${totalDeVagas} vaga(s)</b> para voc\xEA hoje. A candidatura fica por sua conta: confira cada vaga, veja as lacunas e decida se vale a pena.</p>
    ${blocos}
    <p style="font-size:13px;color:#5d5a53;margin-top:28px">
      Acompanhe suas candidaturas no <a href="${escapar(urlDoPainel)}">painel</a>. Para parar de receber estes e-mails, desative a op\xE7\xE3o no seu perfil.<br>
      \xA9 2026 Igor Lyrio de Vasconcelos Filho \xB7 Job Finder Assistant
    </p>
  </div>`;
  return {
    assunto: `${totalDeVagas} vaga(s) para voc\xEA hoje \u2014 Job Finder Assistant`,
    html,
    texto: montarTexto({ nome, familias, urlDoPainel, totalDeVagas })
  };
}
function montarTexto({ nome, familias, urlDoPainel, totalDeVagas }) {
  const linhas = [
    `Ol\xE1${nome ? `, ${nome.split(" ")[0]}` : ""}!`,
    "",
    `Separei ${totalDeVagas} vaga(s) para voc\xEA hoje.`,
    ""
  ];
  for (const familia of familias) {
    linhas.push(`== ${familia.nome} ==`, "");
    for (const { vaga, avaliacao } of familia.selecionadas) {
      linhas.push(
        vaga.titulo,
        `${vaga.empresa || "Empresa n\xE3o informada"} \xB7 ${vaga.local || vaga.modalidade || ""}`,
        `Compatibilidade: ${avaliacao.pontuacao}% (${rotuloDoMetodo(avaliacao.metodo)})`,
        `Lacunas: ${avaliacao.lacunas.join(", ") || "nenhuma identificada"}`,
        resumirTexto(vaga.descricao, 400),
        `Link: ${vaga.url}`,
        ""
      );
    }
    for (const link of familia.links) {
      linhas.push(`${link.site} (${link.termo}): ${link.url}`);
    }
    linhas.push("");
  }
  linhas.push(`Painel: ${urlDoPainel}`);
  return linhas.join("\n");
}
async function enviarEmail({ chave, remetente, para, assunto, html, texto }) {
  const resposta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${chave}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: remetente,
      to: [para],
      subject: assunto,
      html,
      text: texto
    })
  });
  if (!resposta.ok) {
    throw new Error(
      `Falha ao enviar e-mail (${resposta.status}): ${await resposta.text()}`
    );
  }
  return resposta.json();
}

// supabase/functions/_compartilhado/perfil-markdown.js
var MARCACOES = {
  medido: "[medido]",
  estimado: "[estimado]",
  sem_numero: "[sem n\xFAmero]"
};
var STATUS_FORMACAO = {
  concluido: "conclu\xEDdo",
  em_andamento: "em andamento",
  interrompido: "interrompido"
};
function linha(rotulo, valor) {
  const texto = Array.isArray(valor) ? valor.join(", ") : String(valor ?? "").trim();
  return texto ? `- ${rotulo}: ${texto}` : null;
}
function lista(itens, recuo = "") {
  return (itens ?? []).map((item) => String(item ?? "").trim()).filter(Boolean).map((item) => `${recuo}- ${item}`);
}
function juntar(...blocos) {
  return blocos.flat().filter((item) => item !== null && item !== void 0).join("\n");
}
function periodo(inicio, fim, atual) {
  const final = atual ? "atual" : fim || "?";
  return `${inicio || "?"} a ${final}`;
}
function secaoIdentidade(perfil) {
  const direcao = (perfil.direcao_de_carreira ?? []).filter((item) => item.area || item.cargos).map((item) => `  - ${item.area || "\xC1rea"}: ${item.cargos || ""}`.trimEnd());
  const modalidade = (perfil.modalidades ?? []).join(", ");
  const hibrido = perfil.cidade_hibrido ? ` (h\xEDbrido apenas em ${perfil.cidade_hibrido})` : "";
  return juntar(
    "## Identidade profissional",
    linha("Nome profissional", perfil.nome),
    linha("Senioridade e \xE1reas", perfil.senioridade_e_areas),
    direcao.length ? ["- Dire\xE7\xE3o de carreira (o que busco):", ...direcao] : null,
    modalidade ? `- Modalidade: ${modalidade}${hibrido}` : null,
    linha("Disponibilidade", perfil.disponibilidade),
    linha("Home office", perfil.estrutura_home_office)
  );
}
function secaoContato(perfil) {
  const contato = perfil.contato ?? {};
  const cidade = [contato.cidade, contato.uf].filter(Boolean).join(", ");
  return juntar(
    "## Contato (s\xF3 o que pode aparecer no curr\xEDculo)",
    linha("E-mail profissional", contato.email),
    linha("Telefone", contato.telefone),
    linha("Cidade e UF", cidade),
    linha("LinkedIn", contato.linkedin),
    linha("Site ou portf\xF3lio", contato.portfolio)
  );
}
function secaoExperiencias(perfil) {
  const experiencias = (perfil.experiencias ?? []).map((experiencia) => {
    const local = experiencia.cidade ? ` (${experiencia.cidade})` : "";
    const empresa = experiencia.empresa || "Empresa";
    const cargo = experiencia.cargo || "Cargo";
    const datas = periodo(experiencia.inicio, experiencia.fim, experiencia.atual);
    const titulo = `### ${empresa}${local} \u2014 ${cargo} (${datas})`;
    const resultados = (experiencia.resultados ?? []).filter((resultado) => resultado.texto).map((resultado) => {
      const marcacao = MARCACOES[resultado.marcacao] ?? MARCACOES.sem_numero;
      const fonte = resultado.fonte ? ` (${resultado.fonte})` : "";
      return `  - ${resultado.texto} ${marcacao}${fonte}`;
    });
    const responsabilidades = lista(
      String(experiencia.responsabilidades ?? "").split("\n"),
      "  "
    );
    return juntar(
      titulo,
      linha("V\xEDnculo", experiencia.vinculo),
      linha("Contexto", experiencia.contexto),
      responsabilidades.length ? ["- Responsabilidades:", ...responsabilidades] : null,
      linha("Tecnologias e ferramentas", experiencia.ferramentas),
      resultados.length ? ["- Resultados:", ...resultados] : "- Resultados: [sem n\xFAmero]",
      linha("O que N\xC3O fiz neste cargo", experiencia.nao_fiz)
    );
  });
  return juntar(
    "## Experi\xEAncia (mais recente primeiro)",
    experiencias.join("\n\n") || null
  );
}
function secaoFormacao(perfil) {
  const itens = (perfil.formacao ?? []).map((curso) => {
    const partes = [
      curso.curso,
      curso.instituicao,
      curso.modalidade,
      STATUS_FORMACAO[curso.status] ?? curso.status
    ].filter(Boolean);
    const datas = curso.inicio || curso.fim ? ` (${curso.inicio || "?"} a ${curso.fim || "?"})` : "";
    const observacao = curso.observacao ? `. ${curso.observacao}` : "";
    return `- ${partes.join(" \u2014 ")}${datas}${observacao}`;
  });
  return juntar("## Forma\xE7\xE3o", itens.length ? itens : "- (n\xE3o informado)");
}
function secaoCertificacoes(perfil) {
  const itens = (perfil.certificacoes ?? []).filter((certificacao) => certificacao.nome).map((certificacao) => {
    const extras = [certificacao.emissor, certificacao.data].filter(Boolean).join(", ");
    return `- ${certificacao.nome}${extras ? ` \u2014 ${extras}` : ""}`;
  });
  return juntar(
    "## Certifica\xE7\xF5es",
    itens.length ? itens : "- Nenhuma certifica\xE7\xE3o informada."
  );
}
function secaoCompetencias(perfil) {
  const competencias = perfil.competencias ?? {};
  const texto = (itens) => (itens ?? []).length ? itens.join(", ") : "(nenhum item indicado)";
  return juntar(
    "## Compet\xEAncias",
    `- Domino: ${texto(competencias.domino)}`,
    `- Uso com frequ\xEAncia (usado em experi\xEAncia profissional): ${texto(competencias.uso)}`,
    `- Estudei, sem experi\xEAncia profissional: ${texto(competencias.estudei)}`,
    (competencias.outras ?? []).length ? `- Outras: ${competencias.outras.join(", ")}` : null
  );
}
function secaoProjetos(perfil) {
  const itens = (perfil.projetos ?? []).filter((projeto) => projeto.nome).map((projeto) => {
    const partes = [
      projeto.descricao,
      projeto.tecnologias ? `Tecnologias: ${projeto.tecnologias}` : null,
      projeto.participacao,
      projeto.link ? `Link: ${projeto.link}` : null
    ].filter(Boolean);
    return `- ${projeto.nome} \u2014 ${partes.join(". ")}`;
  });
  return itens.length ? juntar("## Projetos", itens) : null;
}
function secaoIdiomas(perfil) {
  const itens = (perfil.idiomas ?? []).filter((idioma) => idioma.idioma).map((idioma) => {
    const partes = [idioma.nivel, idioma.evidencia].filter(Boolean).join(": ");
    const certificado = idioma.certificado ? "" : " Sem certificado formal.";
    return `- ${idioma.idioma} \u2014 ${partes}.${certificado}`;
  });
  return juntar("## Idiomas", itens.length ? itens : "- (n\xE3o informado)");
}
function secaoLacunas(perfil) {
  const itens = lista(perfil.lacunas);
  return juntar("## Lacunas conhecidas", itens.length ? itens : "- (nenhuma registrada)");
}
function secaoRegras(perfil) {
  const regras = perfil.regras_de_comunicacao ?? {};
  const texto = (itens) => (itens ?? []).filter(Boolean).join("; ");
  return juntar(
    "## Regras de comunica\xE7\xE3o",
    linha("Nunca incluir", texto(regras.nunca_incluir)),
    linha("Nunca citar", texto(regras.nunca_citar)),
    linha("Nunca afirmar", texto(regras.nunca_afirmar))
  );
}
function secaoAdendos(perfil) {
  const itens = (perfil.adendos ?? []).filter((adendo) => adendo.texto).map((adendo) => `- ${adendo.data ? `${adendo.data}: ` : ""}${adendo.texto}`);
  return itens.length ? juntar("## Adendos (detalhes lembrados depois)", itens) : null;
}
function gerarProfileTruth(perfil) {
  const nome = perfil?.nome || "Candidato";
  const secoes = [
    `# profile_truth.md \u2014 ${nome}`,
    "> Fonte \xFAnica de fatos sobre a minha carreira. Nada daqui sai sem eu aprovar.\n> N\xFAmeros marcados com [medido], [estimado] ou [sem n\xFAmero].",
    secaoIdentidade(perfil),
    secaoContato(perfil),
    secaoExperiencias(perfil),
    secaoFormacao(perfil),
    secaoCertificacoes(perfil),
    secaoCompetencias(perfil),
    secaoProjetos(perfil),
    secaoIdiomas(perfil),
    secaoLacunas(perfil),
    secaoRegras(perfil),
    secaoAdendos(perfil)
  ];
  return `${secoes.filter(Boolean).join("\n\n")}
`;
}

// supabase/functions/_compartilhado/links-de-busca.js
var MODALIDADE_LINKEDIN = { presencial: "1", remoto: "2", hibrido: "3" };
function codificar(texto) {
  return encodeURIComponent(String(texto ?? "").trim());
}
function localDaBusca(familia) {
  return familia.localidade?.trim() || "Brasil";
}
var SITES_COM_LINK = {
  linkedin: {
    nome: "LinkedIn",
    montar(termo, familia) {
      const modalidades = (familia.modalidades ?? []).map((modalidade) => MODALIDADE_LINKEDIN[modalidade]).filter(Boolean).join(",");
      const parametros = new URLSearchParams({
        keywords: termo,
        location: localDaBusca(familia),
        f_TPR: "r86400"
        // publicadas nas últimas 24 horas
      });
      if (modalidades) {
        parametros.set("f_WT", modalidades);
      }
      return `https://www.linkedin.com/jobs/search/?${parametros}`;
    }
  },
  infojobs: {
    nome: "InfoJobs",
    montar(termo) {
      return `https://www.infojobs.com.br/empregos.aspx?palabra=${codificar(termo)}`;
    }
  },
  programathor: {
    nome: "ProgramaThor",
    montar(termo) {
      return `https://programathor.com.br/jobs?search=${codificar(termo)}`;
    }
  },
  indeed: {
    nome: "Indeed",
    montar(termo, familia) {
      const parametros = new URLSearchParams({
        q: termo,
        l: localDaBusca(familia),
        fromage: "1"
        // publicadas no último dia
      });
      return `https://br.indeed.com/jobs?${parametros}`;
    }
  },
  gupy_portal: {
    nome: "Portal da Gupy",
    montar(termo) {
      return `https://portal.gupy.io/job-search/term=${codificar(termo)}`;
    }
  }
};
function montarLinksDeBusca(familia) {
  const termos = (familia.termos_de_busca ?? []).slice(0, 3);
  const sitesEscolhidos = (familia.fontes ?? []).filter((fonte) => SITES_COM_LINK[fonte]);
  return sitesEscolhidos.flatMap(
    (chave) => termos.map((termo) => ({
      site: SITES_COM_LINK[chave].nome,
      termo,
      url: SITES_COM_LINK[chave].montar(termo, familia)
    }))
  );
}

// supabase/functions/_compartilhado/requisitos.js
var REQUISITOS = [
  /* ---------- Atendimento e vendas ---------- */
  {
    nome: "Atendimento ao cliente",
    area: "atendimento",
    sinonimos: [
      "atendimento ao cliente",
      "customer service",
      "customer support",
      "client care",
      "suporte ao cliente",
      "sac"
    ]
  },
  {
    nome: "Atendimento por chat",
    area: "atendimento",
    sinonimos: ["chat", "live chat", "whatsapp"]
  },
  {
    nome: "Atendimento por e-mail",
    area: "atendimento",
    sinonimos: [
      "atendimento por e-mail",
      "atendimento por email",
      "email support",
      "suporte por e-mail",
      "tickets"
    ]
  },
  {
    nome: "Atendimento por telefone",
    area: "atendimento",
    sinonimos: ["telefone", "phone", "ligacoes", "call center", "contact center"]
  },
  {
    nome: "Tratamento de reclama\xE7\xF5es",
    area: "atendimento",
    sinonimos: [
      "reclamacoes",
      "reclamacao",
      "complaints",
      "complaint handling",
      "ouvidoria"
    ]
  },
  {
    nome: "Reten\xE7\xE3o de clientes",
    area: "atendimento",
    sinonimos: ["retencao", "retention", "churn"]
  },
  {
    nome: "Customer Success",
    area: "atendimento",
    sinonimos: ["customer success", "sucesso do cliente", "onboarding de clientes"]
  },
  {
    nome: "Negocia\xE7\xE3o",
    area: "atendimento",
    sinonimos: ["negociacao", "negotiation", "negociar"]
  },
  { nome: "Vendas", area: "atendimento", sinonimos: ["vendas", "sales", "inside sales"] },
  {
    nome: "Prospec\xE7\xE3o (SDR/BDR)",
    area: "atendimento",
    sinonimos: ["sdr", "bdr", "prospeccao", "outbound", "cold call"]
  },
  {
    nome: "M\xE9tricas de atendimento",
    area: "atendimento",
    sinonimos: ["nps", "csat", "sla", "tma", "first response time"]
  },
  { nome: "Zendesk", area: "atendimento", sinonimos: ["zendesk"] },
  { nome: "Intercom", area: "atendimento", sinonimos: ["intercom"] },
  { nome: "Freshdesk", area: "atendimento", sinonimos: ["freshdesk"] },
  /* ---------- CRM e ferramentas de escritório ---------- */
  { nome: "CRM", area: "ferramentas", sinonimos: ["crm"] },
  { nome: "Salesforce", area: "ferramentas", sinonimos: ["salesforce"] },
  { nome: "HubSpot", area: "ferramentas", sinonimos: ["hubspot"] },
  { nome: "Pipedrive", area: "ferramentas", sinonimos: ["pipedrive"] },
  {
    nome: "Excel",
    area: "ferramentas",
    sinonimos: ["excel", "planilhas", "spreadsheets"]
  },
  {
    nome: "Excel avan\xE7ado",
    area: "ferramentas",
    sinonimos: [
      "excel avancado",
      "advanced excel",
      "procv",
      "vlookup",
      "tabela dinamica",
      "pivot table"
    ]
  },
  {
    nome: "Pacote Office",
    area: "ferramentas",
    sinonimos: ["pacote office", "microsoft office", "ms office", "word", "powerpoint"]
  },
  {
    nome: "Google Workspace",
    area: "ferramentas",
    sinonimos: ["google workspace", "google sheets", "google docs", "g suite"]
  },
  {
    nome: "Power Automate",
    area: "ferramentas",
    sinonimos: ["power automate", "microsoft flow"]
  },
  { nome: "Power BI", area: "ferramentas", sinonimos: ["power bi", "powerbi"] },
  { nome: "SAP", area: "ferramentas", sinonimos: ["sap"] },
  { nome: "ERP", area: "ferramentas", sinonimos: ["erp", "totvs", "protheus"] },
  { nome: "Slack", area: "ferramentas", sinonimos: ["slack"] },
  { nome: "Jira", area: "ferramentas", sinonimos: ["jira"] },
  { nome: "Notion", area: "ferramentas", sinonimos: ["notion"] },
  { nome: "Trello", area: "ferramentas", sinonimos: ["trello"] },
  /* ---------- Administrativo ---------- */
  {
    nome: "Rotinas administrativas",
    area: "administrativo",
    sinonimos: [
      "rotinas administrativas",
      "administrative",
      "administrativo",
      "back office",
      "backoffice"
    ]
  },
  {
    nome: "Confer\xEAncia de documentos",
    area: "administrativo",
    sinonimos: [
      "conferencia de documentos",
      "analise de documentos",
      "document review",
      "documentacao"
    ]
  },
  {
    nome: "Digitaliza\xE7\xE3o de documentos",
    area: "administrativo",
    sinonimos: ["digitalizacao", "scanning"]
  },
  {
    nome: "Cadastro de dados",
    area: "administrativo",
    sinonimos: ["cadastro", "data entry", "entrada de dados", "atualizacao cadastral"]
  },
  {
    nome: "Valida\xE7\xE3o de dados",
    area: "administrativo",
    sinonimos: [
      "validacao de dados",
      "qualidade de dados",
      "data quality",
      "higienizacao"
    ]
  },
  {
    nome: "Arquivo e organiza\xE7\xE3o",
    area: "administrativo",
    sinonimos: ["organizacao de arquivos", "arquivamento", "filing"]
  },
  {
    nome: "Financeiro",
    area: "administrativo",
    sinonimos: [
      "contas a pagar",
      "contas a receber",
      "faturamento",
      "conciliacao bancaria",
      "financeiro"
    ]
  },
  {
    nome: "Recursos humanos",
    area: "administrativo",
    sinonimos: [
      "recursos humanos",
      "departamento pessoal",
      "folha de pagamento",
      "recrutamento"
    ]
  },
  {
    nome: "Reda\xE7\xE3o",
    area: "administrativo",
    sinonimos: ["redacao", "escrita", "writing", "boa comunicacao escrita"]
  },
  {
    nome: "Relat\xF3rios",
    area: "administrativo",
    sinonimos: ["relatorios", "reports", "reporting"]
  },
  {
    nome: "Treinamento de equipes",
    area: "administrativo",
    sinonimos: [
      "treinamento de equipes",
      "treinar equipes",
      "training",
      "conduzir treinamentos"
    ]
  },
  {
    nome: "Lideran\xE7a de equipe",
    area: "administrativo",
    sinonimos: ["lideranca", "supervisao", "gestao de equipe", "team lead", "leadership"]
  },
  {
    nome: "Jur\xEDdico",
    area: "administrativo",
    sinonimos: [
      "juridico",
      "paralegal",
      "processos judiciais",
      "pje",
      "escritorio de advocacia"
    ]
  },
  /* ---------- Tecnologia ---------- */
  { nome: "HTML", area: "tecnologia", sinonimos: ["html", "html5"] },
  { nome: "CSS", area: "tecnologia", sinonimos: ["css", "css3", "sass", "tailwind"] },
  {
    nome: "JavaScript",
    area: "tecnologia",
    sinonimos: ["javascript", "js", "ecmascript"]
  },
  { nome: "TypeScript", area: "tecnologia", sinonimos: ["typescript"] },
  {
    nome: "React",
    area: "tecnologia",
    sinonimos: ["react", "reactjs", "react.js", "next.js", "nextjs"]
  },
  { nome: "Angular", area: "tecnologia", sinonimos: ["angular"] },
  { nome: "Vue", area: "tecnologia", sinonimos: ["vue", "vue.js", "vuejs"] },
  {
    nome: "Node.js",
    area: "tecnologia",
    sinonimos: ["node", "node.js", "nodejs", "express"]
  },
  { nome: "C#", area: "tecnologia", sinonimos: ["c#", "csharp"] },
  { nome: ".NET", area: "tecnologia", sinonimos: [".net", "dotnet", "asp.net"] },
  { nome: "Java", area: "tecnologia", sinonimos: ["java", "spring"] },
  {
    nome: "Python",
    area: "tecnologia",
    sinonimos: ["python", "django", "flask", "fastapi"]
  },
  { nome: "PHP", area: "tecnologia", sinonimos: ["php", "laravel"] },
  {
    nome: "SQL",
    area: "tecnologia",
    sinonimos: [
      "sql",
      "mysql",
      "postgresql",
      "postgres",
      "sql server",
      "banco de dados",
      "database"
    ]
  },
  { nome: "NoSQL", area: "tecnologia", sinonimos: ["nosql", "mongodb", "firebase"] },
  {
    nome: "Git",
    area: "tecnologia",
    sinonimos: ["git", "github", "gitlab", "versionamento"]
  },
  {
    nome: "APIs REST",
    area: "tecnologia",
    sinonimos: [
      "api rest",
      "apis rest",
      "rest api",
      "restful",
      "integracao via api",
      "consumo de apis"
    ]
  },
  {
    nome: "Testes de software",
    area: "tecnologia",
    sinonimos: [
      "testes de software",
      "software testing",
      "qa",
      "quality assurance",
      "testes automatizados"
    ]
  },
  {
    nome: "Levantamento de requisitos",
    area: "tecnologia",
    sinonimos: [
      "levantamento de requisitos",
      "requirements gathering",
      "analise de requisitos"
    ]
  },
  {
    nome: "Documenta\xE7\xE3o t\xE9cnica",
    area: "tecnologia",
    sinonimos: ["documentacao tecnica", "technical documentation"]
  },
  {
    nome: "Metodologias \xE1geis",
    area: "tecnologia",
    sinonimos: ["scrum", "kanban", "agil", "agile", "metodologias ageis"]
  },
  {
    nome: "Cloud",
    area: "tecnologia",
    sinonimos: ["aws", "azure", "gcp", "google cloud", "cloud"]
  },
  {
    nome: "Docker",
    area: "tecnologia",
    sinonimos: ["docker", "kubernetes", "containers"]
  },
  {
    nome: "Automa\xE7\xE3o de processos",
    area: "tecnologia",
    sinonimos: ["automacao", "automation", "rpa", "n8n", "zapier"]
  },
  {
    nome: "Suporte t\xE9cnico",
    area: "tecnologia",
    sinonimos: [
      "suporte tecnico",
      "help desk",
      "helpdesk",
      "service desk",
      "suporte n1",
      "suporte n2"
    ]
  },
  { nome: "Redes", area: "tecnologia", sinonimos: ["redes", "networking", "tcp/ip"] },
  {
    nome: "Intelig\xEAncia artificial",
    area: "tecnologia",
    sinonimos: [
      "inteligencia artificial",
      "machine learning",
      "llm",
      "ia generativa",
      "genai"
    ]
  },
  /* ---------- Idiomas ---------- */
  { nome: "Ingl\xEAs", area: "idiomas", sinonimos: ["ingles", "english"] },
  { nome: "Espanhol", area: "idiomas", sinonimos: ["espanhol", "spanish"] },
  /* ---------- Formação ---------- */
  {
    nome: "Ensino superior",
    area: "formacao",
    sinonimos: ["ensino superior", "graduacao", "bachelor", "degree", "bacharelado"]
  },
  {
    nome: "Cursando faculdade",
    area: "formacao",
    sinonimos: ["cursando", "estudante de", "internship"]
  }
];

// supabase/functions/_compartilhado/compatibilidade.js
function listarRequisitosConhecidos(familia) {
  const daFamilia = (familia?.palavras_chave ?? []).map((palavra) => ({
    nome: palavra,
    area: "familia",
    sinonimos: [palavra]
  }));
  const nomesDoDicionario = new Set(
    REQUISITOS.map((requisito) => normalizar(requisito.nome))
  );
  const novos = daFamilia.filter((item) => !nomesDoDicionario.has(normalizar(item.nome)));
  return [...REQUISITOS, ...novos];
}
function extrairRequisitosDaVaga(vaga, familia) {
  const textoDaVaga = normalizar(`${vaga.titulo} 
 ${vaga.descricao}`);
  return listarRequisitosConhecidos(familia).filter(
    (requisito) => requisito.sinonimos.some((sinonimo) => contemTermo(textoDaVaga, sinonimo))
  );
}
var NIVEIS_DE_IDIOMA_FORTES = [
  "b2",
  "c1",
  "c2",
  "avancado",
  "fluente",
  "nativo",
  "advanced",
  "fluent",
  "native"
];
function montarFontesDeEvidencia(perfil) {
  const fontes = [];
  const competencias = perfil.competencias ?? {};
  const adicionar = (texto, forca, origem) => {
    if (texto) {
      fontes.push({ texto: normalizar(texto), forca, origem });
    }
  };
  for (const experiencia of perfil.experiencias ?? []) {
    const origem = `${experiencia.cargo || "Cargo"} \u2014 ${experiencia.empresa || "empresa"}`;
    const textoDaExperiencia = [
      experiencia.cargo,
      experiencia.contexto,
      experiencia.responsabilidades,
      experiencia.ferramentas,
      ...(experiencia.resultados ?? []).map((resultado) => resultado.texto)
    ].join(" \n ");
    adicionar(textoDaExperiencia, "forte", origem);
  }
  adicionar((competencias.domino ?? []).join(", "), "forte", "Compet\xEAncias: domino");
  adicionar(
    (competencias.uso ?? []).join(", "),
    "forte",
    "Compet\xEAncias: uso com frequ\xEAncia"
  );
  adicionar(
    (competencias.estudei ?? []).join(", "),
    "parcial",
    "Compet\xEAncias: estudei, sem experi\xEAncia profissional"
  );
  adicionar((competencias.outras ?? []).join(", "), "parcial", "Compet\xEAncias: outras");
  for (const projeto of perfil.projetos ?? []) {
    adicionar(
      [projeto.nome, projeto.descricao, projeto.tecnologias].join(" "),
      "parcial",
      `Projeto: ${projeto.nome || "sem nome"}`
    );
  }
  for (const curso of perfil.formacao ?? []) {
    const origem = `Forma\xE7\xE3o: ${curso.curso || "curso"}`;
    const palavrasDoStatus = curso.status === "em_andamento" ? "cursando estudante de graduacao" : "ensino superior graduacao bacharelado";
    const texto = [curso.curso, curso.instituicao, palavrasDoStatus].join(" ");
    adicionar(texto, curso.status === "concluido" ? "forte" : "parcial", origem);
  }
  for (const certificacao of perfil.certificacoes ?? []) {
    adicionar(certificacao.nome, "forte", `Certifica\xE7\xE3o: ${certificacao.nome}`);
  }
  return fontes;
}
function avaliarIdioma(requisito, perfil) {
  const idioma = (perfil.idiomas ?? []).find(
    (item) => requisito.sinonimos.some(
      (sinonimo) => contemTermo(normalizar(item.idioma), sinonimo)
    )
  );
  if (!idioma) {
    return null;
  }
  const nivel = normalizar(idioma.nivel);
  const forte = NIVEIS_DE_IDIOMA_FORTES.some((termo) => nivel.includes(termo));
  const evidencia = `Idiomas: ${idioma.idioma} ${idioma.nivel || ""}`.trim();
  return { forca: forte ? "forte" : "parcial", evidencia };
}
function buscarEvidencia(requisito, perfil, fontes) {
  const ehLacunaDeclarada = (perfil.lacunas ?? []).some(
    (lacuna) => requisito.sinonimos.some((sinonimo) => contemTermo(normalizar(lacuna), sinonimo))
  );
  if (ehLacunaDeclarada) {
    return null;
  }
  if (requisito.area === "idiomas") {
    return avaliarIdioma(requisito, perfil);
  }
  let melhor = null;
  for (const fonte of fontes) {
    const encontrou = requisito.sinonimos.some(
      (sinonimo) => contemTermo(fonte.texto, sinonimo)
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
function tituloCombinaComFamilia(vaga, familia) {
  const titulo = normalizar(vaga.titulo);
  return (familia?.termos_de_busca ?? []).some((termo) => {
    const palavras = normalizar(termo).split(" ").filter((palavra) => palavra.length > 2);
    return palavras.length > 0 && palavras.every((palavra) => titulo.includes(palavra));
  });
}
function avaliarPorPalavrasChave(perfil, familia, vaga) {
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
        evidencia: resultado.evidencia
      });
    }
  }
  const combinaTitulo = tituloCombinaComFamilia(vaga, familia);
  let pontuacao;
  if (requisitos.length === 0) {
    pontuacao = combinaTitulo ? 60 : 30;
  } else {
    const pesoObtido = coberturaForte.length + coberturaParcial.length * 0.5;
    pontuacao = Math.round(pesoObtido / requisitos.length * 100);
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
      combinaTitulo
    )
  };
}
function montarResumo(pontuacao, forte, parcial, lacunas, combinaTitulo) {
  const partes = [`Compatibilidade estimada de ${pontuacao}%`];
  if (forte.length) {
    partes.push(`${forte.length} requisito(s) com evid\xEAncia forte no perfil`);
  }
  if (parcial.length) {
    partes.push(`${parcial.length} com evid\xEAncia parcial`);
  }
  if (lacunas.length) {
    partes.push(`${lacunas.length} lacuna(s)`);
  }
  if (combinaTitulo) {
    partes.push("t\xEDtulo alinhado aos cargos da fam\xEDlia");
  }
  return `${partes.join(", ")}. Compara\xE7\xE3o por palavras-chave, sem IA.`;
}
function vagaExcluida(vaga, perfil) {
  const exclusoes = perfil.exclusoes ?? {};
  const empresa = normalizar(vaga.empresa);
  const texto = normalizar(`${vaga.titulo} ${vaga.descricao}`);
  const empresaExcluida = (exclusoes.empresas ?? []).some(
    (nome) => normalizar(nome) && empresa.includes(normalizar(nome))
  );
  const palavraExcluida = (exclusoes.palavras ?? []).some(
    (palavra) => contemTermo(texto, palavra)
  );
  return empresaExcluida || palavraExcluida;
}
function modalidadeAceita(vaga, familia) {
  if (!vaga.modalidade) {
    return true;
  }
  const aceitas = familia?.modalidades ?? [];
  return aceitas.length === 0 || aceitas.includes(vaga.modalidade);
}

// supabase/functions/_compartilhado/selecao.js
var DIAS_DE_VALIDADE = 7;
var MS_POR_DIA = 24 * 60 * 60 * 1e3;
var FOLGA_PARA_IA = 2;
function vagaRecente(vaga, agora) {
  if (!vaga.publicada_em) {
    return true;
  }
  return agora - new Date(vaga.publicada_em).getTime() <= DIAS_DE_VALIDADE * MS_POR_DIA;
}
function compararAvaliacoes(primeira, segunda) {
  if (segunda.avaliacao.pontuacao !== primeira.avaliacao.pontuacao) {
    return segunda.avaliacao.pontuacao - primeira.avaliacao.pontuacao;
  }
  const dataPrimeira = new Date(primeira.vaga.publicada_em ?? 0).getTime();
  const dataSegunda = new Date(segunda.vaga.publicada_em ?? 0).getTime();
  return dataSegunda - dataPrimeira;
}
async function selecionarVagas({
  perfil,
  familia,
  vagas,
  jaEntregues,
  restantes,
  avaliarComIa: avaliarComIa2,
  agora = Date.now()
}) {
  if (restantes <= 0) {
    return [];
  }
  const vistas = /* @__PURE__ */ new Set();
  const elegiveis = vagas.filter((vaga) => {
    const chave = vaga.id ?? `${vaga.fonte}:${vaga.id_externo}`;
    if (vistas.has(chave) || jaEntregues.has(vaga.id)) {
      return false;
    }
    vistas.add(chave);
    return vagaRecente(vaga, agora) && modalidadeAceita(vaga, familia) && !vagaExcluida(vaga, perfil);
  });
  let avaliadas = elegiveis.map((vaga) => ({ vaga, avaliacao: avaliarPorPalavrasChave(perfil, familia, vaga) })).sort(compararAvaliacoes);
  if (avaliarComIa2) {
    const quantidade = restantes + FOLGA_PARA_IA;
    const candidatas = avaliadas.slice(0, quantidade);
    for (const candidata of candidatas) {
      try {
        candidata.avaliacao = await avaliarComIa2(candidata.vaga);
      } catch (erro) {
        candidata.avaliacao.resumo = `${candidata.avaliacao.resumo} (A IA n\xE3o respondeu: ${erro.message})`;
      }
    }
    avaliadas = [...candidatas.sort(compararAvaliacoes), ...avaliadas.slice(quantidade)];
  }
  const minimo = familia.pontuacao_minima ?? 40;
  return avaliadas.filter((item) => item.avaliacao.pontuacao >= minimo).slice(0, restantes);
}

// supabase/functions/_compartilhado/processamento.js
var HORAS_DE_CACHE = { padrao: 6, remotive: 12 };
var MAX_TERMOS_POR_FAMILIA = 3;
function hojeEmBrasilia(agora = /* @__PURE__ */ new Date()) {
  return agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}
function filtrosDaFamilia(familia) {
  const modalidades = familia.modalidades ?? [];
  const somenteEmPortugues = (familia.idiomas_da_vaga ?? ["pt"]).every(
    (idioma) => idioma === "pt"
  );
  return {
    somenteRemoto: modalidades.length === 1 && modalidades[0] === "remoto",
    incluirHibrido: modalidades.includes("hibrido"),
    paisJobgether: somenteEmPortugues ? "brazil" : "anywhere"
  };
}
function vagaCombinaComTermo(vaga, termo) {
  const texto = normalizar(`${vaga.titulo} ${vaga.descricao}`);
  const palavras = normalizar(termo).split(" ").filter((palavra) => palavra.length > 2);
  return palavras.every((palavra) => contemTermo(texto, palavra));
}
async function buscarComCache(dependencias, chaveDaFonte, termo, filtros) {
  const { banco: banco2, fontes, agora } = dependencias;
  const fonte = fontes[chaveDaFonte];
  const buscaCompleta = chaveDaFonte === "remotive";
  const chaveDoCache = buscaCompleta ? "remotive:todas" : `${chaveDaFonte}:${normalizar(termo)}:${JSON.stringify(filtros)}`;
  const horas = HORAS_DE_CACHE[chaveDaFonte] ?? HORAS_DE_CACHE.padrao;
  const emCache = await banco2.lerCache(chaveDoCache);
  const cacheValido = emCache && agora() - new Date(emCache.buscado_em).getTime() < horas * 60 * 60 * 1e3;
  let vagas;
  if (cacheValido) {
    vagas = emCache.vagas;
  } else {
    vagas = await fonte.buscar(buscaCompleta ? "" : termo, filtros);
    await banco2.gravarCache(chaveDoCache, vagas);
  }
  return buscaCompleta ? vagas.filter((vaga) => vagaCombinaComTermo(vaga, termo)) : vagas;
}
async function buscarVagasDaFamilia(dependencias, familia) {
  const filtros = filtrosDaFamilia(familia);
  const termos = (familia.termos_de_busca ?? []).slice(0, MAX_TERMOS_POR_FAMILIA);
  const fontesEscolhidas = (familia.fontes ?? []).filter(
    (fonte) => dependencias.fontes[fonte]
  );
  const encontradas = [];
  const falhas = [];
  for (const fonte of fontesEscolhidas) {
    for (const termo of termos) {
      try {
        encontradas.push(...await buscarComCache(dependencias, fonte, termo, filtros));
      } catch (erro) {
        falhas.push(`${fonte} (${termo}): ${erro.message}`);
      }
    }
  }
  return { encontradas, falhas };
}
async function processarUsuario(dependencias, perfil) {
  const { banco: banco2, ia, email, urlDoPainel, agora } = dependencias;
  const dia = hojeEmBrasilia(new Date(agora()));
  const limite = await banco2.limiteDoPlano(perfil.plano_id);
  const familias = await banco2.familiasAtivas(perfil.id);
  const profileTruth = gerarProfileTruth(perfil);
  const resultadoPorFamilia = [];
  const falhas = [];
  const idsDasEntregas = [];
  for (const familia of familias) {
    const usadasHoje = await banco2.contarEntregasHoje(familia.id, dia);
    const restantes = Math.max(limite - usadasHoje, 0);
    const links = montarLinksDeBusca(familia);
    if (restantes === 0) {
      continue;
    }
    const { encontradas, falhas: falhasDaBusca } = await buscarVagasDaFamilia(
      dependencias,
      familia
    );
    falhas.push(...falhasDaBusca);
    const vagasSalvas = await banco2.salvarVagas(encontradas);
    const jaEntregues = await banco2.idsJaEntregues(familia.id);
    const selecionadas = await selecionarVagas({
      perfil,
      familia,
      vagas: vagasSalvas,
      jaEntregues,
      restantes,
      agora: agora(),
      avaliarComIa: ia ? (vaga) => ia(profileTruth, vaga) : void 0
    });
    const registradas = [];
    for (const item of selecionadas) {
      try {
        const id = await banco2.registrarEntrega({
          usuario_id: perfil.id,
          familia_id: familia.id,
          vaga_id: item.vaga.id,
          dia,
          ...item.avaliacao
        });
        idsDasEntregas.push(id);
        registradas.push(item);
      } catch (erro) {
        falhas.push(`entrega recusada: ${erro.message}`);
        break;
      }
    }
    resultadoPorFamilia.push({ nome: familia.nome, selecionadas: registradas, links });
  }
  const totalEntregue = idsDasEntregas.length;
  let emailEnviado = false;
  if (totalEntregue > 0 && perfil.receber_email && email) {
    try {
      const mensagem = montarEmail({
        nome: perfil.nome,
        familias: resultadoPorFamilia,
        urlDoPainel
      });
      await email.enviar({ para: await banco2.emailDeLogin(perfil.id), ...mensagem });
      await banco2.marcarEmailEnviado(idsDasEntregas);
      emailEnviado = true;
    } catch (erro) {
      falhas.push(`e-mail: ${erro.message}`);
    }
  }
  return { entregues: totalEntregue, emailEnviado, falhas };
}

// supabase/functions/buscar-vagas/index.ts
var TAMANHO_DO_LOTE = 15;
var INTERVALO_MANUAL_MINUTOS = 30;
var CABECALHOS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json"
};
var variavel = (nome) => Deno.env.get(nome) ?? "";
function lerChaveDoServidor() {
  const chaveAntiga = variavel("SUPABASE_SERVICE_ROLE_KEY");
  if (chaveAntiga) {
    return chaveAntiga;
  }
  try {
    const chavesNovas = JSON.parse(variavel("SUPABASE_SECRET_KEYS") || "{}");
    return String(chavesNovas.default ?? Object.values(chavesNovas)[0] ?? "");
  } catch {
    return "";
  }
}
var admin = createClient(variavel("SUPABASE_URL"), lerChaveDoServidor(), {
  auth: { persistSession: false }
});
function responder(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: CABECALHOS });
}
function falharSeErro({ data, error }) {
  if (error) {
    throw new Error(error.message ?? String(error));
  }
  if (data === null || data === void 0) {
    throw new Error("O banco n\xE3o devolveu dados.");
  }
  return data;
}
var banco = {
  async lerCache(chave) {
    const { data } = await admin.from("cache_de_fontes").select("vagas, buscado_em").eq("chave", chave).maybeSingle();
    return data;
  },
  async gravarCache(chave, vagas) {
    await admin.from("cache_de_fontes").upsert({ chave, vagas, buscado_em: (/* @__PURE__ */ new Date()).toISOString() });
  },
  async salvarVagas(vagas) {
    if (!vagas.length) return [];
    const unicas = [
      ...new Map(
        vagas.map((vaga) => [`${vaga.fonte}:${vaga.id_externo}`, vaga])
      ).values()
    ];
    return falharSeErro(
      await admin.from("vagas").upsert(unicas, { onConflict: "fonte,id_externo" }).select(
        "id, fonte, id_externo, titulo, empresa, local, modalidade, url, descricao, publicada_em"
      )
    );
  },
  async idsJaEntregues(familiaId) {
    const linhas = falharSeErro(
      await admin.from("entregas").select("vaga_id").eq("familia_id", familiaId)
    );
    return new Set(linhas.map((linha2) => linha2.vaga_id));
  },
  async contarEntregasHoje(familiaId, dia) {
    const { count } = await admin.from("entregas").select("id", { count: "exact", head: true }).eq("familia_id", familiaId).eq("dia", dia);
    return count ?? 0;
  },
  async limiteDoPlano(planoId) {
    const plano = falharSeErro(
      await admin.from("planos").select("envios_por_dia_por_familia").eq("id", planoId).single()
    );
    return plano.envios_por_dia_por_familia;
  },
  async familiasAtivas(usuarioId) {
    return falharSeErro(
      await admin.from("familias").select("*").eq("usuario_id", usuarioId).eq("ativa", true).order("criado_em")
    );
  },
  async registrarEntrega(entrega) {
    const linha2 = falharSeErro(
      await admin.from("entregas").insert({
        usuario_id: entrega.usuario_id,
        familia_id: entrega.familia_id,
        vaga_id: entrega.vaga_id,
        dia: entrega.dia,
        pontuacao: entrega.pontuacao,
        metodo: entrega.metodo,
        cobertura_forte: entrega.cobertura_forte,
        cobertura_parcial: entrega.cobertura_parcial,
        lacunas: entrega.lacunas,
        resumo: entrega.resumo
      }).select("id").single()
    );
    return linha2.id;
  },
  async marcarEmailEnviado(ids) {
    await admin.from("entregas").update({ email_enviado: true }).in("id", ids);
  },
  async emailDeLogin(usuarioId) {
    const { data } = await admin.auth.admin.getUserById(usuarioId);
    return data.user?.email ?? "";
  }
};
function montarDependencias() {
  const configuracaoDaIa = lerConfiguracaoDaIa(variavel);
  const chaveDoEmail = variavel("RESEND_CHAVE");
  return {
    banco,
    fontes: FONTES_AUTOMATICAS,
    agora: () => Date.now(),
    urlDoPainel: variavel("URL_DO_PAINEL"),
    ia: iaConfigurada(configuracaoDaIa) ? (profileTruth, vaga) => avaliarComIa(configuracaoDaIa, profileTruth, vaga) : void 0,
    email: chaveDoEmail ? {
      enviar: (mensagem) => enviarEmail({
        chave: chaveDoEmail,
        remetente: variavel("EMAIL_REMETENTE"),
        ...mensagem
      })
    } : void 0
  };
}
async function identificarUsuario(requisicao) {
  const token = requisicao.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  return data.user ?? null;
}
async function buscaManualPermitida(usuarioId) {
  const desde = new Date(Date.now() - INTERVALO_MANUAL_MINUTOS * 60 * 1e3).toISOString();
  const { count } = await admin.from("buscas_manuais").select("id", { count: "exact", head: true }).eq("usuario_id", usuarioId).gte("feita_em", desde);
  return (count ?? 0) === 0;
}
async function executarAgendado() {
  const dia = hojeEmBrasilia();
  const dependencias = montarDependencias();
  const perfis = falharSeErro(
    await admin.from("perfis").select("*").eq("perfil_completo", true).or(`ultima_busca_automatica.is.null,ultima_busca_automatica.lt.${dia}`).limit(TAMANHO_DO_LOTE)
  );
  const resultados = [];
  for (const perfil of perfis) {
    await admin.from("perfis").update({ ultima_busca_automatica: dia }).eq("id", perfil.id);
    resultados.push({
      usuario: perfil.id,
      ...await processarUsuario(dependencias, perfil)
    });
  }
  return { modo: "agendado", processados: resultados.length, resultados };
}
async function executarManual(usuarioId) {
  if (!await buscaManualPermitida(usuarioId)) {
    return {
      erro: `Voc\xEA pode buscar manualmente uma vez a cada ${INTERVALO_MANUAL_MINUTOS} minutos.`,
      status: 429
    };
  }
  await admin.from("buscas_manuais").insert({ usuario_id: usuarioId });
  const perfil = falharSeErro(
    await admin.from("perfis").select("*").eq("id", usuarioId).single()
  );
  if (!perfil.perfil_completo) {
    return { erro: "Complete o seu perfil antes de buscar vagas.", status: 400 };
  }
  return { modo: "manual", ...await processarUsuario(montarDependencias(), perfil) };
}
var segredoEmMemoria = null;
async function lerSegredoDoAgendamento() {
  if (segredoEmMemoria === null) {
    const { data, error } = await admin.rpc("segredo_do_agendamento");
    if (error) {
      console.error("N\xE3o foi poss\xEDvel ler o segredo do agendamento:", error.message);
      return "";
    }
    segredoEmMemoria = String(data ?? "");
  }
  return segredoEmMemoria;
}
async function ehChamadaAgendada(requisicao) {
  const enviado = requisicao.headers.get("x-segredo-agendamento");
  if (!enviado) {
    return false;
  }
  const esperado = await lerSegredoDoAgendamento();
  return esperado.length > 0 && enviado === esperado;
}
Deno.serve(async (requisicao) => {
  if (requisicao.method === "OPTIONS") {
    return new Response("ok", { headers: CABECALHOS });
  }
  try {
    if (await ehChamadaAgendada(requisicao)) {
      return responder(await executarAgendado());
    }
    const usuario = await identificarUsuario(requisicao);
    if (!usuario) {
      return responder({ erro: "Entre na sua conta para buscar vagas." }, 401);
    }
    const resultado = await executarManual(usuario.id);
    return responder(resultado, "status" in resultado ? Number(resultado.status) : 200);
  } catch (erro) {
    console.error(erro);
    return responder({ erro: "Erro interno ao buscar vagas." }, 500);
  }
});
