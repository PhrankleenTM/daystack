import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Nav } from "../components/Nav";

type CalendarDay = {
  date: string;
  status: string;
  title?: string;
};

function shiftMonth(month: string, delta: number): string {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, m - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function CalendarPage() {
  const [selectedMonth, setSelectedMonth] = useState("2026-12");
  const { data: calendar, isPending } = useQuery({
    queryKey: ["calendar", selectedMonth],
    queryFn: async (): Promise<{ month: string; days: CalendarDay[] }> => {
      const res = await fetch(`/api/calendar?month=${selectedMonth}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch calendar");
      return res.json();
    },
  });

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-3xl font-bold text-ink mb-4">
        {selectedMonth.replace("-", " ")}
      </h1>
      <p className="text-muted mb-4">Month view of task statuses</p>
      {isPending ? (
        <p>Loading…</p>
      ) : calendar?.days?.length ? (
        <div className="grid gap-2">
          {calendar.days.map((day) => (
            <div key={day.date} className="card p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{day.date}</span>
                <span className={`text-sm ${day.status === "done" ? "text-done" : day.status === "skipped" ? "text-carry" : "text-muted"}`}>{day.status}</span>
              </div>
              {day.title ? <p>{day.title}</p> : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-muted">No calendar data</p>
      )}
      <nav className="mt-4">
        <button className="btn btn-secondary" onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}>
          Previous month
        </button>
        <span className="mx-2">{selectedMonth.replace("-", " ")}</span>
        <button className="btn btn-secondary" onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}>
          Next month
        </button>
      </nav>
      </main>
    </div>
  );
}
