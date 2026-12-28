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
import { dateToIso, ensureUserReady, isoToDate, localToday, scheduleRoadmapTasks } from "../lib/user-data";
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
});

const taskInput = z.object({
  week: z.number().int().min(0).max(100),
  phase: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(300),
  weekGoal: z.string().trim().min(1).max(500),
  resourceUrl: z.string().trim().max(500).default(""),
  resourceStartSeconds: z.coerce.number().int().min(0).max(86400).default(0),
});

const roadmapInput = z.object({
  name: z.string().trim().min(1).max(100),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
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
    await ensureUserReady(user.id);
    if (parsed.data.name) {
      await prisma.user.update({ where: { id: user.id }, data: { name: parsed.data.name } });
    }
    const { name: _name, ...profileFields } = parsed.data;
    const profile = await prisma.profile.update({ where: { userId: user.id }, data: profileFields });
    res.json({ user: { ...user, name: parsed.data.name ?? user.name }, profile });
  });

  // --- Roadmaps (personal) ---
  app.get("/api/roadmaps", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    await ensureUserReady(user.id);
    const roadmaps = await prisma.roadmap.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { tasks: { where: { archivedAt: null } } } } },
    });
    res.json({ roadmaps: roadmaps.map((r) => ({ id: r.id, name: r.name, startDate: dateToIso(r.startDate), taskCount: r._count.tasks })) });
  });

  app.post("/api/roadmaps", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const parsed = roadmapInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const roadmap = await prisma.roadmap.create({
      data: { userId: user.id, name: parsed.data.name, startDate: isoToDate(parsed.data.startDate) },
    });
    res.status(201).json({ roadmap: { id: roadmap.id, name: roadmap.name, startDate: dateToIso(roadmap.startDate), taskCount: 0 } });
  });

  app.patch("/api/roadmaps/:id", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const parsed = roadmapInput.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const existing = await prisma.roadmap.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!existing) return res.status(404).json({ error: "Roadmap not found" });
    const newStart = parsed.data.startDate ? isoToDate(parsed.data.startDate) : null;
    const startChanged = Boolean(newStart && newStart.getTime() !== existing.startDate.getTime());
    if (startChanged) {
      await prisma.userTask.deleteMany({ where: { userId: user.id, status: "pending", roadmapTask: { roadmapId: existing.id } } });
    }
    const roadmap = await prisma.roadmap.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(newStart ? { startDate: newStart } : {}),
      },
    });
    if (startChanged && newStart) await scheduleRoadmapTasks(user.id, roadmap.id, newStart);
    const taskCount = await prisma.roadmapTask.count({ where: { roadmapId: roadmap.id, archivedAt: null } });
    res.json({ roadmap: { id: roadmap.id, name: roadmap.name, startDate: dateToIso(roadmap.startDate), taskCount } });
  });

  app.delete("/api/roadmaps/:id", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const existing = await prisma.roadmap.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!existing) return res.status(404).json({ error: "Roadmap not found" });
    await prisma.roadmap.delete({ where: { id: existing.id } });
    res.json({ success: true });
  });

  app.get("/api/roadmaps/:id/tasks", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const roadmap = await prisma.roadmap.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!roadmap) return res.status(404).json({ error: "Roadmap not found" });
    const search = typeof req.query.searchValue === "string" ? req.query.searchValue.trim() : "";
    const tasks = await prisma.roadmapTask.findMany({
      where: { roadmapId: roadmap.id, ...(search ? { title: { contains: search, mode: "insensitive" } } : {}) },
      orderBy: { sequence: "asc" },
    });
    res.json({ roadmap: { id: roadmap.id, name: roadmap.name, startDate: dateToIso(roadmap.startDate) }, tasks });
  });

  app.post("/api/roadmaps/:id/tasks", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const roadmap = await prisma.roadmap.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!roadmap) return res.status(404).json({ error: "Roadmap not found" });
    const parsed = taskInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const last = await prisma.roadmapTask.findFirst({ where: { roadmapId: roadmap.id }, orderBy: { sequence: "desc" } });
    const task = await prisma.roadmapTask.create({ data: { ...parsed.data, roadmapId: roadmap.id, sequence: (last?.sequence ?? 0) + 1 } });
    // schedule just this new task for the owner
    const existing = await prisma.userTask.findFirst({ where: { userId: user.id, roadmapTaskId: task.id } });
    if (!existing) {
      const count = await prisma.userTask.count({ where: { userId: user.id, roadmapTask: { roadmapId: roadmap.id } } });
      // if user already has scheduled tasks for this roadmap, append at next day; else schedule from start
      if (count === 0) {
        await scheduleRoadmapTasks(user.id, roadmap.id, roadmap.startDate);
      } else {
        // place after last scheduled task for this roadmap
        const lastScheduled = await prisma.userTask.findFirst({
          where: { userId: user.id, roadmapTask: { roadmapId: roadmap.id } },
          orderBy: { scheduledDate: "desc" },
          select: { scheduledDate: true },
        });
        const base = lastScheduled?.scheduledDate ?? roadmap.startDate;
        const next = new Date(base);
        next.setUTCDate(next.getUTCDate() + 1);
        await prisma.userTask.create({ data: { userId: user.id, roadmapTaskId: task.id, scheduledDate: next } });
      }
    }
    res.status(201).json({ task });
  });

  app.patch("/api/roadmaps/:id/tasks/:taskId", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const roadmap = await prisma.roadmap.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!roadmap) return res.status(404).json({ error: "Roadmap not found" });
    const parsed = taskInput.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const existing = await prisma.roadmapTask.findFirst({ where: { id: (req.params.taskId as string), roadmapId: roadmap.id } });
    if (!existing) return res.status(404).json({ error: "Task not found" });
    const task = await prisma.roadmapTask.update({ where: { id: existing.id }, data: parsed.data });
    res.json({ task });
  });

  app.delete("/api/roadmaps/:id/tasks/:taskId", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const roadmap = await prisma.roadmap.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!roadmap) return res.status(404).json({ error: "Roadmap not found" });
    const existing = await prisma.roadmapTask.findFirst({ where: { id: (req.params.taskId as string), roadmapId: roadmap.id } });
    if (!existing) return res.status(404).json({ error: "Task not found" });
    await prisma.roadmapTask.update({ where: { id: existing.id }, data: { archivedAt: new Date() } });
    res.json({ success: true });
  });

  app.put("/api/roadmaps/:id/tasks/order", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const roadmap = await prisma.roadmap.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!roadmap) return res.status(404).json({ error: "Roadmap not found" });
    const parsed = z.object({ orderedIds: z.array(z.string().min(1)) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    await prisma.$transaction(
      parsed.data.orderedIds.map((id, index) =>
        prisma.roadmapTask.updateMany({ where: { id, roadmapId: roadmap.id }, data: { sequence: index + 1 } })
      )
    );
    res.json({ success: true });
  });

  // --- Roadmap import (personal) ---
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

  app.get("/api/roadmaps/template", (_req, res) => {
    const format = typeof _req.query.format === "string" ? _req.query.format.toLowerCase() : "json";
    const rows = makeTemplateRows();
    if (format === "csv") {
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="daystack-roadmap-template.csv"');
      return res.send(templateCsv());
    }
    if (format === "xlsx") {
      const buf = templateXlsx();
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", 'attachment; filename="daystack-roadmap-template.xlsx"');
      return res.send(Buffer.from(buf));
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="daystack-roadmap-template.json"');
    return res.json({ tasks: rows });
  });

  app.post("/api/roadmaps/:id/import", upload.single("file"), async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const roadmap = await prisma.roadmap.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!roadmap) return res.status(404).json({ error: "Roadmap not found" });
    try {
      const file = req.file;
      if (!file) return res.status(400).json({ error: "Missing file upload (field name: file)" });

      const parsed = parseRoadmapFile(file.originalname, file.buffer);
      const bad = parsed.filter((r) => !r.ok);
      if (bad.length > 0) {
        return res.status(400).json({
          error: "Some rows are invalid",
          details: bad.slice(0, 10).map((r) => { const b = r as { ok: false; rowNumber: number; message: string }; return { row: b.rowNumber, issues: b.message }; }),
          invalidCount: bad.length,
        });
      }

      const rows = parsed.map((r) => (r as { ok: true; row: { sequence: number; week: number; phase: string; title: string; weekGoal: string; resourceUrl: string; resourceStartSeconds: number; date?: string } }).row);
      const sequences = new Set<number>();
      for (const row of rows) {
        if (sequences.has(row.sequence)) return res.status(400).json({ error: `Duplicate sequence: ${row.sequence}` });
        sequences.add(row.sequence);
      }

      const existing = await prisma.roadmapTask.findMany({ where: { roadmapId: roadmap.id }, select: { id: true, sequence: true } });
      const existingBySeq = new Map(existing.map((t) => [t.sequence, t]));
      const incomingSeq = new Set(rows.map((r) => r.sequence));

      const toCreate = rows.filter((r) => !existingBySeq.has(r.sequence));
      const toUpdate = rows.filter((r) => existingBySeq.has(r.sequence));
      const toArchiveIds = existing.filter((t) => !incomingSeq.has(t.sequence)).map((t) => t.id);

      let archived = 0;
      let kept = 0;

      if (toCreate.length > 0) {
        await prisma.roadmapTask.createMany({
          data: toCreate.map((row) => ({ sequence: row.sequence, week: row.week, phase: row.phase, title: row.title, weekGoal: row.weekGoal, resourceUrl: row.resourceUrl, resourceStartSeconds: row.resourceStartSeconds, roadmapId: roadmap.id })),
          skipDuplicates: true,
        });
      }

      const chunkSize = 50;
      for (let i = 0; i < toUpdate.length; i += chunkSize) {
        const chunk = toUpdate.slice(i, i + chunkSize);
        await Promise.all(
          chunk.map((row) =>
            prisma.roadmapTask.update({
              where: { roadmapId_sequence: { roadmapId: roadmap.id, sequence: row.sequence } },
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

      if (toArchiveIds.length > 0) {
        const refs = await prisma.userTask.groupBy({
          by: ["roadmapTaskId"],
          where: { roadmapTaskId: { in: toArchiveIds } },
          _count: { _all: true },
        });
        const hasHistory = new Set(refs.filter((r) => r._count._all > 0).map((r) => r.roadmapTaskId));
        const safeToArchive = toArchiveIds.filter((id) => !hasHistory.has(id));
        kept = toArchiveIds.length - safeToArchive.length;
        if (safeToArchive.length > 0) {
          const result = await prisma.roadmapTask.updateMany({
            where: { id: { in: safeToArchive } },
            data: { archivedAt: new Date() },
          });
          archived = result.count;
        }
      }

      // Schedule: if file provides dates, use them (source of truth). Otherwise fall back to sequential from roadmap start date.
      const hasDates = rows.every((r) => typeof r.date === "string" && r.date);
      const allTasks = await prisma.roadmapTask.findMany({ where: { roadmapId: roadmap.id, archivedAt: null }, select: { id: true, sequence: true } });
      const taskBySeq = new Map(allTasks.map((t) => [t.sequence, t.id]));
      if (hasDates) {
        const dates = rows.map((r) => r.date as string).sort();
        const earliest = dates[0];
        await prisma.roadmap.update({ where: { id: roadmap.id }, data: { startDate: isoToDate(earliest) } });
        for (const row of rows) {
          const roadmapTaskId = taskBySeq.get(row.sequence);
          if (!roadmapTaskId) continue;
          const scheduledDate = isoToDate(row.date as string);
          const existingUT = await prisma.userTask.findUnique({ where: { userId_roadmapTaskId: { userId: user.id, roadmapTaskId } } });
          if (!existingUT) {
            await prisma.userTask.create({ data: { userId: user.id, roadmapTaskId, scheduledDate } });
          } else {
            // File date is source of truth; keep status/note.
            await prisma.userTask.update({ where: { id: existingUT.id }, data: { scheduledDate } });
          }
        }
      } else {
        const count = await prisma.userTask.count({ where: { userId: user.id, roadmapTask: { roadmapId: roadmap.id } } });
        if (count === 0) await scheduleRoadmapTasks(user.id, roadmap.id, roadmap.startDate);
      }

      res.json({ ok: true, created: toCreate.length, updated: toUpdate.length, archived, kept, total: rows.length });
    } catch (error) {
      console.error("roadmap import failed", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Import failed" });
    }
  });

  // --- Today (across all personal roadmaps) ---
  app.get("/api/today", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const profile = await ensureUserReady(user.id);
    const today = localToday(profile.timezone);
    const todayDate = isoToDate(today);

    const [due, done] = await Promise.all([
      prisma.userTask.findMany({
        where: { userId: user.id, status: "pending", scheduledDate: { lte: todayDate } },
        orderBy: [{ scheduledDate: "asc" }, { roadmapTask: { roadmap: { name: "asc" } } }, { roadmapTask: { sequence: "asc" } }],
        include: { roadmapTask: { include: { roadmap: { select: { id: true, name: true } } } } },
      }),
      prisma.userTask.findMany({
        where: { userId: user.id, status: "done", completedOn: { not: null } },
        select: { completedOn: true },
      }),
    ]);

    const { currentStreak, bestStreak } = computeStreaks(done.map((t) => dateToIso(t.completedOn!)), today);
    res.json({
      localToday: today,
      carriedDays: due.length ? carriedDays(due[0].scheduledDate, todayDate) : 0,
      tasks: due.map((ut) => ({
        id: ut.id,
        roadmapId: ut.roadmapTask.roadmap.id,
        roadmapName: ut.roadmapTask.roadmap.name,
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
    const ut = await prisma.userTask.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!ut) return res.status(404).json({ error: "Task not found" });
    const today = isoToDate(localToday(await userTimezone(user.id)));
    const updated = await prisma.userTask.update({ where: { id: ut.id }, data: { status: "done", completedOn: today } });
    res.json({ task: updated });
  });

  app.post("/api/today/:id/skip", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const ut = await prisma.userTask.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!ut) return res.status(404).json({ error: "Task not found" });
    const updated = await prisma.userTask.update({ where: { id: ut.id }, data: { status: "skipped" } });
    res.json({ task: updated });
  });

  app.patch("/api/today/:id", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const parsed = z.object({ note: z.string().max(2000).nullable() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const ut = await prisma.userTask.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!ut) return res.status(404).json({ error: "Task not found" });
    const updated = await prisma.userTask.update({ where: { id: ut.id }, data: { note: parsed.data.note } });
    res.json({ task: updated });
  });

  app.post("/api/today/:id/reschedule", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const parsed = z.object({ days: z.number().int().min(1).max(365) }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const ut = await prisma.userTask.findFirst({ where: { id: (req.params.id as string), userId: user.id } });
    if (!ut) return res.status(404).json({ error: "Task not found" });
    const moved = new Date(ut.scheduledDate);
    moved.setUTCDate(moved.getUTCDate() + parsed.data.days);
    const final = await prisma.userTask.update({ where: { id: ut.id }, data: { scheduledDate: moved } });
    res.json({ task: final });
  });

  // --- Calendar (across all personal roadmaps) ---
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
      include: { roadmapTask: { include: { roadmap: { select: { id: true, name: true } } } } },
    });

    res.json({
      month,
      days: rows.map((ut) => ({
        id: ut.id,
        date: dateToIso(ut.scheduledDate),
        status: ut.status,
        roadmapId: ut.roadmapTask.roadmap.id,
        roadmapName: ut.roadmapTask.roadmap.name,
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
      where: { id: (req.params.id as string), userId: user.id },
      include: { roadmapTask: { include: { roadmap: { select: { name: true } } } } },
    });
    if (!task) return res.status(404).send("Not found");
    const ics = buildCalendarFeed({
      tasks: [{ id: task.id, title: `[${task.roadmapTask.roadmap.name}] ${task.roadmapTask.title}`, scheduledDate: task.scheduledDate, status: task.status, resourceUrl: task.roadmapTask.resourceUrl, resourceStartSeconds: task.roadmapTask.resourceStartSeconds, note: task.note }],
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
      include: { roadmapTask: { include: { roadmap: { select: { name: true } } } } },
      orderBy: { scheduledDate: "asc" },
    });
    const ics = buildCalendarFeed({
      tasks: tasks.map((t) => ({ id: t.id, title: `[${t.roadmapTask.roadmap.name}] ${t.roadmapTask.title}`, scheduledDate: t.scheduledDate, status: t.status, resourceUrl: t.roadmapTask.resourceUrl, resourceStartSeconds: t.roadmapTask.resourceStartSeconds, note: t.note })),
      timezone: profile.timezone,
      reminderHour: profile.reminderHour,
      appUrl: env.appUrl,
    });
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="daystack.ics"');
    res.send(ics);
  });

  app.get("/api/calendar/feed/:token.ics", async (req, res) => {
    const token = (req.params.token as string);
    const profile = await prisma.profile.findUnique({ where: { calendarToken: token } });
    if (!profile) return res.status(404).send("Not found");
    const tasks = await prisma.userTask.findMany({
      where: { userId: profile.userId },
      include: { roadmapTask: { include: { roadmap: { select: { name: true } } } } },
      orderBy: { scheduledDate: "asc" },
    });
    const ics = buildCalendarFeed({
      tasks: tasks.map((t) => ({ id: t.id, title: `[${t.roadmapTask.roadmap.name}] ${t.roadmapTask.title}`, scheduledDate: t.scheduledDate, status: t.status, resourceUrl: t.roadmapTask.resourceUrl, resourceStartSeconds: t.roadmapTask.resourceStartSeconds, note: t.note })),
      timezone: profile.timezone,
      reminderHour: profile.reminderHour,
      appUrl: env.appUrl,
    });
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="daystack.ics"');
    res.send(ics);
  });

  // --- Progress (all roadmaps, with per-roadmap breakdown) ---
  app.get("/api/progress", async (req, res) => {
    const user = await requireUser(req, res);
    if (!user) return;
    const today = localToday(await userTimezone(user.id));

    const [allTasks, completed, roadmaps] = await Promise.all([
      prisma.userTask.findMany({
        where: { userId: user.id },
        include: { roadmapTask: { select: { phase: true, roadmapId: true } } },
      }),
      prisma.userTask.findMany({
        where: { userId: user.id, status: "done", completedOn: { not: null } },
        select: { completedOn: true },
      }),
      prisma.roadmap.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "asc" },
        include: { tasks: { where: { archivedAt: null }, select: { id: true, phase: true } } },
      }),
    ]);

    const { currentStreak, bestStreak } = computeStreaks(completed.map((t) => dateToIso(t.completedOn!)), today);
    const doneCount = allTasks.filter((t) => t.status === "done").length;
    const total = roadmaps.reduce((n, r) => n + r.tasks.length, 0);

    const byRoadmap = roadmaps.map((r) => {
      const rTasks = allTasks.filter((t) => t.roadmapTask.roadmapId === r.id);
      const rDone = rTasks.filter((t) => t.status === "done").length;
      const phases: Record<string, { done: number; total: number }> = {};
      for (const t of r.tasks) phases[t.phase] = { done: 0, total: (phases[t.phase]?.total ?? 0) + 1 };
      for (const t of rTasks) if (t.status === "done") { const p = t.roadmapTask.phase; if (phases[p]) phases[p].done += 1; }
      return { id: r.id, name: r.name, done: rDone, total: r.tasks.length, phases };
    });

    // aggregate phases for backward compat
    const phases: Record<string, { done: number; total: number }> = {};
    for (const r of byRoadmap) {
      for (const [name, v] of Object.entries(r.phases)) {
        phases[name] = { done: (phases[name]?.done ?? 0) + v.done, total: (phases[name]?.total ?? 0) + v.total };
      }
    }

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

    res.json({ currentStreak, bestStreak, phaseProgress: total ? Math.round((doneCount / total) * 100) : 0, completedTasks: doneCount, totalTasks: total, phases, last7, roadmaps: byRoadmap });
  });

  // --- Admin: users ---
  app.get("/api/admin/users", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, email: true, role: true, banned: true, createdAt: true, profile: { select: { timezone: true, reminderHour: true, emailReminders: true } }, _count: { select: { userTasks: true } } },
    });
    res.json({ users: users.map((u) => ({ ...u, taskCount: u._count.userTasks, _count: undefined })) });
  });

  app.patch("/api/admin/users/:id", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const parsed = z.object({ role: z.enum(["user", "admin"]).optional(), banned: z.boolean().optional() }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const updated = await prisma.user.update({ where: { id: (req.params.id as string) }, data: parsed.data });
    res.json({ user: updated });
  });

  app.post("/api/admin/test-reminder", async (req, res) => {
    const user = await requireAdmin(req, res);
    if (!user) return;
    const profile = await ensureUserReady(user.id);
    const today = localToday(profile.timezone);
    const todayDate = isoToDate(today);
    const task = await prisma.userTask.findFirst({
      where: { userId: user.id, status: "pending", scheduledDate: { lte: todayDate } },
      orderBy: [{ scheduledDate: "asc" }, { roadmapTask: { sequence: "asc" } }],
      include: { roadmapTask: { include: { roadmap: { select: { name: true } } } } },
    });
    if (!task) return res.status(400).json({ error: "No pending task to send" });
    const carried = carriedDays(task.scheduledDate, todayDate);
    const { subject, html, text } = buildReminderEmail({
      name: user.name || "there",
      title: `[${task.roadmapTask.roadmap.name}] ${task.roadmapTask.title}`,
      week: task.roadmapTask.week,
      phase: task.roadmapTask.phase,
      resourceUrl: task.roadmapTask.resourceUrl,
      carriedDays: carried,
      localDate: today,
      appUrl: env.appUrl,
      unsubscribeUrl: `${env.appUrl}/api/unsubscribe?token=${signUnsubscribeToken(user.id)}`,
    });
    const result = await sendEmail(user.email, subject, html, text);
    res.json({ ok: true, ...result });
  });

  // --- Email unsubscribe (signed token, no auth required) ---
  app.get("/api/unsubscribe", async (req, res) => {
    const token = typeof req.query.token === "string" ? req.query.token : "";
    const userId = verifyUnsubscribeToken(token);
    if (!userId) return res.status(400).send("Invalid unsubscribe link.");
    await prisma.profile.updateMany({ where: { userId }, data: { emailReminders: false } });
    res.type("html").send("<p style='font-family:sans-serif;padding:24px'>Email reminders turned off. You can turn them back on in Settings.</p>");
  });
}
