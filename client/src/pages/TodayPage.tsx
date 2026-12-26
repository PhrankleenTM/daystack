import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TAGLINE, DEFAULT_START_DATE, DEFAULT_TIMEZONE, DEFAULT_REMINDER_HOUR } from "@daystack/shared";
import { Nav } from "../components/Nav";
import { CheckCircle, SkipForward } from "@phosphor-icons/react";

type TodayTask = {
  id: string;
  title: string;
  week: number;
  phase: string;
  resourceUrl?: string;
  note?: string;
  carriedDays: number;
};

type TodayResponse = {
  localToday: string;
  carriedDays: number;
  tasks: TodayTask[];
  streak: number;
  bestStreak: number;
};

type OnboardingForm = {
  startDate: string;
  timezone: string;
  reminderHour: number;
  remindersOn: string;
};

export function TodayPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [onboarding, setOnboarding] = useState<OnboardingForm>({
    startDate: DEFAULT_START_DATE,
    timezone: DEFAULT_TIMEZONE,
    reminderHour: DEFAULT_REMINDER_HOUR,
    remindersOn: "true",
  });
  const [showOnboarding, setShowOnboarding] = useState(pathname === "/onboarding");
  const { data: todayData, isPending, isError } = useQuery({
    queryKey: ["today-tasks"],
    queryFn: async (): Promise<TodayResponse> => {
      const res = await fetch("/api/today", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load today's tasks");
      return res.json();
    },
    retry: false,
  });
  const userTasks = todayData?.tasks ?? [];

  const actionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "check" | "skip" }) => {
      const res = await fetch(`/api/today/${id}/${action}`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Action failed");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["today-tasks"] }),
  });

  const form = useForm({
    defaultValues: {
      startDate: onboarding.startDate,
      timezone: onboarding.timezone,
      reminderHour: onboarding.reminderHour,
      remindersOn: onboarding.remindersOn,
    },
  });

  const onSubmit = async (data: OnboardingForm) => {
    await fetch("/api/me", {
      method: "PATCH",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        startDate: data.startDate,
        timezone: data.timezone,
        reminderHour: Number(data.reminderHour),
        emailReminders: String(data.remindersOn) === "true",
      }),
    });
    setOnboarding(data);
    setShowOnboarding(false);
    navigate("/today");
    queryClient.invalidateQueries({ queryKey: ["today-tasks"] });
  };

  if (showOnboarding) {
    return (
      <div className="min-h-screen bg-paper p-4">
        <h1 className="text-3xl font-bold text-ink mb-4">Onboarding</h1>
        <form className="max-w-xl space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          <div>
            <label className="label">Start date</label>
            <input
              className="input"
              type="date"
              name="startDate"
              defaultValue={onboarding.startDate}
            />
          </div>
          <div>
            <label className="label">Timezone</label>
            <input
              className="input"
              type="text"
              name="timezone"
              defaultValue={onboarding.timezone}
            />
          </div>
          <div>
            <label className="label">Reminder hour</label>
            <input
              className="input"
              type="number"
              min="0"
              max="23"
              name="reminderHour"
              defaultValue={onboarding.reminderHour}
            />
          </div>
          <div>
            <label className="label">Reminders on/off</label>
            <select
              className="input"
              name="remindersOn"
              defaultValue={onboarding.remindersOn.toString()}
            >
              <option value="true">On</option>
              <option value="false">Off</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary">
            Continue
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="text-3xl font-bold text-ink mb-2">{TAGLINE}</h1>
        <p className="text-muted mb-4">
          {todayData?.localToday} · Streak: {todayData?.streak ?? 0} days
        </p>
        {isPending ? (
          <p>Loading tasks…</p>
        ) : isError ? (
          <p className="text-danger">Could not load tasks. Please sign in.</p>
        ) : userTasks.length === 0 ? (
          <p className="text-muted">No tasks for today. All caught up!</p>
        ) : (
          <div className="grid gap-4">
            {userTasks.map((task) => (
              <article key={task.id} className="card p-4">
                <p className="text-sm font-semibold text-violet">
                  Week {task.week} · Phase {task.phase}
                  {task.carriedDays > 0 ? ` · ${task.carriedDays} day${task.carriedDays === 1 ? "" : "s"} behind` : ""}
                </p>
                <h2 className="text-lg font-semibold text-ink mt-1">{task.title}</h2>
                {task.resourceUrl ? (
                  <p className="text-muted">
                    <a className="text-primary" href={task.resourceUrl} target="_blank" rel="noopener">Study resource</a>
                  </p>
                ) : null}
                {task.note ? <p className="text-muted">{task.note}</p> : null}
                <div className="mt-3 flex gap-2">
                  <button
                    className="btn btn-primary flex-1"
                    onClick={() => actionMutation.mutate({ id: task.id, action: "check" })}
                  >
                    <CheckCircle size={16} aria-hidden="true" />
                    Check
                  </button>
                  <button
                    className="btn btn-secondary flex-1"
                    onClick={() => actionMutation.mutate({ id: task.id, action: "skip" })}
                  >
                    <SkipForward size={16} aria-hidden="true" />
                    Skip
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
