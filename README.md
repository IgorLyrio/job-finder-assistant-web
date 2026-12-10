# Job Finder Assistant (web)

Aplicação web que busca, todos os dias, vagas compatíveis com o perfil do candidato e envia por e-mail o link e a descrição de cada uma, com a revisão de cobertura (pontos fortes, parciais e lacunas). A candidatura fica sempre por conta do candidato.

## O que a aplicação faz

- **Cadastro com ativação por código:** e-mail e senha validados, com um código de 6 dígitos enviado por e-mail. Também permite recuperar a senha por código.
- **Perfil verdadeiro:** o candidato responde às mesmas perguntas do `profile_truth.md`: identidade e direção de carreira, contato, experiências (com resultados marcados como medido, estimado ou sem número, e o que não fez), formação, certificações, competências por nível, projetos, idiomas, lacunas, regras de comunicação, exclusões e adendos. Cada campo explica como preencher e traz um exemplo. O perfil pode ser baixado como `profile_truth.md`.
- **Famílias de vagas:** até 3 áreas de busca, cada uma com cargos, modalidade, fontes e pontuação mínima.
- **Busca automática sem login:** Gupy, Jobgether, Remotive e Jobicy.
- **Links de busca prontos:** LinkedIn, InfoJobs, ProgramaThor, Indeed e portal da Gupy. Esses sites não oferecem consulta aberta, ou proíbem coleta automática; o candidato recebe a busca já filtrada para abrir em um clique.
- **Revisão de cobertura:** feita com IA quando houver uma chave configurada. Sem IA, ou se ela falhar, a comparação é feita por palavras-chave, e cada vaga mostra qual método foi usado.
- **Limite diário:** 3 vagas por dia em cada família no plano gratuito, garantido pelo banco de dados.
- **Planos pagos "em breve":** Essencial (R$ 25, 9 vagas por dia por família) e Profissional (R$ 50, 20 vagas por dia por família). A validação já está pronta no banco, mas os planos aparecem como "em breve" até o pagamento ser integrado.
- **Candidaturas:** acompanhamento do status e do próximo passo de cada processo.

## Estrutura

```
job-finder-web/
├── index.html                  # página de apresentação (funcionalidades, planos e dúvidas)
├── entrar.html                 # entrar, criar conta, ativar e recuperar senha
├── painel.html                 # painel do candidato
├── css/
│   └── estilo.css
├── js/
│   ├── config.js               # endereço e chave pública do Supabase
│   ├── cliente.js              # conexão com o Supabase e avisos na tela
│   ├── entrar.js               # cadastro, ativação e login
│   ├── inicio.js               # menu da página inicial no celular
│   └── painel/
│       ├── painel.js           # navegação entre os passos
│       ├── ajuda.js            # instruções e estrutura dos formulários
│       ├── formulario.js       # montador de formulários
│       ├── perfil.js           # passo 1: perfil verdadeiro
│       ├── familias.js         # passo 2: famílias de vagas
│       ├── vagas.js            # passo 3: vagas do dia
│       ├── candidaturas.js     # passo 4: candidaturas
│       └── planos.js           # planos de assinatura
├── supabase/
│   ├── migrations/             # estrutura do banco, limites, segurança e segredo do agendamento
│   ├── functions/
│   │   ├── buscar-vagas/       # função agendada e do botão "Buscar agora"
│   │   └── _compartilhado/     # fontes, revisão de cobertura, IA, e-mail
│   ├── agendamento.sql         # busca diária automática
│   └── templates/              # e-mails de ativação e de recuperação
├── scripts/
│   └── empacotar-funcao.mjs    # gera a função em um arquivo só, para o painel do Supabase
└── testes/                     # testes do banco, do servidor e da interface
```

## Como colocar no ar

### 1. Criar o projeto no Supabase

1. Crie uma conta em [supabase.com](https://supabase.com) e um projeto novo (o plano gratuito é suficiente para começar).
2. Em **SQL Editor**, cole e rode, nesta ordem, os arquivos de `supabase/migrations/`:
   - `20261210000001_estrutura.sql` (tabelas, limites, segurança e permissões);
   - `20261210000002_segredo_do_agendamento.sql` (gera o segredo do agendamento e guarda no cofre do Supabase; ninguém precisa digitá-lo).
3. Em **Authentication → Sign In / Providers → Email**, deixe ligados "Enable Email Signup" e "Confirm email". Em **Password requirements**, defina no mínimo 8 caracteres, com letras e números.
4. Em **Authentication → Emails**, troque os modelos:
   - **Confirm signup**: conteúdo de `supabase/templates/confirmar-cadastro.html`;
   - **Reset password**: conteúdo de `supabase/templates/recuperar-senha.html`.
5. Em **Authentication → URL Configuration**, coloque em "Site URL" o endereço do GitHub Pages.

### 2. Configurar o envio de e-mails

O e-mail padrão do Supabase serve para testes, mas envia poucas mensagens por hora. Para uso real:

1. Crie uma conta no [Resend](https://resend.com) e verifique o seu domínio.
2. Em **Authentication → Emails → SMTP Settings**, informe o SMTP do Resend (assim os códigos de ativação também saem por ele).
3. Guarde a chave de API do Resend para o passo 3.

### 3. Publicar a função de busca

**Pelo painel do Supabase (sem instalar nada):**

1. Gere o arquivo único da função: `node scripts/empacotar-funcao.mjs` (o resultado fica em `supabase/functions/buscar-vagas/empacotado/index.ts`).
2. Em **Edge Functions → Deploy a new function → Via Editor**, dê o nome `buscar-vagas`, cole o conteúdo do arquivo gerado e publique.
3. Nas configurações da função, **desligue "Enforce JWT verification"**: o agendamento chama a função sem login, e a própria função confere o segredo do agendamento ou o login do candidato.
4. Em **Edge Functions → Secrets**, cadastre:
   - `RESEND_CHAVE`: chave de API do Resend (permissão só de envio);
   - `EMAIL_REMETENTE`: por exemplo, `Job Finder Assistant <vagas@seudominio.com.br>`;
   - `URL_DO_PAINEL`: `https://<usuario>.github.io/<repositorio>/painel.html`.

**Pela CLI do Supabase (alternativa):**

```bash
supabase login
supabase link --project-ref <ID_DO_PROJETO>
supabase secrets set RESEND_CHAVE="..." EMAIL_REMETENTE="..." URL_DO_PAINEL="..."
supabase functions deploy buscar-vagas --no-verify-jwt
```

### 4. (Opcional) Ligar a revisão com IA

A IA funciona com qualquer provedor compatível com o padrão de "chat completions". Configure:

```bash
supabase secrets set \
  IA_URL="<endereço do endpoint /chat/completions do provedor>" \
  IA_CHAVE="<chave de API>" \
  IA_MODELO="<nome do modelo>"
```

Para controlar o custo, a IA só avalia as melhores vagas de cada família (o limite do dia mais 2). Sem essas variáveis, o sistema usa a comparação por palavras-chave.

### 5. Agendar a busca diária

No **SQL Editor**, abra `supabase/agendamento.sql`, troque `<ID_DO_PROJETO>` e rode. O segredo é lido do cofre automaticamente. A busca acontece entre 7h e 9h45 (horário de Brasília), em lotes de 15 candidatos a cada 15 minutos.

### 6. Publicar o site no GitHub Pages

1. Em `js/config.js`, preencha `supabaseUrl` e `supabaseChaveAnonima` (em **Project Settings → API**). A chave "anon" é pública por natureza; quem protege os dados são as regras de acesso do banco.
2. Envie os arquivos para o repositório e ative **Settings → Pages → main / (root)**.

## Testes

```bash
cd testes && npm install && cd ..
node testes/banco.test.mjs        # limites, planos e segurança por usuário (Postgres embutido)
node testes/servidor.test.mjs     # revisão de cobertura, seleção, IA, e-mail e processamento
python3 testes/interface_test.py  # telas no navegador, com Supabase simulado (requer Playwright)
```

## Pontos a conferir antes do lançamento

- O formato do link de busca do ProgramaThor (`links-de-busca.js`) deve ser conferido no site, pois ele não tem documentação pública.
- As fontes automáticas podem mudar o formato das respostas. Se uma fonte falhar, as outras continuam funcionando, e a falha aparece no resultado da função.
- Excluir a conta pelo próprio painel ainda não está disponível (exige uma função de servidor). Até lá, a exclusão pode ser feita pelo administrador no Supabase.
- Os planos pagos precisam de um meio de pagamento integrado à função `assinar_plano` antes de serem liberados.

## Direitos autorais

© 2026 Igor Lyrio de Vasconcelos Filho. Todos os direitos reservados. O código e os textos desta aplicação estão protegidos pela Lei de Direitos Autorais (Lei nº 9.610/1998). É proibida a reprodução, total ou parcial, sem autorização prévia e por escrito.
