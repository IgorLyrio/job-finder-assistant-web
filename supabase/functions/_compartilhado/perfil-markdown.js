/*
 * Job Finder Assistant (web) — gerador do profile_truth.md
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Transforma o perfil preenchido no painel no documento profile_truth.md,
 * a fonte única de fatos sobre o candidato. Usado em dois lugares:
 *   - no painel, para o candidato baixar o próprio perfil;
 *   - na revisão de cobertura com IA, como única fonte de evidências.
 */

const MARCACOES = {
  medido: "[medido]",
  estimado: "[estimado]",
  sem_numero: "[sem número]",
};

const STATUS_FORMACAO = {
  concluido: "concluído",
  em_andamento: "em andamento",
  interrompido: "interrompido",
};

// Linha "- Rótulo: valor", ou nada quando o valor está vazio.
function linha(rotulo, valor) {
  const texto = Array.isArray(valor) ? valor.join(", ") : String(valor ?? "").trim();
  return texto ? `- ${rotulo}: ${texto}` : null;
}

// Lista com marcadores, uma linha por item.
function lista(itens, recuo = "") {
  return (itens ?? [])
    .map((item) => String(item ?? "").trim())
    .filter(Boolean)
    .map((item) => `${recuo}- ${item}`);
}

// Junta blocos de linhas, ignorando os vazios.
function juntar(...blocos) {
  return blocos
    .flat()
    .filter((item) => item !== null && item !== undefined)
    .join("\n");
}

function periodo(inicio, fim, atual) {
  const final = atual ? "atual" : fim || "?";
  return `${inicio || "?"} a ${final}`;
}

/* ---------- Seções ---------- */

function secaoIdentidade(perfil) {
  const direcao = (perfil.direcao_de_carreira ?? [])
    .filter((item) => item.area || item.cargos)
    .map((item) => `  - ${item.area || "Área"}: ${item.cargos || ""}`.trimEnd());

  const modalidade = (perfil.modalidades ?? []).join(", ");
  const hibrido = perfil.cidade_hibrido
    ? ` (híbrido apenas em ${perfil.cidade_hibrido})`
    : "";

  return juntar(
    "## Identidade profissional",
    linha("Nome profissional", perfil.nome),
    linha("Senioridade e áreas", perfil.senioridade_e_areas),
    direcao.length ? ["- Direção de carreira (o que busco):", ...direcao] : null,
    modalidade ? `- Modalidade: ${modalidade}${hibrido}` : null,
    linha("Disponibilidade", perfil.disponibilidade),
    linha("Home office", perfil.estrutura_home_office),
  );
}

function secaoContato(perfil) {
  const contato = perfil.contato ?? {};
  const cidade = [contato.cidade, contato.uf].filter(Boolean).join(", ");

  return juntar(
    "## Contato (só o que pode aparecer no currículo)",
    linha("E-mail profissional", contato.email),
    linha("Telefone", contato.telefone),
    linha("Cidade e UF", cidade),
    linha("LinkedIn", contato.linkedin),
    linha("Site ou portfólio", contato.portfolio),
  );
}

function secaoExperiencias(perfil) {
  const experiencias = (perfil.experiencias ?? []).map((experiencia) => {
    const local = experiencia.cidade ? ` (${experiencia.cidade})` : "";
    const empresa = experiencia.empresa || "Empresa";
    const cargo = experiencia.cargo || "Cargo";
    const datas = periodo(experiencia.inicio, experiencia.fim, experiencia.atual);
    const titulo = `### ${empresa}${local} — ${cargo} (${datas})`;

    const resultados = (experiencia.resultados ?? [])
      .filter((resultado) => resultado.texto)
      .map((resultado) => {
        const marcacao = MARCACOES[resultado.marcacao] ?? MARCACOES.sem_numero;
        const fonte = resultado.fonte ? ` (${resultado.fonte})` : "";
        return `  - ${resultado.texto} ${marcacao}${fonte}`;
      });

    const responsabilidades = lista(
      String(experiencia.responsabilidades ?? "").split("\n"),
      "  ",
    );

    return juntar(
      titulo,
      linha("Vínculo", experiencia.vinculo),
      linha("Contexto", experiencia.contexto),
      responsabilidades.length ? ["- Responsabilidades:", ...responsabilidades] : null,
      linha("Tecnologias e ferramentas", experiencia.ferramentas),
      resultados.length ? ["- Resultados:", ...resultados] : "- Resultados: [sem número]",
      linha("O que NÃO fiz neste cargo", experiencia.nao_fiz),
    );
  });

  return juntar(
    "## Experiência (mais recente primeiro)",
    experiencias.join("\n\n") || null,
  );
}

function secaoFormacao(perfil) {
  const itens = (perfil.formacao ?? []).map((curso) => {
    const partes = [
      curso.curso,
      curso.instituicao,
      curso.modalidade,
      STATUS_FORMACAO[curso.status] ?? curso.status,
    ].filter(Boolean);
    const datas =
      curso.inicio || curso.fim ? ` (${curso.inicio || "?"} a ${curso.fim || "?"})` : "";
    const observacao = curso.observacao ? `. ${curso.observacao}` : "";

    return `- ${partes.join(" — ")}${datas}${observacao}`;
  });

  return juntar("## Formação", itens.length ? itens : "- (não informado)");
}

function secaoCertificacoes(perfil) {
  const itens = (perfil.certificacoes ?? [])
    .filter((certificacao) => certificacao.nome)
    .map((certificacao) => {
      const extras = [certificacao.emissor, certificacao.data].filter(Boolean).join(", ");
      return `- ${certificacao.nome}${extras ? ` — ${extras}` : ""}`;
    });

  return juntar(
    "## Certificações",
    itens.length ? itens : "- Nenhuma certificação informada.",
  );
}

function secaoCompetencias(perfil) {
  const competencias = perfil.competencias ?? {};
  const texto = (itens) =>
    (itens ?? []).length ? itens.join(", ") : "(nenhum item indicado)";

  return juntar(
    "## Competências",
    `- Domino: ${texto(competencias.domino)}`,
    `- Uso com frequência (usado em experiência profissional): ${texto(competencias.uso)}`,
    `- Estudei, sem experiência profissional: ${texto(competencias.estudei)}`,
    (competencias.outras ?? []).length
      ? `- Outras: ${competencias.outras.join(", ")}`
      : null,
  );
}

function secaoProjetos(perfil) {
  const itens = (perfil.projetos ?? [])
    .filter((projeto) => projeto.nome)
    .map((projeto) => {
      const partes = [
        projeto.descricao,
        projeto.tecnologias ? `Tecnologias: ${projeto.tecnologias}` : null,
        projeto.participacao,
        projeto.link ? `Link: ${projeto.link}` : null,
      ].filter(Boolean);

      return `- ${projeto.nome} — ${partes.join(". ")}`;
    });

  return itens.length ? juntar("## Projetos", itens) : null;
}

function secaoIdiomas(perfil) {
  const itens = (perfil.idiomas ?? [])
    .filter((idioma) => idioma.idioma)
    .map((idioma) => {
      const partes = [idioma.nivel, idioma.evidencia].filter(Boolean).join(": ");
      const certificado = idioma.certificado ? "" : " Sem certificado formal.";
      return `- ${idioma.idioma} — ${partes}.${certificado}`;
    });

  return juntar("## Idiomas", itens.length ? itens : "- (não informado)");
}

function secaoLacunas(perfil) {
  const itens = lista(perfil.lacunas);
  return juntar("## Lacunas conhecidas", itens.length ? itens : "- (nenhuma registrada)");
}

function secaoRegras(perfil) {
  const regras = perfil.regras_de_comunicacao ?? {};
  const texto = (itens) => (itens ?? []).filter(Boolean).join("; ");

  return juntar(
    "## Regras de comunicação",
    linha("Nunca incluir", texto(regras.nunca_incluir)),
    linha("Nunca citar", texto(regras.nunca_citar)),
    linha("Nunca afirmar", texto(regras.nunca_afirmar)),
  );
}

function secaoAdendos(perfil) {
  const itens = (perfil.adendos ?? [])
    .filter((adendo) => adendo.texto)
    .map((adendo) => `- ${adendo.data ? `${adendo.data}: ` : ""}${adendo.texto}`);

  return itens.length ? juntar("## Adendos (detalhes lembrados depois)", itens) : null;
}

/* ---------- Documento completo ---------- */

export function gerarProfileTruth(perfil) {
  const nome = perfil?.nome || "Candidato";

  const secoes = [
    `# profile_truth.md — ${nome}`,
    "> Fonte única de fatos sobre a minha carreira. Nada daqui sai sem eu aprovar.\n> Números marcados com [medido], [estimado] ou [sem número].",
    secaoIdentidade(perfil),
    secaoContato(perfil),
    secaoExperiencias(perfil),
    secaoFormacao(perfil),
    secaoCertificacoes(perfil),
    secaoCompetencias(perfil),
    secaoProjetos(perfil),
    secaoIdiomas(perfil),
    secaoLacunas(perfil),
    secaoRegras(perfil),
    secaoAdendos(perfil),
  ];

  return `${secoes.filter(Boolean).join("\n\n")}\n`;
}
