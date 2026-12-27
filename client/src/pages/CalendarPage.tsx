import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Nav } from "../components/Nav";
import { CalendarPlus, CaretLeft, CaretRight, CheckCircle, Clock, Sun } from "@phosphor-icons/react";
import { CalendarConnect } from "../components/CalendarConnect";

type CalendarDay = {
  id: string;
  date: string;
  status: string;
  title?: string;
  resourceUrl?: string;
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

type Cell = { date: string; inMonth: boolean };

function monthCells(month: string): Cell[] {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const startOffset = first.getUTCDay(); // 0 = Sunday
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
      const res = await fetch(`/api/calendar?month=${selectedMonth}`, {
        credentials: "include",
      });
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
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="text-3xl font-bold text-ink mb-4">
        {selectedMonth.replace("-", " ")}
      </h1>
      <p className="text-muted mb-4">Month view of task statuses</p>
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
      {isPending ? (
        <p>Loading…</p>
      ) : (
        <>
          <div className="grid grid-cols-7 gap-1 text-center text-sm font-semibold text-muted">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {(calendar ? monthCells(selectedMonth) : []).map((cell) => {
              const dayTasks = tasksByDate.get(cell.date) ?? [];
              const hasTasks = dayTasks.length > 0;
              const isToday = cell.date === today;
              const isSelected = selectedDate === cell.date;
              return (
                <div
                  key={cell.date}
                  className={`min-h-16 rounded-lg border p-1 text-sm transition-colors ${
                    cell.inMonth ? "border-line bg-white" : "border-transparent bg-transparent opacity-40"
                  } ${isToday ? "border-violet" : ""} ${isSelected ? "ring-2 ring-violet" : ""}`}
                  onClick={() => setSelectedDate(cell.date)}
                >
                  <span className={`font-semibold ${isToday ? "text-violet" : "text-ink"}`}>{Number(cell.date.slice(8))}</span>
                  {hasTasks ? (
                    <span className="mt-2 block">
                      {dayTasks.some((t) => t.status === "done") ? (
                        <CheckCircle size={16} weight="fill" className="text-done" aria-label="Completed" />
                      ) : isToday ? (
                        <Sun size={16} weight="fill" className="text-violet" aria-label="Today" />
                      ) : (
                        <Clock size={16} className="text-muted" aria-label="Upcoming" />
                      )}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
          {selectedDate ? (
            <div className="mt-6">
              <h2 className="text-lg font-semibold text-ink mb-2">Tasks on {selectedDate}</h2>
              {(tasksByDate.get(selectedDate) ?? []).length > 0 ? (
                <ul className="card divide-y divide-line">
                  {(tasksByDate.get(selectedDate) ?? []).map((d, i) => (
                    <li key={i} className="p-3">
                      <p className="text-ink">{d.title ?? d.date}</p>
                      <p className="text-sm text-muted">{d.status}</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {d.resourceUrl ? (
                          <a className="btn btn-secondary" href={d.resourceUrl} target="_blank" rel="noopener">
                            Watch video
                          </a>
                        ) : null}
                        <a className="btn btn-secondary" href={`/api/calendar/event/${d.id}.ics`}>
                          <CalendarPlus size={16} aria-hidden="true" />
                          Add to calendar
                        </a>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">No tasks on this day.</p>
              )}
            </div>
          ) : null}
        </>
      )}
      </main>
    </div>
  );
}
