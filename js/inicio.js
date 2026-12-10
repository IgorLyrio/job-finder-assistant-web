/*
 * Job Finder Assistant (web) — página inicial
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Abre e fecha o menu do topo no celular.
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
