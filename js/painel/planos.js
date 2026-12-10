/*
 * Job Finder Assistant (web) — planos de assinatura
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Os planos pagos já estão definidos e validados no banco
 * (função assinar_plano), mas aparecem como "Em breve"
 * até o meio de pagamento ser integrado.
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

export async function carregarPlanos() {
  const { data, error } = await supabase.from("planos").select("*").order("ordem");

  if (error) throw error;
  return data;
}

export function cartaoDoPlano(plano, planoAtual) {
  const atual = plano.id === planoAtual;
  let botao;

  if (atual) {
    botao =
      '<button type="button" class="botao secundario" disabled>Seu plano atual</button>';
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
        <li><b>${plano.envios_por_dia_por_familia}</b> vagas por dia em cada família</li>
        <li>Até <b>${plano.max_familias}</b> famílias de vagas</li>
        <li>Revisão de cobertura e lacunas em cada vaga</li>
        <li>Links de busca prontos para LinkedIn, InfoJobs e outros</li>
      </ul>
      ${botao}
    </article>`;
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

  area.innerHTML = `
    <p>O plano gratuito já inclui tudo o que o sistema faz. Os planos pagos aumentam o número de vagas enviadas por dia.</p>
    <div class="grade-de-planos">${planos.map((plano) => cartaoDoPlano(plano, contexto.perfil.plano_id)).join("")}</div>`;

  area.querySelector(".grade-de-planos").addEventListener("click", async (evento) => {
    const botao = evento.target.closest("[data-plano]");
    if (!botao) return;

    // A validação fica no banco: hoje ela responde que o plano chega em breve.
    const { data, error } = await supabase.rpc("assinar_plano", {
      plano_escolhido: botao.dataset.plano,
    });

    if (error) {
      avisar(traduzirErro(error), "info");
      return;
    }

    contexto.atualizarPerfil({ ...contexto.perfil, plano_id: data });
    avisar("Plano atualizado.", "sucesso");
    mostrarPlanos(contexto, area);
  });
}
