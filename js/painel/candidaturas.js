/*
 * Job Finder Assistant (web) — passo 4: candidaturas
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Acompanhamento das vagas em que o candidato se candidatou.
 */

import { avisar, escapar, supabase, traduzirErro } from "../cliente.js";
import { STATUS_DAS_CANDIDATURAS } from "./ajuda.js";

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

function linhaDaCandidatura(candidatura) {
  const link = candidatura.url
    ? `<a href="${escapar(candidatura.url)}" target="_blank" rel="noopener">Abrir vaga</a>`
    : "";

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
      <div class="acoes">
        <button type="submit" class="botao secundario">Salvar</button>
        <button type="button" class="botao-texto perigo" data-acao="apagar">Apagar</button>
      </div>
    </form>`;
}

const FORMULARIO_MANUAL = `
  <details class="cartao">
    <summary><b>+ Registrar uma candidatura feita fora do painel</b></summary>
    <form id="nova-candidatura" class="campos">
      <label>Cargo <input name="titulo" required placeholder="Ex.: Analista de atendimento"></label>
      <label>Empresa <input name="empresa"></label>
      <label>Link da vaga <input name="url" type="url" placeholder="https://"></label>
      <label>Status <select name="status">${opcoesDeStatus("candidatei")}</select></label>
      <button type="submit" class="botao">Registrar</button>
    </form>
  </details>`;

export async function mostrarCandidaturas(contexto, area) {
  area.innerHTML = '<p class="carregando">Carregando candidaturas...</p>';

  let candidaturas;

  try {
    candidaturas = await carregarCandidaturas();
  } catch (erro) {
    area.innerHTML = `<p class="erro">${escapar(traduzirErro(erro))}</p>`;
    return;
  }

  const recarregar = () => mostrarCandidaturas(contexto, area);
  const contagem = STATUS_DAS_CANDIDATURAS.map((status) => {
    const total = candidaturas.filter((item) => item.status === status.valor).length;
    return `<span class="etiqueta">${status.rotulo}: ${total}</span>`;
  }).join(" ");

  area.innerHTML = `
    <div class="contagem-de-status">${contagem}</div>
    ${FORMULARIO_MANUAL}
    <div class="lista-de-candidaturas">
      ${candidaturas.map(linhaDaCandidatura).join("") || '<p class="vazio">Nenhuma candidatura registrada. Salve vagas pela aba Vagas do dia.</p>'}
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
    const dados = Object.fromEntries(new FormData(formulario));

    const { error } = await supabase
      .from("candidaturas")
      .update(dados)
      .eq("id", formulario.dataset.id);

    avisar(
      error ? traduzirErro(error) : "Candidatura atualizada.",
      error ? "erro" : "sucesso",
    );
  });

  // Apagar candidatura
  lista.addEventListener("click", async (evento) => {
    if (!evento.target.matches('[data-acao="apagar"]')) return;

    const formulario = evento.target.closest("form");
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
