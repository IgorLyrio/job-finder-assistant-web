/*
 * Job Finder Assistant (web) — agendamento da busca diária
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * Rode este arquivo no SQL Editor do Supabase DEPOIS de publicar a função
 * buscar-vagas e de rodar a migração do segredo (20261210000002).
 * Antes, troque <ID_DO_PROJETO> pelo id que aparece no endereço do
 * projeto: https://<ID>.supabase.co. O segredo é lido do cofre (Vault).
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
      'x-segredo-agendamento', (
        select decrypted_secret
          from vault.decrypted_secrets
         where name = 'segredo_agendamento'
      )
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
