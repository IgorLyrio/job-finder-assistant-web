/*
 * Job Finder Assistant (web) — segredo do agendamento diário
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * O agendamento chama a função buscar-vagas com um segredo, para que
 * ninguém de fora consiga disparar a busca de todos os candidatos.
 * O segredo é gerado aqui, pelo próprio banco, e guardado no cofre
 * do Supabase (Vault). Assim ninguém precisa digitá-lo.
 */

-- Gera o segredo uma única vez (64 caracteres aleatórios).
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'segredo_agendamento') then
    perform vault.create_secret(
      replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
      'segredo_agendamento',
      'Segredo que o agendamento diário envia à função buscar-vagas'
    );
  end if;
end;
$$;

-- Só a função do servidor (service_role) consegue ler o segredo.
create or replace function public.segredo_do_agendamento()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select decrypted_secret
    from vault.decrypted_secrets
   where name = 'segredo_agendamento';
$$;

revoke execute on function public.segredo_do_agendamento() from public, anon, authenticated;
grant execute on function public.segredo_do_agendamento() to service_role;
