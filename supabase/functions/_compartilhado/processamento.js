/*
 * Job Finder Assistant (web) — processamento da busca de um candidato
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Coordena a busca, a seleção, o registro das entregas e o e-mail.
 * Recebe as dependências (banco, fontes, IA, e-mail) por parâmetro,
 * para que a lógica possa ser testada sem internet e sem Supabase.
 *
 * Sumário
 *   1. Datas e filtros
 *   2. Busca nas fontes, com cache
 *   3. Processamento de um candidato
 */

import { gerarProfileTruth } from "./perfil-markdown.js";
import { montarLinksDeBusca } from "./links-de-busca.js";
import { montarEmail } from "./email.js";
import { selecionarVagas } from "./selecao.js";
import { contemTermo, normalizar } from "./texto.js";

const HORAS_DE_CACHE = { padrao: 6, remotive: 12 };
const MAX_TERMOS_POR_FAMILIA = 3;

/* =========================================================
   1. Datas e filtros
   ========================================================= */

// Data de hoje no horário de Brasília, no formato AAAA-MM-DD.
export function hojeEmBrasilia(agora = new Date()) {
  return agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

// Traduz as escolhas da família para os filtros que as fontes entendem.
export function filtrosDaFamilia(familia) {
  const modalidades = familia.modalidades ?? [];
  const somenteEmPortugues = (familia.idiomas_da_vaga ?? ["pt"]).every(
    (idioma) => idioma === "pt",
  );

  return {
    somenteRemoto: modalidades.length === 1 && modalidades[0] === "remoto",
    incluirHibrido: modalidades.includes("hibrido"),
    paisJobgether: somenteEmPortugues ? "brazil" : "anywhere",
  };
}

// Todas as palavras relevantes do termo aparecem no título ou na descrição?
function vagaCombinaComTermo(vaga, termo) {
  const texto = normalizar(`${vaga.titulo} ${vaga.descricao}`);
  const palavras = normalizar(termo)
    .split(" ")
    .filter((palavra) => palavra.length > 2);

  return palavras.every((palavra) => contemTermo(texto, palavra));
}

/* =========================================================
   2. Busca nas fontes, com cache
   ========================================================= */

async function buscarComCache(dependencias, chaveDaFonte, termo, filtros) {
  const { banco, fontes, agora } = dependencias;
  const fonte = fontes[chaveDaFonte];

  // O Remotive é baixado inteiro uma vez e filtrado aqui, para consultar pouco.
  const buscaCompleta = chaveDaFonte === "remotive";
  const chaveDoCache = buscaCompleta
    ? "remotive:todas"
    : `${chaveDaFonte}:${normalizar(termo)}:${JSON.stringify(filtros)}`;

  const horas = HORAS_DE_CACHE[chaveDaFonte] ?? HORAS_DE_CACHE.padrao;
  const emCache = await banco.lerCache(chaveDoCache);
  const cacheValido =
    emCache && agora() - new Date(emCache.buscado_em).getTime() < horas * 60 * 60 * 1000;

  let vagas;

  if (cacheValido) {
    vagas = emCache.vagas;
  } else {
    vagas = await fonte.buscar(buscaCompleta ? "" : termo, filtros);
    await banco.gravarCache(chaveDoCache, vagas);
  }

  return buscaCompleta ? vagas.filter((vaga) => vagaCombinaComTermo(vaga, termo)) : vagas;
}

export async function buscarVagasDaFamilia(dependencias, familia) {
  const filtros = filtrosDaFamilia(familia);
  const termos = (familia.termos_de_busca ?? []).slice(0, MAX_TERMOS_POR_FAMILIA);
  const fontesEscolhidas = (familia.fontes ?? []).filter(
    (fonte) => dependencias.fontes[fonte],
  );

  const encontradas = [];
  const falhas = [];

  for (const fonte of fontesEscolhidas) {
    for (const termo of termos) {
      try {
        encontradas.push(...(await buscarComCache(dependencias, fonte, termo, filtros)));
      } catch (erro) {
        // Uma fonte fora do ar não impede as outras.
        falhas.push(`${fonte} (${termo}): ${erro.message}`);
      }
    }
  }

  return { encontradas, falhas };
}

/* =========================================================
   3. Processamento de um candidato
   ========================================================= */

/**
 * @returns {Promise<{ entregues: number, emailEnviado: boolean, falhas: string[] }>}
 */
export async function processarUsuario(dependencias, perfil) {
  const { banco, ia, email, urlDoPainel, agora } = dependencias;
  const dia = hojeEmBrasilia(new Date(agora()));

  const limite = await banco.limiteDoPlano(perfil.plano_id);
  const familias = await banco.familiasAtivas(perfil.id);
  const profileTruth = gerarProfileTruth(perfil);

  const resultadoPorFamilia = [];
  const falhas = [];
  const idsDasEntregas = [];

  for (const familia of familias) {
    const usadasHoje = await banco.contarEntregasHoje(familia.id, dia);
    const restantes = Math.max(limite - usadasHoje, 0);
    const links = montarLinksDeBusca(familia);

    if (restantes === 0) {
      continue;
    }

    const { encontradas, falhas: falhasDaBusca } = await buscarVagasDaFamilia(
      dependencias,
      familia,
    );
    falhas.push(...falhasDaBusca);

    const vagasSalvas = await banco.salvarVagas(encontradas);
    const jaEntregues = await banco.idsJaEntregues(familia.id);

    const selecionadas = await selecionarVagas({
      perfil,
      familia,
      vagas: vagasSalvas,
      jaEntregues,
      restantes,
      agora: agora(),
      avaliarComIa: ia ? (vaga) => ia(profileTruth, vaga) : undefined,
    });

    const registradas = [];

    for (const item of selecionadas) {
      try {
        const id = await banco.registrarEntrega({
          usuario_id: perfil.id,
          familia_id: familia.id,
          vaga_id: item.vaga.id,
          dia,
          ...item.avaliacao,
        });

        idsDasEntregas.push(id);
        registradas.push(item);
      } catch (erro) {
        // O banco recusou (por exemplo, limite atingido por outra busca simultânea).
        falhas.push(`entrega recusada: ${erro.message}`);
        break;
      }
    }

    resultadoPorFamilia.push({ nome: familia.nome, selecionadas: registradas, links });
  }

  const totalEntregue = idsDasEntregas.length;
  let emailEnviado = false;

  if (totalEntregue > 0 && perfil.receber_email && email) {
    try {
      const mensagem = montarEmail({
        nome: perfil.nome,
        familias: resultadoPorFamilia,
        urlDoPainel,
      });
      await email.enviar({ para: await banco.emailDeLogin(perfil.id), ...mensagem });
      await banco.marcarEmailEnviado(idsDasEntregas);
      emailEnviado = true;
    } catch (erro) {
      falhas.push(`e-mail: ${erro.message}`);
    }
  }

  return { entregues: totalEntregue, emailEnviado, falhas };
}
