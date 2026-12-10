import { createDb } from "./client.js";
import { runMigrations } from "./migrate.js";
import { seedMarketPack } from "./seed.js";

const url = process.env.DATABASE_URL ?? "postgres://itadakimath:itadakimath@localhost:5432/itadakimath";
const cmd = process.argv[2];

if (cmd === "migrate") {
  await runMigrations(url);
  console.log("migrations applied");
} else if (cmd === "seed") {
  const { db, close } = createDb(url, { max: 1 });
  await seedMarketPack(db, "JP");
  await close();
  console.log("market pack JP seeded");
} else {
  console.error("usage: cli.js migrate|seed");
  process.exit(1);
}
