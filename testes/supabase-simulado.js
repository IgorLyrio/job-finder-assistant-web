/*
 * Supabase simulado para os testes de interface.
 * Substitui a biblioteca do CDN durante os testes (via Playwright),
 * guardando os dados em memória em window.__banco.
 * Implementa só o que o site usa.
 */

const banco = (window.__banco = {
  usuarios: [{ id: "u1", email: "ana@exemplo.com", senha: "senha1234", ativo: true }],
  sessao: null,
  codigoEnviado: null,
  planos: [
    {
      id: "gratuito",
      nome: "Gratuito",
      preco_centavos: 0,
      envios_por_dia_por_familia: 3,
      max_familias: 3,
      disponivel: true,
      ordem: 1,
    },
    {
      id: "essencial",
      nome: "Essencial",
      preco_centavos: 2500,
      envios_por_dia_por_familia: 9,
      max_familias: 3,
      disponivel: false,
      ordem: 2,
    },
    {
      id: "profissional",
      nome: "Profissional",
      preco_centavos: 5000,
      envios_por_dia_por_familia: 20,
      max_familias: 3,
      disponivel: false,
      ordem: 3,
    },
  ],
  perfis: [],
  familias: [],
  vagas: [],
  entregas: [],
  candidaturas: [],
  chamadasDaFuncao: 0,
});

function perfilVazio(usuario) {
  return {
    id: usuario.id,
    nome: null,
    direcao_de_carreira: [],
    modalidades: [],
    contato: { email: usuario.email },
    experiencias: [],
    formacao: [],
    certificacoes: [],
    competencias: { domino: [], uso: [], estudei: [], outras: [] },
    projetos: [],
    idiomas: [],
    lacunas: [],
    regras_de_comunicacao: { nunca_incluir: [], nunca_citar: [], nunca_afirmar: [] },
    adendos: [],
    exclusoes: { empresas: [], palavras: [] },
    receber_email: true,
    plano_id: "gratuito",
    perfil_completo: false,
  };
}

banco.perfis.push(perfilVazio(banco.usuarios[0]));

// Mantém os dados entre páginas (cadastro → painel) durante o teste.
const guardado = sessionStorage.getItem("banco-simulado");
if (guardado) Object.assign(banco, JSON.parse(guardado));
const salvar = () => sessionStorage.setItem("banco-simulado", JSON.stringify(banco));

let contadorDeIds = 100;
const novoId = () => `id-${(contadorDeIds += 1)}`;
const erro = (message, hint) => ({ data: null, error: { message, hint } });

/* ---------- Construtor de consultas ---------- */

class Consulta {
  constructor(tabela) {
    this.tabela = tabela;
    this.filtros = [];
    this.operacao = "select";
    this.unico = false;
  }

  select(colunas = "*") {
    if (this.operacao === "select") this.colunas = colunas;
    return this;
  }
  insert(dados) {
    this.operacao = "insert";
    this.dados = dados;
    return this;
  }
  update(dados) {
    this.operacao = "update";
    this.dados = dados;
    return this;
  }
  delete() {
    this.operacao = "delete";
    return this;
  }
  eq(coluna, valor) {
    this.filtros.push((linha) => linha[coluna] === valor);
    return this;
  }
  order() {
    return this;
  }
  limit() {
    return this;
  }
  single() {
    this.unico = true;
    return this;
  }
  maybeSingle() {
    this.unico = true;
    return this;
  }

  linhasVisiveis() {
    const usuario = banco.sessao?.user?.id;
    const tabela = banco[this.tabela];
    const doUsuario = (linha) =>
      this.tabela === "planos" || linha.usuario_id === usuario || linha.id === usuario;

    return tabela
      .filter(doUsuario)
      .filter((linha) => this.filtros.every((filtro) => filtro(linha)));
  }

  executar() {
    const tabela = banco[this.tabela];

    if (this.operacao === "insert") {
      const linhas = (Array.isArray(this.dados) ? this.dados : [this.dados]).map(
        (linha) => ({
          id: novoId(),
          criado_em: new Date().toISOString(),
          atualizado_em: new Date().toISOString(),
          ...linha,
        }),
      );

      if (this.tabela === "familias") {
        const total = banco.familias.filter(
          (familia) => familia.usuario_id === banco.sessao.user.id,
        ).length;
        if (total >= 3)
          return erro("Seu plano permite até 3 famílias de vagas.", "limite_familias");
      }

      tabela.push(...linhas);
      return { data: this.unico ? linhas[0] : linhas, error: null };
    }

    const linhas = this.linhasVisiveis();

    if (this.operacao === "update") {
      linhas.forEach((linha) => Object.assign(linha, this.dados));
      return { data: linhas, error: null };
    }

    if (this.operacao === "delete") {
      banco[this.tabela] = tabela.filter((linha) => !linhas.includes(linha));
      return { data: linhas, error: null };
    }

    let resultado = linhas.map((linha) => ({ ...linha }));

    if (this.tabela === "perfis" && this.colunas.includes("plano:planos")) {
      resultado = resultado.map((linha) => ({
        ...linha,
        plano: banco.planos.find((plano) => plano.id === linha.plano_id),
      }));
    }

    if (this.tabela === "entregas" && this.colunas.includes("vaga:vagas")) {
      resultado = resultado.map((linha) => ({
        ...linha,
        vaga: banco.vagas.find((vaga) => vaga.id === linha.vaga_id),
      }));
    }

    return { data: this.unico ? (resultado[0] ?? null) : resultado, error: null };
  }

  then(resolver, rejeitar) {
    const resultado = this.executar();
    if (this.operacao !== "select") salvar();
    return Promise.resolve(resultado).then(resolver, rejeitar);
  }
}

/* ---------- Cliente ---------- */

export function createClient() {
  const salva = sessionStorage.getItem("sessao-simulada");
  if (salva) banco.sessao = JSON.parse(salva);

  const entrarComo = (usuario) => {
    banco.sessao = { user: { id: usuario.id, email: usuario.email } };
    sessionStorage.setItem("sessao-simulada", JSON.stringify(banco.sessao));
    salvar();
    return { data: { session: banco.sessao }, error: null };
  };

  return {
    from: (tabela) => new Consulta(tabela),

    async rpc(nome, parametros) {
      if (nome === "assinar_plano") {
        const plano = banco.planos.find((item) => item.id === parametros.plano_escolhido);
        if (!plano.disponivel)
          return erro(`O plano ${plano.nome} estará disponível em breve.`, "em_breve");
        return { data: plano.id, error: null };
      }

      if (nome === "envios_restantes_hoje") {
        return {
          data: banco.familias.map((familia) => {
            const usados = banco.entregas.filter(
              (entrega) => entrega.familia_id === familia.id,
            ).length;
            return {
              familia_id: familia.id,
              nome: familia.nome,
              limite: 3,
              usados,
              restantes: 3 - usados,
            };
          }),
          error: null,
        };
      }

      return erro(`rpc desconhecida: ${nome}`);
    },

    functions: {
      async invoke() {
        banco.chamadasDaFuncao += 1;
        return {
          data: { modo: "manual", entregues: 0, emailEnviado: false, falhas: [] },
          error: null,
        };
      },
    },

    auth: {
      onAuthStateChange() {
        return { data: { subscription: { unsubscribe() {} } } };
      },
      async getSession() {
        return { data: { session: banco.sessao } };
      },
      async signInWithPassword({ email, password }) {
        const usuario = banco.usuarios.find(
          (item) => item.email === email && item.senha === password,
        );
        if (!usuario) return erro("Invalid login credentials");
        if (!usuario.ativo) return erro("Email not confirmed");
        return entrarComo(usuario);
      },
      async signUp({ email, password }) {
        if (banco.usuarios.some((item) => item.email === email))
          return erro("User already registered");
        const usuario = { id: novoId(), email, senha: password, ativo: false };
        banco.usuarios.push(usuario);
        banco.perfis.push(perfilVazio(usuario));
        banco.codigoEnviado = "123456";
        salvar();
        return { data: { user: usuario }, error: null };
      },
      async verifyOtp({ email, token }) {
        const usuario = banco.usuarios.find((item) => item.email === email);
        if (!usuario || token !== banco.codigoEnviado)
          return erro("Token has expired or is invalid");
        usuario.ativo = true;
        return entrarComo(usuario);
      },
      async resend() {
        banco.codigoEnviado = "654321";
        return { data: {}, error: null };
      },
      async resetPasswordForEmail() {
        return { data: {}, error: null };
      },
      async updateUser() {
        return { data: {}, error: null };
      },
      async signOut() {
        banco.sessao = null;
        sessionStorage.removeItem("sessao-simulada");
        salvar();
        return { error: null };
      },
    },
  };
}
