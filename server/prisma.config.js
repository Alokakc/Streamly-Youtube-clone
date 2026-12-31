// Prisma CLI configuration (migrate, generate). The app itself connects in db/client.js.
import { defineConfig } from "prisma/config";
import { databaseUrls } from "./db/config.js";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    // Empty is fine for `prisma generate`, which doesn't connect.
    url: databaseUrls({ optional: true }).migrate,
  },
});
