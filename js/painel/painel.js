/*
 * Job Finder Assistant (web) — controlador do painel
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Confere o login, carrega o perfil e o plano, monta o menu de passos
 * e mostra, no topo de cada passo, a pergunta-guia e as instruções.
 */

import {
  avisar,
  configuracaoPendente,
  escapar,
  exigirLogin,
  supabase,
  traduzirErro,
} from "../cliente.js";
import { PASSOS } from "./ajuda.js";
import { mostrarCandidaturas } from "./candidaturas.js";
import { mostrarFamilias } from "./familias.js";
import { mostrarPerfil } from "./perfil.js";
import { mostrarPlanos, validadeDoPlano } from "./planos.js";
import { mostrarVagas } from "./vagas.js";

const TELAS = {
  perfil: mostrarPerfil,
  familias: mostrarFamilias,
  vagas: mostrarVagas,
  candidaturas: mostrarCandidaturas,
  planos: mostrarPlanos,
  conta: mostrarConta,
};

const TELAS_EXTRAS = [
  {
    id: "planos",
    titulo: "Planos",
    instrucoes: ["Escolha quantas vagas por dia você quer receber em cada família."],
  },
  {
    id: "conta",
    titulo: "Minha conta",
    instrucoes: [
      "Troque a senha ou saia da conta.",
      "Se quiser, exclua a conta: todos os seus dados são apagados de uma vez.",
    ],
  },
];

const contexto = {
  usuario: null,
  perfil: null,
  plano: null,
  administrador: false,
  atualizarPerfil(perfilNovo) {
    contexto.perfil = perfilNovo;
    atualizarMenu();
  },
  // Busca o perfil e o plano de novo (ex.: depois de usar um código promocional).
  async recarregarPerfil() {
    if (await carregarPerfil()) atualizarMenu();
  },
};

/* ---------- Carregamento inicial ---------- */

async function carregarContexto() {
  const sessao = await exigirLogin();
  if (!sessao) return false;

  contexto.usuario = sessao.user;

  if (!(await carregarPerfil())) return false;

  // Só mostra o atalho da administração; as permissões ficam no banco.
  const { data: administrador } = await supabase.rpc("sou_administrador");
  contexto.administrador = administrador === true;

  return true;
}

async function carregarPerfil() {
  const { data: perfil, error } = await supabase
    .from("perfis")
    .select("*, plano:planos(*)")
    .eq("id", contexto.usuario.id)
    .single();

  if (error) {
    avisar(traduzirErro(error), "erro");
    return false;
  }

  const { plano, ...dadosDoPerfil } = perfil;
  contexto.perfil = dadosDoPerfil;
  contexto.plano = plano;

  return true;
}

/* ---------- Menu e navegação ---------- */

function passoLiberado(id) {
  if (id === "vagas") return contexto.perfil.perfil_completo;
  return true;
}

function atualizarMenu() {
  const menu = document.getElementById("menu-de-passos");
  const atual = telaAtual();

  const itens = [...PASSOS, ...TELAS_EXTRAS].map((passo, posicao) => {
    const numero =
      posicao < PASSOS.length ? `<span class="numero">${posicao + 1}</span>` : "";
    const bloqueado = passoLiberado(passo.id)
      ? ""
      : ' <span class="cadeado" title="Complete o perfil primeiro">🔒</span>';

    return `
      <li>
        <a href="#${passo.id}" class="${passo.id === atual ? "ativo" : ""}">${numero}${escapar(passo.titulo)}${bloqueado}</a>
      </li>`;
  });

  if (contexto.administrador) {
    itens.push('<li><a href="admin.html" class="atalho-admin">Administração</a></li>');
  }

  menu.innerHTML = itens.join("");
  document.getElementById("nome-do-usuario").textContent =
    contexto.perfil.nome || contexto.usuario.email;
}

function telaAtual() {
  const id = window.location.hash.replace("#", "");
  return TELAS[id] ? id : "perfil";
}

function montarCabecalhoDoPasso(id) {
  const passo = [...PASSOS, ...TELAS_EXTRAS].find((item) => item.id === id);
  const numero = PASSOS.indexOf(passo);
  const instrucoes = passo.instrucoes
    .map((texto) => `<li>${escapar(texto)}</li>`)
    .join("");

  return `
    <header class="cabecalho-do-passo">
      ${numero >= 0 ? `<p class="sobretitulo">Passo ${numero + 1} de ${PASSOS.length}</p>` : ""}
      <h1>${escapar(passo.titulo)}</h1>
      ${passo.pergunta ? `<blockquote class="pergunta-guia">“${escapar(passo.pergunta)}”</blockquote>` : ""}
      <details class="instrucoes" ${numero >= 0 ? "open" : ""}>
        <summary>Como funciona este passo</summary>
        <ul>${instrucoes}</ul>
      </details>
    </header>`;
}

async function mostrarTela() {
  const id = telaAtual();
  const conteudo = document.getElementById("conteudo");

  atualizarMenu();
  conteudo.innerHTML = `${montarCabecalhoDoPasso(id)}<div id="area-do-passo"></div>`;

  await TELAS[id](contexto, document.getElementById("area-do-passo"));
  conteudo.focus();
}

/* ---------- Tela "Minha conta" ---------- */

function mostrarConta(contextoDaTela, area) {
  const validade = validadeDoPlano(contextoDaTela.perfil);

  area.innerHTML = `
    <div class="cartao">
      <p><b>E-mail de acesso:</b> ${escapar(contextoDaTela.usuario.email)}</p>
      <p><b>Plano:</b> ${escapar(contextoDaTela.plano?.nome ?? "Gratuito")}</p>
      ${validade ? `<p class="ajuda">${escapar(validade)}</p>` : ""}
    </div>
    <form class="cartao campos" id="trocar-senha" novalidate>
      <h3>Trocar senha</h3>
      <label>Nova senha
        <input type="password" name="senha" autocomplete="new-password" minlength="8" required>
      </label>
      <p class="ajuda">Pelo menos 8 caracteres, com letras e números.</p>
      <button type="submit" class="botao">Salvar nova senha</button>
    </form>
    <button type="button" class="botao secundario" id="sair">Sair da conta</button>
    ${formularioDeExclusao()}`;

  area.querySelector("#trocar-senha").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const senha = new FormData(evento.target).get("senha");

    if (!/[a-zA-Z]/.test(senha) || !/\d/.test(senha) || senha.length < 8) {
      avisar(
        "A senha precisa ter pelo menos 8 caracteres, com letras e números.",
        "erro",
      );
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: senha });
    avisar(error ? traduzirErro(error) : "Senha alterada.", error ? "erro" : "sucesso");
    evento.target.reset();
  });

  area.querySelector("#sair").addEventListener("click", async () => {
    await supabase.auth.signOut();
    window.location.href = "entrar.html";
  });

  ligarExclusao(area);
}

/* ---------- Exclusão da conta ---------- */

function formularioDeExclusao() {
  return `
    <form class="cartao campos zona-de-perigo" id="excluir-conta" novalidate>
      <h3>Excluir minha conta</h3>
      <p>Apaga de uma vez a sua conta, o perfil, as famílias, as vagas recebidas e o acompanhamento das candidaturas. <b>Não dá para desfazer.</b></p>
      <p class="ajuda">Se quiser guardar o perfil, baixe antes o profile_truth.md no passo 1.</p>
      <label>Para confirmar, digite <b>EXCLUIR</b>
        <input type="text" name="confirmacao" autocomplete="off" spellcheck="false">
      </label>
      <button type="submit" class="botao perigo">Excluir minha conta</button>
    </form>`;
}

function ligarExclusao(area) {
  const formulario = area.querySelector("#excluir-conta");

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const confirmacao = String(new FormData(formulario).get("confirmacao") ?? "").trim();

    if (confirmacao.toUpperCase() !== "EXCLUIR") {
      avisar("Digite EXCLUIR no campo para confirmar.", "erro");
      return;
    }

    const botao = formulario.querySelector("button");
    botao.disabled = true;

    const { error } = await supabase.rpc("excluir_minha_conta", { confirmacao });

    if (error) {
      botao.disabled = false;
      avisar(traduzirErro(error), "erro");
      return;
    }

    // A conta já não existe no servidor: só limpa a sessão guardada no navegador.
    await supabase.auth.signOut({ scope: "local" });
    window.location.href = "index.html?conta=excluida";
  });
}

/* ---------- Início ---------- */

async function iniciar() {
  if (configuracaoPendente()) {
    document.getElementById("conteudo").innerHTML =
      '<div class="cartao alerta"><p>Configure o endereço e a chave do Supabase em <code>js/config.js</code> (veja o README).</p></div>';
    return;
  }

  if (!(await carregarContexto())) return;

  // Botões "Ir para..." dentro das telas.
  document.body.addEventListener("click", (evento) => {
    const destino = evento.target.closest("[data-ir]");
    if (destino) window.location.hash = destino.dataset.ir;
  });

  window.addEventListener("hashchange", mostrarTela);
  await mostrarTela();
}

iniciar();
