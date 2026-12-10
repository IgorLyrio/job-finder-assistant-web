/*
 * Job Finder Assistant (web) — seleção das vagas de cada família
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Recebe as vagas encontradas e decide quais serão entregues hoje:
 *   1. descarta vagas antigas, já entregues, excluídas ou de outra modalidade;
 *   2. faz a revisão de cobertura por palavras-chave (rápida, sem custo);
 *   3. se houver IA, reavalia só as melhores candidatas (custo controlado);
 *   4. entrega as de maior pontuação, até o limite restante do dia.
 */

import {
  avaliarPorPalavrasChave,
  modalidadeAceita,
  vagaExcluida,
} from "./compatibilidade.js";

const DIAS_DE_VALIDADE = 7;
const MS_POR_DIA = 24 * 60 * 60 * 1000;

// Quantas vagas a mais a IA avalia além do limite, para ter margem de escolha.
const FOLGA_PARA_IA = 2;

function vagaRecente(vaga, agora) {
  if (!vaga.publicada_em) {
    return true; // Sem data informada: aceita, pois acabou de ser coletada.
  }

  return agora - new Date(vaga.publicada_em).getTime() <= DIAS_DE_VALIDADE * MS_POR_DIA;
}

function compararAvaliacoes(primeira, segunda) {
  if (segunda.avaliacao.pontuacao !== primeira.avaliacao.pontuacao) {
    return segunda.avaliacao.pontuacao - primeira.avaliacao.pontuacao;
  }

  const dataPrimeira = new Date(primeira.vaga.publicada_em ?? 0).getTime();
  const dataSegunda = new Date(segunda.vaga.publicada_em ?? 0).getTime();

  return dataSegunda - dataPrimeira;
}

/**
 * @param {object} opcoes
 * @param {object} opcoes.perfil         perfil do candidato
 * @param {object} opcoes.familia        família de vagas
 * @param {object[]} opcoes.vagas        vagas encontradas (com id do banco)
 * @param {Set<string>} opcoes.jaEntregues ids de vagas já entregues nesta família
 * @param {number} opcoes.restantes      envios que ainda cabem hoje
 * @param {Function} [opcoes.avaliarComIa] função (vaga) => avaliação; ausente = sem IA
 * @param {number} [opcoes.agora]        data atual em milissegundos (para testes)
 */
export async function selecionarVagas({
  perfil,
  familia,
  vagas,
  jaEntregues,
  restantes,
  avaliarComIa,
  agora = Date.now(),
}) {
  if (restantes <= 0) {
    return [];
  }

  // 1. Filtros
  const vistas = new Set();
  const elegiveis = vagas.filter((vaga) => {
    const chave = vaga.id ?? `${vaga.fonte}:${vaga.id_externo}`;

    if (vistas.has(chave) || jaEntregues.has(vaga.id)) {
      return false;
    }

    vistas.add(chave);

    return (
      vagaRecente(vaga, agora) &&
      modalidadeAceita(vaga, familia) &&
      !vagaExcluida(vaga, perfil)
    );
  });

  // 2. Revisão por palavras-chave
  let avaliadas = elegiveis
    .map((vaga) => ({ vaga, avaliacao: avaliarPorPalavrasChave(perfil, familia, vaga) }))
    .sort(compararAvaliacoes);

  // 3. Reavaliação com IA, só para as melhores candidatas
  if (avaliarComIa) {
    const quantidade = restantes + FOLGA_PARA_IA;
    const candidatas = avaliadas.slice(0, quantidade);

    for (const candidata of candidatas) {
      try {
        candidata.avaliacao = await avaliarComIa(candidata.vaga);
      } catch (erro) {
        // A IA falhou nesta vaga: mantém a avaliação por palavras-chave e avisa no resumo.
        candidata.avaliacao.resumo = `${candidata.avaliacao.resumo} (A IA não respondeu: ${erro.message})`;
      }
    }

    avaliadas = [...candidatas.sort(compararAvaliacoes), ...avaliadas.slice(quantidade)];
  }

  // 4. Escolha final
  const minimo = familia.pontuacao_minima ?? 40;

  return avaliadas
    .filter((item) => item.avaliacao.pontuacao >= minimo)
    .slice(0, restantes);
}
