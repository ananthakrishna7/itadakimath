import fp from "fastify-plugin";
import { Db, MongoClient } from "mongodb";

import { env } from "../config/env.js";

declare module "fastify" {
  interface FastifyInstance {
    mongo: Db;
    mongoClient: MongoClient;
  }
}

export const dbPlugin = fp(
  async (app) => {
    const client = new MongoClient(env.MONGODB_URI, {
      maxPoolSize: 50,
      minPoolSize: env.NODE_ENV === "production" ? 5 : 0
    });

    await client.connect();

    app.decorate("mongoClient", client);
    app.decorate("mongo", client.db(env.MONGODB_DB));

    app.addHook("onClose", async () => {
      await client.close();
    });
  },
  { name: "mongo" }
);
