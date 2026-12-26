import { DateTime } from "luxon";

// Schedule tasks for a user: one task per day starting from startDate.
export function scheduleTasks(
  _userId: string,
  startDate: Date,
  tasks: Array<{ id: string; sequence: number }>
) {
  const scheduled: Array<{ roadmapTaskId: string; scheduledDate: Date }> = [];
  let currentDate: DateTime = DateTime.fromJSDate(startDate, { zone: "utc" }).startOf("day");

  for (const task of tasks) {
    scheduled.push({
      roadmapTaskId: task.id,
      scheduledDate: currentDate.toJSDate(),
    });
    currentDate = currentDate.plus({ day: 1 });
  }

  return scheduled;
}

// Check if a date falls on a Sunday
export function isSunday(date: Date): boolean {
  return DateTime.fromJSDate(date, { zone: "utc" }).weekday === 7;
}

// Get carried days count: today minus scheduledDate
export function carriedDays(scheduledDate: Date, today: Date): number {
  const a = DateTime.fromJSDate(today, { zone: "utc" }).startOf("day");
  const b = DateTime.fromJSDate(scheduledDate, { zone: "utc" }).startOf("day");
  return Math.round(a.diff(b, "days").days);
}

