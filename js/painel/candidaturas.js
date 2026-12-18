/*
 * Job Finder Assistant (web) — passo 4: candidaturas
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Acompanhamento das vagas em que o candidato se candidatou e preparação
 * de cada uma: currículo adaptado à vaga e roteiro de entrevista.
 */

import { avisar, escapar, supabase, traduzirErro } from "../cliente.js";
import { STATUS_DAS_CANDIDATURAS } from "./ajuda.js";
import {
  abrirDocumento,
  apagarDocumento,
  carregarDocumentos,
  descreverDocumento,
  documentosRestantesHoje,
  gerarDocumento,
} from "./documentos.js";

async function carregarCandidaturas() {
  const { data, error } = await supabase
    .from("candidaturas")
    .select("*")
    .order("atualizado_em", { ascending: false });

  if (error) throw error;
  return data;
}

function opcoesDeStatus(atual) {
  return STATUS_DAS_CANDIDATURAS.map(
    (status) =>
      `<option value="${status.valor}" ${status.valor === atual ? "selected" : ""}>${status.rotulo}</option>`,
  ).join("");
}

function listaDeDocumentos(documentos) {
  if (!documentos.length) {
    return '<p class="vazio">Nenhum documento gerado para esta vaga ainda.</p>';
  }

  return `<ul class="documentos">${documentos
    .map(
      (documento) => `
        <li data-documento="${documento.id}">
          <span>${escapar(descreverDocumento(documento))}</span>
          <button type="button" class="botao-texto" data-acao="abrir-documento">Abrir</button>
          <button type="button" class="botao-texto perigo" data-acao="apagar-documento">Apagar</button>
        </li>`,
    )
    .join("")}</ul>`;
}

function blocoDePreparacao(candidatura, documentos) {
  return `
    <details class="preparacao" ${documentos.length ? "open" : ""}>
      <summary><b>Preparação:</b> currículo para esta vaga e roteiro de entrevista</summary>
      <div class="acoes">
        <label class="idioma-do-documento">Idioma
          <select name="idioma_do_documento" aria-label="Idioma do documento">
            <option value="pt">Português</option>
            <option value="en">Inglês</option>
          </select>
        </label>
        <button type="button" class="botao secundario" data-acao="gerar" data-tipo="curriculo">Gerar currículo para esta vaga</button>
        <button type="button" class="botao secundario" data-acao="gerar" data-tipo="entrevista">Gerar roteiro de entrevista</button>
      </div>
      ${listaDeDocumentos(documentos)}
    </details>`;
}

function linhaDaCandidatura(candidatura, documentos) {
  const link = candidatura.url
    ? `<a href="${escapar(candidatura.url)}" target="_blank" rel="noopener">Abrir vaga</a>`
    : "";

  // Vagas registradas fora do painel não têm a descrição coletada.
  const campoDescricao = candidatura.entrega_id
    ? ""
    : `
      <label>Descrição da vaga
        <textarea name="descricao" rows="3" placeholder="Cole aqui o texto do anúncio. O currículo e o roteiro de entrevista usam esta descrição.">${escapar(candidatura.descricao ?? "")}</textarea>
      </label>`;

  return `
    <form class="cartao candidatura" data-id="${candidatura.id}">
      <div class="cabecalho-do-cartao">
        <div>
          <h4>${escapar(candidatura.titulo)}</h4>
          <p class="detalhes">${escapar(candidatura.empresa || "Empresa não informada")} ${link ? `· ${link}` : ""}</p>
        </div>
        <select name="status" aria-label="Status">${opcoesDeStatus(candidatura.status)}</select>
      </div>
      <label>Próximo passo
        <input name="proximo_passo" value="${escapar(candidatura.proximo_passo ?? "")}" placeholder="Ex.: teste on-line até sexta">
      </label>
      <label>Observações
        <textarea name="observacoes" rows="2" placeholder="Lacunas a estudar, contatos, impressões da entrevista...">${escapar(candidatura.observacoes ?? "")}</textarea>
      </label>
      ${campoDescricao}
      <div class="acoes">
        <button type="submit" class="botao secundario">Salvar</button>
        <button type="button" class="botao-texto perigo" data-acao="apagar">Apagar</button>
      </div>
      ${blocoDePreparacao(candidatura, documentos)}
    </form>`;
}

const FORMULARIO_MANUAL = `
  <details class="cartao">
    <summary><b>+ Registrar uma candidatura feita fora do painel</b></summary>
    <form id="nova-candidatura" class="campos">
      <label>Cargo <input name="titulo" required placeholder="Ex.: Analista de atendimento"></label>
      <label>Empresa <input name="empresa"></label>
      <label>Link da vaga <input name="url" type="url" placeholder="https://"></label>
      <label>Descrição da vaga
        <textarea name="descricao" rows="3" placeholder="Cole o texto do anúncio (usado no currículo e no roteiro de entrevista)"></textarea>
      </label>
      <label>Status <select name="status">${opcoesDeStatus("candidatei")}</select></label>
      <button type="submit" class="botao">Registrar</button>
    </form>
  </details>`;

export async function mostrarCandidaturas(contexto, area) {
  area.innerHTML = '<p class="carregando">Carregando candidaturas...</p>';

  let candidaturas;
  let documentos;
  let restantes;

  try {
    // Se os documentos não carregarem, o acompanhamento continua funcionando.
    [candidaturas, documentos, restantes] = await Promise.all([
      carregarCandidaturas(),
      carregarDocumentos().catch(() => []),
      documentosRestantesHoje(),
    ]);
  } catch (erro) {
    area.innerHTML = `<p class="erro">${escapar(traduzirErro(erro))}</p>`;
    return;
  }

  const recarregar = () => mostrarCandidaturas(contexto, area);
  const contagem = STATUS_DAS_CANDIDATURAS.map((status) => {
    const total = candidaturas.filter((item) => item.status === status.valor).length;
    return `<span class="etiqueta">${status.rotulo}: ${total}</span>`;
  }).join(" ");

  const documentosDa = (candidatura) =>
    documentos.filter((documento) => documento.candidatura_id === candidatura.id);
  const saldo =
    restantes === null || restantes === undefined
      ? ""
      : `<p class="ajuda saldo-de-documentos">Documentos que você ainda pode gerar hoje: <b>${restantes}</b>.</p>`;

  area.innerHTML = `
    <div class="contagem-de-status">${contagem}</div>
    ${saldo}
    ${FORMULARIO_MANUAL}
    <div class="lista-de-candidaturas">
      ${candidaturas.map((candidatura) => linhaDaCandidatura(candidatura, documentosDa(candidatura))).join("") || '<p class="vazio">Nenhuma candidatura registrada. Salve vagas pela aba Vagas do dia.</p>'}
    </div>`;

  // Nova candidatura manual
  area.querySelector("#nova-candidatura").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const dados = Object.fromEntries(new FormData(evento.target));

    const { error } = await supabase
      .from("candidaturas")
      .insert({ ...dados, usuario_id: contexto.usuario.id });

    if (error) {
      avisar(traduzirErro(error), "erro");
      return;
    }

    avisar("Candidatura registrada.", "sucesso");
    recarregar();
  });

  const lista = area.querySelector(".lista-de-candidaturas");

  // Salvar alterações de uma candidatura
  lista.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const formulario = evento.target;
    const { idioma_do_documento: _idioma, ...dados } = Object.fromEntries(
      new FormData(formulario),
    );

    const { error } = await supabase
      .from("candidaturas")
      .update(dados)
      .eq("id", formulario.dataset.id);

    avisar(
      error ? traduzirErro(error) : "Candidatura atualizada.",
      error ? "erro" : "sucesso",
    );
  });

  // Preparação: gerar, abrir e apagar documentos
  lista.addEventListener("click", async (evento) => {
    const botao = evento.target.closest("[data-acao]");
    if (!botao) return;

    const formulario = botao.closest("form");
    const acao = botao.dataset.acao;

    if (acao === "gerar") {
      const idioma = formulario.querySelector('[name="idioma_do_documento"]').value;
      const textoOriginal = botao.textContent;
      botao.disabled = true;
      botao.textContent = "Gerando... (pode levar 1 minuto)";

      try {
        // Guarda antes a descrição colada, para o servidor usá-la.
        const descricao = formulario.querySelector('[name="descricao"]');
        if (descricao) {
          const { error } = await supabase
            .from("candidaturas")
            .update({ descricao: descricao.value })
            .eq("id", formulario.dataset.id);
          if (error) throw error;
        }

        const documento = await gerarDocumento(formulario.dataset.id, botao.dataset.tipo, idioma);
        avisar("Documento gerado. Revise cada linha antes de usar.", "sucesso");
        await recarregar();
        abrirDocumento(documento);
      } catch (erro) {
        avisar(traduzirErro(erro), "erro");
        botao.disabled = false;
        botao.textContent = textoOriginal;
      }
      return;
    }

    if (acao === "abrir-documento" || acao === "apagar-documento") {
      const id = botao.closest("[data-documento]").dataset.documento;
      const documento = documentos.find((item) => item.id === id);

      if (acao === "abrir-documento") {
        abrirDocumento(documento);
        return;
      }

      try {
        await apagarDocumento(id);
        botao.closest("li").remove();
        avisar("Documento apagado.", "sucesso");
      } catch (erro) {
        avisar(traduzirErro(erro), "erro");
      }
      return;
    }

    if (acao !== "apagar") return;

    // Apagar candidatura
    if (!window.confirm("Apagar esta candidatura do acompanhamento?")) return;

    const { error } = await supabase
      .from("candidaturas")
      .delete()
      .eq("id", formulario.dataset.id);

    if (error) {
      avisar(traduzirErro(error), "erro");
      return;
    }

    formulario.remove();
    avisar("Candidatura apagada.", "sucesso");
  });
}
