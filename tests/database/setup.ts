import "../../scripts/load-env";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

const TEST_DATABASE = "greenscore_test";

/** Replaces the test database with an empty one that has every migration. */
export default async function setup() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error("These tests replace a database, so they only run on a local server.");
  }

  const server = new Client({ connectionString: url.href });
  await server.connect();
  await server.query(`DROP DATABASE IF EXISTS ${TEST_DATABASE} WITH (FORCE)`);
  await server.query(`CREATE DATABASE ${TEST_DATABASE}`);
  await server.end();

  url.pathname = `/${TEST_DATABASE}`;
  const client = new Client({ connectionString: url.href });
  await client.connect();
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  await client.end();

  // Test workers start after this and take these values over.
  process.env.DATABASE_URL = url.href;
  process.env.AWS_ENDPOINT_URL_S3 = "";
}
