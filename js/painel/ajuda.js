/*
 * Job Finder Assistant (web) — textos de instrução e estrutura dos formulários
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Tudo o que o candidato lê no painel fica aqui: o passo a passo,
 * as perguntas-guia e a explicação de como preencher cada campo.
 * Os formulários são montados a partir destas listas (formulario.js).
 *
 * Tipos de campo:
 *   texto, email, url, mes (AAAA-MM), area (texto longo), lista (um item por linha),
 *   selecao (opcoes), caixas (várias opções), marcador (sim/não),
 *   repetidor (vários itens com os mesmos campos), faixa (0 a 100)
 */

/* =========================================================
   1. Passo a passo do painel
   ========================================================= */

export const PASSOS = [
  {
    id: "perfil",
    titulo: "Perfil verdadeiro",
    pergunta:
      "Se um recrutador ligasse para seus ex-chefes, o que eles confirmariam sem hesitar?",
    instrucoes: [
      "Preencha cada seção com fatos que você consegue comprovar. O perfil é a única fonte usada para comparar você com as vagas.",
      "Números são bem-vindos, mas marque cada um como medido, estimado ou sem número.",
      "Registre também o que você NÃO fez em cada cargo e as lacunas que já conhece. Isso evita que o sistema conte como evidência algo que você não tem.",
      "Salve cada seção. Quando nome, contato, direção de carreira, modalidade e pelo menos uma experiência ou formação estiverem preenchidos, a busca é liberada.",
    ],
  },
  {
    id: "familias",
    titulo: "Famílias de vagas",
    pergunta:
      "Quais vagas você aceitaria numa segunda-feira chuvosa, sem se arrepender na sexta?",
    instrucoes: [
      "Uma família é uma área de busca, como Atendimento, Administrativo ou Desenvolvimento. O plano gratuito permite 1, o Essencial 2 e o Profissional 4.",
      "Em cada família, informe os cargos a procurar (até 3), a modalidade e as fontes.",
      "A pontuação mínima define a partir de quanto de compatibilidade uma vaga pode ser enviada a você.",
    ],
  },
  {
    id: "vagas",
    titulo: "Vagas do dia",
    pergunta: "Para cada requisito: onde está a prova? E onde só existe vontade?",
    instrucoes: [
      "Todo dia pela manhã o sistema busca vagas recentes e envia por e-mail as mais compatíveis, até o total do seu plano, dividido entre as famílias ativas.",
      "Cada vaga mostra a cobertura forte, a parcial e as lacunas, e diz se a revisão foi feita com IA ou por palavras-chave.",
      "Gostou de uma vaga? Clique em \"Gerar currículo para esta vaga\": a vaga vai para Candidaturas com um currículo adaptado, feito só com os fatos do seu perfil.",
      "A candidatura é sua: abra o link da vaga e candidate-se no site da empresa. Use também os links de busca prontos para LinkedIn, InfoJobs e outros sites.",
    ],
  },
  {
    id: "candidaturas",
    titulo: "Candidaturas",
    pergunta: "Eu assinaria cada linha desta candidatura em voz alta, numa entrevista?",
    instrucoes: [
      "Salve aqui as vagas em que você se candidatou e atualize o status a cada etapa.",
      "Anote o próximo passo de cada uma, para não perder prazos de testes e entrevistas.",
      "Em \"Preparação\", gere para cada vaga o currículo adaptado (em português ou inglês) e o roteiro de entrevista: apresentação, perguntas prováveis com respostas no formato STAR, como falar das lacunas e perguntas para fazer. Revise cada linha antes de usar.",
      "Vagas registradas fora do painel: cole a descrição do anúncio, para o currículo e o roteiro saírem mais precisos.",
      "Ao fim de cada processo, pergunte-se: o que aprendi com esta vaga que muda a próxima busca?",
    ],
  },
];

/* =========================================================
   2. Opções reutilizadas
   ========================================================= */

export const MODALIDADES = [
  { valor: "remoto", rotulo: "Remoto" },
  { valor: "hibrido", rotulo: "Híbrido" },
  { valor: "presencial", rotulo: "Presencial" },
];

const MARCACOES_DE_RESULTADO = [
  { valor: "medido", rotulo: "Medido (tenho registro)" },
  { valor: "estimado", rotulo: "Estimado (aproximado)" },
  { valor: "sem_numero", rotulo: "Sem número" },
];

const NIVEIS_DE_IDIOMA = [
  "Nativo",
  "Básico",
  "Intermediário",
  "Avançado",
  "Fluente",
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
].map((nivel) => ({ valor: nivel, rotulo: nivel }));

/* =========================================================
   3. Formulário do perfil (mesmas perguntas do profile_truth.md)
   ========================================================= */

export const SECOES_DO_PERFIL = [
  {
    id: "identidade",
    titulo: "Identidade profissional",
    descricao: "Quem você é profissionalmente e o que está buscando.",
    campos: [
      {
        chave: "nome",
        rotulo: "Nome profissional",
        tipo: "texto",
        obrigatorio: true,
        ajuda: "O nome como deve aparecer no currículo.",
        exemplo: "Maria Souza Lima",
      },
      {
        chave: "senioridade_e_areas",
        rotulo: "Senioridade e áreas",
        tipo: "area",
        ajuda:
          "Resuma em uma ou duas frases seu tempo de experiência e as áreas em que atuou. Só o que você comprova.",
        exemplo:
          "5 anos em atendimento e suporte a clientes; estudante de Análise e Desenvolvimento de Sistemas.",
      },
      {
        chave: "direcao_de_carreira",
        rotulo: "Direção de carreira (o que busco)",
        tipo: "repetidor",
        obrigatorio: true,
        ajuda: "Uma linha por área. Liste os cargos que você aceitaria em cada uma.",
        rotuloDoItem: "Área",
        campos: [
          {
            chave: "area",
            rotulo: "Área",
            tipo: "texto",
            exemplo: "Atendimento e suporte",
          },
          {
            chave: "cargos",
            rotulo: "Cargos",
            tipo: "texto",
            exemplo: "Agente de atendimento, Customer Care Specialist",
          },
        ],
      },
      {
        chave: "modalidades",
        rotulo: "Modalidades aceitas",
        tipo: "caixas",
        obrigatorio: true,
        opcoes: MODALIDADES,
        ajuda: "Marque todas que você aceita.",
      },
      {
        chave: "cidade_hibrido",
        rotulo: "Cidade para híbrido ou presencial",
        tipo: "texto",
        ajuda: "Se aceita híbrido ou presencial, em qual cidade.",
        exemplo: "Belo Horizonte, MG",
      },
      {
        chave: "disponibilidade",
        rotulo: "Disponibilidade",
        tipo: "texto",
        ajuda:
          "Horários e início. Inclua turnos noturnos, fins de semana ou fuso estrangeiro, se aceitar.",
        exemplo: "Início imediato; aceito noites e fins de semana.",
      },
      {
        chave: "estrutura_home_office",
        rotulo: "Estrutura de home office",
        tipo: "texto",
        ajuda: "Equipamentos que você já tem para trabalhar de casa.",
        exemplo: "Computador próprio, internet estável e headset.",
      },
      {
        chave: "pcd",
        rotulo: "Pessoa com deficiência (PCD)",
        tipo: "selecao",
        vazio: "Prefiro não informar",
        opcoes: [
          { valor: "sim", rotulo: "Sim" },
          { valor: "nao", rotulo: "Não" },
        ],
        ajuda:
          "Usado só na seleção das vagas. Sim: vagas exclusivas ou afirmativas para PCD chegam normalmente. Não: essas vagas são descartadas. Sem informar: elas chegam por último, com a exigência anotada como lacuna. Não aparece no profile_truth.md e não é enviado à IA.",
      },
    ],
  },
  {
    id: "contato",
    titulo: "Contato",
    descricao:
      "Só o que pode aparecer no currículo. Nunca coloque documentos de identidade.",
    campos: [
      {
        chave: "contato.email",
        rotulo: "E-mail profissional",
        tipo: "email",
        obrigatorio: true,
        ajuda: "O e-mail que recrutadores devem usar.",
      },
      {
        chave: "contato.telefone",
        rotulo: "Telefone",
        tipo: "texto",
        ajuda: "Com DDD. Deixe em branco se não quiser que apareça.",
        exemplo: "+55 31 99999-0000",
      },
      {
        chave: "contato.cidade",
        rotulo: "Cidade",
        tipo: "texto",
        exemplo: "Belo Horizonte",
      },
      { chave: "contato.uf", rotulo: "UF", tipo: "texto", exemplo: "MG" },
      {
        chave: "contato.linkedin",
        rotulo: "LinkedIn",
        tipo: "url",
        exemplo: "https://www.linkedin.com/in/seu-perfil",
      },
      {
        chave: "contato.portfolio",
        rotulo: "Site ou portfólio",
        tipo: "url",
        ajuda: "Opcional.",
      },
    ],
  },
  {
    id: "experiencias",
    titulo: "Experiência",
    descricao:
      "Do cargo mais recente para o mais antigo. Se mudou de cargo na mesma empresa, crie um item para cada cargo.",
    campos: [
      {
        chave: "experiencias",
        rotulo: "Cargos",
        tipo: "repetidor",
        rotuloDoItem: "Cargo",
        campos: [
          {
            chave: "empresa",
            rotulo: "Empresa",
            tipo: "texto",
            exemplo: "Empresa Exemplo Ltda.",
          },
          { chave: "cidade", rotulo: "Cidade", tipo: "texto" },
          {
            chave: "cargo",
            rotulo: "Cargo",
            tipo: "texto",
            exemplo: "Agente de atendimento",
          },
          { chave: "inicio", rotulo: "Início", tipo: "mes" },
          { chave: "fim", rotulo: "Fim", tipo: "mes" },
          { chave: "atual", rotulo: "Trabalho aqui atualmente", tipo: "marcador" },
          {
            chave: "vinculo",
            rotulo: "Vínculo",
            tipo: "texto",
            ajuda: "CLT, PJ, estágio, terceirizado...",
            exemplo: "Terceirizado para uma empresa do setor financeiro",
          },
          {
            chave: "contexto",
            rotulo: "Contexto",
            tipo: "area",
            ajuda: "Setor, produto, tamanho da equipe, para quem você trabalhava.",
            exemplo: "Equipe de 14 agentes e 1 supervisor; clientes do Reino Unido.",
          },
          {
            chave: "responsabilidades",
            rotulo: "Responsabilidades",
            tipo: "area",
            ajuda:
              "Uma por linha. Comece com um verbo e descreva o que você fazia de fato.",
            exemplo:
              "Atendia clientes por chat, telefone e e-mail\nRegistrava os atendimentos no CRM",
          },
          {
            chave: "ferramentas",
            rotulo: "Tecnologias e ferramentas",
            tipo: "texto",
            ajuda: "Separe por vírgula.",
            exemplo: "Salesforce, Excel, Zendesk",
          },
          {
            chave: "resultados",
            rotulo: "Resultados",
            tipo: "repetidor",
            rotuloDoItem: "Resultado",
            ajuda:
              "Marque cada número como medido, estimado ou sem número. Nunca arredonde para cima.",
            campos: [
              {
                chave: "texto",
                rotulo: "Resultado",
                tipo: "texto",
                exemplo: "60 a 80 clientes atendidos por dia",
              },
              {
                chave: "marcacao",
                rotulo: "Tipo",
                tipo: "selecao",
                opcoes: MARCACOES_DE_RESULTADO,
              },
              {
                chave: "fonte",
                rotulo: "De onde vem o número",
                tipo: "texto",
                exemplo: "registros no CRM",
              },
            ],
          },
          {
            chave: "nao_fiz",
            rotulo: "O que NÃO fiz neste cargo",
            tipo: "area",
            ajuda:
              "O que alguém poderia supor que você fazia, mas não fazia. Protege você de exageros.",
            exemplo: "Não tinha acesso de administrador; não aprovava contratos.",
          },
        ],
      },
    ],
  },
  {
    id: "formacao",
    titulo: "Formação",
    descricao: "Graduação, cursos técnicos e profissionalizantes.",
    campos: [
      {
        chave: "formacao",
        rotulo: "Cursos",
        tipo: "repetidor",
        rotuloDoItem: "Curso",
        campos: [
          {
            chave: "curso",
            rotulo: "Curso",
            tipo: "texto",
            exemplo: "Análise e Desenvolvimento de Sistemas",
          },
          { chave: "instituicao", rotulo: "Instituição", tipo: "texto" },
          {
            chave: "modalidade",
            rotulo: "Modalidade",
            tipo: "selecao",
            opcoes: [
              { valor: "Presencial", rotulo: "Presencial" },
              { valor: "EAD", rotulo: "EAD" },
              { valor: "Semipresencial", rotulo: "Semipresencial" },
            ],
          },
          {
            chave: "status",
            rotulo: "Situação",
            tipo: "selecao",
            opcoes: [
              { valor: "em_andamento", rotulo: "Em andamento" },
              { valor: "concluido", rotulo: "Concluído" },
              { valor: "interrompido", rotulo: "Interrompido" },
            ],
          },
          { chave: "inicio", rotulo: "Início", tipo: "mes" },
          { chave: "fim", rotulo: "Fim ou previsão", tipo: "mes" },
          {
            chave: "observacao",
            rotulo: "Observação",
            tipo: "texto",
            ajuda: "Período atual, registro profissional, motivo da interrupção...",
            exemplo: "2º período",
          },
        ],
      },
    ],
  },
  {
    id: "certificacoes",
    titulo: "Certificações",
    descricao: "Só certificados que você tem em mãos. Se não tiver nenhum, deixe vazio.",
    campos: [
      {
        chave: "certificacoes",
        rotulo: "Certificações",
        tipo: "repetidor",
        rotuloDoItem: "Certificação",
        campos: [
          { chave: "nome", rotulo: "Nome", tipo: "texto" },
          { chave: "emissor", rotulo: "Emissor", tipo: "texto" },
          { chave: "data", rotulo: "Data", tipo: "mes" },
        ],
      },
    ],
  },
  {
    id: "competencias",
    titulo: "Competências",
    descricao:
      "Separe pelo nível real de uso. Isso define se a evidência conta como forte ou parcial.",
    campos: [
      {
        chave: "competencias.domino",
        rotulo: "Domino",
        tipo: "lista",
        ajuda: "Uma por linha. Só o que você ensinaria a outra pessoa.",
      },
      {
        chave: "competencias.uso",
        rotulo: "Uso com frequência (em experiência profissional)",
        tipo: "lista",
        ajuda: "Uma por linha. Ferramentas e habilidades usadas no trabalho.",
        exemplo: "Salesforce\nExcel\nPower Automate",
      },
      {
        chave: "competencias.estudei",
        rotulo: "Estudei, sem experiência profissional",
        tipo: "lista",
        ajuda: "Uma por linha. Contam como cobertura parcial.",
        exemplo: "HTML\nJavaScript\nSQL",
      },
      {
        chave: "competencias.outras",
        rotulo: "Outras",
        tipo: "lista",
        ajuda: "Hardware, suporte, idiomas técnicos, etc.",
      },
    ],
  },
  {
    id: "projetos",
    titulo: "Projetos",
    descricao: "Projetos acadêmicos ou pessoais. Diga se foi em grupo ou individual.",
    campos: [
      {
        chave: "projetos",
        rotulo: "Projetos",
        tipo: "repetidor",
        rotuloDoItem: "Projeto",
        campos: [
          { chave: "nome", rotulo: "Nome", tipo: "texto" },
          {
            chave: "descricao",
            rotulo: "Descrição",
            tipo: "area",
            exemplo: "Aplicação web para controle de finanças.",
          },
          {
            chave: "tecnologias",
            rotulo: "Tecnologias",
            tipo: "texto",
            exemplo: "HTML, CSS, JavaScript",
          },
          {
            chave: "participacao",
            rotulo: "Participação",
            tipo: "texto",
            exemplo: "Em grupo; participei de todas as partes.",
          },
          {
            chave: "link",
            rotulo: "Link público",
            tipo: "url",
            ajuda: "Deixe vazio se o código for privado.",
          },
        ],
      },
    ],
  },
  {
    id: "idiomas",
    titulo: "Idiomas",
    descricao: "Indique o nível e como você comprova.",
    campos: [
      {
        chave: "idiomas",
        rotulo: "Idiomas",
        tipo: "repetidor",
        rotuloDoItem: "Idioma",
        campos: [
          { chave: "idioma", rotulo: "Idioma", tipo: "texto", exemplo: "Inglês" },
          { chave: "nivel", rotulo: "Nível", tipo: "selecao", opcoes: NIVEIS_DE_IDIOMA },
          {
            chave: "evidencia",
            rotulo: "Evidência",
            tipo: "texto",
            ajuda: "Onde você usou ou como foi avaliado.",
            exemplo: "Uso diário em reuniões e relatórios de 2023 a 2026",
          },
          { chave: "certificado", rotulo: "Tenho certificado formal", tipo: "marcador" },
        ],
      },
    ],
  },
  {
    id: "lacunas",
    titulo: "Lacunas conhecidas",
    descricao:
      "O que costuma aparecer nas vagas e você ainda não tem. Lacunas nunca contam como evidência.",
    campos: [
      {
        chave: "lacunas",
        rotulo: "Lacunas",
        tipo: "lista",
        ajuda: "Uma por linha.",
        exemplo: "Python\nGit e GitHub\nCertificação de inglês",
      },
    ],
  },
  {
    id: "regras",
    titulo: "Regras de comunicação",
    descricao: "Limites que valem para currículos, revisões e e-mails.",
    campos: [
      {
        chave: "regras_de_comunicacao.nunca_incluir",
        rotulo: "Nunca incluir",
        tipo: "lista",
        ajuda: "Dados que nunca devem aparecer.",
        exemplo: "Documentos de identidade\nDados bancários",
      },
      {
        chave: "regras_de_comunicacao.nunca_citar",
        rotulo: "Nunca citar",
        tipo: "lista",
        ajuda: "Nomes ou informações confidenciais de empregadores.",
        exemplo: "Nome do cliente final",
      },
      {
        chave: "regras_de_comunicacao.nunca_afirmar",
        rotulo: "Nunca afirmar",
        tipo: "lista",
        ajuda: "Afirmações que seriam exageros.",
        exemplo: "Experiência profissional como desenvolvedor",
      },
    ],
  },
  {
    id: "exclusoes",
    titulo: "Vagas que não quero receber",
    descricao: "Empresas e palavras que eliminam uma vaga antes da revisão.",
    campos: [
      {
        chave: "exclusoes.empresas",
        rotulo: "Empresas excluídas",
        tipo: "lista",
        ajuda: "Uma por linha.",
      },
      {
        chave: "exclusoes.palavras",
        rotulo: "Palavras excluídas",
        tipo: "lista",
        ajuda: "Uma por linha. Se a vaga citar a palavra, ela é descartada.",
        exemplo: "telemarketing ativo\napostas",
      },
    ],
  },
  {
    id: "adendos",
    titulo: "Adendos",
    descricao:
      "Detalhes lembrados depois: casos, conquistas, contextos. Sempre com data.",
    campos: [
      {
        chave: "adendos",
        rotulo: "Adendos",
        tipo: "repetidor",
        rotuloDoItem: "Adendo",
        campos: [
          { chave: "data", rotulo: "Data", tipo: "texto", exemplo: "2026-12-10" },
          {
            chave: "texto",
            rotulo: "Detalhe",
            tipo: "area",
            exemplo: "Identifiquei e corrigi cadastros duplicados de clientes no CRM.",
          },
        ],
      },
    ],
  },
  {
    id: "preferencias",
    titulo: "Preferências",
    descricao: "Como você quer receber as vagas.",
    campos: [
      {
        chave: "receber_email",
        rotulo: "Receber as vagas do dia por e-mail",
        tipo: "marcador",
        ajuda: "Se desmarcar, as vagas continuam aparecendo no painel.",
      },
    ],
  },
];

/* =========================================================
   4. Formulário da família de vagas
   ========================================================= */

export const FONTES_DISPONIVEIS = [
  { valor: "gupy", rotulo: "Gupy (automática)" },
  { valor: "remotive", rotulo: "Remotive (automática, internacional)" },
  { valor: "jobicy", rotulo: "Jobicy (automática, internacional)" },
  { valor: "linkedin", rotulo: "LinkedIn (link de busca pronto)" },
  { valor: "infojobs", rotulo: "InfoJobs (link de busca pronto)" },
  { valor: "programathor", rotulo: "ProgramaThor (link de busca pronto)" },
  { valor: "indeed", rotulo: "Indeed (link de busca pronto)" },
  { valor: "gupy_portal", rotulo: "Portal da Gupy (link de busca pronto)" },
];

export const CAMPOS_DA_FAMILIA = [
  {
    chave: "nome",
    rotulo: "Nome da família",
    tipo: "texto",
    obrigatorio: true,
    ajuda: "Uma área de busca.",
    exemplo: "Atendimento",
  },
  {
    chave: "termos_de_busca",
    rotulo: "Cargos a procurar",
    tipo: "lista",
    obrigatorio: true,
    ajuda:
      "Até 3, um por linha. Só chegam vagas cujo título traz todas as palavras de um destes cargos (o nível, como Júnior ou Pleno, é ignorado). Use os nomes que as empresas usam nos anúncios, em português e em inglês.",
    exemplo: "Analista de atendimento\nCustomer Success\nSuporte ao cliente",
  },
  {
    chave: "palavras_chave",
    rotulo: "Palavras-chave importantes",
    tipo: "lista",
    ajuda:
      "Competências que você quer ver nas vagas, uma por linha. Entram na revisão de cobertura.",
    exemplo: "CRM\nInglês",
  },
  {
    chave: "modalidades",
    rotulo: "Modalidades",
    tipo: "caixas",
    opcoes: MODALIDADES,
    ajuda: "Vagas de modalidade diferente são descartadas.",
  },
  {
    chave: "localidade",
    rotulo: "Localidade",
    tipo: "texto",
    ajuda:
      "Cidade para vagas híbridas ou presenciais. Deixe vazio para buscar no Brasil todo.",
    exemplo: "Belo Horizonte, MG",
  },
  {
    chave: "nivel",
    rotulo: "Nível",
    tipo: "selecao",
    opcoes: ["Estágio", "Júnior", "Pleno", "Sênior", "Qualquer"].map((nivel) => ({
      valor: nivel,
      rotulo: nivel,
    })),
  },
  {
    chave: "idiomas_da_vaga",
    rotulo: "Idiomas das vagas",
    tipo: "caixas",
    opcoes: [
      { valor: "pt", rotulo: "Português" },
      { valor: "en", rotulo: "Inglês" },
    ],
    ajuda: "Marque inglês para incluir vagas internacionais.",
  },
  {
    chave: "prioridade_idioma",
    rotulo: "Priorizar vagas em",
    tipo: "selecao",
    vazio: "Sem preferência",
    opcoes: [
      { valor: "pt", rotulo: "Português (Brasil)" },
      { valor: "en", rotulo: "Inglês" },
    ],
    ajuda:
      "As vagas neste idioma são enviadas primeiro. As outras só completam o dia se faltarem vagas no idioma escolhido.",
  },
  {
    chave: "prioridade_modalidade",
    rotulo: "Priorizar a modalidade",
    tipo: "selecao",
    vazio: "Sem preferência",
    opcoes: MODALIDADES,
    ajuda:
      "Entre as modalidades marcadas acima, esta vem primeiro. O idioma escolhido pesa mais que a modalidade.",
  },
  {
    chave: "fontes",
    rotulo: "Fontes",
    tipo: "caixas",
    opcoes: FONTES_DISPONIVEIS,
    ajuda:
      "Automáticas: o sistema busca e envia as vagas. Link de busca pronto: o site não permite coleta automática, então você recebe a busca já filtrada para abrir.",
  },
  {
    chave: "pontuacao_minima",
    rotulo: "Pontuação mínima",
    tipo: "faixa",
    ajuda:
      "Só vagas com compatibilidade igual ou maior são enviadas. Comece com 40 e ajuste.",
  },
  {
    chave: "ativa",
    rotulo: "Família ativa",
    tipo: "marcador",
    ajuda: "Desmarque para pausar a busca sem apagar a família.",
  },
];

/* =========================================================
   5. Status das candidaturas
   ========================================================= */

export const STATUS_DAS_CANDIDATURAS = [
  { valor: "salva", rotulo: "Salva" },
  { valor: "candidatei", rotulo: "Candidatei-me" },
  { valor: "entrevista", rotulo: "Em entrevista" },
  { valor: "proposta", rotulo: "Proposta" },
  { valor: "recusada", rotulo: "Recusada" },
  { valor: "encerrada", rotulo: "Encerrada" },
];
