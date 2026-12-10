/*
 * Job Finder Assistant (web) — funções de tratamento de texto
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Usado tanto pelo servidor (Supabase) quanto pelo navegador.
 */

// Deixa o texto em minúsculas e sem acentos, para comparar palavras com segurança.
export function normalizar(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Remove as marcações HTML das descrições de vagas.
export function limparHtml(html) {
  const entidades = {
    "&nbsp;": " ",
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'",
  };

  return String(html ?? "")
    .replace(/<\s*(br|\/p|\/li|\/div|\/h\d)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z#0-9]+;/gi, (entidade) => entidades[entidade.toLowerCase()] ?? " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

// Verifica se um termo aparece como palavra inteira dentro de um texto já normalizado.
export function contemTermo(textoNormalizado, termo) {
  const termoNormalizado = normalizar(termo);

  if (!termoNormalizado) {
    return false;
  }

  const escapado = termoNormalizado.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const padrao = new RegExp(`(^|[^a-z0-9#+])${escapado}($|[^a-z0-9#+])`);

  return padrao.test(textoNormalizado);
}

// Corta um texto longo sem partir palavras ao meio.
export function resumirTexto(texto, limite = 600) {
  const limpo = String(texto ?? "").trim();

  if (limpo.length <= limite) {
    return limpo;
  }

  const cortado = limpo.slice(0, limite);
  const ultimoEspaco = cortado.lastIndexOf(" ");

  return `${cortado.slice(0, ultimoEspaco > 0 ? ultimoEspaco : limite)}…`;
}

// Transforma "Salesforce, HubSpot; Excel" em ["Salesforce", "HubSpot", "Excel"].
export function separarLista(texto) {
  return String(texto ?? "")
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}
