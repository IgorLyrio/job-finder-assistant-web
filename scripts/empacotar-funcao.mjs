/*
 * Job Finder Assistant (web) — empacota a função buscar-vagas num arquivo só
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * O editor de funções do painel do Supabase recebe um único arquivo.
 * Este script junta index.ts com os módulos de _compartilhado/ e grava
 * o resultado em supabase/functions/buscar-vagas/empacotado/index.ts.
 *
 * O código que se edita continua organizado em vários arquivos;
 * o empacotado é gerado e não deve ser editado à mão.
 *
 * Como rodar (na pasta do projeto):
 *   cd testes && npm install && cd ..
 *   node scripts/empacotar-funcao.mjs
 */

import { build } from "../testes/node_modules/esbuild/lib/main.js";

const ENTRADA = "supabase/functions/buscar-vagas/index.ts";
const SAIDA = "supabase/functions/buscar-vagas/empacotado/index.ts";

const AVISO = `/*
 * ARQUIVO GERADO por scripts/empacotar-funcao.mjs — não edite à mão.
 * Job Finder Assistant (web) — função buscar-vagas em um único arquivo,
 * para publicar pelo editor do painel do Supabase.
 * © 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados.
 *
 * A verificação de tipos é feita no código organizado (buscar-vagas/index.ts);
 * aqui ela é desligada porque os módulos em JavaScript não têm tipos.
 */
// @ts-nocheck`;

await build({
  entryPoints: [ENTRADA],
  outfile: SAIDA,
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  // Pacotes "npm:" são resolvidos pelo próprio Supabase na hora da publicação.
  external: ["npm:*"],
  banner: { js: AVISO },
  legalComments: "none",
});

console.log(`Função empacotada em ${SAIDA}`);
