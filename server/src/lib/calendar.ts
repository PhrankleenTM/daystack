import { DateTime } from "luxon";

type CalendarTask = {
  id: string;
  title: string;
  scheduledDate: Date;
  status: string;
  resourceUrl?: string | null;
  note?: string | null;
};

function escapeIcs(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function toUtcStamp(date: Date): string {
  return DateTime.fromJSDate(date, { zone: "utc" }).toFormat("yyyyMMdd'T'HHmmss'Z'");
}

export function buildCalendarFeed(opts: {
  tasks: CalendarTask[];
  timezone: string;
  reminderHour: number;
  appUrl: string;
}): string {
  const now = toUtcStamp(new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Daystack//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Daystack",
  ];

  for (const task of opts.tasks) {
    const day = DateTime.fromJSDate(task.scheduledDate, { zone: "utc" }).toISODate()!;
    const start = DateTime.fromISO(`${day}T${String(opts.reminderHour).padStart(2, "0")}:00`, { zone: opts.timezone });
    const end = start.plus({ hours: 1 });
    const descParts = [`Status: ${task.status}`];
    if (task.resourceUrl) descParts.push(`Resource: ${task.resourceUrl}`);
    if (task.note) descParts.push(`Note: ${task.note}`);
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:daystack-${task.id}@daystack`);
    lines.push(`DTSTAMP:${now}`);
    lines.push(`DTSTART:${start.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'")}`);
    lines.push(`DTEND:${end.toUTC().toFormat("yyyyMMdd'T'HHmmss'Z'")}`);
    lines.push(`SUMMARY:${escapeIcs(task.title)}`);
    lines.push(`DESCRIPTION:${escapeIcs(descParts.join("\\n"))}`);
    if (task.resourceUrl) lines.push(`URL:${escapeIcs(task.resourceUrl)}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
