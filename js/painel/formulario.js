/*
 * Job Finder Assistant (web) — montador de formulários
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Monta os campos a partir das listas de ajuda.js e lê os valores de volta.
 * Cada campo mostra o rótulo, a explicação de como preencher e um exemplo.
 *
 * Sumário
 *   1. Valores com chave composta ("contato.email")
 *   2. Montagem dos campos
 *   3. Repetidores (listas de itens)
 *   4. Leitura dos valores
 */

import { escapar } from "../cliente.js";

let contadorDeIds = 0;

function novoId() {
  contadorDeIds += 1;
  return `campo-${contadorDeIds}`;
}

/* =========================================================
   1. Valores com chave composta
   ========================================================= */

// Lê objeto["contato"]["email"] a partir da chave "contato.email".
export function obterValor(objeto, chave) {
  return chave
    .split(".")
    .reduce((atual, parte) => (atual == null ? undefined : atual[parte]), objeto);
}

// Grava objeto["contato"]["email"] a partir da chave "contato.email".
export function definirValor(objeto, chave, valor) {
  const partes = chave.split(".");
  const ultima = partes.pop();
  let atual = objeto;

  for (const parte of partes) {
    atual[parte] ??= {};
    atual = atual[parte];
  }

  atual[ultima] = valor;
  return objeto;
}

/* =========================================================
   2. Montagem dos campos
   ========================================================= */

function montarAjuda(campo) {
  const partes = [];

  if (campo.ajuda) {
    partes.push(`<span>${escapar(campo.ajuda)}</span>`);
  }

  if (campo.exemplo) {
    const exemplo = escapar(campo.exemplo).replace(/\n/g, " · ");
    partes.push(`<span class="exemplo">Exemplo: ${exemplo}</span>`);
  }

  return partes.length ? `<p class="ajuda">${partes.join(" ")}</p>` : "";
}

function montarEntrada(campo, valor, id) {
  const obrigatorio = campo.obrigatorio ? "required" : "";

  switch (campo.tipo) {
    case "area":
      return `<textarea id="${id}" rows="3" ${obrigatorio}>${escapar(valor ?? "")}</textarea>`;

    case "lista": {
      const texto = Array.isArray(valor) ? valor.join("\n") : (valor ?? "");
      return `<textarea id="${id}" rows="3" ${obrigatorio}>${escapar(texto)}</textarea>`;
    }

    case "selecao": {
      const opcoes = campo.opcoes
        .map((opcao) => {
          const selecionada = opcao.valor === valor ? "selected" : "";
          const valorDaOpcao = escapar(opcao.valor);
          return `<option value="${valorDaOpcao}" ${selecionada}>${escapar(opcao.rotulo)}</option>`;
        })
        .join("");
      const vazio = escapar(campo.vazio ?? "Selecione");
      return `<select id="${id}"><option value="">${vazio}</option>${opcoes}</select>`;
    }

    case "caixas": {
      const marcados = new Set(valor ?? []);
      const caixas = campo.opcoes
        .map(
          (opcao) => `
          <label class="caixa">
            <input type="checkbox" value="${escapar(opcao.valor)}" ${marcados.has(opcao.valor) ? "checked" : ""}>
            ${escapar(opcao.rotulo)}
          </label>`,
        )
        .join("");
      return `<div class="grupo-de-caixas" id="${id}">${caixas}</div>`;
    }

    case "marcador":
      return `<label class="caixa"><input type="checkbox" id="${id}" ${valor ? "checked" : ""}> Sim</label>`;

    case "faixa":
      return `
        <div class="faixa">
          <input type="range" id="${id}" min="0" max="100" step="5" value="${Number(valor ?? 40)}">
          <output>${Number(valor ?? 40)}%</output>
        </div>`;

    case "mes":
      return `<input type="month" id="${id}" value="${escapar(valor ?? "")}">`;

    default: {
      const tipos = { email: "email", url: "url" };
      const tipo = tipos[campo.tipo] ?? "text";
      return `<input type="${tipo}" id="${id}" value="${escapar(valor ?? "")}" ${obrigatorio}>`;
    }
  }
}

export function montarCampo(campo, valor) {
  const elemento = document.createElement("div");
  elemento.className = `campo campo-${campo.tipo}`;
  elemento.dataset.campo = campo.chave;
  elemento.dataset.tipo = campo.tipo;

  if (campo.tipo === "repetidor") {
    elemento.appendChild(montarRepetidor(campo, valor ?? []));
    return elemento;
  }

  const id = novoId();
  const marcaObrigatorio = campo.obrigatorio
    ? ' <span class="obrigatorio" title="Obrigatório">*</span>'
    : "";

  elemento.innerHTML = `
    <label for="${id}">${escapar(campo.rotulo)}${marcaObrigatorio}</label>
    ${montarAjuda(campo)}
    ${montarEntrada(campo, valor, id)}`;

  // Atualiza o número ao lado da faixa enquanto o usuário arrasta.
  if (campo.tipo === "faixa") {
    const faixa = elemento.querySelector("input");
    faixa.addEventListener("input", () => {
      elemento.querySelector("output").textContent = `${faixa.value}%`;
    });
  }

  return elemento;
}

// Monta um grupo de campos. Os valores podem usar chaves compostas.
export function montarCampos(campos, valores = {}) {
  const grupo = document.createElement("div");
  grupo.className = "campos";

  for (const campo of campos) {
    grupo.appendChild(montarCampo(campo, obterValor(valores, campo.chave)));
  }

  return grupo;
}

/* =========================================================
   3. Repetidores (listas de itens, como experiências)
   ========================================================= */

function montarItem(campo, valores, lista) {
  const item = document.createElement("fieldset");
  item.className = "item-repetidor";

  const legenda = document.createElement("legend");
  item.appendChild(legenda);

  item.appendChild(montarCampos(campo.campos, valores));

  const remover = document.createElement("button");
  remover.type = "button";
  remover.className = "botao-texto perigo";
  remover.textContent = `Remover ${campo.rotuloDoItem.toLowerCase()}`;
  remover.addEventListener("click", () => {
    item.remove();
    numerarItens(lista, campo);
  });
  item.appendChild(remover);

  return item;
}

function numerarItens(lista, campo) {
  [...lista.children].forEach((item, posicao) => {
    item.querySelector(":scope > legend").textContent =
      `${campo.rotuloDoItem} ${posicao + 1}`;
  });
}

function montarRepetidor(campo, itens) {
  const repetidor = document.createElement("div");
  repetidor.className = "repetidor";
  repetidor.innerHTML = `<p class="rotulo-repetidor">${escapar(campo.rotulo)}</p>${montarAjuda(campo)}`;

  const lista = document.createElement("div");
  lista.className = "itens";
  repetidor.appendChild(lista);

  for (const valores of itens) {
    lista.appendChild(montarItem(campo, valores, lista));
  }

  numerarItens(lista, campo);

  const adicionar = document.createElement("button");
  adicionar.type = "button";
  adicionar.className = "botao secundario";
  adicionar.textContent = `+ Adicionar ${campo.rotuloDoItem.toLowerCase()}`;
  adicionar.addEventListener("click", () => {
    const item = montarItem(campo, {}, lista);
    lista.appendChild(item);
    numerarItens(lista, campo);
    item.querySelector("input, textarea, select")?.focus();
  });
  repetidor.appendChild(adicionar);

  return repetidor;
}

/* =========================================================
   4. Leitura dos valores
   ========================================================= */

function lerCampo(elemento, campo) {
  switch (campo.tipo) {
    case "repetidor": {
      const lista = elemento.querySelector(":scope > .repetidor > .itens");
      return [...lista.children].map((item) =>
        lerCampos(item.querySelector(":scope > .campos"), campo.campos),
      );
    }

    case "lista":
      return elemento
        .querySelector("textarea")
        .value.split("\n")
        .map((linha) => linha.trim())
        .filter(Boolean);

    case "caixas":
      return [...elemento.querySelectorAll("input:checked")].map((caixa) => caixa.value);

    case "marcador":
      return elemento.querySelector("input").checked;

    case "faixa":
      return Number(elemento.querySelector("input").value);

    default:
      return elemento.querySelector("input, textarea, select").value.trim();
  }
}

// Lê um grupo de campos e devolve um objeto (chaves compostas viram objetos aninhados).
export function lerCampos(grupo, campos) {
  const resultado = {};

  for (const campo of campos) {
    const elemento = grupo.querySelector(`:scope > .campo[data-campo="${campo.chave}"]`);

    if (elemento) {
      definirValor(resultado, campo.chave, lerCampo(elemento, campo));
    }
  }

  return resultado;
}

// Confere os campos obrigatórios e destaca os que faltam.
export function validarObrigatorios(grupo, campos, valores) {
  const faltando = [];

  for (const campo of campos.filter((item) => item.obrigatorio)) {
    const valor = obterValor(valores, campo.chave);
    const vazio = Array.isArray(valor) ? valor.length === 0 : !String(valor ?? "").trim();
    const elemento = grupo.querySelector(`:scope > .campo[data-campo="${campo.chave}"]`);

    elemento?.classList.toggle("com-erro", vazio);

    if (vazio) {
      faltando.push(campo.rotulo);
    }
  }

  return faltando;
}
