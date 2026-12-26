import { DateTime } from "luxon";

// Sundays are rest days and do not break a streak.
export function computeStreaks(
  completedDates: string[],
  today: string
): { currentStreak: number; bestStreak: number } {
  const done = new Set(completedDates);

  let cursor = DateTime.fromISO(today, { zone: "utc" });
  if (!done.has(cursor.toISODate()!)) cursor = cursor.minus({ days: 1 });

  let currentStreak = 0;
  while (done.has(cursor.toISODate()!)) {
    currentStreak++;
    cursor = cursor.minus({ days: 1 });
    if (cursor.weekday === 7) cursor = cursor.minus({ days: 1 });
  }

  let bestStreak = 0;
  let run = 0;
  let prev: DateTime | null = null;
  for (const iso of [...done].sort()) {
    const day = DateTime.fromISO(iso, { zone: "utc" });
    if (prev) {
      let expected = prev.plus({ days: 1 });
      if (expected.weekday === 7) expected = expected.plus({ days: 1 });
      run = day.equals(expected) ? run + 1 : 1;
    } else {
      run = 1;
    }
    bestStreak = Math.max(bestStreak, run);
    prev = day;
  }

  return { currentStreak, bestStreak };
}
