import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./prisma";
import { env } from "./env";
import { admin } from "better-auth/plugins";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  plugins: [admin()],
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  trustedOrigins: [env.betterAuthUrl, env.appUrl],
  // Required for the admin plugin: defaultRole is "user"
  defaultRole: "user",
});
