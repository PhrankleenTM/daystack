import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Nav } from "../components/Nav";
import { resourceHref } from "../lib/resource";
import { ArrowSquareOut, BookOpen, CalendarPlus, CaretLeft, CaretRight, CheckCircle, Clock } from "@phosphor-icons/react";
import { CalendarConnect } from "../components/CalendarConnect";

type CalendarDay = {
  id: string;
  date: string;
  status: string;
  roadmapId?: string;
  roadmapName?: string;
  title?: string;
  resourceUrl?: string;
  resourceStartSeconds?: number;
};

type CalendarResponse = {
  month: string;
  days: CalendarDay[];
};

function shiftMonth(month: string, delta: number): string {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, m - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PALETTE = ["#5b4bdb", "#0ea5a4", "#e07a2f", "#d9467a", "#2f7dd9", "#65a30d"];

type Cell = { date: string; inMonth: boolean };

function monthCells(month: string): Cell[] {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const startOffset = first.getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const total = startOffset + daysInMonth;
  const weeks = Math.ceil(total / 7);
  const cells: Cell[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(Date.UTC(y, m - 1, 1) - startOffset * 86400000 + i * 86400000);
    const date = d.toISOString().slice(0, 10);
    cells.push({ date, inMonth: i >= startOffset && i < startOffset + daysInMonth });
  }
  return cells;
}

export function CalendarPage() {
  const [selectedMonth, setSelectedMonth] = useState("2026-12");
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const { data: calendar, isPending } = useQuery({
    queryKey: ["calendar", selectedMonth],
    queryFn: async (): Promise<CalendarResponse> => {
      const res = await fetch(`/api/calendar?month=${selectedMonth}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch calendar");
      return res.json();
    },
  });

  const tasksByDate = new Map<string, CalendarDay[]>();
  for (const day of calendar?.days ?? []) {
    const list = tasksByDate.get(day.date) ?? [];
    list.push(day);
    tasksByDate.set(day.date, list);
  }

  const roadmapColors = new Map<string, string>();
  const roadmapNames = new Map<string, string>();
  for (const d of calendar?.days ?? []) {
    if (d.roadmapId && !roadmapColors.has(d.roadmapId)) {
      roadmapColors.set(d.roadmapId, PALETTE[roadmapColors.size % PALETTE.length]);
      roadmapNames.set(d.roadmapId, d.roadmapName || "Roadmap");
    }
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="animate-fade-up mx-auto max-w-5xl px-4 py-6">
        <h1 className="text-3xl font-bold text-ink mb-4">{selectedMonth.replace("-", " ")}</h1>
        <p className="text-muted mb-4">Month view of your roadmap tasks.</p>
        <div className="mb-6">
          <CalendarConnect />
        </div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <button className="btn btn-secondary" onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))} aria-label="Previous month">
            <CaretLeft size={16} aria-hidden="true" />
          </button>
          <span className="font-semibold text-ink">{selectedMonth}</span>
          <button className="btn btn-secondary" onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))} aria-label="Next month">
            <CaretRight size={16} aria-hidden="true" />
          </button>
        </div>

        {roadmapNames.size > 0 ? (
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
            {Array.from(roadmapNames.entries()).map(([id, name]) => (
              <span key={id} className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: roadmapColors.get(id) }} />
                {name}
              </span>
            ))}
          </div>
        ) : null}

        {isPending ? (
          <p>Loading…</p>
        ) : (
          <>
            <div className="card overflow-hidden p-2 sm:p-4">
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-muted sm:gap-2 sm:text-sm">
                {WEEKDAYS.map((d) => (
                  <div key={d} className="py-2">{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-2">
                {(calendar ? monthCells(selectedMonth) : []).map((cell) => {
                  const dayTasks = tasksByDate.get(cell.date) ?? [];
                  const hasTasks = dayTasks.length > 0;
                  const isToday = cell.date === today;
                  const isSelected = selectedDate === cell.date;
                  const dots = Array.from(new Set(dayTasks.map((t) => t.roadmapId).filter(Boolean))) as string[];
                  return (
                    <button
                      type="button"
                      key={cell.date}
                      className={`flex min-h-14 flex-col items-center justify-start rounded-xl border p-1 text-xs transition-colors sm:min-h-20 sm:items-start sm:p-2 sm:text-sm ${
                        cell.inMonth ? "border-line bg-paper/40 hover:bg-violet/5" : "border-transparent bg-transparent opacity-35"
                      } ${isToday ? "border-violet bg-violet/5" : ""} ${isSelected ? "ring-2 ring-violet ring-offset-1" : ""}`}
                      onClick={() => setSelectedDate(cell.date)}
                    >
                      <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-semibold ${isToday ? "bg-violet text-white" : "text-ink"}`}>
                        {Number(cell.date.slice(8))}
                      </span>
                      {hasTasks ? (
                        <div className="mt-1 flex items-center gap-1 sm:mt-2">
                          {dots.slice(0, 4).map((id) => (
                            <span key={id} className="h-2 w-2 rounded-full" style={{ backgroundColor: roadmapColors.get(id) ?? "#5b4bdb" }} />
                          ))}
                          {dayTasks.some((t) => t.status === "done") ? (
                            <CheckCircle size={14} weight="fill" className="text-done ml-0.5" aria-label="Has completed" />
                          ) : null}
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedDate ? (
              <div className="mt-8">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-wide text-violet">Selected day</p>
                    <h2 className="mt-1 text-2xl font-bold text-ink">{selectedDate}</h2>
                  </div>
                  <p className="text-sm text-muted">{(tasksByDate.get(selectedDate) ?? []).length} task{(tasksByDate.get(selectedDate) ?? []).length === 1 ? "" : "s"}</p>
                </div>

                {(tasksByDate.get(selectedDate) ?? []).length > 0 ? (
                  <div className="space-y-4">
                    {(tasksByDate.get(selectedDate) ?? []).map((d, i) => {
                      const done = d.status === "done";
                      const skipped = d.status === "skipped";
                      const color = d.roadmapId ? roadmapColors.get(d.roadmapId) : undefined;
                      return (
                        <article key={d.id || i} className="card overflow-hidden">
                          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                {d.roadmapName ? (
                                  <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white" style={{ backgroundColor: color ?? "#5b4bdb" }}>
                                    {d.roadmapName}
                                  </span>
                                ) : null}
                                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
                                  done ? "bg-done/10 text-done border-done/20" : skipped ? "bg-carry/15 text-ink border-carry/30" : "bg-violet/5 text-violet border-line"
                                }`}>
                                  {done ? <CheckCircle size={14} weight="fill" aria-hidden="true" /> : <Clock size={14} aria-hidden="true" />}
                                  {done ? "Completed" : skipped ? "Skipped" : "Planned"}
                                </span>
                              </div>
                              <h3 className="mt-3 text-lg font-semibold leading-snug text-ink">{d.title ?? d.date}</h3>
                              <p className="mt-2 text-sm text-muted">{done ? "You finished this task." : skipped ? "This task was skipped." : "Scheduled for this day."}</p>
                            </div>

                            <div className="flex shrink-0 flex-col gap-2 sm:min-w-[180px]">
                              {d.resourceUrl ? (
                                <a className="btn btn-secondary justify-center" href={resourceHref(d.resourceUrl, d.resourceStartSeconds)} target="_blank" rel="noopener">
                                  <BookOpen size={16} aria-hidden="true" />
                                  Study resource
                                  <ArrowSquareOut size={14} aria-hidden="true" />
                                </a>
                              ) : null}
                              <a className="btn btn-secondary justify-center" href={`/api/calendar/event/${d.id}.ics`}>
                                <CalendarPlus size={16} aria-hidden="true" />
                                Add to calendar
                              </a>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="card p-8 text-center">
                    <p className="font-semibold text-ink">No tasks on this day</p>
                    <p className="mt-1 text-sm text-muted">Pick another date to see its scheduled tasks.</p>
                  </div>
                )}
              </div>
            ) : null}
          </>
        )}
      </main>
    </div>
  );
}

