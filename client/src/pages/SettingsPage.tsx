import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { DEFAULT_TIMEZONE, DEFAULT_REMINDER_HOUR } from "@daystack/shared";
import { Nav } from "../components/Nav";
import { CalendarConnect } from "../components/CalendarConnect";

type SettingsForm = {
  name: string;
  timezone: string;
  reminderHour: number;
  emailReminders: boolean | string;
  startDate: string;
};

export function SettingsPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const form = useForm<SettingsForm>({
    defaultValues: {
      name: "",
      timezone: DEFAULT_TIMEZONE,
      reminderHour: DEFAULT_REMINDER_HOUR,
      emailReminders: true,
      startDate: "2026-12-31",
    },
  });

  useEffect(() => {
    fetch("/api/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        form.reset({
          name: data.user?.name ?? "",
          timezone: data.profile?.timezone ?? DEFAULT_TIMEZONE,
          reminderHour: data.profile?.reminderHour ?? DEFAULT_REMINDER_HOUR,
          emailReminders: data.profile?.emailReminders ?? true,
          startDate: data.profile?.startDate ? String(data.profile.startDate).slice(0, 10) : "2026-12-31",
        });
      })
      .catch(() => setError("Could not load settings"));
  }, [form]);

  const onSubmit = async (data: SettingsForm) => {
    setError("");
    setSaved(false);
    const res = await fetch("/api/me", {
      method: "PATCH",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...data, emailReminders: String(data.emailReminders) === "true" }),
    });
    if (!res.ok) {
      setError("Could not save settings");
      return;
    }
    setSaved(true);
  };

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="animate-fade-up mx-auto max-w-xl px-4 py-6">
        <h1 className="text-3xl font-bold text-ink mb-4">Settings</h1>
        <p className="text-muted mb-4">Update your profile and reminder preferences</p>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          <div>
            <label className="label">Name</label>
            <input className="input" {...form.register("name")} placeholder="Your name" />
          </div>
          <div>
            <label className="label">Timezone</label>
            <input className="input" {...form.register("timezone")} placeholder="Africa/Lagos" />
          </div>
          <div>
            <label className="label">Start date</label>
            <input className="input" type="date" {...form.register("startDate")} />
            <p className="mt-1 text-sm text-muted">Changing this reschedules pending tasks from the new date.</p>
          </div>
          <div>
            <label className="label">Reminder hour (0–23)</label>
            <input className="input" type="number" min="0" max="23" {...form.register("reminderHour")} />
          </div>
          <div>
            <label className="label">Email reminders</label>
            <select className="input" {...form.register("emailReminders")}>
              <option value="true">On</option>
              <option value="false">Off</option>
            </select>
          </div>
          {error ? <p className="text-danger" role="alert">{error}</p> : null}
          {saved ? <p className="text-primary">Saved.</p> : null}
          <button type="submit" className="btn btn-primary">Save changes</button>
        </form>
        <div className="mt-8">
          <CalendarConnect />
        </div>
        <nav className="mt-4">
          <button className="btn-link" onClick={() => navigate("/today")}>Back to today</button>
        </nav>
      </main>
    </div>
  );
}
