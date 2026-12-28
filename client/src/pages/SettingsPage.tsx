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
};

export function SettingsPage() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const form = useForm<SettingsForm>({
    defaultValues: { name: "", timezone: DEFAULT_TIMEZONE, reminderHour: DEFAULT_REMINDER_HOUR, emailReminders: true },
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
    if (!res.ok) { setError("Could not save settings"); return; }
    setSaved(true);
  };

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="animate-fade-up mx-auto max-w-xl px-4 py-6">
        <h1 className="text-3xl font-bold text-ink mb-4">Settings</h1>
        <p className="text-muted mb-4">Update your profile and reminder preferences. Roadmap start dates are managed in <span className="font-semibold text-ink">Roadmaps</span>.</p>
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
            <label className="label">Reminder hour (0-23)</label>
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
          {saved ? <p className="text-done font-semibold">Saved.</p> : null}
          <button type="submit" className="btn btn-primary">Save changes</button>
        </form>
        <div className="mt-8">
          <CalendarConnect />
        </div>
        <nav className="mt-4">
          <button className="btn btn-ghost" onClick={() => navigate("/today")}>Back to today</button>
        </nav>
      </main>
    </div>
  );
}
