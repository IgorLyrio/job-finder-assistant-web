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

/*
 * O ProgramaThor não tem busca por texto livre: o endereço "?search=" é
 * ignorado e mostra todas as vagas. A busca dele é por habilidade, no formato
 * /jobs-<habilidade> (conferido no site em 14/12/2026).
 * Aqui ficam as habilidades mais procuradas, com os nomes que o candidato
 * costuma escrever. Quando o cargo não cita nenhuma, o link abre a lista
 * geral de vagas, que já vem das mais recentes para as mais antigas.
 */
const HABILIDADES_DO_PROGRAMATHOR = [
  ["react-native", ["react native"]],
  ["react", ["react", "reactjs", "react.js"]],
  ["angular", ["angular"]],
  ["vue-js", ["vue", "vue.js", "vuejs"]],
  ["nextjs", ["next.js", "nextjs"]],
  ["node-js", ["node", "node.js", "nodejs"]],
  ["nest-js", ["nestjs", "nest.js"]],
  ["typescript", ["typescript"]],
  ["javascript", ["javascript"]],
  ["front-end", ["front-end", "frontend", "front end"]],
  ["python", ["python"]],
  ["django", ["django"]],
  ["java", ["java"]],
  ["spring-boot", ["spring boot", "spring"]],
  ["kotlin", ["kotlin"]],
  ["c-sharp", ["c#", "csharp"]],
  ["net", [".net", "dotnet"]],
  ["php", ["php"]],
  ["laravel", ["laravel"]],
  ["ruby-on-rails", ["rails", "ruby on rails"]],
  ["ruby", ["ruby"]],
  ["go", ["golang"]],
  ["flutter", ["flutter"]],
  ["android", ["android"]],
  ["ios", ["ios"]],
  ["swift", ["swift"]],
  ["sql", ["sql"]],
  ["devops", ["devops"]],
  ["aws", ["aws"]],
  ["data-science", ["data science", "ciência de dados", "cientista de dados"]],
  ["machine-learning", ["machine learning"]],
  ["quality-assurance", ["qa", "quality assurance", "testes", "tester"]],
  ["salesforce", ["salesforce"]],
  ["sap", ["sap"]],
  ["wordpress", ["wordpress"]],
];

// Troca acentos e pontuação por espaços para comparar palavras inteiras.
function normalizarParaComparar(texto) {
  return ` ${String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9#.+]+/g, " ")
    .replace(/\.(?= |$)/g, "") // ponto final de frase não faz parte do nome
    .trim()} `;
}

// Primeira habilidade conhecida citada no cargo, ou null.
export function habilidadeDoProgramaThor(termo) {
  const texto = normalizarParaComparar(termo);

  const encontrada = HABILIDADES_DO_PROGRAMATHOR.find(([, nomes]) =>
    nomes.some((nome) => texto.includes(normalizarParaComparar(nome))),
  );

  return encontrada ? encontrada[0] : null;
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
      const habilidade = habilidadeDoProgramaThor(termo);

      return habilidade
        ? `https://programathor.com.br/jobs-${habilidade}`
        : "https://programathor.com.br/jobs";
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
