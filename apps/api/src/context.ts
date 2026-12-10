import type { Db, schema } from "@itadakimath/db";
import type { Env } from "./env.js";

export type User = typeof schema.users.$inferSelect;

export interface AppEnv {
  Variables: {
    db: Db;
    env: Env;
    user: User;
  };
}
