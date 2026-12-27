import { CalendarPlus } from "@phosphor-icons/react";

export function CalendarConnect() {
  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Add to calendar</h2>
          <p className="text-sm text-muted">Open your calendar app and add your roadmap tasks as events.</p>
        </div>
        <a className="btn btn-primary" href="/api/calendar/export.ics">
          <CalendarPlus size={16} aria-hidden="true" />
          Connect calendar
        </a>
      </div>
    </div>
  );
}
