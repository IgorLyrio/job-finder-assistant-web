/*
 * Testes do banco de dados (limites, planos e segurança por usuário).
 * Roda num Postgres embutido (PGlite), simulando o esquema auth do Supabase.
 *
 * Como rodar: node testes/banco.test.mjs
 */

import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";

const MIGRACAO = new URL(
  "../supabase/migrations/20261210000001_estrutura.sql",
  import.meta.url,
);

// Simula o que o Supabase já traz pronto: esquema auth, papéis e auth.uid().
const SIMULACAO_SUPABASE = `
  create schema auth;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create role authenticated;
  create role anon;
  create role service_role;
  grant usage on schema auth to authenticated, anon;
`;

const USUARIO_A = "11111111-1111-1111-1111-111111111111";
const USUARIO_B = "22222222-2222-2222-2222-222222222222";

let aprovados = 0;

async function teste(nome, funcao) {
  try {
    await funcao();
    aprovados += 1;
    console.log(`  ✔ ${nome}`);
  } catch (erro) {
    console.error(`  ✘ ${nome}\n    ${erro.message}`);
    process.exitCode = 1;
  }
}

// Executa comandos como um usuário logado (papel authenticated + RLS).
async function comoUsuario(banco, usuarioId, sql, parametros = []) {
  await banco.exec(`
    set role authenticated;
    select set_config('request.jwt.claim.sub', '${usuarioId}', false);
  `);

  try {
    return await banco.query(sql, parametros);
  } finally {
    await banco.exec(
      `reset role; select set_config('request.jwt.claim.sub', '', false);`,
    );
  }
}

async function esperarErro(promessa, trecho) {
  await assert.rejects(promessa, (erro) => {
    assert.match(erro.message, trecho);
    return true;
  });
}

/* ---------------------------------------------------------
   Preparação
   --------------------------------------------------------- */

const banco = new PGlite();
await banco.exec(SIMULACAO_SUPABASE);
await banco.exec(readFileSync(MIGRACAO, "utf8"));

await banco.exec(`
  insert into auth.users (id, email) values
    ('${USUARIO_A}', 'a@exemplo.com'),
    ('${USUARIO_B}', 'b@exemplo.com');
`);

console.log("Banco de dados");

/* ---------------------------------------------------------
   Testes
   --------------------------------------------------------- */

await teste("cria o perfil automaticamente no cadastro", async () => {
  const { rows } = await banco.query(
    "select id, plano_id, contato from public.perfis order by id",
  );
  assert.equal(rows.length, 2);
  assert.equal(rows[0].plano_id, "gratuito");
  assert.equal(rows[0].contato.email, "a@exemplo.com");
});

await teste("limita o cadastro a 3 famílias", async () => {
  for (const nome of ["Atendimento", "Administrativo", "Desenvolvimento"]) {
    await comoUsuario(
      banco,
      USUARIO_A,
      "insert into public.familias (usuario_id, nome) values ($1, $2)",
      [USUARIO_A, nome],
    );
  }

  await esperarErro(
    comoUsuario(
      banco,
      USUARIO_A,
      "insert into public.familias (usuario_id, nome) values ($1, 'Quarta')",
      [USUARIO_A],
    ),
    /até 3 famílias/,
  );
});

await teste("limita a 3 entregas por dia em cada família", async () => {
  const { rows } = await banco.query(
    "select id from public.familias where usuario_id = $1 and nome = 'Atendimento'",
    [USUARIO_A],
  );
  const familiaId = rows[0].id;

  for (let numero = 1; numero <= 4; numero += 1) {
    await banco.query(
      `insert into public.vagas (fonte, id_externo, titulo, url)
       values ('teste', $1, 'Vaga ' || $1, 'https://exemplo.com/' || $1)`,
      [String(numero)],
    );
  }

  const { rows: vagas } = await banco.query(
    "select id from public.vagas order by id_externo",
  );

  for (const vaga of vagas.slice(0, 3)) {
    await banco.query(
      `insert into public.entregas (usuario_id, familia_id, vaga_id, pontuacao, metodo)
       values ($1, $2, $3, 80, 'palavras_chave')`,
      [USUARIO_A, familiaId, vaga.id],
    );
  }

  await esperarErro(
    banco.query(
      `insert into public.entregas (usuario_id, familia_id, vaga_id, pontuacao, metodo)
       values ($1, $2, $3, 80, 'palavras_chave')`,
      [USUARIO_A, familiaId, vagas[3].id],
    ),
    /Limite de 3 envios/,
  );
});

await teste("o limite diário volta a valer no dia seguinte", async () => {
  const { rows } = await banco.query(
    "select id from public.familias where usuario_id = $1 and nome = 'Atendimento'",
    [USUARIO_A],
  );
  const { rows: vagas } = await banco.query(
    "select id from public.vagas where id_externo = '4'",
  );

  await banco.query(
    `insert into public.entregas (usuario_id, familia_id, vaga_id, pontuacao, metodo, dia)
     values ($1, $2, $3, 80, 'ia', current_date + 1)`,
    [USUARIO_A, rows[0].id, vagas[0].id],
  );
});

await teste("informa os envios restantes de hoje por família", async () => {
  const { rows } = await comoUsuario(
    banco,
    USUARIO_A,
    "select nome, limite, usados, restantes from public.envios_restantes_hoje()",
  );
  const atendimento = rows.find((linha) => linha.nome === "Atendimento");
  const desenvolvimento = rows.find((linha) => linha.nome === "Desenvolvimento");

  assert.deepEqual(
    {
      limite: atendimento.limite,
      usados: atendimento.usados,
      restantes: atendimento.restantes,
    },
    { limite: 3, usados: 3, restantes: 0 },
  );
  assert.equal(desenvolvimento.restantes, 3);
});

await teste("planos pagos respondem 'em breve'", async () => {
  await esperarErro(
    comoUsuario(banco, USUARIO_A, "select public.assinar_plano('essencial')"),
    /disponível em breve/,
  );
  await esperarErro(
    comoUsuario(banco, USUARIO_A, "select public.assinar_plano('profissional')"),
    /disponível em breve/,
  );
});

await teste("plano pago, quando liberado, exige pagamento", async () => {
  await banco.exec("update public.planos set disponivel = true where id = 'essencial'");

  await esperarErro(
    comoUsuario(banco, USUARIO_A, "select public.assinar_plano('essencial')"),
    /Pagamento ainda não configurado/,
  );

  await banco.exec("update public.planos set disponivel = false where id = 'essencial'");
});

await teste("o usuário não consegue trocar o plano editando o perfil", async () => {
  await esperarErro(
    comoUsuario(
      banco,
      USUARIO_A,
      "update public.perfis set plano_id = 'profissional' where id = $1",
      [USUARIO_A],
    ),
    /só pode ser alterado pela assinatura/,
  );
});

await teste("o plano pago aumenta o limite para 9 envios", async () => {
  // Simula uma assinatura já paga, feita pelo servidor.
  await banco.exec(`
    select set_config('jfa.trocando_plano', 'sim', false);
    update public.perfis set plano_id = 'essencial' where id = '${USUARIO_A}';
    select set_config('jfa.trocando_plano', '', false);
  `);

  const { rows } = await comoUsuario(
    banco,
    USUARIO_A,
    "select limite from public.envios_restantes_hoje() where nome = 'Atendimento'",
  );
  assert.equal(rows[0].limite, 9);
});

await teste("um usuário não vê os dados de outro", async () => {
  const familias = await comoUsuario(banco, USUARIO_B, "select * from public.familias");
  const entregas = await comoUsuario(banco, USUARIO_B, "select * from public.entregas");
  const perfis = await comoUsuario(banco, USUARIO_B, "select id from public.perfis");

  assert.equal(familias.rows.length, 0);
  assert.equal(entregas.rows.length, 0);
  assert.deepEqual(
    perfis.rows.map((linha) => linha.id),
    [USUARIO_B],
  );
});

await teste("o usuário vê só as vagas entregues a ele", async () => {
  const vagasDeA = await comoUsuario(banco, USUARIO_A, "select id from public.vagas");
  const vagasDeB = await comoUsuario(banco, USUARIO_B, "select id from public.vagas");

  assert.equal(vagasDeA.rows.length, 4);
  assert.equal(vagasDeB.rows.length, 0);
});

await teste("o usuário não consegue criar entregas por conta própria", async () => {
  const { rows } = await banco.query(
    "select id from public.familias where nome = 'Administrativo'",
  );
  const { rows: vagas } = await banco.query("select id from public.vagas limit 1");

  await esperarErro(
    comoUsuario(
      banco,
      USUARIO_A,
      `insert into public.entregas (usuario_id, familia_id, vaga_id, pontuacao, metodo)
       values ($1, $2, $3, 99, 'ia')`,
      [USUARIO_A, rows[0].id, vagas[0].id],
    ),
    /permission denied|row-level security/,
  );
});

await teste("visitante sem login só lê os planos", async () => {
  await banco.exec("set role anon;");

  try {
    const planos = await banco.query("select id from public.planos");
    assert.equal(planos.rows.length, 3);
    await esperarErro(banco.query("select * from public.perfis"), /permission denied/);
    await esperarErro(banco.query("select * from public.vagas"), /permission denied/);
    await esperarErro(
      banco.query("select public.assinar_plano('gratuito')"),
      /permission denied/,
    );
  } finally {
    await banco.exec("reset role;");
  }
});

await teste("o cache das fontes fica fechado para o candidato", async () => {
  await esperarErro(
    comoUsuario(banco, USUARIO_A, "select * from public.cache_de_fontes"),
    /permission denied/,
  );
});

console.log(`\n${aprovados} testes aprovados.`);
