import Papa from "papaparse";
import * as XLSX from "xlsx";
import { z } from "zod";

function parseStartSeconds(value: unknown): number {
  if (value === undefined || value === null || value === "") return 0;
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.floor(value));
  const s = String(value).trim();
  if (!s) return 0;
  if (/^\d+$/.test(s)) return Math.max(0, parseInt(s, 10));
  const parts = s.split(":").map((p) => p.trim());
  if (parts.every((p) => /^\d+$/.test(p))) {
    if (parts.length === 3) return parseInt(parts[0], 10) * 3600 + parseInt(parts[1], 10) * 60 + parseInt(parts[2], 10);
    if (parts.length === 2) return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }
  return 0;
}

function parseDate(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === "number" && Number.isFinite(value)) {
    // Excel serial date
    const js = new Date(Math.round((value - 25569) * 86400 * 1000));
    if (!Number.isNaN(js.getTime())) return js.toISOString().slice(0, 10);
  }
  const s = String(value).trim();
  if (!s) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return undefined;
}

export const roadmapRowSchema = z.object({
  sequence: z.coerce.number().int().min(1),
  week: z.coerce.number().int().min(0).max(100),
  phase: z.string().trim().min(1).max(100),
  title: z.string().trim().min(1).max(300),
  weekGoal: z.string().trim().min(1).max(500),
  resourceUrl: z.string().trim().max(500).default(""),
  resourceStartSeconds: z.preprocess(parseStartSeconds, z.number().int().min(0).max(86400)).default(0),
  date: z.preprocess(parseDate, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()),
});

export type RoadmapRow = z.infer<typeof roadmapRowSchema>;

export type ParsedRow =
  | { ok: true; row: RoadmapRow }
  | { ok: false; rowNumber: number; message: string };

function normalizeRows(raw: Record<string, unknown>[]): ParsedRow[] {
  return raw.map((item, index) => {
    const rowNumber = index + 2; // header is row 1
    const normalized = {
      sequence: item.sequence ?? item.Sequence ?? item.SEQUENCE ?? index + 1,
      week: item.week ?? item.Week ?? item.WEEK ?? "",
      phase: item.phase ?? item.Phase ?? item.PHASE ?? "",
      title: item.title ?? item.Title ?? item.TITLE ?? "",
      weekGoal: item.weekGoal ?? item.week_goal ?? item["Week Goal"] ?? item.weekgoal ?? item.WeekGoal ?? "",
      resourceUrl: item.resourceUrl ?? item.resource_url ?? item["Resource URL"] ?? item.resourceurl ?? item.ResourceUrl ?? "",
      resourceStartSeconds: item.resourceStartSeconds ?? item.resource_start_seconds ?? item.resourceStart ?? item["Resource Start"] ?? item.startSeconds ?? item.start ?? "",
      date: item.date ?? item.Date ?? item.DATE ?? item.scheduledDate ?? item.scheduled_date ?? item["Scheduled Date"] ?? "",
    };
    const parsed = roadmapRowSchema.safeParse(normalized);
    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      return { ok: false, rowNumber, message };
    }
    return { ok: true, row: parsed.data };
  });
}

export function parseRoadmapFile(filename: string, buffer: Buffer): ParsedRow[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".json")) {
    const value = JSON.parse(buffer.toString("utf8")) as unknown;
    const arr = Array.isArray(value)
      ? value
      : value && typeof value === "object" && Array.isArray((value as { tasks?: unknown }).tasks)
        ? (value as { tasks: unknown[] }).tasks
        : null;
    if (!arr) throw new Error("JSON must be an array of tasks or an object with a tasks array");
    return normalizeRows(arr as Record<string, unknown>[]);
  }

  if (lower.endsWith(".csv")) {
    const result = Papa.parse<Record<string, unknown>>(buffer.toString("utf8"), {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
    });
    if (result.errors.length > 0) {
      throw new Error(result.errors.map((e) => `CSV line ${e.row ?? "?"}: ${e.message}`).join("; "));
    }
    return normalizeRows(result.data);
  }

  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) throw new Error("Spreadsheet has no sheets");
    const sheet = workbook.Sheets[sheetName];
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
    return normalizeRows(raw);
  }

  throw new Error("Unsupported file type. Use .json, .csv, or .xlsx");
}

export function makeTemplateRows() {
  return [
    {
      sequence: 1,
      date: "2026-12-27",
      week: 0,
      phase: "Phase 1",
      title: "Set up your study workspace",
      weekGoal: "Get ready to start the roadmap",
      resourceUrl: "https://www.youtube.com/watch?v=VIDEO_ID",
      resourceStartSeconds: 600,
    },
    {
      sequence: 2,
      date: "2026-12-28",
      week: 0,
      phase: "Phase 1",
      title: "Learn how the internet works",
      weekGoal: "Understand the basics you will build on",
      resourceUrl: "https://www.youtube.com/watch?v=VIDEO_ID",
      resourceStartSeconds: "10:30",
    },
  ];
}

export function templateCsv(): string {
  return Papa.unparse(makeTemplateRows());
}

export function templateXlsx(): Buffer {
  const worksheet = XLSX.utils.json_to_sheet(makeTemplateRows());
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Roadmap");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
}
