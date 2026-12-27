import { DateTime } from "luxon";
import { prisma } from "./prisma";
import { scheduleTasks } from "./scheduling";

export async function scheduleUserTasks(userId: string, startDate: Date) {
  const tasks = await prisma.roadmapTask.findMany({
    where: { archivedAt: null },
    orderBy: { sequence: "asc" },
    select: { id: true, sequence: true },
  });
  const scheduled = scheduleTasks(userId, startDate, tasks);
  if (scheduled.length > 0) {
    await prisma.userTask.createMany({
      data: scheduled.map((s) => ({
        userId,
        roadmapTaskId: s.roadmapTaskId,
        scheduledDate: s.scheduledDate,
      })),
      skipDuplicates: true,
    });
  }
}

export async function ensureUserReady(userId: string) {
  const profile = await prisma.profile.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });

  const existingCount = await prisma.userTask.count({ where: { userId } });
  if (existingCount === 0) {
    const roadmapCount = await prisma.roadmapTask.count({ where: { archivedAt: null } });
    if (roadmapCount > 0) {
      const start = profile.startDate ?? isoToDate(localToday(profile.timezone));
      if (!profile.startDate) {
        await prisma.profile.update({ where: { userId }, data: { startDate: start } });
      }
      await scheduleUserTasks(userId, start);
    }
  }

  return profile.startDate ? profile : await prisma.profile.findUniqueOrThrow({ where: { userId } });
}

export function localToday(timezone: string): string {
  const dt = DateTime.now().setZone(timezone);
  return (dt.isValid ? dt : DateTime.utc()).toISODate()!;
}

export function dateToIso(date: Date): string {
  return DateTime.fromJSDate(date, { zone: "utc" }).toISODate()!;
}

export function isoToDate(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}
