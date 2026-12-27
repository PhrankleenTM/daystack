import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../src/generated/prisma/client";
import { env } from "../src/lib/env";

async function seedAdmin(prisma: PrismaClient) {
  const email = env.adminEmail;
  if (!email) {
    console.log("ADMIN_EMAIL is not set. Skipped admin seed.");
    return "skipped";
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { role: "admin", emailVerified: true },
    });
    await prisma.profile.upsert({
      where: { userId: existing.id },
      update: {},
      create: { userId: existing.id },
    });
    return "existing";
  }

  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 10) {
    throw new Error("Set ADMIN_PASSWORD to at least 10 characters to create the first admin.");
  }

  const userId = randomUUID();
  const now = new Date();
  await prisma.user.create({
    data: {
      id: userId,
      name: "Daystack Admin",
      email,
      emailVerified: true,
      role: "admin",
      createdAt: now,
      updatedAt: now,
      accounts: {
        create: {
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          password: await hashPassword(password),
          createdAt: now,
          updatedAt: now,
        },
      },
      profile: { create: {} },
    },
  });
  return "created";
}

async function main() {
  const adapter = new PrismaNeon({ connectionString: env.databaseUrl });
  const prisma = new PrismaClient({ adapter });
  try {
    const admin = await seedAdmin(prisma);
    const total = await prisma.roadmapTask.count();
    console.log(`Seed done: admin ${admin}, ${total} roadmap tasks in database.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
