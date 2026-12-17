/*
 * Job Finder Assistant (web) — planos de assinatura
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Os planos pagos já estão definidos e validados no banco
 * (função assinar_plano), mas aparecem como "Em breve"
 * até o meio de pagamento ser integrado.
 * Um código promocional (função resgatar_codigo) libera qualquer
 * plano por um número de dias, mesmo os que ainda estão em breve.
 * Quando um plano pago estiver disponível, a assinatura é feita no
 * Mercado Pago pela função "assinaturas" (o pagamento acontece lá).
 */

import { avisar, escapar, supabase, traduzirErro } from "../cliente.js";

export function formatarPreco(centavos) {
  if (!centavos) return "Grátis";

  const reais = (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
  return `${reais}/mês`;
}

export function formatarData(data) {
  return new Date(data).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

// Frase que explica até quando vale o plano atual.
export function validadeDoPlano(perfil) {
  if (!perfil.plano_expira_em) return "";

  return `Seu plano vale até ${formatarData(perfil.plano_expira_em)}. Depois disso, você volta para o plano gratuito.`;
}

export async function carregarPlanos() {
  const { data, error } = await supabase.from("planos").select("*").order("ordem");

  if (error) throw error;
  return data;
}

export function cartaoDoPlano(plano, planoAtual, temPlanoPromocional = false) {
  const atual = plano.id === planoAtual;
  let botao;

  if (atual) {
    botao =
      '<button type="button" class="botao secundario" disabled>Seu plano atual</button>';
  } else if (temPlanoPromocional && plano.id === "gratuito") {
    // Voltar ao gratuito agora encerraria o prazo do código antes da hora.
    botao =
      '<button type="button" class="botao secundario" disabled>Volta no fim do prazo</button>';
  } else if (!plano.disponivel) {
    botao = `<button type="button" class="botao secundario" data-plano="${escapar(plano.id)}" aria-disabled="true">Em breve</button>`;
  } else {
    botao = `<button type="button" class="botao" data-plano="${escapar(plano.id)}">Assinar</button>`;
  }

  return `
    <article class="cartao plano ${atual ? "atual" : ""} ${plano.disponivel ? "" : "em-breve"}">
      ${plano.disponivel ? "" : '<span class="selo">Em breve</span>'}
      <h3>${escapar(plano.nome)}</h3>
      <p class="preco">${formatarPreco(plano.preco_centavos)}</p>
      <ul>
        ${itensDoLimite(plano)}
        <li>Revisão de cobertura e lacunas em cada vaga</li>
        <li>Links de busca prontos para LinkedIn, InfoJobs e outros</li>
      </ul>
      ${botao}
    </article>`;
}

// Total do dia e famílias. Com menos famílias, o total se divide entre elas.
function itensDoLimite(plano) {
  const total = plano.envios_por_dia_por_familia * plano.max_familias;
  const familias = plano.max_familias === 1 ? "família" : "famílias";
  const itens = [
    `<li><b>${total}</b> vagas por dia</li>`,
    `<li>Até <b>${plano.max_familias}</b> ${familias} de vagas, com ${plano.envios_por_dia_por_familia} vagas em cada</li>`,
  ];

  if (plano.max_familias > 1) {
    itens.push(
      `<li>Com menos famílias, as ${total} vagas se dividem entre as que você usar</li>`,
    );
  }

  return itens.join("\n        ");
}

export async function mostrarPlanos(contexto, area) {
  area.innerHTML = '<p class="carregando">Carregando planos...</p>';

  let planos;

  try {
    planos = await carregarPlanos();
  } catch (erro) {
    area.innerHTML = `<p class="erro">${escapar(traduzirErro(erro))}</p>`;
    return;
  }

  const validade = validadeDoPlano(contexto.perfil);
  const assinatura = await carregarAssinatura(contexto.usuario.id);

  area.innerHTML = `
    <p>O plano gratuito já inclui tudo o que o sistema faz. Os planos pagos aumentam o número de vagas enviadas por dia.</p>
    ${quadroDaAssinatura(assinatura, planos)}
    ${validade ? `<p class="cartao alerta">${escapar(validade)}</p>` : ""}
    <div class="grade-de-planos">${planos.map((plano) => cartaoDoPlano(plano, contexto.perfil.plano_id, Boolean(contexto.perfil.plano_expira_em))).join("")}</div>
    ${formularioDeCodigo()}`;

  ligarFormularioDeCodigo(contexto, area);
  ligarCancelamento(contexto, area);

  area.querySelector(".grade-de-planos").addEventListener("click", async (evento) => {
    const botao = evento.target.closest("[data-plano]");
    if (!botao) return;

    const plano = planos.find((item) => item.id === botao.dataset.plano);

    if (plano?.preco_centavos > 0 && plano.disponivel) {
      await assinarPeloMercadoPago(plano, botao);
      return;
    }

    // Gratuito ou "em breve": a validação fica no banco.
    const { data, error } = await supabase.rpc("assinar_plano", {
      plano_escolhido: botao.dataset.plano,
    });

    if (error) {
      avisar(traduzirErro(error), "info");
      return;
    }

    contexto.atualizarPerfil({
      ...contexto.perfil,
      plano_id: data,
      plano_expira_em: null,
    });
    avisar("Plano atualizado.", "sucesso");
    mostrarPlanos(contexto, area);
  });
}

/* ---------- Código promocional ---------- */

function formularioDeCodigo() {
  return `
    <form class="cartao campos codigo-promocional" id="resgatar-codigo" novalidate>
      <h3>Tem um código promocional?</h3>
      <p class="ajuda">Digite o código como recebeu, por exemplo <b>JFA-AB12-CD34</b>. Ele libera um plano por alguns dias, sem pagamento.</p>
      <div class="faixa">
        <input type="text" name="codigo" autocomplete="off" spellcheck="false"
               maxlength="40" placeholder="JFA-XXXX-XXXX" aria-label="Código promocional">
        <button type="submit" class="botao">Usar código</button>
      </div>
    </form>`;
}

function ligarFormularioDeCodigo(contexto, area) {
  const formulario = area.querySelector("#resgatar-codigo");

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    const codigo = String(new FormData(formulario).get("codigo") ?? "").trim();

    if (!codigo) {
      avisar("Digite o código promocional.", "erro");
      return;
    }

    const botao = formulario.querySelector("button");
    botao.disabled = true;

    const { data, error } = await supabase.rpc("resgatar_codigo", {
      codigo_digitado: codigo,
    });

    botao.disabled = false;

    if (error) {
      avisar(traduzirErro(error), "erro");
      return;
    }

    const resultado = Array.isArray(data) ? data[0] : data;
    await contexto.recarregarPerfil();

    avisar(
      `Código aplicado: plano ${resultado.plano_nome} até ${formatarData(resultado.plano_expira_em)}.`,
      "sucesso",
    );
    mostrarPlanos(contexto, area);
  });
}

/* ---------- Assinatura pelo Mercado Pago ---------- */

const SITUACOES_DA_ASSINATURA = {
  pendente: "Pagamento pendente",
  ativa: "Ativa",
  pausada: "Pausada",
  cancelada: "Cancelada",
};

async function carregarAssinatura(usuarioId) {
  const { data } = await supabase
    .from("assinaturas")
    .select("*")
    .eq("usuario_id", usuarioId)
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data;
}

function quadroDaAssinatura(assinatura, planos) {
  if (!assinatura || assinatura.situacao === "cancelada") return "";

  const plano = planos.find((item) => item.id === assinatura.plano_id);
  const situacao = SITUACOES_DA_ASSINATURA[assinatura.situacao] ?? assinatura.situacao;
  const proxima = assinatura.proxima_cobranca
    ? `<p>Próxima cobrança: <b>${formatarData(assinatura.proxima_cobranca)}</b></p>`
    : "";

  const acao =
    assinatura.situacao === "pendente" && assinatura.link_de_pagamento
      ? `<a class="botao" href="${escapar(assinatura.link_de_pagamento)}">Continuar o pagamento</a>`
      : '<button type="button" class="botao-texto perigo" id="cancelar-assinatura">Cancelar assinatura</button>';

  return `
    <div class="cartao assinatura" id="quadro-da-assinatura">
      <h3>Sua assinatura: plano ${escapar(plano?.nome ?? assinatura.plano_id)}</h3>
      <p>Situação: <b>${escapar(situacao)}</b></p>
      ${proxima}
      ${acao}
    </div>`;
}

// Erros da função chegam com a mensagem no corpo da resposta.
async function mensagemDoErro(error) {
  try {
    const corpo = await error.context?.json?.();
    if (corpo?.erro) return corpo.erro;
  } catch {
    // sem corpo legível: usa a mensagem padrão
  }
  return traduzirErro(error);
}

async function assinarPeloMercadoPago(plano, botao) {
  botao.disabled = true;
  botao.textContent = "Abrindo o Mercado Pago...";

  const { data, error } = await supabase.functions.invoke("assinaturas", {
    body: { acao: "assinar", plano: plano.id },
  });

  if (error || !data?.link) {
    botao.disabled = false;
    botao.textContent = "Assinar";
    avisar(
      error ? await mensagemDoErro(error) : "Não recebi o link de pagamento.",
      "erro",
    );
    return;
  }

  // O pagamento acontece no site do Mercado Pago; depois ele volta para cá.
  window.location.href = data.link;
}

function ligarCancelamento(contexto, area) {
  const botao = area.querySelector("#cancelar-assinatura");
  if (!botao) return;

  botao.addEventListener("click", async () => {
    const confirmado = window.confirm(
      "Cancelar a assinatura? Você continua com o plano até a data da próxima cobrança e depois volta para o gratuito.",
    );
    if (!confirmado) return;

    botao.disabled = true;

    const { error } = await supabase.functions.invoke("assinaturas", {
      body: { acao: "cancelar" },
    });

    if (error) {
      botao.disabled = false;
      avisar(await mensagemDoErro(error), "erro");
      return;
    }

    await contexto.recarregarPerfil();
    avisar("Assinatura cancelada. Nenhuma nova cobrança será feita.", "sucesso");
    mostrarPlanos(contexto, area);
  });
}
