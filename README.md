# Gymstats

Acompanhamento de treinos de musculação com **progressão dupla de carga**.

O app não é um caderno digital. A cada exercício ele responde duas perguntas:

1. **O que eu fiz da última vez?**
2. **O que eu devo tentar hoje?**

E depois do treino: **subo a carga ou mantenho?**

---

## Índice

- [Stack](#stack)
- [Como rodar](#como-rodar)
- [Variáveis de ambiente](#variáveis-de-ambiente)
- [Comandos](#comandos)
- [Contas e convites](#contas-e-convites)
- [Como a progressão funciona](#como-a-progressão-funciona)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Modelo de dados](#modelo-de-dados)
- [Telas](#telas)
- [Testes](#testes)
- [Deploy](#deploy)

---

## Stack

| Camada | Escolha |
|---|---|
| Framework | Next.js 16 (App Router, Server Components, Server Actions) |
| Linguagem | TypeScript em modo `strict` |
| Estilo | Tailwind CSS v4 + componentes próprios (sem dependência de UI kit) |
| Banco | PostgreSQL |
| ORM | Prisma 7 (driver adapter `@prisma/adapter-pg`) |
| Validação | Zod |
| Autenticação | própria: scrypt + sessão em cookie httpOnly |
| Testes | Vitest |

Sem biblioteca de gráficos: as curvas de evolução são SVG inline, responsivas e
com tooltip por toque — menos peso para carregar no meio do treino.

---

## Como rodar

### 1. Instalar dependências

```bash
npm install
```

O `postinstall` já roda `prisma generate`.

### 2. Subir um PostgreSQL

**Opção A — Postgres local do Prisma (zero instalação, recomendado):**

```bash
npm run db:start
```

O comando sobe um Postgres local em segundo plano e imprime a URL de conexão.
Para parar depois: `npm run db:stop`.

**Opção B — Postgres próprio (local, Docker, Neon, Supabase, Railway…):**

```bash
# Docker, por exemplo:
docker run --name gymstats-db -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=gymstats -p 5432:5432 -d postgres:16
```

Ou instale o PostgreSQL 14+ e crie o banco:

```sql
CREATE DATABASE gymstats;
```

### 3. Configurar o `.env`

```bash
cp .env.example .env
```

Ajuste a `DATABASE_URL` conforme a opção escolhida (veja abaixo).

### 4. Criar as tabelas e a conta dona

```bash
npm run db:migrate   # cria as tabelas
npm run db:seed      # cria a conta dona e os Treinos A–F
```

O seed lê `SEED_OWNER_EMAIL` e `SEED_OWNER_PASSWORD` do `.env` para criar o
primeiro usuário — é ele quem convida os demais.

### 5. Rodar

```bash
npm run dev
```

Abra <http://localhost:3000>. Para usar no celular na mesma rede Wi-Fi:
`npm run dev -- -H 0.0.0.0` e acesse `http://SEU_IP:3000`.

---

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | sim | String de conexão do PostgreSQL |
| `SHADOW_DATABASE_URL` | em dev | Banco descartável usado pelas migrations |
| `DIRECT_URL` | não | Conexão direta (sem pool) usada pelas migrations em produção |
| `SEED_OWNER_EMAIL` | no seed | E-mail da conta dona |
| `SEED_OWNER_PASSWORD` | no seed | Senha inicial da conta dona |
| `SEED_OWNER_NAME` | não | Nome da conta dona |

Exemplos:

```bash
# Postgres local do Prisma (npm run db:start)
DATABASE_URL="postgres://postgres:postgres@localhost:51214/template1?sslmode=disable"

# Postgres próprio
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/gymstats?schema=public"

# Serviço gerenciado (Neon, Supabase…)
DATABASE_URL="postgresql://user:senha@host/banco?sslmode=require"
```

A URL é lida em `prisma7.config.ts` (CLI/migrations) e em `src/server/db.ts`
(runtime da aplicação).

### Acesso

O app exige login. Não há variável de PIN: quem entra tem conta própria, com
os próprios treinos. Veja [Contas e convites](#contas-e-convites).

---

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção (roda o TypeScript) |
| `npm start` | Servidor de produção |
| `npm test` | Testes da lógica de progressão |
| `npm run test:watch` | Testes em modo watch |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run db:start` / `db:stop` | Postgres local do Prisma |
| `npm run db:migrate` | Cria/aplica migrations em desenvolvimento |
| `npm run db:deploy` | Aplica migrations em produção |
| `npm run db:seed` | Popula treinos, exercícios e histórico inicial |
| `npm run db:reset` | Zera o banco e reaplica as migrations |
| `npm run db:studio` | Prisma Studio para inspecionar os dados |

---

## Contas e convites

Cada pessoa tem a própria conta, os próprios treinos e o próprio histórico.
Ninguém vê os dados de ninguém — o filtro por usuário vive dentro das funções
de consulta em `src/server/queries`, não nas páginas, então não há tela que
possa esquecer de aplicá-lo.

### Cadastro é só por convite

Não existe cadastro aberto. O fluxo é:

1. O dono entra em **Conta → Convidar alguém** e gera um link.
2. O link (`/cadastrar?convite=TOKEN`) vale **uma vez só** e pode ser cancelado
   enquanto não for usado.
3. Quem se cadastra recebe os treinos A–F já montados, **sem cargas** — a
   estrutura vem pronta, os pesos são de cada um.

O dono é o usuário criado pelo seed (`isOwner`). Só ele vê a tela de convites.

### Senhas

- Hash com **scrypt** da biblioteca padrão do Node (`src/server/password.ts`),
  sem dependência externa. O formato guarda os parâmetros de custo, então dá
  para endurecê-los depois sem invalidar as senhas existentes.
- A sessão é um token aleatório no cookie `httpOnly`; o banco guarda apenas o
  **hash** do token. Um vazamento do banco não vira acesso.
- Trocar a senha encerra as sessões dos outros dispositivos.
- O login gasta o mesmo tempo com e-mail inexistente ou senha errada, e devolve
  a mesma mensagem — não entregamos quem tem conta.

**Ainda não há recuperação de senha por e-mail**: exigiria um serviço de envio
(Resend, SendGrid). Quem esquecer a senha precisa que o dono recrie a conta.

### Onde a proteção acontece

| Camada | Papel |
|---|---|
| `src/middleware.ts` | roda no Edge, só confere se existe cookie — barra o tráfego cedo |
| `requireUser()` | valida o token no banco a cada consulta — é a proteção de verdade |
| Queries e actions | filtram por `userId` e conferem posse antes de gravar |

---

## Como a progressão funciona

O motor vive em [`src/domain/progression.ts`](src/domain/progression.ts) — funções
puras, sem Prisma e sem React, testáveis isoladamente.

### Regra padrão (progressão dupla)

| Situação nas séries válidas | Status | Recomendação |
|---|---|---|
| Todas atingiram o topo da faixa | 🟢 **Aumentar** | carga + incremento, faixa recomeça no mínimo |
| Dentro da faixa, sem fechar o topo | 🟡 **Manter** | mesma carga, +1 repetição na primeira série que ainda não chegou ao topo |
| Alguma série abaixo do mínimo | 🔴 **Reavaliar** | repete a carga; na 2ª sessão seguida ruim, sugere reduzir |

Uma série sozinha no topo **não** aumenta a carga:

```
10 / 9 / 8  na faixa 6–10  →  🟡 manter  (meta 10/10/8)
10 / 10 / 10 na faixa 6–10 →  🟢 aumentar
```

### Aumento de carga não é regressão

Quando a carga sobe, a queda de repetições é esperada e **não** vira 🔴:

```
14 kg/lado — 11/10/10   →  🟢 aumentar → 16 kg/lado
16 kg/lado — 6/6/5      →  🟡 manter   ("você aumentou a carga; agora construa reps")
                            meta da próxima sessão: 7/6/6
```

### Metas de repetição da próxima sessão

1. toda série abaixo do mínimo sobe para o mínimo (é o piso da faixa);
2. a primeira série que ainda não chegou ao topo ganha +1 repetição.

```
6/6/5  (faixa 6–10)  →  7/6/6
8/8/8  (faixa 6–10)  →  9/8/8
12/12  (faixa 8–12)  →  aumenta a carga
```

### Incrementos

O incremento é **por exercício, por treino** — nada de assumir 2,5 kg em tudo:

| Exercício | Incremento |
|---|---|
| Barra (kg/lado) | 5 kg |
| Halteres | 2 kg |
| Máquina com placas | 1 placa |
| Leg press | 10 kg |

Editável na tela do exercício.

### Regras configuráveis

A entidade `ProgressionRule` permite variar o comportamento sem tocar em código:

- `setsAtMaxRequired` — quantas séries precisam fechar o topo (`null` = todas);
- `failuresAllowed` — quantas séries podem cair abaixo do mínimo antes do 🔴;
- `reviewsBeforeDeload` — sessões 🔴 seguidas antes de sugerir reduzir a carga;
- `deloadPercent` — tamanho da redução.

O seed cria duas: *Progressão dupla (padrão)* e *Progressão dupla tolerante*.
Cada exercício escolhe a sua na tela de configuração.

### Aquecimento e RIR

Séries de aquecimento são gravadas separadamente (`SetKind.WARMUP`) e **nunca**
entram no cálculo. O RIR é registrado por série e armazenado para análises
futuras — nesta versão ele não altera a recomendação, por decisão de projeto.

---

## Estrutura de pastas

```
prisma/
  schema.prisma          modelo de dados
  seed.ts                treinos A–F, exercícios e histórico inicial
  migrations/
src/
  app/                   rotas (App Router)
    page.tsx             "Hoje": o que treinar agora
    sessao/[id]/         registro do treino em andamento
    sessao/[id]/resumo/  fechamento com o veredito de cada exercício
    exercicios/[id]/     histórico, gráficos e configuração do exercício
    treinos/             CRUD de treinos e ordem dos exercícios
    historico/           sessões anteriores
    dashboard/           evolução, quem subiu, quem travou
  components/            UI (client components só onde há interação)
    ui/                  primitivos: Button, Card, Input, NumberStepper…
  domain/                MOTOR DE PROGRESSÃO — puro e testável
    progression.ts
    progression.test.ts
    types.ts
  lib/                   formatação (pt-BR) e utilidades
  server/
    db.ts                cliente Prisma
    actions/             Server Actions + schemas Zod
    queries/             leitura: banco + domínio compostos
```

A regra de ouro: **nenhuma lógica de progressão dentro de componente de UI**.
As telas consomem `ExerciseProgression` já calculado pela camada de consulta.

---

## Modelo de dados

```
Workout ─┬─< WorkoutExercise >─┬─ Exercise
         │         │           
         │         ├── ExerciseConfig ──> ProgressionRule
         │         └──< ExerciseSession >── WorkoutSession
         │                   │
         └───────────────────┴──< ExerciseSet (WARMUP | WORKING)
```

O ponto central: **a configuração de progressão pertence à relação treino ↔
exercício**, não ao exercício. É isso que permite:

| Exercício | Treino D | Treino F |
|---|---|---|
| Desenvolvimento com barra | 3 × 6–10 | 2 × 8–10 |

Mesma coisa para *Leg press* (Treino C e E), *Panturrilha em pé* (C: 4 × 10–15,
E: 4 × 8–12) e *Supino inclinado* (B e F).

### Tipos de carga

| `LoadType` | Exibição | Volume |
|---|---|---|
| `TOTAL_KG` | `170 kg` | carga × reps |
| `PER_SIDE_KG` | `25 kg/lado` | carga × 2 × reps |
| `DUMBBELL_KG` | `8 kg (halter)` | carga × 2 × reps |
| `PLATES` | `6 placas` | fora da tonelagem (sem quilagem conhecida) |

---

## Telas

- **Hoje** — saudação, treino sugerido pela rotação, sessão em andamento,
  resumo da semana e os exercícios prontos para subir carga.
- **Sessão** — um exercício por vez, com último resultado, carga recomendada,
  meta por série, aquecimento opcional, RIR, timer de descanso e navegação
  entre exercícios. Ao salvar, mostra o veredito na hora.
- **Resumo** — total de séries, volume e quantos exercícios sobem de carga.
- **Exercício** — carga atual, referência, melhores marcas, gráficos de carga,
  repetições e volume, histórico completo e a configuração completa.
- **Treinos** — criar, renomear, adicionar/remover/reordenar exercícios.
- **Histórico** — todas as sessões, com detalhe série a série.
- **Evolução** — quem subiu carga, quem subiu repetições, quem estagnou e o
  que ainda falta cadastrar.

Tudo mobile-first: botões grandes, `+`/`−` para a carga, teclado numérico, tema
claro/escuro e navegação inferior fixa.

---

## Testes

```bash
npm test
```

21 testes cobrem o motor de progressão, incluindo todos os casos pedidos:
`10/10/10` → aumentar, `10/9/8` → manter, `8/8/8` → manter, `5/6/6` → reavaliar,
aumento de carga com queda de reps → manter, incrementos diferentes, faixas
6–10 / 8–12 / 12–17, exercícios em placas e cargas por lado.

---

## Deploy

O app roda na Vercel; o banco fica num Postgres gerenciado. São quatro passos.

### 1. Criar o projeto na Vercel

<https://vercel.com/new> → importe o repositório do GitHub → **Deploy**.

O primeiro build vai falhar por falta de banco. É esperado — resolvido no passo
seguinte.

### 2. Criar o banco

No projeto: **Storage → Create Database → Postgres**.

A Vercel cria o banco e injeta sozinha as variáveis de conexão
(`DATABASE_URL`, `DATABASE_URL_UNPOOLED` e afins). Não precisa copiar nada.

> Usando Neon ou Supabase por fora: copie a string **com pool** para
> `DATABASE_URL` (Supabase: porta `6543`) e a **direta** para `DIRECT_URL`
> (Supabase: porta `5432`).

### 3. Definir o código de acesso

**Settings → Environment Variables → Add**:

| Name | Value | Environments |
|---|---|---|
| (nenhuma além do banco) | — | — |

O acesso é por conta, não por variável de ambiente.

Depois **Deployments → ⋯ → Redeploy**. Este build passa: o script
`vercel-build` roda `prisma migrate deploy` e cria as tabelas antes de compilar.

### 4. Popular com seus treinos

Uma vez só, da sua máquina, apontando para o banco de produção:

```bash
# Pega as variáveis do projeto e grava em .env.local
npx vercel link
npx vercel env pull .env.local

# Roda o seed contra o banco de produção
npx dotenv -e .env.local -- npx prisma db seed
```

Ou, mais direto, cole a `DATABASE_URL` de produção num terminal e rode
`npm run db:seed`.

Feito isso, abra a URL da Vercel no celular, entre com a conta dona e adicione
à tela de início (Compartilhar → Adicionar à Tela de Início) — ele abre em tela
cheia, como um app. Troque a senha inicial em **Conta → Senha**.

### Depois do primeiro deploy

Cada `git push` na branch principal vira um deploy novo, com as migrations
aplicadas automaticamente. Para criar uma migration:

```bash
npm run db:migrate -- --name descricao_da_mudanca
git add -A && git commit -m "..." && git push
```
