import path from "node:path";
import dotenv from "dotenv";

for (const file of ["../.env", ".env"]) {
  dotenv.config({ path: path.resolve(process.cwd(), file), quiet: true });
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const env = {
  get nodeEnv() {
    return process.env.NODE_ENV ?? "development";
  },
  get isProduction() {
    return this.nodeEnv === "production";
  },
  get port() {
    return Number(process.env.PORT ?? 4000);
  },
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  get betterAuthSecret() {
    return required("BETTER_AUTH_SECRET");
  },
  get betterAuthUrl() {
    return process.env.BETTER_AUTH_URL ?? "http://localhost:4000";
  },
  get appUrl() {
    return process.env.APP_URL ?? "http://localhost:5173";
  },
  get resendApiKey() {
    return process.env.RESEND_API_KEY ?? "";
  },
  get emailFrom() {
    return process.env.EMAIL_FROM ?? "Daystack <onboarding@resend.dev>";
  },
  get cronSecret() {
    return required("CRON_SECRET");
  },
  get adminEmail() {
    return process.env.ADMIN_EMAIL ?? "";
  },
};
