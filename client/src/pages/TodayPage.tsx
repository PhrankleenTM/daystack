import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TAGLINE, DEFAULT_TIMEZONE, DEFAULT_REMINDER_HOUR } from "@daystack/shared";
import { Nav } from "../components/Nav";
import { resourceHref } from "../lib/resource";
import {
  ArrowSquareOut,
  BookOpen,
  CalendarBlank,
  CheckCircle,
  Fire,
  SkipForward,
  Target,
} from "@phosphor-icons/react";

type TodayTask = {
  id: string;
  roadmapId?: string;
  roadmapName?: string;
  title: string;
  week: number;
  phase: string;
  resourceUrl?: string;
  resourceStartSeconds?: number;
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
  timezone: string;
  reminderHour: number;
  remindersOn: string;
};

export function TodayPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [onboarding, setOnboarding] = useState<OnboardingForm>({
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
        <p className="text-muted mb-4">Set your timezone and reminders. Then create a roadmap in the Roadmaps tab.</p>
        <form className="max-w-xl space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
          <div>
            <label className="label">Timezone</label>
            <input className="input" type="text" {...form.register("timezone")} defaultValue={onboarding.timezone} />
          </div>
          <div>
            <label className="label">Reminder hour</label>
            <input className="input" type="number" min="0" max="23" {...form.register("reminderHour")} defaultValue={onboarding.reminderHour} />
          </div>
          <div>
            <label className="label">Reminders on/off</label>
            <select className="input" {...form.register("remindersOn")} defaultValue={onboarding.remindersOn.toString()}>
              <option value="true">On</option>
              <option value="false">Off</option>
            </select>
          </div>
          <button type="submit" className="btn btn-primary">Continue</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="animate-fade-up mx-auto max-w-4xl px-4 py-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-violet">Today&apos;s focus</p>
            <h1 className="mt-2 text-3xl font-bold text-ink sm:text-4xl">{TAGLINE}</h1>
            <p className="mt-2 text-muted">One clear task at a time. Show up, do the work, keep the streak.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="card px-4 py-3">
              <p className="flex items-center gap-2 text-sm text-muted"><CalendarBlank size={16} aria-hidden="true" />Today</p>
              <p className="mt-1 font-semibold text-ink">{todayData?.localToday ?? "-"}</p>
            </div>
            <div className="card px-4 py-3">
              <p className="flex items-center gap-2 text-sm text-muted"><Fire size={16} className="text-carry" aria-hidden="true" />Streak</p>
              <p className="mt-1 font-semibold text-ink">{todayData?.streak ?? 0} day{(todayData?.streak ?? 0) === 1 ? "" : "s"}</p>
            </div>
          </div>
        </div>

        {isPending ? (
          <div className="card p-8 text-muted">Loading your tasks...</div>
        ) : isError ? (
          <div className="card p-8">
            <p className="text-danger font-semibold">Could not load tasks.</p>
            <p className="mt-1 text-muted">Please sign in and try again.</p>
          </div>
        ) : userTasks.length === 0 ? (
          <div className="card p-10 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-done/10 text-done">
              <CheckCircle size={28} weight="fill" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-semibold text-ink">All caught up!</h2>
            <p className="mt-2 text-muted">No tasks for today. Enjoy the momentum.</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-muted">{userTasks.length} task{userTasks.length === 1 ? "" : "s"} for today</p>
              {todayData?.bestStreak ? <p className="text-sm text-muted">Best streak: {todayData.bestStreak} days</p> : null}
            </div>

            {userTasks.map((task, index) => (
              <article key={task.id} className="card overflow-hidden">
                <div className="border-b border-line bg-violet/5 px-6 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {task.roadmapName ? (
                      <span className="inline-flex items-center rounded-full bg-violet px-3 py-1 text-xs font-semibold text-white">
                        {task.roadmapName}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center rounded-full bg-white px-3 py-1 text-xs font-semibold text-violet border border-line">
                      Week {task.week}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-white px-3 py-1 text-xs font-semibold text-muted border border-line">
                      {task.phase}
                    </span>
                    {task.carriedDays > 0 ? (
                      <span className="inline-flex items-center rounded-full bg-carry/15 px-3 py-1 text-xs font-semibold text-ink border border-carry/30">
                        {task.carriedDays} day{task.carriedDays === 1 ? "" : "s"} behind
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-done/10 px-3 py-1 text-xs font-semibold text-done border border-done/20">
                        On track
                      </span>
                    )}
                    {userTasks.length > 1 ? <span className="ml-auto text-xs font-semibold text-muted">Task {index + 1} of {userTasks.length}</span> : null}
                  </div>
                </div>

                <div className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="mt-1 hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-violet/10 text-violet sm:flex">
                      <Target size={22} aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-muted">Your task</p>
                      <h2 className="mt-1 text-xl font-semibold leading-snug text-ink sm:text-2xl">{task.title}</h2>

                      {task.note ? (
                        <div className="mt-4 rounded-xl border border-line bg-paper px-4 py-3">
                          <p className="text-sm text-muted">{task.note}</p>
                        </div>
                      ) : null}

                      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          {task.resourceUrl ? (
                            <a className="btn btn-secondary" href={resourceHref(task.resourceUrl, task.resourceStartSeconds)} target="_blank" rel="noopener">
                              <BookOpen size={18} aria-hidden="true" />
                              Open study resource
                              <ArrowSquareOut size={16} aria-hidden="true" />
                            </a>
                          ) : (
                            <p className="text-sm text-muted">No study resource for this task.</p>
                          )}
                        </div>
                        <p className="text-sm text-muted">Mark it when you&apos;re done.</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-line bg-paper/50 px-6 py-4">
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <button
                      className="btn btn-primary flex-1 justify-center py-3 text-base"
                      onClick={() => actionMutation.mutate({ id: task.id, action: "check" })}
                      disabled={actionMutation.isPending}
                    >
                      <CheckCircle size={20} weight="fill" aria-hidden="true" />
                      Mark as done
                    </button>
                    <button
                      className="btn btn-secondary flex-1 justify-center py-3 text-base"
                      onClick={() => actionMutation.mutate({ id: task.id, action: "skip" })}
                      disabled={actionMutation.isPending}
                    >
                      <SkipForward size={20} aria-hidden="true" />
                      Skip for now
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}


