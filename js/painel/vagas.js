/*
 * Job Finder Assistant (web) — passo 3: vagas do dia
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Mostra as vagas entregues em cada família, com a revisão de cobertura,
 * o link e a descrição, além dos links de busca prontos.
 * A candidatura é feita pelo candidato no site da vaga.
 */

import { avisar, escapar, supabase, traduzirErro } from "../cliente.js";
import { montarLinksDeBusca } from "../../supabase/functions/_compartilhado/links-de-busca.js";
import { abrirDocumento, gerarDocumento } from "./documentos.js";
import { carregarFamilias } from "./familias.js";

const NOMES_DAS_FONTES = {
  gupy: "Gupy",
  jobgether: "Jobgether",
  remotive: "Remotive",
  jobicy: "Jobicy",
};

/* ---------- Banco ---------- */

async function carregarDados(usuarioId) {
  const [familias, restantes, entregas, candidaturas] = await Promise.all([
    carregarFamilias(usuarioId),
    supabase.rpc("envios_restantes_hoje"),
    supabase
      .from("entregas")
      .select("*, vaga:vagas(*)")
      .order("entregue_em", { ascending: false })
      .limit(150),
    supabase.from("candidaturas").select("id, entrega_id"),
  ]);

  if (restantes.error) throw restantes.error;
  if (entregas.error) throw entregas.error;
  if (candidaturas.error) throw candidaturas.error;

  // Vaga já salva em candidaturas: entrega_id → id da candidatura.
  const salvas = new Map(
    candidaturas.data
      .filter((candidatura) => candidatura.entrega_id)
      .map((candidatura) => [candidatura.entrega_id, candidatura.id]),
  );

  return { familias, restantes: restantes.data, entregas: entregas.data, salvas };
}

async function buscarAgora() {
  const { data, error } = await supabase.functions.invoke("buscar-vagas", { body: {} });

  if (error) {
    // Erros da função trazem a mensagem em português no corpo da resposta.
    const corpo = await error.context?.json?.().catch(() => null);
    throw new Error(corpo?.erro ?? error.message);
  }

  return data;
}

async function salvarCandidatura(usuarioId, entrega) {
  const { data, error } = await supabase
    .from("candidaturas")
    .insert({
      usuario_id: usuarioId,
      entrega_id: entrega.id,
      titulo: entrega.vaga.titulo,
      empresa: entrega.vaga.empresa,
      url: entrega.vaga.url,
      status: "salva",
    })
    .select("id")
    .single();

  if (error) throw error;
  return data.id;
}

/* ---------- Partes da tela ---------- */

function listaDeCoberturas(itens) {
  if (!itens.length) return "—";

  return itens
    .map(
      (item) =>
        `<span title="${escapar(item.evidencia)}">${escapar(item.requisito)}</span>`,
    )
    .join(", ");
}

function cartaoDaVaga(entrega, salva) {
  const { vaga } = entrega;
  const metodo = entrega.metodo === "ia" ? "Revisão com IA" : "Palavras-chave (sem IA)";
  const classeDaNota =
    entrega.pontuacao >= 70 ? "alta" : entrega.pontuacao >= 45 ? "media" : "baixa";
  const data = new Date(entrega.entregue_em).toLocaleDateString("pt-BR");

  const detalhes = [
    vaga.empresa || "Empresa não informada",
    vaga.local || vaga.modalidade || "local não informado",
    `via ${NOMES_DAS_FONTES[vaga.fonte] ?? vaga.fonte}`,
    `entregue em ${data}`,
  ];

  return `
    <article class="cartao vaga" data-entrega="${entrega.id}">
      <div class="cabecalho-do-cartao">
        <div>
          <h4>${escapar(vaga.titulo)}</h4>
          <p class="detalhes">${escapar(detalhes.join(" · "))}</p>
        </div>
        <div class="nota ${classeDaNota}" title="Compatibilidade">${entrega.pontuacao}%</div>
      </div>

      <p class="metodo">${metodo}</p>
      ${entrega.resumo ? `<p class="resumo-da-revisao">${escapar(entrega.resumo)}</p>` : ""}

      <dl class="cobertura">
        <dt>Cobertura forte</dt><dd>${listaDeCoberturas(entrega.cobertura_forte)}</dd>
        <dt>Cobertura parcial</dt><dd>${listaDeCoberturas(entrega.cobertura_parcial)}</dd>
        <dt>Lacunas</dt><dd>${escapar(entrega.lacunas.join(", ") || "nenhuma identificada")}</dd>
      </dl>

      <details class="descricao-da-vaga">
        <summary>Ver descrição</summary>
        <p>${escapar(vaga.descricao || "Sem descrição. Abra a vaga para ler os detalhes.")}</p>
      </details>

      <div class="acoes">
        <a class="botao" href="${escapar(vaga.url)}" target="_blank" rel="noopener">Abrir vaga e me candidatar</a>
        <button type="button" class="botao secundario" data-acao="curriculo">Gerar currículo para esta vaga</button>
        <button type="button" class="botao secundario" data-acao="salvar" ${salva ? "disabled" : ""}>${salva ? "Salva em candidaturas" : "Salvar em candidaturas"}</button>
      </div>
    </article>`;
}

function blocoDeLinks(familia) {
  const links = montarLinksDeBusca(familia);

  if (!links.length) return "";

  const itens = links
    .map(
      (link) =>
        `<li><a href="${escapar(link.url)}" target="_blank" rel="noopener">${escapar(link.site)}: ${escapar(link.termo)}</a></li>`,
    )
    .join("");

  return `
    <details class="links-de-busca">
      <summary>Links de busca prontos (vagas das últimas 24 h)</summary>
      <p class="ajuda">Estes sites não permitem coleta automática. Abra o link: a busca já vem filtrada pelo cargo e pela modalidade.</p>
      <ul>${itens}</ul>
    </details>`;
}

/* ---------- Tela ---------- */

function textoDoContador(familia, contagem) {
  if (!contagem) return "";
  if (familia.ativa && contagem.limite === 0) return "Fora do limite do plano";
  return `${contagem.usados} de ${contagem.limite} envios hoje`;
}

export async function mostrarVagas(contexto, area) {
  area.innerHTML = '<p class="carregando">Carregando vagas...</p>';

  if (!contexto.perfil.perfil_completo) {
    area.innerHTML = `
      <div class="cartao alerta">
        <p>Complete o seu perfil para liberar a busca de vagas.</p>
        <button type="button" class="botao" data-ir="perfil">Ir para o perfil</button>
      </div>`;
    return;
  }

  let dados;

  try {
    dados = await carregarDados(contexto.usuario.id);
  } catch (erro) {
    area.innerHTML = `<p class="erro">${escapar(traduzirErro(erro))}</p>`;
    return;
  }

  if (!dados.familias.length) {
    area.innerHTML = `
      <div class="cartao alerta">
        <p>Cadastre pelo menos uma família de vagas para começar.</p>
        <button type="button" class="botao" data-ir="familias">Criar família</button>
      </div>`;
    return;
  }

  area.innerHTML = `
    <div class="cabecalho-da-lista">
      <p>As vagas chegam todo dia pela manhã, por e-mail e aqui. Você também pode buscar agora (uma vez a cada 30 minutos).</p>
      <button type="button" class="botao" id="buscar-agora">Buscar agora</button>
    </div>
    <div class="vagas-por-familia"></div>`;

  const lista = area.querySelector(".vagas-por-familia");

  for (const familia of dados.familias) {
    const contagem = dados.restantes.find((item) => item.familia_id === familia.id);
    const entregas = dados.entregas.filter(
      (entrega) => entrega.familia_id === familia.id,
    );

    const secao = document.createElement("section");
    secao.className = "familia-de-vagas";
    secao.innerHTML = `
      <div class="cabecalho-do-cartao">
        <h3>${escapar(familia.nome)}${familia.ativa ? "" : " (pausada)"}</h3>
        <span class="contador">${textoDoContador(familia, contagem)}</span>
      </div>
      ${blocoDeLinks(familia)}
      ${entregas.map((entrega) => cartaoDaVaga(entrega, dados.salvas.has(entrega.id))).join("") || '<p class="vazio">Nenhuma vaga entregue ainda nesta família.</p>'}`;

    lista.appendChild(secao);
  }

  // Garante a candidatura da vaga (cria como "salva" na primeira vez).
  async function candidaturaDa(entrega) {
    if (!dados.salvas.has(entrega.id)) {
      dados.salvas.set(entrega.id, await salvarCandidatura(contexto.usuario.id, entrega));
      const salvar = lista.querySelector(`[data-entrega="${entrega.id}"] [data-acao="salvar"]`);
      if (salvar) {
        salvar.disabled = true;
        salvar.textContent = "Salva em candidaturas";
      }
    }
    return dados.salvas.get(entrega.id);
  }

  // Salvar vaga nas candidaturas e gerar o currículo adaptado
  lista.addEventListener("click", async (evento) => {
    const botao = evento.target.closest('[data-acao="salvar"], [data-acao="curriculo"]');
    if (!botao) return;

    const id = botao.closest("[data-entrega]").dataset.entrega;
    const entrega = dados.entregas.find((item) => item.id === id);

    if (botao.dataset.acao === "salvar") {
      try {
        await candidaturaDa(entrega);
        avisar(
          "Vaga salva. Atualize o status em Candidaturas quando se candidatar.",
          "sucesso",
        );
      } catch (erro) {
        avisar(traduzirErro(erro), "erro");
      }
      return;
    }

    const textoOriginal = botao.textContent;
    botao.disabled = true;
    botao.textContent = "Gerando currículo... (pode levar 1 minuto)";

    try {
      const documento = await gerarDocumento(await candidaturaDa(entrega), "curriculo", "pt");
      avisar(
        "Currículo gerado e guardado em Candidaturas. Lá você também gera em inglês e o roteiro de entrevista.",
        "sucesso",
      );
      abrirDocumento(documento);
    } catch (erro) {
      avisar(traduzirErro(erro), "erro");
    } finally {
      botao.disabled = false;
      botao.textContent = textoOriginal;
    }
  });

  // Buscar agora
  const botaoBuscar = area.querySelector("#buscar-agora");
  botaoBuscar.addEventListener("click", async () => {
    botaoBuscar.disabled = true;
    botaoBuscar.textContent = "Buscando... (pode levar 1 minuto)";

    try {
      const resultado = await buscarAgora();
      const mensagem = resultado.entregues
        ? `${resultado.entregues} vaga(s) nova(s) entregue(s).`
        : "Nenhuma vaga nova acima da pontuação mínima agora, ou o limite de hoje já foi usado.";
      avisar(mensagem, "sucesso");
      await mostrarVagas(contexto, area);
    } catch (erro) {
      avisar(traduzirErro(erro), "erro");
      botaoBuscar.disabled = false;
      botaoBuscar.textContent = "Buscar agora";
    }
  });
}
