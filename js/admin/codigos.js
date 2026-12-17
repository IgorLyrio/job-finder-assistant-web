/*
 * Job Finder Assistant (web) — códigos promocionais (administração)
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Gera códigos para qualquer plano, mostra os recém-criados para copiar
 * e lista todos com a situação de cada um. Desativar um código impede
 * novos resgates; quem já resgatou continua com o plano até o fim do prazo.
 */

import { avisar, escapar, supabase, traduzirErro } from "../cliente.js";

/* ---------- Formatação ---------- */

function formatarData(data) {
  if (!data) return "—";
  return new Date(data).toLocaleDateString("pt-BR");
}

function situacaoDoCodigo(codigo) {
  if (!codigo.ativo) return { texto: "Desativado", classe: "desativado" };
  if (codigo.valido_ate && new Date(codigo.valido_ate) < new Date()) {
    return { texto: "Vencido", classe: "vencido" };
  }
  if (codigo.usos >= codigo.usos_maximos)
    return { texto: "Esgotado", classe: "esgotado" };
  return { texto: "Ativo", classe: "ativo" };
}

// O prazo de resgate vale até o fim do dia escolhido, no horário de Brasília.
function fimDoDia(data) {
  return data ? `${data}T23:59:59-03:00` : null;
}

/* ---------- Formulário de geração ---------- */

function formularioDeGeracao(planos) {
  const opcoes = planos
    .map(
      (plano) =>
        `<option value="${escapar(plano.id)}" ${plano.id === "essencial" ? "selected" : ""}>${escapar(plano.nome)}${plano.disponivel ? "" : " (em breve)"}</option>`,
    )
    .join("");

  return `
    <form class="cartao campos" id="gerar-codigos" novalidate>
      <h2 id="titulo-codigos">Códigos promocionais</h2>
      <p class="ajuda">O código libera o plano escolhido pelo número de dias definido, contado a partir do resgate. Funciona também com os planos que ainda estão "em breve".</p>

      <div class="grade-do-formulario">
        <label>Plano
          <select name="plano">${opcoes}</select>
        </label>
        <label>Dias de plano
          <input type="number" name="dias" min="1" max="3650" value="30" required>
          <span class="ajuda">Quanto tempo o plano vale depois do resgate.</span>
        </label>
        <label>Quantidade de códigos
          <input type="number" name="quantidade" min="1" max="100" value="1" required>
          <span class="ajuda">De 1 a 100 por vez.</span>
        </label>
        <label>Usos por código
          <input type="number" name="usos" min="1" max="10000" value="1" required>
          <span class="ajuda">1 = código individual. Mais de 1 = código de campanha.</span>
        </label>
        <label>Resgatar até (opcional)
          <input type="date" name="prazo">
          <span class="ajuda">Depois desse dia, o código não pode mais ser usado.</span>
        </label>
        <label>Anotação (opcional)
          <input type="text" name="anotacao" maxlength="200" placeholder="Ex.: teste com amigos">
        </label>
      </div>

      <button type="submit" class="botao">Gerar códigos</button>
    </form>
    <div id="codigos-gerados"></div>
    <div class="cartao">
      <h3>Todos os códigos</h3>
      <div id="lista-de-codigos"><p class="carregando">Carregando...</p></div>
    </div>`;
}

function validarFormulario(dados) {
  const dias = Number(dados.get("dias"));
  const quantidade = Number(dados.get("quantidade"));
  const usos = Number(dados.get("usos"));

  if (!Number.isInteger(dias) || dias < 1 || dias > 3650) {
    return "Os dias de plano precisam ficar entre 1 e 3650.";
  }
  if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 100) {
    return "Gere de 1 a 100 códigos por vez.";
  }
  if (!Number.isInteger(usos) || usos < 1 || usos > 10000) {
    return "Cada código pode ser usado de 1 a 10000 vezes.";
  }
  return null;
}

/* ---------- Códigos recém-gerados ---------- */

function mostrarGerados(destino, codigos) {
  const lista = codigos.map((codigo) => codigo.codigo);

  destino.innerHTML = `
    <div class="cartao alerta codigos-gerados">
      <div class="cabecalho-do-cartao">
        <h3>${lista.length === 1 ? "Código gerado" : `${lista.length} códigos gerados`}</h3>
        <button type="button" class="botao secundario" id="copiar-codigos">Copiar ${lista.length === 1 ? "código" : "todos"}</button>
      </div>
      <pre>${lista.map(escapar).join("\n")}</pre>
    </div>`;

  destino.querySelector("#copiar-codigos").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(lista.join("\n"));
      avisar("Copiado.", "sucesso");
    } catch {
      avisar("Não consegui copiar. Selecione os códigos e copie manualmente.", "erro");
    }
  });
}

/* ---------- Lista de códigos ---------- */

async function mostrarLista(destino) {
  const { data, error } = await supabase.rpc("admin_listar_codigos");

  if (error) {
    destino.innerHTML = `<p class="erro">${escapar(traduzirErro(error))}</p>`;
    return;
  }

  if (!data.length) {
    destino.innerHTML = '<p class="ajuda">Nenhum código gerado ainda.</p>';
    return;
  }

  const linhas = data
    .map((codigo) => {
      const situacao = situacaoDoCodigo(codigo);
      const acao = codigo.ativo
        ? `<button type="button" class="botao-texto perigo" data-alterar="${escapar(codigo.id)}" data-ativar="false">Desativar</button>`
        : `<button type="button" class="botao-texto" data-alterar="${escapar(codigo.id)}" data-ativar="true">Reativar</button>`;

      return `
        <tr>
          <td><code>${escapar(codigo.codigo)}</code></td>
          <td>${escapar(codigo.plano_nome)}</td>
          <td>${codigo.dias_de_plano}</td>
          <td>${codigo.usos} / ${codigo.usos_maximos}</td>
          <td>${formatarData(codigo.valido_ate)}</td>
          <td><span class="situacao ${situacao.classe}">${situacao.texto}</span></td>
          <td>${escapar(codigo.observacao ?? "")}</td>
          <td>${formatarData(codigo.criado_em)}</td>
          <td>${acao}</td>
        </tr>`;
    })
    .join("");

  destino.innerHTML = `
    <div class="tabela-rolavel">
      <table class="tabela">
        <thead>
          <tr>
            <th>Código</th><th>Plano</th><th>Dias</th><th>Usos</th>
            <th>Resgatar até</th><th>Situação</th><th>Anotação</th>
            <th>Criado em</th><th><span class="somente-leitor">Ação</span></th>
          </tr>
        </thead>
        <tbody>${linhas}</tbody>
      </table>
    </div>`;
}

/* ---------- Tela ---------- */

export async function mostrarCodigos(area, aoMudar) {
  const { data: planos, error } = await supabase
    .from("planos")
    .select("*")
    .order("ordem");

  if (error) {
    area.innerHTML = `<p class="erro">${escapar(traduzirErro(error))}</p>`;
    return;
  }

  area.innerHTML = formularioDeGeracao(planos);

  const formulario = area.querySelector("#gerar-codigos");
  const gerados = area.querySelector("#codigos-gerados");
  const lista = area.querySelector("#lista-de-codigos");

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const dados = new FormData(formulario);
    const problema = validarFormulario(dados);

    if (problema) {
      avisar(problema, "erro");
      return;
    }

    const botao = formulario.querySelector('button[type="submit"]');
    botao.disabled = true;

    const { data, error: erroAoGerar } = await supabase.rpc("admin_gerar_codigos", {
      plano: dados.get("plano"),
      dias: Number(dados.get("dias")),
      quantidade: Number(dados.get("quantidade")),
      usos_por_codigo: Number(dados.get("usos")),
      resgatar_ate: fimDoDia(dados.get("prazo")),
      anotacao: dados.get("anotacao") || null,
    });

    botao.disabled = false;

    if (erroAoGerar) {
      avisar(traduzirErro(erroAoGerar), "erro");
      return;
    }

    mostrarGerados(gerados, data);
    avisar("Códigos gerados.", "sucesso");
    await mostrarLista(lista);
    await aoMudar();
  });

  lista.addEventListener("click", async (evento) => {
    const botao = evento.target.closest("[data-alterar]");
    if (!botao) return;

    const ativar = botao.dataset.ativar === "true";
    const { error: erroAoAlterar } = await supabase.rpc("admin_alterar_codigo", {
      codigo_id: botao.dataset.alterar,
      ativar,
    });

    if (erroAoAlterar) {
      avisar(traduzirErro(erroAoAlterar), "erro");
      return;
    }

    avisar(ativar ? "Código reativado." : "Código desativado.", "sucesso");
    await mostrarLista(lista);
    await aoMudar();
  });

  await mostrarLista(lista);
}
