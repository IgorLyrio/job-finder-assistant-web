/*
 * Job Finder Assistant (web) — e-mail diário de vagas
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Monta e envia o e-mail com as vagas do dia: link, descrição,
 * compatibilidade, lacunas e os links de busca prontos.
 * O envio usa a API do Resend (variáveis RESEND_CHAVE e EMAIL_REMETENTE).
 */

import { resumirTexto } from "./texto.js";

const NOMES_DAS_FONTES = {
  gupy: "Gupy",
  jobgether: "Jobgether",
  remotive: "Remotive",
  jobicy: "Jobicy",
};

function escapar(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function rotuloDoMetodo(metodo) {
  return metodo === "ia" ? "revisão com IA" : "comparação por palavras-chave";
}

/* ---------- Versão HTML ---------- */

function htmlDaVaga({ vaga, avaliacao }) {
  const fortes =
    avaliacao.cobertura_forte.map((item) => item.requisito).join(", ") || "—";
  const parciais =
    avaliacao.cobertura_parcial.map((item) => item.requisito).join(", ") || "—";
  const lacunas = avaliacao.lacunas.join(", ") || "nenhuma identificada";
  const fonte = NOMES_DAS_FONTES[vaga.fonte] ?? vaga.fonte;

  const detalhes = [
    vaga.empresa || "Empresa não informada",
    vaga.local || vaga.modalidade || "local não informado",
    `via ${fonte}`,
  ].join(" · ");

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

  const itens = links
    .map(
      (link) =>
        `<li><a href="${escapar(link.url)}">${escapar(link.site)}: ${escapar(link.termo)}</a></li>`,
    )
    .join("");

  return `
    <p style="font-size:14px;margin:12px 0 4px"><b>Busque também (links prontos, vagas das últimas 24 h):</b></p>
    <ul style="font-size:14px;margin:0 0 8px;padding-left:20px">${itens}</ul>`;
}

export function montarEmail({ nome, familias, urlDoPainel }) {
  const totalDeVagas = familias.reduce(
    (soma, familia) => soma + familia.selecionadas.length,
    0,
  );
  const saudacao = nome ? `Olá, ${escapar(nome.split(" ")[0])}!` : "Olá!";

  const blocos = familias
    .map(
      (familia) => `
      <h2 style="font-size:19px;margin:26px 0 10px;border-bottom:2px solid #1c1b19;padding-bottom:4px">${escapar(familia.nome)}</h2>
      ${familia.selecionadas.map(htmlDaVaga).join("") || '<p style="font-size:14px;color:#5d5a53">Nenhuma vaga nova acima da pontuação mínima hoje.</p>'}
      ${htmlDosLinks(familia.links)}`,
    )
    .join("");

  const html = `
  <div style="font-family:Segoe UI,Arial,sans-serif;max-width:640px;margin:0 auto;color:#1c1b19">
    <p style="font-size:15px">${saudacao}</p>
    <p style="font-size:15px">Separei <b>${totalDeVagas} vaga(s)</b> para você hoje. A candidatura fica por sua conta: confira cada vaga, veja as lacunas e decida se vale a pena.</p>
    ${blocos}
    <p style="font-size:13px;color:#5d5a53;margin-top:28px">
      Acompanhe suas candidaturas no <a href="${escapar(urlDoPainel)}">painel</a>. Para parar de receber estes e-mails, desative a opção no seu perfil.<br>
      © 2026 Igor Lyrio de Vasconcelos Filho · Job Finder Assistant
    </p>
  </div>`;

  return {
    assunto: `${totalDeVagas} vaga(s) para você hoje — Job Finder Assistant`,
    html,
    texto: montarTexto({ nome, familias, urlDoPainel, totalDeVagas }),
  };
}

/* ---------- Versão em texto puro (para leitores de e-mail sem HTML) ---------- */

function montarTexto({ nome, familias, urlDoPainel, totalDeVagas }) {
  const linhas = [
    `Olá${nome ? `, ${nome.split(" ")[0]}` : ""}!`,
    "",
    `Separei ${totalDeVagas} vaga(s) para você hoje.`,
    "",
  ];

  for (const familia of familias) {
    linhas.push(`== ${familia.nome} ==`, "");

    for (const { vaga, avaliacao } of familia.selecionadas) {
      linhas.push(
        vaga.titulo,
        `${vaga.empresa || "Empresa não informada"} · ${vaga.local || vaga.modalidade || ""}`,
        `Compatibilidade: ${avaliacao.pontuacao}% (${rotuloDoMetodo(avaliacao.metodo)})`,
        `Lacunas: ${avaliacao.lacunas.join(", ") || "nenhuma identificada"}`,
        resumirTexto(vaga.descricao, 400),
        `Link: ${vaga.url}`,
        "",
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

/* ---------- Envio ---------- */

export async function enviarEmail({ chave, remetente, para, assunto, html, texto }) {
  const resposta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${chave}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: remetente,
      to: [para],
      subject: assunto,
      html,
      text: texto,
    }),
  });

  if (!resposta.ok) {
    throw new Error(
      `Falha ao enviar e-mail (${resposta.status}): ${await resposta.text()}`,
    );
  }

  return resposta.json();
}
