import { describe, expect, it } from "vitest";
import { makeTemplateRows, parseRoadmapFile, templateCsv, templateXlsx } from "../src/lib/roadmap-import";

describe("roadmap import", () => {
  it("parses JSON array", () => {
    const rows = parseRoadmapFile("roadmap.json", Buffer.from(JSON.stringify(makeTemplateRows())));
    expect(rows.every((r) => r.ok)).toBe(true);
    expect(rows).toHaveLength(2);
    if (rows[0].ok) expect(rows[0].row.title).toBe("Set up your study workspace");
  });

  it("parses CSV", () => {
    const rows = parseRoadmapFile("roadmap.csv", Buffer.from(templateCsv(), "utf8"));
    expect(rows.every((r) => r.ok)).toBe(true);
    if (rows[1].ok) expect(rows[1].row.sequence).toBe(2);
  });

  it("parses XLSX", () => {
    const rows = parseRoadmapFile("roadmap.xlsx", templateXlsx());
    expect(rows.every((r) => r.ok)).toBe(true);
    if (rows[0].ok) expect(rows[0].row.phase).toBe("Phase 1");
  });

  it("reports row validation errors", () => {
    const rows = parseRoadmapFile(
      "bad.json",
      Buffer.from(JSON.stringify([{ sequence: 1, week: 0, phase: "P", title: "", weekGoal: "g" }]))
    );
    expect(rows[0].ok).toBe(false);
    if (!rows[0].ok) expect(rows[0].message).toContain("title");
  });
});
