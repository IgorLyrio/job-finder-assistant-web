/*
 * Job Finder Assistant (web) — agendamento da busca diária
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Rode este arquivo no SQL Editor do Supabase DEPOIS de publicar a função
 * buscar-vagas. Antes, troque os dois valores marcados com <...>:
 *   <ID_DO_PROJETO>         aparece no endereço do projeto: https://<ID>.supabase.co
 *   <SEGREDO_AGENDAMENTO>   o mesmo texto cadastrado nos Secrets da função
 *
 * A função roda a cada 15 minutos entre 7h e 9h45 (horário de Brasília).
 * Cada execução processa um lote de candidatos; assim todos recebem as
 * vagas pela manhã, mesmo com muitos usuários.
 */

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 10h a 12h45 em UTC = 7h a 9h45 em Brasília.
select cron.schedule(
  'buscar-vagas-diario',
  '*/15 10-12 * * *',
  $$
  select net.http_post(
    url := 'https://<ID_DO_PROJETO>.supabase.co/functions/v1/buscar-vagas',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-segredo-agendamento', '<SEGREDO_AGENDAMENTO>'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000
  );
  $$
);

-- Limpeza semanal: apaga o cache de fontes com mais de 2 dias
-- e o registro de buscas manuais com mais de 7 dias.
select cron.schedule(
  'limpeza-semanal',
  '0 6 * * 0',
  $$
  delete from public.cache_de_fontes where buscado_em < now() - interval '2 days';
  delete from public.buscas_manuais where feita_em < now() - interval '7 days';
  $$
);

-- Para conferir os agendamentos:   select * from cron.job;
-- Para remover um agendamento:     select cron.unschedule('buscar-vagas-diario');
