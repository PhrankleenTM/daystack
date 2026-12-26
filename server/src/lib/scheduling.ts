import { DateTime } from "luxon";

// Core scheduling: find the next non-Sunday date starting from a given date
export function nextNonSunday(start: DateTime): DateTime {
  let date = start;
  while (date.weekday === 7) {
    // 7 = Sunday in Luxon (1=Monday, 7=Sunday)
    date = date.plus({ day: 1 });
  }
  return date;
}

// Schedule tasks for a user starting from a given start date.
// One task per non-Sunday day, starting at startDate.
export function scheduleTasks(
  _userId: string,
  startDate: Date,
  tasks: Array<{ id: string; sequence: number }>
) {
  const scheduled: Array<{ roadmapTaskId: string; scheduledDate: Date }> = [];
  let currentDate: DateTime = DateTime.fromJSDate(startDate, { zone: "utc" }).startOf("day");

  for (const task of tasks) {
    const scheduledDate = nextNonSunday(currentDate);
    scheduled.push({
      roadmapTaskId: task.id,
      scheduledDate: scheduledDate.toJSDate(),
    });
    currentDate = scheduledDate.plus({ day: 1 });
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

