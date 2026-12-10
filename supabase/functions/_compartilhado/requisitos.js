/*
 * Job Finder Assistant (web) — dicionário de requisitos
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Lista de requisitos que costumam aparecer nas vagas, com seus sinônimos.
 * A comparação por palavras-chave procura estes termos na vaga e no perfil.
 * Para incluir um requisito novo, basta acrescentar uma linha na área certa.
 */

export const REQUISITOS = [
  /* ---------- Atendimento e vendas ---------- */
  {
    nome: "Atendimento ao cliente",
    area: "atendimento",
    sinonimos: [
      "atendimento ao cliente",
      "customer service",
      "customer support",
      "client care",
      "suporte ao cliente",
      "sac",
    ],
  },
  {
    nome: "Atendimento por chat",
    area: "atendimento",
    sinonimos: ["chat", "live chat", "whatsapp"],
  },
  {
    nome: "Atendimento por e-mail",
    area: "atendimento",
    sinonimos: [
      "atendimento por e-mail",
      "atendimento por email",
      "email support",
      "suporte por e-mail",
      "tickets",
    ],
  },
  {
    nome: "Atendimento por telefone",
    area: "atendimento",
    sinonimos: ["telefone", "phone", "ligacoes", "call center", "contact center"],
  },
  {
    nome: "Tratamento de reclamações",
    area: "atendimento",
    sinonimos: [
      "reclamacoes",
      "reclamacao",
      "complaints",
      "complaint handling",
      "ouvidoria",
    ],
  },
  {
    nome: "Retenção de clientes",
    area: "atendimento",
    sinonimos: ["retencao", "retention", "churn"],
  },
  {
    nome: "Customer Success",
    area: "atendimento",
    sinonimos: ["customer success", "sucesso do cliente", "onboarding de clientes"],
  },
  {
    nome: "Negociação",
    area: "atendimento",
    sinonimos: ["negociacao", "negotiation", "negociar"],
  },
  { nome: "Vendas", area: "atendimento", sinonimos: ["vendas", "sales", "inside sales"] },
  {
    nome: "Prospecção (SDR/BDR)",
    area: "atendimento",
    sinonimos: ["sdr", "bdr", "prospeccao", "outbound", "cold call"],
  },
  {
    nome: "Métricas de atendimento",
    area: "atendimento",
    sinonimos: ["nps", "csat", "sla", "tma", "first response time"],
  },
  { nome: "Zendesk", area: "atendimento", sinonimos: ["zendesk"] },
  { nome: "Intercom", area: "atendimento", sinonimos: ["intercom"] },
  { nome: "Freshdesk", area: "atendimento", sinonimos: ["freshdesk"] },

  /* ---------- CRM e ferramentas de escritório ---------- */
  { nome: "CRM", area: "ferramentas", sinonimos: ["crm"] },
  { nome: "Salesforce", area: "ferramentas", sinonimos: ["salesforce"] },
  { nome: "HubSpot", area: "ferramentas", sinonimos: ["hubspot"] },
  { nome: "Pipedrive", area: "ferramentas", sinonimos: ["pipedrive"] },
  {
    nome: "Excel",
    area: "ferramentas",
    sinonimos: ["excel", "planilhas", "spreadsheets"],
  },
  {
    nome: "Excel avançado",
    area: "ferramentas",
    sinonimos: [
      "excel avancado",
      "advanced excel",
      "procv",
      "vlookup",
      "tabela dinamica",
      "pivot table",
    ],
  },
  {
    nome: "Pacote Office",
    area: "ferramentas",
    sinonimos: ["pacote office", "microsoft office", "ms office", "word", "powerpoint"],
  },
  {
    nome: "Google Workspace",
    area: "ferramentas",
    sinonimos: ["google workspace", "google sheets", "google docs", "g suite"],
  },
  {
    nome: "Power Automate",
    area: "ferramentas",
    sinonimos: ["power automate", "microsoft flow"],
  },
  { nome: "Power BI", area: "ferramentas", sinonimos: ["power bi", "powerbi"] },
  { nome: "SAP", area: "ferramentas", sinonimos: ["sap"] },
  { nome: "ERP", area: "ferramentas", sinonimos: ["erp", "totvs", "protheus"] },
  { nome: "Slack", area: "ferramentas", sinonimos: ["slack"] },
  { nome: "Jira", area: "ferramentas", sinonimos: ["jira"] },
  { nome: "Notion", area: "ferramentas", sinonimos: ["notion"] },
  { nome: "Trello", area: "ferramentas", sinonimos: ["trello"] },

  /* ---------- Administrativo ---------- */
  {
    nome: "Rotinas administrativas",
    area: "administrativo",
    sinonimos: [
      "rotinas administrativas",
      "administrative",
      "administrativo",
      "back office",
      "backoffice",
    ],
  },
  {
    nome: "Conferência de documentos",
    area: "administrativo",
    sinonimos: [
      "conferencia de documentos",
      "analise de documentos",
      "document review",
      "documentacao",
    ],
  },
  {
    nome: "Digitalização de documentos",
    area: "administrativo",
    sinonimos: ["digitalizacao", "scanning"],
  },
  {
    nome: "Cadastro de dados",
    area: "administrativo",
    sinonimos: ["cadastro", "data entry", "entrada de dados", "atualizacao cadastral"],
  },
  {
    nome: "Validação de dados",
    area: "administrativo",
    sinonimos: [
      "validacao de dados",
      "qualidade de dados",
      "data quality",
      "higienizacao",
    ],
  },
  {
    nome: "Arquivo e organização",
    area: "administrativo",
    sinonimos: ["organizacao de arquivos", "arquivamento", "filing"],
  },
  {
    nome: "Financeiro",
    area: "administrativo",
    sinonimos: [
      "contas a pagar",
      "contas a receber",
      "faturamento",
      "conciliacao bancaria",
      "financeiro",
    ],
  },
  {
    nome: "Recursos humanos",
    area: "administrativo",
    sinonimos: [
      "recursos humanos",
      "departamento pessoal",
      "folha de pagamento",
      "recrutamento",
    ],
  },
  {
    nome: "Redação",
    area: "administrativo",
    sinonimos: ["redacao", "escrita", "writing", "boa comunicacao escrita"],
  },
  {
    nome: "Relatórios",
    area: "administrativo",
    sinonimos: ["relatorios", "reports", "reporting"],
  },
  {
    nome: "Treinamento de equipes",
    area: "administrativo",
    sinonimos: [
      "treinamento de equipes",
      "treinar equipes",
      "training",
      "conduzir treinamentos",
    ],
  },
  {
    nome: "Liderança de equipe",
    area: "administrativo",
    sinonimos: ["lideranca", "supervisao", "gestao de equipe", "team lead", "leadership"],
  },
  {
    nome: "Jurídico",
    area: "administrativo",
    sinonimos: [
      "juridico",
      "paralegal",
      "processos judiciais",
      "pje",
      "escritorio de advocacia",
    ],
  },

  /* ---------- Tecnologia ---------- */
  { nome: "HTML", area: "tecnologia", sinonimos: ["html", "html5"] },
  { nome: "CSS", area: "tecnologia", sinonimos: ["css", "css3", "sass", "tailwind"] },
  {
    nome: "JavaScript",
    area: "tecnologia",
    sinonimos: ["javascript", "js", "ecmascript"],
  },
  { nome: "TypeScript", area: "tecnologia", sinonimos: ["typescript"] },
  {
    nome: "React",
    area: "tecnologia",
    sinonimos: ["react", "reactjs", "react.js", "next.js", "nextjs"],
  },
  { nome: "Angular", area: "tecnologia", sinonimos: ["angular"] },
  { nome: "Vue", area: "tecnologia", sinonimos: ["vue", "vue.js", "vuejs"] },
  {
    nome: "Node.js",
    area: "tecnologia",
    sinonimos: ["node", "node.js", "nodejs", "express"],
  },
  { nome: "C#", area: "tecnologia", sinonimos: ["c#", "csharp"] },
  { nome: ".NET", area: "tecnologia", sinonimos: [".net", "dotnet", "asp.net"] },
  { nome: "Java", area: "tecnologia", sinonimos: ["java", "spring"] },
  {
    nome: "Python",
    area: "tecnologia",
    sinonimos: ["python", "django", "flask", "fastapi"],
  },
  { nome: "PHP", area: "tecnologia", sinonimos: ["php", "laravel"] },
  {
    nome: "SQL",
    area: "tecnologia",
    sinonimos: [
      "sql",
      "mysql",
      "postgresql",
      "postgres",
      "sql server",
      "banco de dados",
      "database",
    ],
  },
  { nome: "NoSQL", area: "tecnologia", sinonimos: ["nosql", "mongodb", "firebase"] },
  {
    nome: "Git",
    area: "tecnologia",
    sinonimos: ["git", "github", "gitlab", "versionamento"],
  },
  {
    nome: "APIs REST",
    area: "tecnologia",
    sinonimos: [
      "api rest",
      "apis rest",
      "rest api",
      "restful",
      "integracao via api",
      "consumo de apis",
    ],
  },
  {
    nome: "Testes de software",
    area: "tecnologia",
    sinonimos: [
      "testes de software",
      "software testing",
      "qa",
      "quality assurance",
      "testes automatizados",
    ],
  },
  {
    nome: "Levantamento de requisitos",
    area: "tecnologia",
    sinonimos: [
      "levantamento de requisitos",
      "requirements gathering",
      "analise de requisitos",
    ],
  },
  {
    nome: "Documentação técnica",
    area: "tecnologia",
    sinonimos: ["documentacao tecnica", "technical documentation"],
  },
  {
    nome: "Metodologias ágeis",
    area: "tecnologia",
    sinonimos: ["scrum", "kanban", "agil", "agile", "metodologias ageis"],
  },
  {
    nome: "Cloud",
    area: "tecnologia",
    sinonimos: ["aws", "azure", "gcp", "google cloud", "cloud"],
  },
  {
    nome: "Docker",
    area: "tecnologia",
    sinonimos: ["docker", "kubernetes", "containers"],
  },
  {
    nome: "Automação de processos",
    area: "tecnologia",
    sinonimos: ["automacao", "automation", "rpa", "n8n", "zapier"],
  },
  {
    nome: "Suporte técnico",
    area: "tecnologia",
    sinonimos: [
      "suporte tecnico",
      "help desk",
      "helpdesk",
      "service desk",
      "suporte n1",
      "suporte n2",
    ],
  },
  { nome: "Redes", area: "tecnologia", sinonimos: ["redes", "networking", "tcp/ip"] },
  {
    nome: "Inteligência artificial",
    area: "tecnologia",
    sinonimos: [
      "inteligencia artificial",
      "machine learning",
      "llm",
      "ia generativa",
      "genai",
    ],
  },

  /* ---------- Idiomas ---------- */
  { nome: "Inglês", area: "idiomas", sinonimos: ["ingles", "english"] },
  { nome: "Espanhol", area: "idiomas", sinonimos: ["espanhol", "spanish"] },

  /* ---------- Formação ---------- */
  {
    nome: "Ensino superior",
    area: "formacao",
    sinonimos: ["ensino superior", "graduacao", "bachelor", "degree", "bacharelado"],
  },
  {
    nome: "Cursando faculdade",
    area: "formacao",
    sinonimos: ["cursando", "estudante de", "internship"],
  },
];
