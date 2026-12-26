import { describe, it, expect } from "vitest";
import { DateTime } from "luxon";
import { nextNonSunday, scheduleTasks, isSunday, carriedDays } from "../src/lib/scheduling";

describe("scheduling", () => {
  it("returns the same date when it is not Sunday", () => {
    const date = DateTime.fromISO("2027-01-04");
    expect(nextNonSunday(date).toISODate()).toBe("2027-01-04");
  });

  it("skips Sunday and returns Monday", () => {
    const date = DateTime.fromISO("2027-01-03");
    expect(nextNonSunday(date).toISODate()).toBe("2027-01-04");
  });

  it("detects Sunday", () => {
    expect(isSunday(new Date("2027-01-03T12:00:00Z"))).toBe(true);
    expect(isSunday(new Date("2027-01-04T12:00:00Z"))).toBe(false);
  });

  it("counts carried days", () => {
    expect(carriedDays(new Date("2027-01-04"), new Date("2027-01-04"))).toBe(0);
    expect(carriedDays(new Date("2026-12-31"), new Date("2027-01-04"))).toBe(4);
  });

  it("schedules tasks one per non-Sunday day", () => {
    const result = scheduleTasks("user-1", new Date("2027-01-02T12:00:00Z"), [
      { id: "a", sequence: 1 },
      { id: "b", sequence: 2 },
      { id: "c", sequence: 3 },
    ]);
    expect(result.map((r) => [r.roadmapTaskId, DateTime.fromJSDate(r.scheduledDate, { zone: "utc" }).toISODate()])).toEqual([
      ["a", "2027-01-02"],
      ["b", "2027-01-04"],
      ["c", "2027-01-05"],
    ]);
    for (const r of result) expect(isSunday(r.scheduledDate)).toBe(false);
  });
});
