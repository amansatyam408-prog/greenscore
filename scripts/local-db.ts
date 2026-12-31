import "./load-env";
import { existsSync } from "node:fs";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

const url = new URL(process.env.DATABASE_URL ?? "");
const databaseDir = path.resolve(".data/postgres");
const databaseName = url.pathname.slice(1);
// Set with `?host=/tmp`. Postgres then opens no network port, only a socket file in that folder.
const socketDir = url.searchParams.get("host");

const postgres = new EmbeddedPostgres({
  databaseDir,
  user: url.username,
  password: url.password,
  port: Number(url.port),
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  postgresFlags: socketDir ? ["-c", "listen_addresses=", "-k", socketDir] : [],
  onLog: () => {},
  onError: (error) => console.error(error),
});

const isFirstRun = !existsSync(path.join(databaseDir, "PG_VERSION"));

if (isFirstRun) await postgres.initialise();
await postgres.start();
if (isFirstRun) {
  const client = postgres.getPgClient("postgres", socketDir ?? "localhost");
  await client.connect();
  await client.query(`CREATE DATABASE ${client.escapeIdentifier(databaseName)}`);
  await client.end();
}

const address = socketDir ? `a socket in ${socketDir}` : `port ${url.port}`;
console.log(`Postgres is running on ${address}. Press Ctrl+C to stop.`);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    await postgres.stop();
    process.exit(0);
  });
}
