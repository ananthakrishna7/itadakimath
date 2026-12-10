import { z } from "zod";

const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().default("postgres://itadakimath:itadakimath@localhost:5432/itadakimath"),
  API_PORT: z.coerce.number().int().positive().default(4000),
  ITM_OPEN_REGISTRATION: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  /** directory with the built web app (apps/web/dist); served at / when present */
  ITM_WEB_DIST: z.string().optional(),
});

export type Env = z.infer<typeof Env>;
export const loadEnv = (source: NodeJS.ProcessEnv = process.env): Env => Env.parse(source);
