/*
 * Job Finder Assistant (web) — painel de administração
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Só abre para os e-mails da tabela "administradores" (com o e-mail
 * confirmado). A página apenas esconde o conteúdo de quem não tem acesso:
 * quem protege de verdade são as funções do banco, que recusam qualquer
 * chamada feita por outra conta.
 *
 * Mostra os números gerais e a área de códigos promocionais.
 */

import {
  avisar,
  configuracaoPendente,
  escapar,
  exigirLogin,
  supabase,
  traduzirErro,
} from "../cliente.js";
import { mostrarCodigos } from "./codigos.js";

const area = document.getElementById("administracao");

/* ---------- Números gerais ---------- */

async function mostrarResumo(destino) {
  const { data, error } = await supabase.rpc("admin_resumo");

  if (error) {
    destino.innerHTML = `<p class="erro">${escapar(traduzirErro(error))}</p>`;
    return;
  }

  const planos = Object.entries(data.por_plano ?? {})
    .map(([plano, total]) => `${escapar(plano)}: <b>${total}</b>`)
    .join(" · ");

  destino.innerHTML = `
    <div class="numeros numeros-da-administracao">
      <div><b>${data.contas}</b><span>contas criadas</span></div>
      <div><b>${data.contas_ativadas}</b><span>contas ativadas</span></div>
      <div><b>${data.perfis_completos}</b><span>perfis completos</span></div>
      <div><b>${data.resgates}</b><span>códigos resgatados</span></div>
    </div>
    <p class="ajuda">Contas por plano: ${planos || "nenhuma"} · Códigos ativos: <b>${data.codigos_ativos}</b></p>`;
}

/* ---------- Início ---------- */

async function iniciar() {
  if (configuracaoPendente()) {
    area.innerHTML =
      '<div class="cartao alerta"><p>Configure o Supabase em <code>js/config.js</code>.</p></div>';
    return;
  }

  const sessao = await exigirLogin();
  if (!sessao) return;

  const { data: administrador, error } = await supabase.rpc("sou_administrador");

  if (error || administrador !== true) {
    area.innerHTML = `
      <div class="cartao alerta">
        <h1>Área restrita</h1>
        <p>Esta página é só para a administração do Job Finder Assistant.</p>
        <a class="botao" href="painel.html">Voltar ao painel</a>
      </div>`;
    if (error) avisar(traduzirErro(error), "erro");
    return;
  }

  area.innerHTML = `
    <header class="cabecalho-do-passo">
      <p class="sobretitulo">Administração</p>
      <h1>Visão geral</h1>
      <p class="ajuda">Entrou como ${escapar(sessao.user.email)}.</p>
    </header>
    <section id="resumo" aria-label="Números gerais"></section>
    <section id="codigos" aria-labelledby="titulo-codigos"></section>`;

  await mostrarResumo(document.getElementById("resumo"));
  await mostrarCodigos(document.getElementById("codigos"), () =>
    mostrarResumo(document.getElementById("resumo")),
  );

  area.focus();
}

iniciar();
