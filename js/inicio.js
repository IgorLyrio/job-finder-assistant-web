/*
 * Job Finder Assistant (web) — página inicial
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Abre e fecha o menu do topo no celular e confirma a exclusão da conta
 * quando o visitante chega do painel depois de excluí-la.
 */

const botaoDoMenu = document.querySelector(".botao-do-menu");
const menu = document.getElementById("menu-principal");

function alternarMenu() {
  const aberto = menu.classList.toggle("aberto");
  botaoDoMenu.setAttribute("aria-expanded", aberto);
}

// Fecha o menu depois que um link é escolhido.
function fecharMenuAoEscolher(evento) {
  if (evento.target.tagName === "A") {
    menu.classList.remove("aberto");
    botaoDoMenu.setAttribute("aria-expanded", false);
  }
}

botaoDoMenu.addEventListener("click", alternarMenu);
menu.addEventListener("click", fecharMenuAoEscolher);

// Recado mostrado uma vez, logo depois da exclusão da conta.
function confirmarExclusaoDaConta() {
  const endereco = new URL(window.location.href);
  if (endereco.searchParams.get("conta") !== "excluida") return;

  const recado = document.createElement("p");
  recado.className = "recado-de-exclusao";
  recado.setAttribute("role", "status");
  recado.textContent = "Sua conta e todos os seus dados foram excluídos.";
  document.querySelector("main").prepend(recado);

  endereco.searchParams.delete("conta");
  window.history.replaceState(null, "", endereco);
}

confirmarExclusaoDaConta();
