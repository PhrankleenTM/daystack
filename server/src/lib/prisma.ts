import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "../generated/prisma/client";
import { env } from "./env";

const adapter = new PrismaNeon({ connectionString: env.databaseUrl });

export const prisma = new PrismaClient({ adapter });
