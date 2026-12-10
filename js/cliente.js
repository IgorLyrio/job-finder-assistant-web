/*
 * Job Finder Assistant (web) — conexão com o Supabase e utilidades da tela
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 */

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { CONFIGURACAO } from "./config.js";

export const supabase = createClient(
  CONFIGURACAO.supabaseUrl,
  CONFIGURACAO.supabaseChaveAnonima,
);

export function configuracaoPendente() {
  return CONFIGURACAO.supabaseUrl.includes("SEU-PROJETO");
}

/* ---------- Avisos na tela ---------- */

// Mostra uma mensagem temporária no canto da tela.
export function avisar(mensagem, tipo = "info") {
  let area = document.getElementById("avisos");

  if (!area) {
    area = document.createElement("div");
    area.id = "avisos";
    area.setAttribute("aria-live", "polite");
    document.body.appendChild(area);
  }

  const aviso = document.createElement("div");
  aviso.className = `aviso aviso-${tipo}`;
  aviso.textContent = mensagem;
  area.appendChild(aviso);

  setTimeout(() => aviso.remove(), 6000);
}

// Traduz os erros mais comuns do Supabase e do banco para português.
export function traduzirErro(erro) {
  const mensagem = erro?.message ?? String(erro ?? "");

  const traducoes = [
    [/Invalid login credentials/i, "E-mail ou senha incorretos."],
    [
      /Email not confirmed/i,
      "Sua conta ainda não foi ativada. Digite o código enviado por e-mail.",
    ],
    [
      /User already registered/i,
      "Já existe uma conta com este e-mail. Entre ou recupere a senha.",
    ],
    [
      /Token has expired or is invalid/i,
      "Código inválido ou expirado. Peça um novo código.",
    ],
    [/Password should be at least/i, "A senha é curta demais."],
    [
      /rate limit/i,
      "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.",
    ],
    [/Failed to fetch/i, "Sem conexão com o servidor. Verifique sua internet."],
  ];

  const encontrada = traducoes.find(([padrao]) => padrao.test(mensagem));
  return encontrada ? encontrada[1] : mensagem;
}

/* ---------- Escapar texto ao montar HTML ---------- */

export function escapar(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ---------- Sessão ---------- */

// Usado nas páginas que exigem login: sem sessão, volta para a tela de entrada.
export async function exigirLogin() {
  const { data } = await supabase.auth.getSession();

  if (!data.session) {
    window.location.href = "entrar.html";
    return null;
  }

  return data.session;
}
