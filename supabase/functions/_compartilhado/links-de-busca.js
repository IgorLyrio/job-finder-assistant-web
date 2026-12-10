/*
 * Job Finder Assistant (web) — links de busca prontos
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Alguns sites não oferecem consulta pública ou proíbem coleta automática
 * nos termos de uso (é o caso do LinkedIn). Para esses, o sistema não
 * coleta nada: monta o link da busca já filtrada e o candidato abre
 * com um clique. Usado no e-mail diário e no painel.
 */

const MODALIDADE_LINKEDIN = { presencial: "1", remoto: "2", hibrido: "3" };

function codificar(texto) {
  return encodeURIComponent(String(texto ?? "").trim());
}

// Local de busca: a localidade da família, ou "Brasil" quando é só remoto.
function localDaBusca(familia) {
  return familia.localidade?.trim() || "Brasil";
}

export const SITES_COM_LINK = {
  linkedin: {
    nome: "LinkedIn",
    montar(termo, familia) {
      const modalidades = (familia.modalidades ?? [])
        .map((modalidade) => MODALIDADE_LINKEDIN[modalidade])
        .filter(Boolean)
        .join(",");

      const parametros = new URLSearchParams({
        keywords: termo,
        location: localDaBusca(familia),
        f_TPR: "r86400", // publicadas nas últimas 24 horas
      });

      if (modalidades) {
        parametros.set("f_WT", modalidades);
      }

      return `https://www.linkedin.com/jobs/search/?${parametros}`;
    },
  },

  infojobs: {
    nome: "InfoJobs",
    montar(termo) {
      return `https://www.infojobs.com.br/empregos.aspx?palabra=${codificar(termo)}`;
    },
  },

  programathor: {
    nome: "ProgramaThor",
    montar(termo) {
      return `https://programathor.com.br/jobs?search=${codificar(termo)}`;
    },
  },

  indeed: {
    nome: "Indeed",
    montar(termo, familia) {
      const parametros = new URLSearchParams({
        q: termo,
        l: localDaBusca(familia),
        fromage: "1", // publicadas no último dia
      });

      return `https://br.indeed.com/jobs?${parametros}`;
    },
  },

  gupy_portal: {
    nome: "Portal da Gupy",
    montar(termo) {
      return `https://portal.gupy.io/job-search/term=${codificar(termo)}`;
    },
  },
};

// Monta a lista de links de uma família: um por site e por cargo procurado.
export function montarLinksDeBusca(familia) {
  const termos = (familia.termos_de_busca ?? []).slice(0, 3);
  const sitesEscolhidos = (familia.fontes ?? []).filter((fonte) => SITES_COM_LINK[fonte]);

  return sitesEscolhidos.flatMap((chave) =>
    termos.map((termo) => ({
      site: SITES_COM_LINK[chave].nome,
      termo,
      url: SITES_COM_LINK[chave].montar(termo, familia),
    })),
  );
}
