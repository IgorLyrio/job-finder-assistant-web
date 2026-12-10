/*
 * Job Finder Assistant (web) — entrada, cadastro e ativação da conta
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Fluxo:
 *   1. Cadastro com e-mail e senha (senha validada aqui e no Supabase).
 *   2. O Supabase envia um e-mail com um código de 6 dígitos.
 *   3. O candidato digita o código para ativar a conta e já entra no painel.
 * Também cobre a entrada normal e a recuperação de senha por código.
 * Enquanto o e-mail usar o modelo padrão do Supabase, a confirmação chega
 * como link: ao clicar, o candidato volta para esta tela já logado.
 */

import { avisar, configuracaoPendente, supabase, traduzirErro } from "./cliente.js";

const TELAS = ["entrar", "cadastrar", "ativar", "recuperar"];

/* =========================================================
   1. Validações
   ========================================================= */

const REGRAS_DA_SENHA = [
  { teste: (senha) => senha.length >= 8, texto: "pelo menos 8 caracteres" },
  { teste: (senha) => /[a-zA-Z]/.test(senha), texto: "letras" },
  { teste: (senha) => /\d/.test(senha), texto: "números" },
];

export function problemasDaSenha(senha) {
  return REGRAS_DA_SENHA.filter((regra) => !regra.teste(senha)).map(
    (regra) => regra.texto,
  );
}

export function emailValido(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function codigoValido(codigo) {
  return /^\d{6}$/.test(codigo);
}

/* =========================================================
   2. Troca de telas
   ========================================================= */

function mostrarTela(nome, email = "") {
  for (const tela of TELAS) {
    document.getElementById(`tela-${tela}`).hidden = tela !== nome;
  }

  // Leva o e-mail digitado de uma tela para outra.
  if (email) {
    document.querySelectorAll('input[type="email"]').forEach((campo) => {
      campo.value = email;
    });
  }

  document.querySelector(`#tela-${nome} input`)?.focus();
}

function bloquear(formulario, bloqueado, texto) {
  const botao = formulario.querySelector('button[type="submit"]');
  botao.disabled = bloqueado;

  if (texto) {
    botao.dataset.textoOriginal ??= botao.textContent;
    botao.textContent = bloqueado ? texto : botao.dataset.textoOriginal;
  }
}

function irParaOPainel() {
  window.location.href = "painel.html";
}

/* =========================================================
   3. Ações
   ========================================================= */

async function entrar(evento) {
  evento.preventDefault();
  const formulario = evento.target;
  const { email, senha } = Object.fromEntries(new FormData(formulario));

  bloquear(formulario, true, "Entrando...");
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  bloquear(formulario, false);

  if (error) {
    avisar(traduzirErro(error), "erro");

    // Conta ainda não ativada: leva direto para a tela do código.
    if (/not confirmed/i.test(error.message)) {
      mostrarTela("ativar", email);
    }
    return;
  }

  irParaOPainel();
}

async function cadastrar(evento) {
  evento.preventDefault();
  const formulario = evento.target;
  const { email, senha, confirmacao, aceite } = Object.fromEntries(
    new FormData(formulario),
  );

  if (!emailValido(email)) {
    avisar("Digite um e-mail válido.", "erro");
    return;
  }

  const problemas = problemasDaSenha(senha);

  if (problemas.length) {
    avisar(`A senha precisa ter ${problemas.join(", ")}.`, "erro");
    return;
  }

  if (senha !== confirmacao) {
    avisar("A confirmação da senha não confere.", "erro");
    return;
  }

  if (!aceite) {
    avisar(
      "Para criar a conta, aceite o uso dos seus dados para a busca de vagas.",
      "erro",
    );
    return;
  }

  bloquear(formulario, true, "Criando conta...");
  const { error } = await supabase.auth.signUp({ email, password: senha });
  bloquear(formulario, false);

  if (error) {
    avisar(traduzirErro(error), "erro");
    return;
  }

  avisar("Conta criada! Enviamos um e-mail para ativar a sua conta.", "sucesso");
  mostrarTela("ativar", email);
}

async function ativar(evento) {
  evento.preventDefault();
  const formulario = evento.target;
  const { email, codigo } = Object.fromEntries(new FormData(formulario));

  if (!codigoValido(codigo.trim())) {
    avisar("O código tem 6 números.", "erro");
    return;
  }

  bloquear(formulario, true, "Ativando...");
  const { error } = await supabase.auth.verifyOtp({
    email,
    token: codigo.trim(),
    type: "signup",
  });
  bloquear(formulario, false);

  if (error) {
    avisar(traduzirErro(error), "erro");
    return;
  }

  avisar("Conta ativada. Bem-vindo!", "sucesso");
  irParaOPainel();
}

async function reenviarCodigo() {
  const email = document.querySelector("#tela-ativar input[name=email]").value;

  if (!emailValido(email)) {
    avisar("Digite o e-mail usado no cadastro.", "erro");
    return;
  }

  const { error } = await supabase.auth.resend({ type: "signup", email });
  avisar(
    error ? traduzirErro(error) : "Enviamos um novo código.",
    error ? "erro" : "sucesso",
  );
}

async function pedirCodigoDeRecuperacao() {
  const email = document.querySelector("#tela-recuperar input[name=email]").value;

  if (!emailValido(email)) {
    avisar("Digite o e-mail da sua conta.", "erro");
    return;
  }

  const { error } = await supabase.auth.resetPasswordForEmail(email);
  avisar(
    error
      ? traduzirErro(error)
      : "Se houver uma conta com este e-mail, você receberá um código.",
    error ? "erro" : "sucesso",
  );
}

async function recuperarSenha(evento) {
  evento.preventDefault();
  const formulario = evento.target;
  const { email, codigo, senha } = Object.fromEntries(new FormData(formulario));

  const problemas = problemasDaSenha(senha);

  if (!codigoValido(codigo.trim()) || problemas.length) {
    avisar(
      problemas.length
        ? `A nova senha precisa ter ${problemas.join(", ")}.`
        : "O código tem 6 números.",
      "erro",
    );
    return;
  }

  bloquear(formulario, true, "Salvando...");
  const verificacao = await supabase.auth.verifyOtp({
    email,
    token: codigo.trim(),
    type: "recovery",
  });

  if (verificacao.error) {
    bloquear(formulario, false);
    avisar(traduzirErro(verificacao.error), "erro");
    return;
  }

  const { error } = await supabase.auth.updateUser({ password: senha });
  bloquear(formulario, false);

  if (error) {
    avisar(traduzirErro(error), "erro");
    return;
  }

  avisar("Senha alterada.", "sucesso");
  irParaOPainel();
}

/* ---------- Medidor de senha em tempo real ---------- */

function acompanharSenha() {
  const campo = document.querySelector("#tela-cadastrar input[name=senha]");
  const dica = document.getElementById("dica-da-senha");

  campo.addEventListener("input", () => {
    const problemas = problemasDaSenha(campo.value);
    dica.textContent = problemas.length
      ? `Falta: ${problemas.join(", ")}.`
      : "Senha válida.";
    dica.className = `ajuda ${problemas.length ? "" : "ok"}`;
  });
}

/* =========================================================
   4. Início
   ========================================================= */

// Login vindo do link do e-mail (confirmação de cadastro ou recuperação de senha).
function acompanharLoginPorLink() {
  supabase.auth.onAuthStateChange((evento) => {
    if (evento === "PASSWORD_RECOVERY") {
      window.location.href = "painel.html#conta";
    } else if (evento === "SIGNED_IN") {
      irParaOPainel();
    }
  });
}

async function iniciar() {
  if (configuracaoPendente()) {
    avisar("Configure o Supabase em js/config.js antes de usar (veja o README).", "erro");
  } else {
    acompanharLoginPorLink();
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      irParaOPainel();
      return;
    }
  }

  document.getElementById("formulario-entrar").addEventListener("submit", entrar);
  document.getElementById("formulario-cadastrar").addEventListener("submit", cadastrar);
  document.getElementById("formulario-ativar").addEventListener("submit", ativar);
  document
    .getElementById("formulario-recuperar")
    .addEventListener("submit", recuperarSenha);
  document.getElementById("reenviar-codigo").addEventListener("click", reenviarCodigo);
  document
    .getElementById("pedir-codigo")
    .addEventListener("click", pedirCodigoDeRecuperacao);

  document.body.addEventListener("click", (evento) => {
    const link = evento.target.closest("[data-tela]");
    if (!link) return;

    evento.preventDefault();
    const emailDigitado =
      document.querySelector('.tela:not([hidden]) input[type="email"]')?.value ?? "";
    mostrarTela(link.dataset.tela, emailDigitado);
  });

  acompanharSenha();

  const telaInicial = new URLSearchParams(window.location.search).get("tela");
  mostrarTela(TELAS.includes(telaInicial) ? telaInicial : "entrar");
}

iniciar();
