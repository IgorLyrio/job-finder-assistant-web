/*
 * Job Finder Assistant (web) — função "buscar-vagas" (Supabase Edge Function)
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Pode ser chamada de dois jeitos:
 *   1. Pelo agendamento diário (cabeçalho x-segredo-agendamento):
 *      processa um lote de candidatos que ainda não receberam vagas hoje.
 *   2. Pelo painel, quando o candidato clica em "Buscar agora":
 *      processa só ele, no máximo uma vez a cada 30 minutos.
 *
 * O segredo do agendamento fica no cofre do banco (Vault) e é lido pela
 * função segredo_do_agendamento(); ninguém precisa digitá-lo.
 *
 * Variáveis de ambiente (Supabase → Edge Functions → Secrets):
 *   RESEND_CHAVE         chave da API do Resend (envio de e-mails)
 *   EMAIL_REMETENTE      ex.: "Job Finder Assistant <vagas@seudominio.com>"
 *   URL_DO_PAINEL        endereço do painel publicado no GitHub Pages
 *   IA_URL, IA_CHAVE, IA_MODELO   (opcionais) revisão de cobertura com IA
 * SUPABASE_URL e a chave de servidor já vêm prontas no Supabase.
 */

import { createClient } from "npm:@supabase/supabase-js@2";

import { FONTES_AUTOMATICAS } from "../_compartilhado/fontes.js";
import {
  avaliarComIa,
  iaConfigurada,
  lerConfiguracaoDaIa,
} from "../_compartilhado/ia.js";
import { enviarEmail } from "../_compartilhado/email.js";
import { hojeEmBrasilia, processarUsuario } from "../_compartilhado/processamento.js";

const TAMANHO_DO_LOTE = 15;
const INTERVALO_MANUAL_MINUTOS = 30;

const CABECALHOS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

const variavel = (nome: string) => Deno.env.get(nome) ?? "";

// Chave de servidor: usa a antiga (service_role) enquanto existir e, quando o
// Supabase desativá-la, passa para a nova (SUPABASE_SECRET_KEYS, em JSON).
function lerChaveDoServidor() {
  const chaveAntiga = variavel("SUPABASE_SERVICE_ROLE_KEY");

  if (chaveAntiga) {
    return chaveAntiga;
  }

  try {
    const chavesNovas = JSON.parse(variavel("SUPABASE_SECRET_KEYS") || "{}");
    return String(chavesNovas.default ?? Object.values(chavesNovas)[0] ?? "");
  } catch {
    return "";
  }
}

const admin = createClient(variavel("SUPABASE_URL"), lerChaveDoServidor(), {
  auth: { persistSession: false },
});

function responder(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), { status, headers: CABECALHOS });
}

/* =========================================================
   Acesso ao banco (adaptador usado pelo processamento)
   ========================================================= */

// Interrompe com uma mensagem clara se o banco devolver erro ou nenhum dado.
function falharSeErro<T>({ data, error }: { data: T; error: unknown }): NonNullable<T> {
  if (error) {
    throw new Error((error as { message?: string }).message ?? String(error));
  }

  if (data === null || data === undefined) {
    throw new Error("O banco não devolveu dados.");
  }

  return data;
}

const banco = {
  async lerCache(chave: string) {
    const { data } = await admin
      .from("cache_de_fontes")
      .select("vagas, buscado_em")
      .eq("chave", chave)
      .maybeSingle();
    return data;
  },

  async gravarCache(chave: string, vagas: unknown[]) {
    await admin
      .from("cache_de_fontes")
      .upsert({ chave, vagas, buscado_em: new Date().toISOString() });
  },

  async salvarVagas(vagas: Record<string, unknown>[]) {
    if (!vagas.length) return [];

    // Remove repetidas antes de gravar (a mesma vaga pode vir de termos diferentes).
    const unicas = [
      ...new Map(
        vagas.map((vaga) => [`${vaga.fonte}:${vaga.id_externo}`, vaga]),
      ).values(),
    ];

    return falharSeErro(
      await admin
        .from("vagas")
        .upsert(unicas, { onConflict: "fonte,id_externo" })
        .select(
          "id, fonte, id_externo, titulo, empresa, local, modalidade, url, descricao, publicada_em",
        ),
    );
  },

  async idsJaEntregues(familiaId: string) {
    const linhas = falharSeErro(
      await admin.from("entregas").select("vaga_id").eq("familia_id", familiaId),
    );
    return new Set(linhas.map((linha: { vaga_id: string }) => linha.vaga_id));
  },

  async contarEntregasHoje(familiaId: string, dia: string) {
    const { count } = await admin
      .from("entregas")
      .select("id", { count: "exact", head: true })
      .eq("familia_id", familiaId)
      .eq("dia", dia);
    return count ?? 0;
  },

  async limiteDoPlano(planoId: string) {
    const plano = falharSeErro(
      await admin
        .from("planos")
        .select("envios_por_dia_por_familia")
        .eq("id", planoId)
        .single(),
    );
    return plano.envios_por_dia_por_familia;
  },

  async familiasAtivas(usuarioId: string) {
    return falharSeErro(
      await admin
        .from("familias")
        .select("*")
        .eq("usuario_id", usuarioId)
        .eq("ativa", true)
        .order("criado_em"),
    );
  },

  async registrarEntrega(entrega: Record<string, unknown>) {
    const linha = falharSeErro(
      await admin
        .from("entregas")
        .insert({
          usuario_id: entrega.usuario_id,
          familia_id: entrega.familia_id,
          vaga_id: entrega.vaga_id,
          dia: entrega.dia,
          pontuacao: entrega.pontuacao,
          metodo: entrega.metodo,
          cobertura_forte: entrega.cobertura_forte,
          cobertura_parcial: entrega.cobertura_parcial,
          lacunas: entrega.lacunas,
          resumo: entrega.resumo,
        })
        .select("id")
        .single(),
    );
    return linha.id;
  },

  async marcarEmailEnviado(ids: string[]) {
    await admin.from("entregas").update({ email_enviado: true }).in("id", ids);
  },

  async emailDeLogin(usuarioId: string) {
    const { data } = await admin.auth.admin.getUserById(usuarioId);
    return data.user?.email ?? "";
  },
};

/* =========================================================
   Montagem das dependências
   ========================================================= */

function montarDependencias() {
  const configuracaoDaIa = lerConfiguracaoDaIa(variavel);
  const chaveDoEmail = variavel("RESEND_CHAVE");

  return {
    banco,
    fontes: FONTES_AUTOMATICAS,
    agora: () => Date.now(),
    urlDoPainel: variavel("URL_DO_PAINEL"),
    ia: iaConfigurada(configuracaoDaIa)
      ? (profileTruth: string, vaga: unknown) =>
          avaliarComIa(configuracaoDaIa, profileTruth, vaga)
      : undefined,
    email: chaveDoEmail
      ? {
          enviar: (mensagem: {
            para: string;
            assunto: string;
            html: string;
            texto: string;
          }) =>
            enviarEmail({
              chave: chaveDoEmail,
              remetente: variavel("EMAIL_REMETENTE"),
              ...mensagem,
            }),
        }
      : undefined,
  };
}

/* =========================================================
   Identificação de quem chamou
   ========================================================= */

async function identificarUsuario(requisicao: Request) {
  const token = requisicao.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return null;

  const { data } = await admin.auth.getUser(token);
  return data.user ?? null;
}

async function buscaManualPermitida(usuarioId: string) {
  const desde = new Date(Date.now() - INTERVALO_MANUAL_MINUTOS * 60 * 1000).toISOString();
  const { count } = await admin
    .from("buscas_manuais")
    .select("id", { count: "exact", head: true })
    .eq("usuario_id", usuarioId)
    .gte("feita_em", desde);

  return (count ?? 0) === 0;
}

/* =========================================================
   Modos de execução
   ========================================================= */

async function executarAgendado() {
  const dia = hojeEmBrasilia();
  const dependencias = montarDependencias();

  const perfis = falharSeErro(
    await admin
      .from("perfis")
      .select("*")
      .eq("perfil_completo", true)
      .or(`ultima_busca_automatica.is.null,ultima_busca_automatica.lt.${dia}`)
      .limit(TAMANHO_DO_LOTE),
  );

  const resultados = [];

  for (const perfil of perfis) {
    // Marca antes de processar: se der erro, o lote seguinte não repete este candidato.
    await admin
      .from("perfis")
      .update({ ultima_busca_automatica: dia })
      .eq("id", perfil.id);
    resultados.push({
      usuario: perfil.id,
      ...(await processarUsuario(dependencias, perfil)),
    });
  }

  return { modo: "agendado", processados: resultados.length, resultados };
}

async function executarManual(usuarioId: string) {
  if (!(await buscaManualPermitida(usuarioId))) {
    return {
      erro: `Você pode buscar manualmente uma vez a cada ${INTERVALO_MANUAL_MINUTOS} minutos.`,
      status: 429,
    };
  }

  await admin.from("buscas_manuais").insert({ usuario_id: usuarioId });

  const perfil = falharSeErro(
    await admin.from("perfis").select("*").eq("id", usuarioId).single(),
  );

  if (!perfil.perfil_completo) {
    return { erro: "Complete o seu perfil antes de buscar vagas.", status: 400 };
  }

  return { modo: "manual", ...(await processarUsuario(montarDependencias(), perfil)) };
}

/* =========================================================
   Segredo do agendamento
   ========================================================= */

let segredoEmMemoria: string | null = null;

// Lê o segredo do cofre do banco uma vez e guarda enquanto a função estiver ativa.
async function lerSegredoDoAgendamento() {
  if (segredoEmMemoria === null) {
    const { data, error } = await admin.rpc("segredo_do_agendamento");

    if (error) {
      console.error("Não foi possível ler o segredo do agendamento:", error.message);
      return "";
    }

    segredoEmMemoria = String(data ?? "");
  }

  return segredoEmMemoria;
}

async function ehChamadaAgendada(requisicao: Request) {
  const enviado = requisicao.headers.get("x-segredo-agendamento");

  if (!enviado) {
    return false;
  }

  const esperado = await lerSegredoDoAgendamento();
  return esperado.length > 0 && enviado === esperado;
}

/* =========================================================
   Ponto de entrada
   ========================================================= */

Deno.serve(async (requisicao) => {
  if (requisicao.method === "OPTIONS") {
    return new Response("ok", { headers: CABECALHOS });
  }

  try {
    if (await ehChamadaAgendada(requisicao)) {
      return responder(await executarAgendado());
    }

    const usuario = await identificarUsuario(requisicao);

    if (!usuario) {
      return responder({ erro: "Entre na sua conta para buscar vagas." }, 401);
    }

    const resultado = await executarManual(usuario.id);
    return responder(resultado, "status" in resultado ? Number(resultado.status) : 200);
  } catch (erro) {
    console.error(erro);
    return responder({ erro: "Erro interno ao buscar vagas." }, 500);
  }
});
