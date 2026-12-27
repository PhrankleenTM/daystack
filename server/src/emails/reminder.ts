import { createHmac, timingSafeEqual } from "node:crypto";
import { Resend } from "resend";
import { env } from "../lib/env";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[c];
  });
}

export function signUnsubscribeToken(userId: string): string {
  const sig = createHmac("sha256", env.betterAuthSecret).update(userId).digest("hex");
  return `${userId}.${sig}`;
}

export function verifyUnsubscribeToken(token: string): string | null {
  const [userId, sig] = token.split(".");
  if (!userId || !sig) return null;
  const expected = createHmac("sha256", env.betterAuthSecret).update(userId).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return userId;
}

export type ReminderContent = {
  name: string;
  title: string;
  week: number;
  phase: string;
  resourceUrl: string;
  carriedDays: number;
  localDate: string;
  appUrl: string;
  unsubscribeUrl: string;
};

export function buildReminderEmail(c: ReminderContent) {
  const greeting = c.name ? `Hi ${c.name},` : "Hi,";
  const carryNote = c.carriedDays > 0
    ? `This one is ${c.carriedDays} day${c.carriedDays === 1 ? "" : "s"} behind — pick up where you left off.`
    : "One step today is enough.";
  const subject = `Daystack: ${c.title}`;

  const text = [
    greeting,
    "",
    `Today's task (Week ${c.week}, Phase ${c.phase}): ${c.title}`,
    carryNote,
    c.resourceUrl ? `Resource: ${c.resourceUrl}` : "",
    `Open today's checklist: ${c.appUrl}/today`,
    "",
    `Unsubscribe: ${c.unsubscribeUrl}`,
  ].filter(Boolean).join("\n");

  const html = `<!doctype html><html><body style="font-family:Inter,Arial,sans-serif;color:#1b1b1b;max-width:560px;margin:24px auto;line-height:1.6">
<p>${escapeHtml(greeting)}</p>
<p style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#6b4ee6">Week ${c.week} · Phase ${escapeHtml(c.phase)} · ${escapeHtml(c.localDate)}</p>
<h1 style="font-size:24px;line-height:1.3">${escapeHtml(c.title)}</h1>
<p style="color:#555">${escapeHtml(carryNote)}</p>
${c.resourceUrl ? `<p><a href="${escapeHtml(c.resourceUrl)}" style="color:#6b4ee6">Study resource</a></p>` : ""}
<p><a href="${escapeHtml(c.appUrl)}/today" style="display:inline-block;padding:12px 20px;background:#6b4ee6;color:#fff;text-decoration:none;border-radius:8px">Open today's checklist</a></p>
<hr style="border:none;border-top:1px solid #e6e4ef;margin:28px 0">
<p style="font-size:12px;color:#777"><a href="${escapeHtml(c.unsubscribeUrl)}">Unsubscribe from daily reminders</a></p>
</body></html>`;

  return { subject, text, html };
}

export async function sendEmail(to: string, subject: string, html: string, text: string) {
  if (env.resendApiKey) {
    const result = await new Resend(env.resendApiKey).emails.send({
      from: env.emailFrom,
      to,
      subject,
      html,
      text,
    });
    if (result.error) {
      console.error("[email] Resend error:", result.error.message);
      throw new Error(result.error.message);
    }
    console.log(`[email] sent to ${to} id=${result.data?.id ?? "?"}`);
    return { delivered: true };
  }

  // shortcut: dev prints emails to console when RESEND_API_KEY is empty, configure Resend for production
  console.log(`[email:dev] To: ${to}\nSubject: ${subject}\n${text}`);
  return { delivered: false, preview: true };
}
