/*
 * Job Finder Assistant (web) — passo 2: famílias de vagas
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Até 1, 2 ou 4 famílias, conforme o plano (limite garantido também pelo banco).
 */

import { avisar, escapar, supabase, traduzirErro } from "../cliente.js";
import { CAMPOS_DA_FAMILIA, FONTES_DISPONIVEIS } from "./ajuda.js";
import { lerCampos, montarCampos, validarObrigatorios } from "./formulario.js";

const MAX_TERMOS = 3;

const FAMILIA_NOVA = {
  nome: "",
  termos_de_busca: [],
  palavras_chave: [],
  modalidades: ["remoto"],
  localidade: "",
  nivel: "",
  idiomas_da_vaga: ["pt"],
  prioridade_idioma: null,
  prioridade_modalidade: null,
  fontes: ["gupy", "remotive", "jobicy", "linkedin", "infojobs", "programathor"],
  pontuacao_minima: 40,
  ativa: true,
};

/* ---------- Banco ---------- */

export async function carregarFamilias(usuarioId) {
  const { data, error } = await supabase
    .from("familias")
    .select("*")
    .eq("usuario_id", usuarioId)
    .order("criado_em");

  if (error) {
    throw error;
  }

  return data;
}

async function salvarFamilia(contexto, familia, valores) {
  const dados = {
    ...valores,
    termos_de_busca: valores.termos_de_busca.slice(0, MAX_TERMOS),
    // "Sem preferência" chega vazio; o banco guarda nulo.
    prioridade_idioma: valores.prioridade_idioma || null,
    prioridade_modalidade: valores.prioridade_modalidade || null,
  };

  const consulta = familia.id
    ? supabase.from("familias").update(dados).eq("id", familia.id)
    : supabase.from("familias").insert({ ...dados, usuario_id: contexto.usuario.id });

  const { error } = await consulta;

  if (error) {
    throw error;
  }
}

async function apagarFamilia(familiaId) {
  const { error } = await supabase.from("familias").delete().eq("id", familiaId);

  if (error) {
    throw error;
  }
}

/* ---------- Tela ---------- */

const NOMES_DAS_PRIORIDADES = {
  pt: "vagas em português (Brasil)",
  en: "vagas em inglês",
  remoto: "remoto",
  hibrido: "híbrido",
  presencial: "presencial",
};

function textoDasPrioridades(familia) {
  const prioridades = [familia.prioridade_idioma, familia.prioridade_modalidade]
    .filter(Boolean)
    .map((valor) => NOMES_DAS_PRIORIDADES[valor]);

  return prioridades.length
    ? `<p><b>Prioridade:</b> ${escapar(prioridades.join(", "))}</p>`
    : "";
}

function resumoDaFamilia(familia) {
  const fontes = FONTES_DISPONIVEIS.filter((fonte) =>
    familia.fontes.includes(fonte.valor),
  )
    .map((fonte) => fonte.rotulo.split(" (")[0])
    .join(", ");

  return `
    <p><b>Cargos:</b> ${escapar(familia.termos_de_busca.join(", ") || "—")}</p>
    <p><b>Modalidades:</b> ${escapar(familia.modalidades.join(", ") || "—")} · <b>Pontuação mínima:</b> ${familia.pontuacao_minima}%</p>
    <p><b>Fontes:</b> ${escapar(fontes || "—")}</p>
    ${textoDasPrioridades(familia)}`;
}

function montarEditor(contexto, familia, aoTerminar) {
  const formulario = document.createElement("form");
  formulario.className = "cartao editor-de-familia";
  formulario.noValidate = true;
  formulario.innerHTML = `<h3>${familia.id ? "Editar família" : "Nova família"}</h3>`;

  const grupo = montarCampos(CAMPOS_DA_FAMILIA, familia);
  formulario.appendChild(grupo);

  const acoes = document.createElement("div");
  acoes.className = "acoes";
  acoes.innerHTML = `
    <button type="submit" class="botao">Salvar família</button>
    <button type="button" class="botao secundario" data-acao="cancelar">Cancelar</button>`;
  formulario.appendChild(acoes);

  acoes.querySelector('[data-acao="cancelar"]').addEventListener("click", aoTerminar);

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();

    const valores = lerCampos(grupo, CAMPOS_DA_FAMILIA);
    const faltando = validarObrigatorios(grupo, CAMPOS_DA_FAMILIA, valores);

    if (faltando.length) {
      avisar(`Preencha: ${faltando.join(", ")}.`, "erro");
      return;
    }

    if (valores.termos_de_busca.length > MAX_TERMOS) {
      avisar(
        `Use até ${MAX_TERMOS} cargos. Os primeiros ${MAX_TERMOS} foram mantidos.`,
        "info",
      );
    }

    if (!valores.fontes.length) {
      avisar("Escolha pelo menos uma fonte.", "erro");
      return;
    }

    try {
      await salvarFamilia(contexto, familia, valores);
      avisar("Família salva.", "sucesso");
      aoTerminar();
    } catch (erro) {
      avisar(traduzirErro(erro), "erro");
    }
  });

  return formulario;
}

export async function mostrarFamilias(contexto, area) {
  area.innerHTML = '<p class="carregando">Carregando famílias...</p>';

  let familias;

  try {
    familias = await carregarFamilias(contexto.usuario.id);
  } catch (erro) {
    area.innerHTML = `<p class="erro">${escapar(traduzirErro(erro))}</p>`;
    return;
  }

  const limite = contexto.plano?.max_familias ?? 1;
  const porFamilia = contexto.plano?.envios_por_dia_por_familia ?? 3;
  const recarregar = () => mostrarFamilias(contexto, area);

  // Só as famílias ativas mais antigas, até o máximo do plano, recebem vagas.
  const ativasNoPlano = new Set(
    familias
      .filter((familia) => familia.ativa) // já vêm em ordem de criação
      .slice(0, limite)
      .map((familia) => familia.id),
  );

  area.innerHTML = `
    <div class="cabecalho-da-lista">
      <p>
        <b>${familias.length} de ${limite}</b> ${limite === 1 ? "família cadastrada" : "famílias cadastradas"}.
        Seu plano entrega ${porFamilia * limite} vagas por dia, divididas entre as famílias ativas.
      </p>
      <button type="button" class="botao" id="nova-familia" ${familias.length >= limite ? "disabled" : ""}>+ Nova família</button>
    </div>
    <div class="lista-de-familias"></div>`;

  const lista = area.querySelector(".lista-de-familias");

  if (!familias.length) {
    lista.innerHTML =
      '<p class="vazio">Nenhuma família ainda. Crie a primeira para começar a receber vagas.</p>';
  }

  for (const familia of familias) {
    const cartao = document.createElement("article");
    const foraDoPlano = familia.ativa && !ativasNoPlano.has(familia.id);
    let etiqueta = familia.ativa
      ? '<span class="etiqueta preenchida">Ativa</span>'
      : '<span class="etiqueta pendente">Pausada</span>';

    if (foraDoPlano) {
      etiqueta = '<span class="etiqueta pendente">Fora do plano</span>';
    }

    cartao.className = `cartao familia ${familia.ativa && !foraDoPlano ? "" : "pausada"}`;
    cartao.innerHTML = `
      <div class="cabecalho-do-cartao">
        <h3>${escapar(familia.nome)}</h3>
        ${etiqueta}
      </div>
      ${
        foraDoPlano
          ? '<p class="aviso-do-plano">Seu plano atual não entrega vagas nesta família. Pause ou apague outra família, ou mude de plano.</p>'
          : ""
      }
      ${resumoDaFamilia(familia)}
      <div class="acoes">
        <button type="button" class="botao secundario" data-acao="editar">Editar</button>
        <button type="button" class="botao-texto perigo" data-acao="apagar">Apagar</button>
      </div>`;

    cartao.querySelector('[data-acao="editar"]').addEventListener("click", () => {
      cartao.replaceWith(montarEditor(contexto, familia, recarregar));
    });

    cartao.querySelector('[data-acao="apagar"]').addEventListener("click", async () => {
      const confirmado = window.confirm(
        `Apagar a família "${familia.nome}"? As vagas entregues nela também saem do painel.`,
      );

      if (!confirmado) return;

      try {
        await apagarFamilia(familia.id);
        avisar("Família apagada.", "sucesso");
        recarregar();
      } catch (erro) {
        avisar(traduzirErro(erro), "erro");
      }
    });

    lista.appendChild(cartao);
  }

  area.querySelector("#nova-familia").addEventListener("click", () => {
    lista.prepend(montarEditor(contexto, structuredClone(FAMILIA_NOVA), recarregar));
    area.querySelector("#nova-familia").disabled = true;
  });
}
