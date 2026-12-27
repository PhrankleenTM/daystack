import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./prisma";
import { env } from "./env";
import { admin } from "better-auth/plugins";
import { sendEmail } from "../emails/reminder";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  plugins: [admin()],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail(
        user.email,
        "Reset your Daystack password",
        `<p>Hi ${user.name || "there"},</p><p>Reset your Daystack password by clicking the link below:</p><p><a href="${url}">${url}</a></p><p>If you didn't ask for this, you can ignore this email.</p>`,
        `Reset your Daystack password: ${url}`
      );
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh session age once per day
  },
  trustedOrigins: [env.betterAuthUrl, env.appUrl],
  advanced: {
    ipAddress: {
      ipAddressHeaders: ["x-forwarded-for"],
    },
  },
  // Required for the admin plugin: defaultRole is "user"
  defaultRole: "user",
});
