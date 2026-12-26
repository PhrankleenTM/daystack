import { describe, it, expect } from "vitest";
import { computeStreaks } from "../src/lib/progress";

describe("computeStreaks", () => {
  it("returns zero for no completed dates", () => {
    expect(computeStreaks([], "2027-01-05")).toEqual({ currentStreak: 0, bestStreak: 0 });
  });

  it("counts consecutive days ending yesterday when today is not done", () => {
    expect(
      computeStreaks(["2027-01-04", "2027-01-05", "2027-01-06"], "2027-01-07")
    ).toEqual({ currentStreak: 3, bestStreak: 3 });
  });

  it("does not break a streak over Sunday", () => {
    expect(
      computeStreaks(["2027-01-02", "2027-01-04", "2027-01-05"], "2027-01-05")
    ).toEqual({ currentStreak: 3, bestStreak: 3 });
  });

  it("tracks best streak longer than current", () => {
    expect(
      computeStreaks(
        ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2027-01-05"],
        "2027-01-05"
      )
    ).toEqual({ currentStreak: 1, bestStreak: 4 });
  });
});
