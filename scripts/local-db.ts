import "./load-env";
import { existsSync } from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const url = new URL(process.env.DATABASE_URL ?? "");
const databaseDir = path.resolve(".data/postgres");
const databaseName = url.pathname.slice(1);

const postgres = new EmbeddedPostgres({
  databaseDir,
  user: url.username,
  password: url.password,
  port: Number(url.port),
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  onLog: () => {},
  onError: (error) => console.error(error),
});

const isFirstRun = !existsSync(path.join(databaseDir, "PG_VERSION"));

if (isFirstRun) await postgres.initialise();
await postgres.start();
if (isFirstRun) await postgres.createDatabase(databaseName);

console.log(`Postgres is running on port ${url.port}. Press Ctrl+C to stop.`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    await postgres.stop();
    process.exit(0);
  });
}
