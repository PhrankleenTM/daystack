import { useState } from "react";
import { CalendarPlus, Copy, DownloadSimple } from "@phosphor-icons/react";

export function CalendarConnect() {
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  async function ensureToken() {
    if (token) return token;
    const res = await fetch("/api/calendar/token", { method: "POST", credentials: "include" });
    if (!res.ok) throw new Error("Could not create calendar link");
    const data = (await res.json()) as { token: string };
    setToken(data.token);
    return data.token;
  }

  async function onOpen() {
    setError("");
    setOpen((v) => !v);
    if (!token) {
      try {
        await ensureToken();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not create calendar link");
      }
    }
  }

  const origin = window.location.origin;
  const webcal = token ? `webcal://${origin.replace(/^https?:\/\//, "")}/api/calendar/feed/${token}.ics` : "";
  const httpsFeed = token ? `${origin}/api/calendar/feed/${token}.ics` : "";

  async function copyLink() {
    if (!webcal) return;
    await navigator.clipboard.writeText(webcal);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">Add to calendar</h2>
          <p className="text-sm text-muted">Get your tasks in Apple, Google, or Outlook calendar.</p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={onOpen}>
          <CalendarPlus size={16} aria-hidden="true" />
          {open ? "Hide" : "Connect calendar"}
        </button>
      </div>

      {open ? (
        <div className="mt-4 space-y-4">
          {error ? <p className="text-danger text-sm" role="alert">{error}</p> : null}
          <div>
            <p className="text-sm font-semibold text-ink">Subscribe (stays in sync)</p>
            <p className="text-sm text-muted mt-1">Copy this link and add it as a calendar subscription in your calendar app.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input className="input flex-1 min-w-[220px]" readOnly value={webcal || "Generating link..."} />
              <button type="button" className="btn btn-secondary" onClick={copyLink} disabled={!webcal}>
                <Copy size={16} aria-hidden="true" />
                {copied ? "Copied" : "Copy link"}
              </button>
            </div>
            {httpsFeed ? (
              <p className="text-xs text-muted mt-2">
                Google Calendar: use "Add calendar from URL" and paste the link. Apple Calendar: File &gt; New Calendar Subscription.
              </p>
            ) : null}
          </div>
          <div>
            <p className="text-sm font-semibold text-ink">Download once (.ics)</p>
            <p className="text-sm text-muted mt-1">Downloads your tasks as a calendar file you can open on any device.</p>
            <a className="btn btn-secondary mt-2 inline-flex" href="/api/calendar/export.ics">
              <DownloadSimple size={16} aria-hidden="true" />
              Download .ics
            </a>
          </div>
        </div>
      ) : null}
    </div>
  );
}