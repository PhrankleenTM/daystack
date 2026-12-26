import { afterAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import { prisma } from "../src/lib/prisma";
import { env } from "../src/lib/env";

const app = createApp();
const email = `smoke-${Date.now()}@example.com`;
let cookie = "";

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

describe("Daystack API", () => {
  it("requires a session for today", async () => {
    const res = await request(app).get("/api/today");
    expect(res.status).toBe(401);
  }, 30000);

  it("signs up, schedules, checks, and tracks progress", async () => {
    const signUp = await request(app)
      .post("/api/auth/sign-up/email")
      .set("Origin", env.betterAuthUrl)
      .send({ name: "Smoke Tester", email, password: "smoke-password-123" });
    expect(signUp.status).toBe(200);
    cookie = String(signUp.headers["set-cookie"]).split(";")[0];

    const today = new Date().toISOString().slice(0, 10);
    const updated = await request(app)
      .patch("/api/me")
      .set("Cookie", cookie)
      .send({ startDate: today });
    expect(updated.status).toBe(200);

    const res = await request(app).get("/api/today").set("Cookie", cookie);
    expect(res.status).toBe(200);
    expect(res.body.tasks.length).toBe(1);
    expect(res.body.localToday).toBe(today);

    const taskId = res.body.tasks[0].id;
    const check = await request(app).post(`/api/today/${taskId}/check`).set("Cookie", cookie);
    expect(check.status).toBe(200);
    expect(check.body.task.status).toBe("done");

    const progress = await request(app).get("/api/progress").set("Cookie", cookie);
    expect(progress.status).toBe(200);
    expect(progress.body.completedTasks).toBe(1);
    expect(progress.body.currentStreak).toBe(1);
    expect(Array.isArray(progress.body.last7)).toBe(true);
    expect(progress.body.last7.length).toBe(7);
    const phaseEntries = Object.values(progress.body.phases) as Array<{ done: number; total: number }>;
    for (const entry of phaseEntries) {
      expect(entry.total).toBeGreaterThan(0);
      expect(entry.done).toBeGreaterThanOrEqual(0);
      expect(entry.done).toBeLessThanOrEqual(entry.total);
    }

    const calendar = await request(app).get(`/api/calendar?month=${today.slice(0, 7)}`).set("Cookie", cookie);
    expect(calendar.status).toBe(200);
    expect(calendar.body.days.some((d: { status: string }) => d.status === "done")).toBe(true);
  }, 120000);

  it("blocks non-admin users from admin routes", async () => {
    const res = await request(app).get("/api/admin/users").set("Cookie", cookie);
    expect(res.status).toBe(403);
  }, 30000);

  it("protects the reminder job with the cron secret", async () => {
    const res = await request(app).post("/api/jobs/reminders");
    expect(res.status).toBe(401);
    const ok = await request(app).post("/api/jobs/reminders").set("x-cron-secret", env.cronSecret);
    expect(ok.status).toBe(200);
    expect(Array.isArray(ok.body.sent)).toBe(false);
  }, 30000);
});
