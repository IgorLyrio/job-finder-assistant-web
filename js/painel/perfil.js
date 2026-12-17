/*
 * Job Finder Assistant (web) — passo 1: perfil verdadeiro
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Uma seção para cada parte do profile_truth.md. Cada seção é salva
 * separadamente, e o candidato pode baixar o profile_truth.md gerado.
 */

import { avisar, escapar, supabase, traduzirErro } from "../cliente.js";
import { gerarProfileTruth } from "../../supabase/functions/_compartilhado/perfil-markdown.js";
import { SECOES_DO_PERFIL } from "./ajuda.js";
import {
  lerCampos,
  montarCampos,
  obterValor,
  validarObrigatorios,
} from "./formulario.js";

/* ---------- Regras de completude ---------- */

// Mínimo para liberar a busca de vagas.
export function perfilEstaCompleto(perfil) {
  const temExperienciaOuFormacao =
    (perfil.experiencias ?? []).length > 0 || (perfil.formacao ?? []).length > 0;

  return Boolean(
    perfil.nome?.trim() &&
    perfil.contato?.email?.trim() &&
    (perfil.direcao_de_carreira ?? []).length > 0 &&
    (perfil.modalidades ?? []).length > 0 &&
    temExperienciaOuFormacao,
  );
}

// Uma seção conta como preenchida se algum dos seus campos tiver valor.
function secaoPreenchida(secao, perfil) {
  return secao.campos.some((campo) => {
    const valor = obterValor(perfil, campo.chave);
    return Array.isArray(valor) ? valor.length > 0 : Boolean(valor) && valor !== "";
  });
}

/* ---------- Salvamento ---------- */

// Só envia ao banco as colunas tocadas pela seção (primeira parte de cada chave).
function colunasDaSecao(secao, perfilAtualizado) {
  const colunas = new Set(secao.campos.map((campo) => campo.chave.split(".")[0]));
  return Object.fromEntries(
    [...colunas].map((coluna) => [coluna, perfilAtualizado[coluna]]),
  );
}

async function salvarSecao(contexto, secao, grupo, botao) {
  const valores = lerCampos(grupo, secao.campos);
  const faltando = validarObrigatorios(grupo, secao.campos, valores);

  if (faltando.length) {
    avisar(`Preencha: ${faltando.join(", ")}.`, "erro");
    return;
  }

  // Junta os valores novos ao perfil atual (inclusive objetos como "contato").
  const perfilAtualizado = structuredClone(contexto.perfil);

  for (const [coluna, valor] of Object.entries(valores)) {
    const atual = perfilAtualizado[coluna];
    const ehObjeto = valor && typeof valor === "object" && !Array.isArray(valor);
    perfilAtualizado[coluna] = ehObjeto ? { ...atual, ...valor } : valor;
  }

  const alteracoes = colunasDaSecao(secao, perfilAtualizado);

  // "Prefiro não informar" chega vazio; o banco guarda nulo.
  if (alteracoes.pcd === "") alteracoes.pcd = null;
  alteracoes.perfil_completo = perfilEstaCompleto(perfilAtualizado);

  botao.disabled = true;
  botao.textContent = "Salvando...";

  const { error } = await supabase
    .from("perfis")
    .update(alteracoes)
    .eq("id", contexto.usuario.id);

  botao.disabled = false;
  botao.textContent = "Salvar seção";

  if (error) {
    avisar(traduzirErro(error), "erro");
    return;
  }

  contexto.atualizarPerfil({
    ...perfilAtualizado,
    perfil_completo: alteracoes.perfil_completo,
  });
  avisar(`Seção "${secao.titulo}" salva.`, "sucesso");
}

/* ---------- Download do profile_truth.md ---------- */

function baixarProfileTruth(perfil) {
  const conteudo = gerarProfileTruth(perfil);
  const arquivo = new Blob([conteudo], { type: "text/markdown;charset=utf-8" });
  const link = document.createElement("a");

  link.href = URL.createObjectURL(arquivo);
  link.download = "profile_truth.md";
  link.click();
  URL.revokeObjectURL(link.href);
}

/* ---------- Tela ---------- */

function montarResumo(perfil) {
  const total = SECOES_DO_PERFIL.length;
  const preenchidas = SECOES_DO_PERFIL.filter((secao) =>
    secaoPreenchida(secao, perfil),
  ).length;
  const completo = perfilEstaCompleto(perfil);

  return `
    <div class="cartao resumo-do-perfil">
      <div>
        <strong>${preenchidas} de ${total} seções preenchidas</strong>
        <progress class="barra" max="${total}" value="${preenchidas}"></progress>
        <p class="ajuda">${
          completo
            ? "Perfil pronto para a busca de vagas. Quanto mais completo, melhor a revisão de cobertura."
            : "Para liberar a busca, preencha: nome, e-mail, direção de carreira, modalidades e pelo menos uma experiência ou formação."
        }</p>
      </div>
      <button type="button" class="botao secundario" id="baixar-profile-truth">Baixar profile_truth.md</button>
    </div>`;
}

export function mostrarPerfil(contexto, area) {
  const { perfil } = contexto;

  area.innerHTML = montarResumo(perfil);
  area
    .querySelector("#baixar-profile-truth")
    .addEventListener("click", () => baixarProfileTruth(contexto.perfil));

  SECOES_DO_PERFIL.forEach((secao, posicao) => {
    const bloco = document.createElement("details");
    bloco.className = "secao-do-perfil";
    bloco.open = posicao === 0 && !secaoPreenchida(secao, perfil);

    const situacao = secaoPreenchida(secao, perfil) ? "preenchida" : "pendente";
    bloco.innerHTML = `
      <summary>
        <span class="numero-da-secao">${posicao + 1}</span>
        <span class="titulo-da-secao">${escapar(secao.titulo)}</span>
        <span class="etiqueta ${situacao}">${situacao === "preenchida" ? "Preenchida" : "Pendente"}</span>
      </summary>
      <p class="descricao-da-secao">${escapar(secao.descricao)}</p>`;

    const formulario = document.createElement("form");
    formulario.noValidate = true;

    const grupo = montarCampos(secao.campos, perfil);
    formulario.appendChild(grupo);

    const botao = document.createElement("button");
    botao.type = "submit";
    botao.className = "botao";
    botao.textContent = "Salvar seção";
    formulario.appendChild(botao);

    formulario.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      await salvarSecao(contexto, secao, grupo, botao);

      const etiqueta = bloco.querySelector(".etiqueta");
      const preenchida = secaoPreenchida(secao, contexto.perfil);
      etiqueta.className = `etiqueta ${preenchida ? "preenchida" : "pendente"}`;
      etiqueta.textContent = preenchida ? "Preenchida" : "Pendente";
    });

    bloco.appendChild(formulario);
    area.appendChild(bloco);
  });
}
