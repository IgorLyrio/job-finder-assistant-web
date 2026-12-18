/*
 * Job Finder Assistant (web) — documentos da candidatura no painel
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Pede ao servidor o currículo adaptado e o roteiro de entrevista de uma
 * candidatura, lista os documentos gerados e mostra cada um numa janela
 * com opção de imprimir (ou salvar em PDF, em A4) e de baixar em Markdown.
 *
 * Sumário
 *   1. Servidor e banco
 *   2. Currículo em HTML e em Markdown
 *   3. Roteiro de entrevista em HTML e em Markdown
 *   4. Janela do documento
 */

import { escapar, supabase } from "../cliente.js";

export const NOMES_DOS_TIPOS = {
  curriculo: "Currículo adaptado",
  entrevista: "Roteiro de entrevista",
};

const NOMES_DOS_IDIOMAS = { pt: "PT", en: "EN" };

const ROTULOS = {
  pt: {
    resumo: "Resumo",
    experiencia: "Experiência profissional",
    formacao: "Formação",
    certificacoes: "Certificações",
    projetos: "Projetos",
    competencias: "Competências",
    idiomas: "Idiomas",
    atual: "atual",
    meses: ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"],
    status: { concluido: "concluído", em_andamento: "em andamento", interrompido: "interrompido" },
  },
  en: {
    resumo: "Summary",
    experiencia: "Work experience",
    formacao: "Education",
    certificacoes: "Certifications",
    projetos: "Projects",
    competencias: "Skills",
    idiomas: "Languages",
    atual: "present",
    meses: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    status: { concluido: "completed", em_andamento: "in progress", interrompido: "discontinued" },
  },
};

/* =========================================================
   1. Servidor e banco
   ========================================================= */

export async function gerarDocumento(candidaturaId, tipo, idioma = "pt") {
  const { data, error } = await supabase.functions.invoke("preparar-candidatura", {
    body: { candidatura_id: candidaturaId, tipo, idioma },
  });

  if (error) {
    // Erros da função trazem a mensagem em português no corpo da resposta.
    const corpo = await error.context?.json?.().catch(() => null);
    throw new Error(corpo?.erro ?? error.message);
  }

  return data.documento;
}

export async function carregarDocumentos() {
  const { data, error } = await supabase
    .from("documentos")
    .select("*")
    .order("criado_em", { ascending: false });

  if (error) throw error;
  return data;
}

export async function documentosRestantesHoje() {
  const { data, error } = await supabase.rpc("documentos_restantes_hoje");
  return error ? null : data;
}

export async function apagarDocumento(id) {
  const { error } = await supabase.from("documentos").delete().eq("id", id);
  if (error) throw error;
}

export function descreverDocumento(documento) {
  const data = new Date(documento.criado_em).toLocaleDateString("pt-BR");
  const metodo = documento.metodo === "ia" ? "com IA" : "sem IA";
  return `${NOMES_DOS_TIPOS[documento.tipo]} (${NOMES_DOS_IDIOMAS[documento.idioma] ?? documento.idioma}) · ${data} · ${metodo}`;
}

/* =========================================================
   2. Currículo
   ========================================================= */

// "2021-03" → "mar 2021"
function formatarMes(valor, rotulos) {
  const [ano, mes] = String(valor ?? "").split("-");
  if (!ano) return "";
  const nome = rotulos.meses[Number(mes) - 1];
  return nome ? `${nome} ${ano}` : ano;
}

function periodo(item, rotulos) {
  const inicio = formatarMes(item.startDate, rotulos);
  const fim = item.current ? rotulos.atual : formatarMes(item.endDate, rotulos);
  return [inicio, fim].filter(Boolean).join(" – ");
}

function contatos(basics) {
  return [basics.email, basics.phone, basics.location, basics.linkedin, basics.url].filter(Boolean);
}

function secaoHtml(titulo, corpo) {
  return corpo ? `<section><h3>${escapar(titulo)}</h3>${corpo}</section>` : "";
}

export function curriculoEmHtml(conteudo, idioma = "pt") {
  const rotulos = ROTULOS[idioma] ?? ROTULOS.pt;
  const basics = conteudo.basics ?? {};

  const experiencia = (conteudo.work ?? [])
    .map(
      (cargo) => `
        <div class="item-do-curriculo">
          <p class="linha-do-item"><span><b>${escapar(cargo.position)}</b> · ${escapar(cargo.name)}${cargo.location ? ` (${escapar(cargo.location)})` : ""}</span><span class="periodo">${escapar(periodo(cargo, rotulos))}</span></p>
          ${(cargo.highlights ?? []).length ? `<ul>${cargo.highlights.map((item) => `<li>${escapar(item)}</li>`).join("")}</ul>` : ""}
        </div>`,
    )
    .join("");

  const formacao = (conteudo.education ?? [])
    .map((curso) => {
      const status = rotulos.status[curso.status] ?? curso.status;
      const datas = [formatarMes(curso.startDate, rotulos), formatarMes(curso.endDate, rotulos)]
        .filter(Boolean)
        .join(" – ");
      return `<p class="linha-do-item"><span><b>${escapar(curso.area)}</b> · ${escapar(curso.institution)}${status ? ` (${escapar(status)})` : ""}</span><span class="periodo">${escapar(datas)}</span></p>`;
    })
    .join("");

  const certificacoes = (conteudo.certificates ?? [])
    .map(
      (item) =>
        `<li>${escapar(item.name)}${item.issuer ? ` — ${escapar(item.issuer)}` : ""}${item.date ? `, ${escapar(item.date)}` : ""}</li>`,
    )
    .join("");

  const projetos = (conteudo.projects ?? [])
    .map(
      (item) =>
        `<li><b>${escapar(item.name)}</b>${item.description ? `: ${escapar(item.description)}` : ""}${item.technologies ? ` (${escapar(item.technologies)})` : ""}</li>`,
    )
    .join("");

  const competencias = (conteudo.skills ?? [])
    .map((grupo) => `<p><b>${escapar(grupo.name)}:</b> ${escapar(grupo.keywords.join(", "))}</p>`)
    .join("");

  const idiomas = (conteudo.languages ?? [])
    .map((item) => `${escapar(item.language)}${item.fluency ? ` (${escapar(item.fluency)})` : ""}`)
    .join(" · ");

  return `
    <article class="folha curriculo" lang="${idioma === "en" ? "en" : "pt-BR"}">
      <header>
        <h2>${escapar(basics.name)}</h2>
        ${basics.label ? `<p class="titulo-profissional">${escapar(basics.label)}</p>` : ""}
        <p class="contatos">${contatos(basics).map(escapar).join(" · ")}</p>
      </header>
      ${secaoHtml(rotulos.resumo, basics.summary ? `<p>${escapar(basics.summary)}</p>` : "")}
      ${secaoHtml(rotulos.experiencia, experiencia)}
      ${secaoHtml(rotulos.formacao, formacao)}
      ${secaoHtml(rotulos.certificacoes, certificacoes && `<ul>${certificacoes}</ul>`)}
      ${secaoHtml(rotulos.projetos, projetos && `<ul>${projetos}</ul>`)}
      ${secaoHtml(rotulos.competencias, competencias)}
      ${secaoHtml(rotulos.idiomas, idiomas && `<p>${idiomas}</p>`)}
    </article>`;
}

export function curriculoEmMarkdown(conteudo, idioma = "pt") {
  const rotulos = ROTULOS[idioma] ?? ROTULOS.pt;
  const basics = conteudo.basics ?? {};
  const linhas = [`# ${basics.name}`, ""];

  if (basics.label) linhas.push(`**${basics.label}**`, "");
  linhas.push(contatos(basics).join(" · "), "");
  if (basics.summary) linhas.push(`## ${rotulos.resumo}`, "", basics.summary, "");

  if ((conteudo.work ?? []).length) {
    linhas.push(`## ${rotulos.experiencia}`, "");
    for (const cargo of conteudo.work) {
      linhas.push(`### ${cargo.position} · ${cargo.name} (${periodo(cargo, rotulos)})`, "");
      (cargo.highlights ?? []).forEach((item) => linhas.push(`- ${item}`));
      linhas.push("");
    }
  }

  if ((conteudo.education ?? []).length) {
    linhas.push(`## ${rotulos.formacao}`, "");
    conteudo.education.forEach((curso) => {
      const status = rotulos.status[curso.status] ?? curso.status;
      linhas.push(`- ${curso.area} · ${curso.institution}${status ? ` (${status})` : ""}`);
    });
    linhas.push("");
  }

  if ((conteudo.certificates ?? []).length) {
    linhas.push(`## ${rotulos.certificacoes}`, "");
    conteudo.certificates.forEach((item) =>
      linhas.push(`- ${item.name}${item.issuer ? ` — ${item.issuer}` : ""}`),
    );
    linhas.push("");
  }

  if ((conteudo.projects ?? []).length) {
    linhas.push(`## ${rotulos.projetos}`, "");
    conteudo.projects.forEach((item) =>
      linhas.push(`- **${item.name}**${item.description ? `: ${item.description}` : ""}`),
    );
    linhas.push("");
  }

  if ((conteudo.skills ?? []).length) {
    linhas.push(`## ${rotulos.competencias}`, "");
    conteudo.skills.forEach((grupo) => linhas.push(`- **${grupo.name}:** ${grupo.keywords.join(", ")}`));
    linhas.push("");
  }

  if ((conteudo.languages ?? []).length) {
    linhas.push(`## ${rotulos.idiomas}`, "");
    linhas.push(
      conteudo.languages
        .map((item) => `${item.language}${item.fluency ? ` (${item.fluency})` : ""}`)
        .join(" · "),
      "",
    );
  }

  return `${linhas.join("\n").trim()}\n`;
}

/* =========================================================
   3. Roteiro de entrevista
   ========================================================= */

const ROTULOS_DA_ENTREVISTA = {
  pt: {
    titulo: "Roteiro de entrevista",
    pitch: "Sua apresentação (cerca de 1 minuto)",
    perguntas: "Perguntas prováveis e como responder",
    objetivo: "O que querem saber",
    evidencia: "Prova no seu perfil",
    lacunas: "Como falar das lacunas",
    perguntasParaFazer: "Perguntas para você fazer",
    checklist: "Checklist de preparação",
  },
  en: {
    titulo: "Interview guide",
    pitch: "Your pitch (about 1 minute)",
    perguntas: "Likely questions and how to answer",
    objetivo: "What they want to know",
    evidencia: "Proof in your profile",
    lacunas: "How to address the gaps",
    perguntasParaFazer: "Questions for you to ask",
    checklist: "Preparation checklist",
  },
};

function paragrafos(texto) {
  return String(texto ?? "")
    .split("\n")
    .filter(Boolean)
    .map((linha) => `<p>${escapar(linha)}</p>`)
    .join("");
}

export function entrevistaEmHtml(conteudo, idioma = "pt") {
  const rotulos = ROTULOS_DA_ENTREVISTA[idioma] ?? ROTULOS_DA_ENTREVISTA.pt;
  const vaga = conteudo.vaga ?? {};

  const perguntas = (conteudo.perguntas ?? [])
    .map(
      (item, posicao) => `
        <div class="pergunta-da-entrevista">
          <h4>${posicao + 1}. ${escapar(item.pergunta)}</h4>
          ${item.objetivo ? `<p class="ajuda"><b>${escapar(rotulos.objetivo)}:</b> ${escapar(item.objetivo)}</p>` : ""}
          <div class="roteiro">${paragrafos(item.roteiro)}</div>
          ${item.evidencia ? `<p class="ajuda"><b>${escapar(rotulos.evidencia)}:</b> ${escapar(item.evidencia)}</p>` : ""}
        </div>`,
    )
    .join("");

  const lacunas = (conteudo.lacunas ?? [])
    .map((item) => `<li><b>${escapar(item.lacuna)}:</b> ${escapar(item.como_responder)}</li>`)
    .join("");

  const lista = (itens) =>
    (itens ?? []).length ? `<ul>${itens.map((item) => `<li>${escapar(item)}</li>`).join("")}</ul>` : "";

  return `
    <article class="folha entrevista" lang="${idioma === "en" ? "en" : "pt-BR"}">
      <header>
        <h2>${escapar(rotulos.titulo)}</h2>
        <p class="titulo-profissional">${escapar(vaga.titulo)}${vaga.empresa ? ` · ${escapar(vaga.empresa)}` : ""}</p>
      </header>
      ${secaoHtml(rotulos.pitch, conteudo.pitch ? `<blockquote>${escapar(conteudo.pitch)}</blockquote>` : "")}
      ${secaoHtml(rotulos.perguntas, perguntas)}
      ${secaoHtml(rotulos.lacunas, lacunas && `<ul>${lacunas}</ul>`)}
      ${secaoHtml(rotulos.perguntasParaFazer, lista(conteudo.perguntas_para_fazer))}
      ${secaoHtml(rotulos.checklist, lista(conteudo.checklist))}
    </article>`;
}

export function entrevistaEmMarkdown(conteudo, idioma = "pt") {
  const rotulos = ROTULOS_DA_ENTREVISTA[idioma] ?? ROTULOS_DA_ENTREVISTA.pt;
  const vaga = conteudo.vaga ?? {};
  const linhas = [`# ${rotulos.titulo}: ${vaga.titulo}${vaga.empresa ? ` · ${vaga.empresa}` : ""}`, ""];

  if (conteudo.pitch) linhas.push(`## ${rotulos.pitch}`, "", `> ${conteudo.pitch}`, "");

  if ((conteudo.perguntas ?? []).length) {
    linhas.push(`## ${rotulos.perguntas}`, "");
    conteudo.perguntas.forEach((item, posicao) => {
      linhas.push(`### ${posicao + 1}. ${item.pergunta}`, "");
      if (item.objetivo) linhas.push(`*${rotulos.objetivo}:* ${item.objetivo}`, "");
      linhas.push(...String(item.roteiro).split("\n").map((linha) => `${linha}  `), "");
      if (item.evidencia) linhas.push(`*${rotulos.evidencia}:* ${item.evidencia}`, "");
    });
  }

  if ((conteudo.lacunas ?? []).length) {
    linhas.push(`## ${rotulos.lacunas}`, "");
    conteudo.lacunas.forEach((item) => linhas.push(`- **${item.lacuna}:** ${item.como_responder}`));
    linhas.push("");
  }

  for (const [chave, titulo] of [
    ["perguntas_para_fazer", rotulos.perguntasParaFazer],
    ["checklist", rotulos.checklist],
  ]) {
    if ((conteudo[chave] ?? []).length) {
      linhas.push(`## ${titulo}`, "");
      conteudo[chave].forEach((item) => linhas.push(`- ${item}`));
      linhas.push("");
    }
  }

  return `${linhas.join("\n").trim()}\n`;
}

/* =========================================================
   4. Janela do documento
   ========================================================= */

function nomeDoArquivo(documento) {
  const vaga = documento.conteudo?.vaga ?? {};
  const base = `${documento.tipo}-${vaga.titulo ?? ""}-${vaga.empresa ?? ""}-${documento.idioma}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${base}.md`;
}

function baixar(nome, texto) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([texto], { type: "text/markdown;charset=utf-8" }));
  link.download = nome;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function abrirDocumento(documento) {
  const ehCurriculo = documento.tipo === "curriculo";
  const conteudo = documento.conteudo ?? {};
  const html = ehCurriculo
    ? curriculoEmHtml(conteudo, documento.idioma)
    : entrevistaEmHtml(conteudo, documento.idioma);
  const observacoes = (conteudo.observacoes ?? [])
    .map((item) => `<li>${escapar(item)}</li>`)
    .join("");

  document.querySelector("dialog.janela-do-documento")?.remove();

  const janela = document.createElement("dialog");
  janela.className = "janela-do-documento";
  janela.setAttribute("aria-label", NOMES_DOS_TIPOS[documento.tipo]);
  janela.innerHTML = `
    <div class="barra-da-janela">
      <b>${escapar(descreverDocumento(documento))}</b>
      <div class="acoes">
        <button type="button" class="botao" data-acao="imprimir">Imprimir ou salvar PDF</button>
        <button type="button" class="botao secundario" data-acao="baixar">Baixar .md</button>
        <button type="button" class="botao-texto" data-acao="fechar">Fechar</button>
      </div>
    </div>
    ${observacoes ? `<div class="cartao alerta observacoes-do-documento"><b>Antes de usar</b><ul>${observacoes}</ul></div>` : ""}
    ${html}`;

  janela.addEventListener("click", (evento) => {
    const acao = evento.target.closest("[data-acao]")?.dataset.acao;

    if (acao === "fechar") janela.close();

    if (acao === "baixar") {
      const texto = ehCurriculo
        ? curriculoEmMarkdown(conteudo, documento.idioma)
        : entrevistaEmMarkdown(conteudo, documento.idioma);
      baixar(nomeDoArquivo(documento), texto);
    }

    if (acao === "imprimir") {
      // A impressão mostra só a folha do documento (veja @media print no CSS).
      document.body.classList.add("imprimindo-documento");
      window.addEventListener(
        "afterprint",
        () => document.body.classList.remove("imprimindo-documento"),
        { once: true },
      );
      window.print();
    }
  });

  janela.addEventListener("close", () => janela.remove());
  document.body.appendChild(janela);
  janela.showModal();
  return janela;
}
