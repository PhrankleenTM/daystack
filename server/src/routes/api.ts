import crypto from "node:crypto";
import type { Express, Request, Response } from "express";
import { fromNodeHeaders } from "better-auth/node";
import multer from "multer";
import { DateTime } from "luxon";
import { z } from "zod";
import { auth } from "../lib/auth";
import { prisma } from "../lib/prisma";
import { env } from "../lib/env";
import { carriedDays } from "../lib/scheduling";
import { computeStreaks } from "../lib/progress";
import { dateToIso, ensureUserReady, isoToDate, localToday, scheduleUserTasks } from "../lib/user-data";
import { buildReminderEmail, sendEmail, signUnsubscribeToken, verifyUnsubscribeToken } from "../emails/reminder";
import { makeTemplateRows, parseRoadmapFile, templateCsv, templateXlsx } from "../lib/roadmap-import";
import { buildCalendarFeed } from "../lib/calendar";

type SessionUser = { id: string; name: string; email: string; role: string | null };

async function currentUser(req: Request): Promise<SessionUser | null> {
  try {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
    return (session?.user as SessionUser) ?? null;
  } catch {
    return null;
  }
}

async function requireUser(req: Request, res: Response): Promise<SessionUser | null> {
  const user = await currentUser(req);
  if (!user) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  return user;
}

async function requireAdmin(req: Request, res: Response): Promise<SessionUser | null> {
  const user = await requireUser(req, res);
  if (!user) return null;
  if (user.role !== "admin") {
    res.status(403).json({ error: "Forbidden" });
    return null;
  }
  return user;
}

async function userTimezone(userId: string): Promise<string> {
  const profile = await ensureUserReady(userId);
  return profile.timezone;
}

const profileUpdate = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  timezone: z.string().trim().min(1).max(100)
    .refine((tz) => DateTime.now().setZone(tz).isValid, "Invalid timezone")
    .optional(),
  reminderHour: z.number().int().min(0).max(23).optional(),
  emailReminders: z.boolean().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const taskInput = z.object({
  week: z.number().int().min(0).max(100),
  phase: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(300),
  weekGoal: z.string().trim().min(1).max(500),
  resourceUrl: z.string().trim().max(500).default(""),
});

export function registerApiRoutes(app: Express) {
  // --- Session & profile ---
  app.get("/api/me", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await ensureUserReady(user.id);
    res.json({ user, profile });
  });

  app.patch("/api/me", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const parsed = profileUpdate.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    await prisma.profile.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
    if (parsed.data.name) {
      await prisma.user.update({ where: { id: user.id }, data: { name: parsed.data.name } });
    }
    const { name: _name, startDate, ...profileFields } = parsed.data;
    const existingProfile = await prisma.profile.findUnique({ where: { userId: user.id } });
    const newStart = startDate ? isoToDate(startDate) : null;
    const startChanged = Boolean(newStart && (!existingProfile?.startDate || existingProfile.startDate.getTime() !== newStart.getTime()));
    if (startChanged) {
      await prisma.userTask.deleteMany({ where: { userId: user.id, status: "pending" } });
    }
    const profile = await prisma.profile.update({
      where: { userId: user.id },
      data: { ...profileFields, ...(startChanged && newStart ? { startDate: newStart } : {}) },
    });
    if (startChanged && newStart) await scheduleUserTasks(user.id, newStart);
    res.json({ user: { ...user, name: parsed.data.name ?? user.name }, profile });
  });

  // --- Today ---
  app.get("/api/today", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await ensureUserReady(user.id);
    const today = localToday(profile.timezone);
    const todayDate = isoToDate(today);

    const [due, done] = await Promise.all([
      prisma.userTask.findMany({
        where: { userId: user.id, status: "pending", scheduledDate: { lte: todayDate } },
        orderBy: [{ scheduledDate: "asc" }, { roadmapTask: { sequence: "asc" } }],
        include: { roadmapTask: true },
      }),
      prisma.userTask.findMany({
        where: { userId: user.id, status: "done", completedOn: { not: null } },
        select: { completedOn: true },
      }),
    ]);

    const { currentStreak, bestStreak } = computeStreaks(
      done.map((t) => dateToIso(t.completedOn!)),
      today
    );

    res.json({
      localToday: today,
      carriedDays: due.length ? carriedDays(due[0].scheduledDate, todayDate) : 0,
      tasks: due.map((ut) => ({
        id: ut.id,
        title: ut.roadmapTask.title,
        week: ut.roadmapTask.week,
        phase: ut.roadmapTask.phase,
        resourceUrl: ut.roadmapTask.resourceUrl,
        resourceStartSeconds: ut.roadmapTask.resourceStartSeconds,
        note: ut.note,
        scheduledDate: dateToIso(ut.scheduledDate),
        carriedDays: carriedDays(ut.scheduledDate, todayDate),
      })),
      streak: currentStreak,
      bestStreak,
    });
  });

  app.post("/api/today/:id/check", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const ut = await prisma.userTask.findFirst({ where: { id: req.params.id, userId: user.id } });
    if (!ut) return res.status(404).json({ error: "Task not found" });
    const today = isoToDate(localToday(await userTimezone(user.id)));
    const updated = await prisma.userTask.update({
      where: { id: ut.id },
      data: { status: "done", completedOn: today },
    });
    res.json({ task: updated });
  });

  app.post("/api/today/:id/skip", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const ut = await prisma.userTask.findFirst({ where: { id: req.params.id, userId: user.id } });
    if (!ut) return res.status(404).json({ error: "Task not found" });
    const updated = await prisma.userTask.update({
      where: { id: ut.id },
      data: { status: "skipped" },
    });
    res.json({ task: updated });
  });

  app.patch("/api/today/:id", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const parsed = z.object({ note: z.string().max(2000).nullable() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const ut = await prisma.userTask.findFirst({ where: { id: req.params.id, userId: user.id } });
    if (!ut) return res.status(404).json({ error: "Task not found" });
    const updated = await prisma.userTask.update({
      where: { id: ut.id },
      data: { note: parsed.data.note },
    });
    res.json({ task: updated });
  });

  app.post("/api/today/:id/reschedule", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const parsed = z.object({ days: z.number().int().min(1).max(365) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const ut = await prisma.userTask.findFirst({ where: { id: req.params.id, userId: user.id } });
    if (!ut) return res.status(404).json({ error: "Task not found" });
    const moved = new Date(ut.scheduledDate);
    moved.setUTCDate(moved.getUTCDate() + parsed.data.days);
    const final = await prisma.userTask.update({
      where: { id: ut.id },
      data: { scheduledDate: moved },
    });
    res.json({ task: final });
  });

  // --- Calendar ---
  app.get("/api/calendar", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    await ensureUserReady(user.id);
    const month = typeof req.query.month === "string" && /^\d{4}-\d{2}$/.test(req.query.month)
      ? req.query.month
      : localToday(await userTimezone(user.id)).slice(0, 7);
    const start = isoToDate(`${month}-01`);
    const [year, m] = month.split("-").map(Number);
    const end = isoToDate(new Date(Date.UTC(year, m, 1)).toISOString().slice(0, 10));

    const rows = await prisma.userTask.findMany({
      where: { userId: user.id, scheduledDate: { gte: start, lt: end } },
      orderBy: { scheduledDate: "asc" },
      include: { roadmapTask: true },
    });

    res.json({
      month,
      days: rows.map((ut) => ({
        id: ut.id,
        date: dateToIso(ut.scheduledDate),
        status: ut.status,
        title: ut.roadmapTask.title,
        week: ut.roadmapTask.week,
        phase: ut.roadmapTask.phase,
        resourceUrl: ut.roadmapTask.resourceUrl,
        resourceStartSeconds: ut.roadmapTask.resourceStartSeconds,
        note: ut.note,
      })),
    });
  });

  app.post("/api/calendar/token", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await ensureUserReady(user.id);
    if (profile.calendarToken) return res.json({ token: profile.calendarToken });
    const token = crypto.randomBytes(24).toString("hex");
    const updated = await prisma.profile.update({ where: { userId: user.id }, data: { calendarToken: token } });
    res.json({ token: updated.calendarToken });
  });

  app.get("/api/calendar/event/:id.ics", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await ensureUserReady(user.id);
    const task = await prisma.userTask.findFirst({
      where: { id: req.params.id, userId: user.id },
      include: { roadmapTask: true },
    });
    if (!task) return res.status(404).send("Not found");
    const ics = buildCalendarFeed({
      tasks: [{ id: task.id, title: task.roadmapTask.title, scheduledDate: task.scheduledDate, status: task.status, resourceUrl: task.roadmapTask.resourceUrl, resourceStartSeconds: task.roadmapTask.resourceStartSeconds, note: task.note }],
      timezone: profile.timezone,
      reminderHour: profile.reminderHour,
      appUrl: env.appUrl,
    });
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", `inline; filename="daystack-task.ics"`);
    res.send(ics);
  });

  app.get("/api/calendar/export.ics", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await ensureUserReady(user.id);
    const tasks = await prisma.userTask.findMany({
      where: { userId: user.id },
      include: { roadmapTask: true },
      orderBy: { scheduledDate: "asc" },
    });
    const ics = buildCalendarFeed({
      tasks: tasks.map((t) => ({ id: t.id, title: t.roadmapTask.title, scheduledDate: t.scheduledDate, status: t.status, resourceUrl: t.roadmapTask.resourceUrl, resourceStartSeconds: t.roadmapTask.resourceStartSeconds, note: t.note })),
      timezone: profile.timezone,
      reminderHour: profile.reminderHour,
      appUrl: env.appUrl,
    });
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="daystack.ics"');
    res.send(ics);
  });

  app.get("/api/calendar/feed/:token.ics", async (req, res) => {
    const token = req.params.token;
    const profile = await prisma.profile.findUnique({ where: { calendarToken: token } });
    if (!profile) return res.status(404).send("Not found");
    const tasks = await prisma.userTask.findMany({
      where: { userId: profile.userId },
      include: { roadmapTask: true },
      orderBy: { scheduledDate: "asc" },
    });
    const ics = buildCalendarFeed({
      tasks: tasks.map((t) => ({ id: t.id, title: t.roadmapTask.title, scheduledDate: t.scheduledDate, status: t.status, resourceUrl: t.roadmapTask.resourceUrl, resourceStartSeconds: t.roadmapTask.resourceStartSeconds, note: t.note })),
      timezone: profile.timezone,
      reminderHour: profile.reminderHour,
      appUrl: env.appUrl,
    });
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="daystack.ics"');
    res.send(ics);
  });

  // --- Progress ---
  app.get("/api/progress", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const today = localToday(await userTimezone(user.id));

    const [allTasks, completed, total] = await Promise.all([
      prisma.userTask.findMany({
        where: { userId: user.id },
        include: { roadmapTask: { select: { phase: true } } },
      }),
      prisma.userTask.findMany({
        where: { userId: user.id, status: "done", completedOn: { not: null } },
        select: { completedOn: true },
      }),
      prisma.roadmapTask.count({ where: { archivedAt: null } }),
    ]);

    const phaseRows = await prisma.roadmapTask.findMany({
      where: { archivedAt: null },
      select: { phase: true },
    });
    const phaseTotals: Record<string, number> = {};
    for (const r of phaseRows) phaseTotals[r.phase] = (phaseTotals[r.phase] ?? 0) + 1;

    const { currentStreak, bestStreak } = computeStreaks(
      completed.map((t) => dateToIso(t.completedOn!)),
      today
    );
    const doneCount = allTasks.filter((t) => t.status === "done").length;
    const phases: Record<string, { done: number; total: number }> = {};
    for (const phase of Object.keys(phaseTotals)) {
      phases[phase] = { done: 0, total: phaseTotals[phase] };
    }
    for (const ut of allTasks) {
      if (ut.status === "done") {
        const phase = ut.roadmapTask.phase;
        if (phases[phase]) phases[phase].done += 1;
      }
    }

    // Last 7 days of activity in the user's timezone (for the progress chart).
    const countByDate = new Map<string, number>();
    for (const t of completed) {
      const d = dateToIso(t.completedOn!);
      countByDate.set(d, (countByDate.get(d) ?? 0) + 1);
    }
    const last7: Array<{ date: string; count: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const day = DateTime.fromISO(today, { zone: "utc" }).minus({ days: i }).toISODate()!;
      last7.push({ date: day, count: countByDate.get(day) ?? 0 });
    }

    res.json({
      currentStreak,
      bestStreak,
      phaseProgress: total ? Math.round((doneCount / total) * 100) : 0,
      completedTasks: doneCount,
      totalTasks: total,
      phases,
      last7,
    });
  });

  // --- Admin: roadmap ---
  app.get("/api/admin/tasks", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const search = typeof req.query.searchValue === "string" ? req.query.searchValue.trim() : "";
    const tasks = await prisma.roadmapTask.findMany({
      where: {
        ...(search ? { title: { contains: search, mode: "insensitive" } } : {}),
      },
      orderBy: { sequence: "asc" },
    });
    res.json({ tasks });
  });

  app.post("/api/admin/tasks", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const parsed = taskInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const last = await prisma.roadmapTask.findFirst({ orderBy: { sequence: "desc" } });
    const task = await prisma.roadmapTask.create({
      data: { ...parsed.data, sequence: (last?.sequence ?? 0) + 1 },
    });
    res.status(201).json({ task });
  });

  app.patch("/api/admin/tasks/:id", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const parsed = taskInput.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const task = await prisma.roadmapTask.update({
      where: { id: req.params.id },
      data: parsed.data,
    });
    res.json({ task });
  });

  app.delete("/api/admin/tasks/:id", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    // Archive rather than delete so existing user_task history stays intact.
    await prisma.roadmapTask.update({
      where: { id: req.params.id },
      data: { archivedAt: new Date() },
    });
    res.json({ success: true });
  });

  app.put("/api/admin/tasks/order", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const parsed = z.array(z.object({ id: z.string(), sequence: z.number().int().min(1) })).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    await prisma.$transaction(
      parsed.data.map((item) =>
        prisma.roadmapTask.update({ where: { id: item.id }, data: { sequence: item.sequence } })
      )
    );
    res.json({ success: true });
  });

  // --- Admin: roadmap import/templates ---
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });

  app.get("/api/admin/roadmap/template", async (req, res) => {
    const format = typeof req.query.format === "string" ? req.query.format.toLowerCase() : "csv";
    if (format === "json") {
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Content-Disposition", 'attachment; filename="roadmap-template.json"');
      return res.send(JSON.stringify(makeTemplateRows(), null, 2));
    }
    if (format === "xlsx") {
      const buf = templateXlsx();
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", 'attachment; filename="roadmap-template.xlsx"');
      return res.send(buf);
    }
    // default csv
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="roadmap-template.csv"');
    return res.send(templateCsv());
  });

  app.post("/api/admin/roadmap/import", upload.single("file"), async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const file = (req as Request & { file?: Express.Multer.File }).file;
    if (!file) return res.status(400).json({ error: "No file uploaded. Use a .json, .csv, or .xlsx file." });

    let parsed;
    try {
      parsed = parseRoadmapFile(file.originalname, file.buffer);
    } catch (error) {
      return res.status(400).json({ error: error instanceof Error ? error.message : "Could not parse file" });
    }

    const errors = parsed.filter((r): r is { ok: false; rowNumber: number; message: string } => !r.ok);
    if (errors.length > 0) {
      return res.status(400).json({ error: "Validation failed", errors });
    }

    const rows = parsed.map((r) => (r as { ok: true; row: { sequence: number; week: number; phase: string; title: string; weekGoal: string; resourceUrl: string; resourceStartSeconds: number } }).row);
    // Ensure sequence uniqueness within file
    const seen = new Set<number>();
    for (const row of rows) {
      if (seen.has(row.sequence)) {
        return res.status(400).json({ error: `Duplicate sequence ${row.sequence} in file` });
      }
      seen.add(row.sequence);
    }

    try {
      const sequences = rows.map((r) => r.sequence);
      const existing = await prisma.roadmapTask.findMany({
        where: { sequence: { in: sequences } },
        select: { id: true, sequence: true },
      });
      const existingBySeq = new Map(existing.map((e) => [e.sequence, e.id]));

      const toCreate = rows.filter((r) => !existingBySeq.has(r.sequence));
      const toUpdate = rows.filter((r) => existingBySeq.has(r.sequence));

      if (toCreate.length > 0) {
        await prisma.roadmapTask.createMany({ data: toCreate, skipDuplicates: true });
      }

      const chunkSize = 25;
      for (let i = 0; i < toUpdate.length; i += chunkSize) {
        const chunk = toUpdate.slice(i, i + chunkSize);
        await Promise.all(
          chunk.map((row) =>
            prisma.roadmapTask.update({
              where: { sequence: row.sequence },
              data: {
                week: row.week,
                phase: row.phase,
                title: row.title,
                weekGoal: row.weekGoal,
                resourceUrl: row.resourceUrl,
                resourceStartSeconds: row.resourceStartSeconds,
                archivedAt: null,
              },
            })
          )
        );
      }

      // Archive missing tasks that have no user history; keep those that do.
      const missing = await prisma.roadmapTask.findMany({
        where: { sequence: { notIn: sequences }, archivedAt: null },
        select: { id: true, _count: { select: { userTasks: true } } },
      });
      const toArchive = missing.filter((t) => t._count.userTasks === 0).map((t) => t.id);
      const kept = missing.length - toArchive.length;
      let archived = 0;
      if (toArchive.length > 0) {
        const r = await prisma.roadmapTask.updateMany({
          where: { id: { in: toArchive } },
          data: { archivedAt: new Date() },
        });
        archived = r.count;
      }

      // Schedule users who have no tasks yet (fresh import / new roadmap).
      const profiles = await prisma.profile.findMany({ select: { userId: true, startDate: true, timezone: true } });
      for (const p of profiles) {
        const count = await prisma.userTask.count({ where: { userId: p.userId } });
        if (count === 0) {
          const start = p.startDate ?? isoToDate(localToday(p.timezone));
          if (!p.startDate) await prisma.profile.update({ where: { userId: p.userId }, data: { startDate: start } });
          await scheduleUserTasks(p.userId, start);
        }
      }

      res.json({ ok: true, created: toCreate.length, updated: toUpdate.length, archived, kept, total: rows.length });
    } catch (error) {
      console.error("roadmap import failed", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Import failed" });
    }
  });

  // --- Admin: users ---
  app.get("/api/admin/users", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        profile: true,
        _count: { select: { userTasks: true } },
      },
    });
    res.json({
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        banned: u.banned,
        createdAt: u.createdAt,
        taskCount: u._count.userTasks,
        profile: u.profile,
      })),
    });
  });

  app.patch("/api/admin/users/:id", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const parsed = z.object({ role: z.enum(["user", "admin"]).optional(), banned: z.boolean().optional() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: parsed.data,
      select: { id: true, name: true, email: true, role: true, banned: true },
    });
    res.json({ user: updated });
  });

  app.post("/api/admin/test-reminder", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const task = await prisma.roadmapTask.findFirst({ orderBy: { sequence: "asc" } });
    const unsubscribeUrl = `${env.appUrl}/api/unsubscribe?token=${signUnsubscribeToken(user.id)}`;
    const email = buildReminderEmail({
      name: user.name,
      title: task?.title ?? "Welcome to Daystack",
      week: task?.week ?? 1,
      phase: task?.phase ?? "1",
      resourceUrl: task?.resourceUrl ?? "",
      carriedDays: 0,
      localDate: localToday("UTC"),
      appUrl: env.appUrl,
      unsubscribeUrl,
    });
    const result = await sendEmail(user.email, email.subject, email.html, email.text);
    res.json({ ...result, to: user.email });
  });

  // --- Daily reminder job ---
  app.post("/api/jobs/reminders", async (req, res) => {
    const secret = req.header("x-cron-secret");
    if (!secret || secret !== env.cronSecret) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const users = await prisma.user.findMany({
      where: { banned: false, profile: { emailReminders: true } },
      include: { profile: true },
    });

    let sent = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const u of users) {
      await ensureUserReady(u.id);
      const today = localToday(u.profile?.timezone ?? "UTC");
      const todayDate = isoToDate(today);

      const alreadySent = await prisma.reminderLog.findUnique({
        where: { userId_localDate: { userId: u.id, localDate: todayDate } },
      });
      if (alreadySent) {
        skipped++;
        continue;
      }

      const ut = await prisma.userTask.findFirst({
        where: { userId: u.id, status: "pending", scheduledDate: { lte: todayDate } },
        orderBy: [{ scheduledDate: "asc" }, { roadmapTask: { sequence: "asc" } }],
        include: { roadmapTask: true },
      });
      if (!ut) {
        skipped++;
        continue;
      }

      const unsubscribeUrl = `${env.appUrl}/api/unsubscribe?token=${signUnsubscribeToken(u.id)}`;
      const email = buildReminderEmail({
        name: u.name,
        title: ut.roadmapTask.title,
        week: ut.roadmapTask.week,
        phase: ut.roadmapTask.phase,
        resourceUrl: ut.roadmapTask.resourceUrl,
        carriedDays: carriedDays(ut.scheduledDate, todayDate),
        localDate: today,
        appUrl: env.appUrl,
        unsubscribeUrl,
      });

      try {
        await sendEmail(u.email, email.subject, email.html, email.text);
        await prisma.reminderLog.create({ data: { userId: u.id, localDate: todayDate } });
        sent++;
      } catch (error) {
        errors.push(`${u.id}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    res.json({ checked: users.length, sent, skipped, errors });
  });

  // --- Unsubscribe ---
  app.get("/api/unsubscribe", (req, res) => {
    const token = typeof req.query.token === "string" ? req.query.token : "";
    const valid = Boolean(verifyUnsubscribeToken(token));
    res.type("html").send(`<!doctype html><html><body style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:48px auto;line-height:1.6">
<h1>Unsubscribe from daily reminders</h1>
${valid ? `<p>Turn off daily reminder emails for your Daystack account?</p>
<form method="post" action="/api/unsubscribe"><input type="hidden" name="token" value="${token.replace(/"/g, "&quot;")}">
<button type="submit" style="padding:10px 18px;background:#6b4ee6;color:#fff;border:0;border-radius:8px;cursor:pointer">Unsubscribe</button></form>`
      : "<p>This unsubscribe link is invalid or expired.</p>"}
</body></html>`);
  });

  app.post("/api/unsubscribe", async (req, res) => {
    const token = typeof req.body?.token === "string" ? req.body.token : "";
    const userId = verifyUnsubscribeToken(token);
    if (!userId) return res.status(400).type("html").send("<h1>Invalid unsubscribe link</h1>");
    await prisma.profile.upsert({
      where: { userId },
      update: { emailReminders: false },
      create: { userId, emailReminders: false },
    });
    res.type("html").send("<h1>You are unsubscribed</h1><p>You will not receive daily reminder emails. You can turn them back on in Settings.</p>");
  });
}
