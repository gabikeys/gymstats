import "dotenv/config";
import { defineConfig } from "prisma/config";

/**
 * Em serverless a aplicação conversa com o banco por um pool (DATABASE_URL),
 * mas migrations precisam de uma conexão direta. Provedores expõem essa URL
 * com nomes diferentes — aqui aceitamos todos, na ordem de preferência.
 *
 * Descarta valores vazios de propósito: uma variável definida como "" é o
 * mesmo que ausente, e `??` não a filtraria (só pula null/undefined).
 */
const migrationUrl = [
  process.env["DIRECT_URL"],
  process.env["DATABASE_URL_UNPOOLED"],
  process.env["POSTGRES_URL_NON_POOLING"],
  process.env["DATABASE_URL"],
].find((url) => typeof url === "string" && url.trim() !== "");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: migrationUrl,
    /*
     * Banco descartável que o Prisma usa para conferir as migrations.
     * Sem ele, o Postgres local do `prisma dev` não consegue criar um
     * temporário e o Prisma acaba replicando as migrations no banco real.
     */
    shadowDatabaseUrl: process.env["SHADOW_DATABASE_URL"] || undefined,
  },
});
