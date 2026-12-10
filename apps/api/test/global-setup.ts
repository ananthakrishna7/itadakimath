import postgres from "postgres";
import { createDb, runMigrations, seedMarketPack } from "@itadakimath/db";

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://itadakimath:itadakimath@localhost:5432/itadakimath_test";

export default async function setup() {
  const url = new URL(TEST_DATABASE_URL);
  const dbName = url.pathname.slice(1);
  const admin = new URL(TEST_DATABASE_URL);
  admin.pathname = "/postgres";
  const sql = postgres(admin.toString(), { max: 1, onnotice: () => {} });
  const [exists] = await sql`select 1 from pg_database where datname = ${dbName}`;
  if (!exists) await sql.unsafe(`create database "${dbName}"`);
  await sql.end();

  await runMigrations(TEST_DATABASE_URL);
  const { db, close } = createDb(TEST_DATABASE_URL, { max: 1 });
  await seedMarketPack(db, "JP");
  await close();
}
