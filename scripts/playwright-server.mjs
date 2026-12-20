import { spawn } from "node:child_process";
import { cp } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;
const projectRoot = fileURLToPath(new URL("..", import.meta.url));
loadEnvConfig(projectRoot, false);

const staticPath = fileURLToPath(new URL("../.next/static", import.meta.url));
const standaloneStaticPath = fileURLToPath(new URL("../.next/standalone/.next/static", import.meta.url));
await cp(staticPath, standaloneStaticPath, { recursive: true });

const serverPath = fileURLToPath(new URL("../.next/standalone/server.js", import.meta.url));
const serverEnv = {
  ...process.env,
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: "2525",
  SMTP_FROM: "ChurnShield <no-reply@churnshield.test>",
  HOSTNAME: "127.0.0.1",
  AUTH_URL: "http://127.0.0.1:3000",
  NEXTAUTH_URL: "http://127.0.0.1:3000",
  NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000"
};
if (serverEnv.DATABASE_URL?.startsWith("file:")) {
  const databasePath = serverEnv.DATABASE_URL.slice("file:".length);
  if (!path.isAbsolute(databasePath)) {
    const absoluteDatabasePath = path.resolve(projectRoot, "prisma", databasePath).replace(/\\/g, "/");
    serverEnv.DATABASE_URL = `file:${absoluteDatabasePath}`;
  }
}

const child = spawn(process.execPath, [serverPath], {
  env: serverEnv,
  stdio: "inherit"
});

child.on("error", (error) => {
  console.error("Could not start the Playwright app server:", error);
  process.exitCode = 1;
});

child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
