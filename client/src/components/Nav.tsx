import { Link, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarDots,
  ChartBar,
  ClipboardText,
  Database,
  Gear,
  SignOut,
  Users,
} from "@phosphor-icons/react";
import { authClient } from "../lib/auth";

const navItems = [
  { to: "/today", label: "Today", icon: ClipboardText },
  { to: "/calendar", label: "Calendar", icon: CalendarDots },
  { to: "/progress", label: "Progress", icon: ChartBar },
  { to: "/settings", label: "Settings", icon: Gear },
  { to: "/admin/roadmap", label: "Admin roadmap", icon: Database },
  { to: "/admin/users", label: "Users", icon: Users },
];

export function Nav() {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();

  return (
    <header className="mx-auto max-w-5xl px-4 py-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Link className="text-lg font-bold text-ink self-start" to="/">
          <img src="/brand/daystack-logo.svg" alt="Daystack" className="h-9 w-auto" />
        </Link>
        <nav className="flex items-center gap-1 overflow-x-auto pb-1 text-sm md:flex-wrap md:overflow-visible md:pb-0">
          {navItems.map((item) => {
            const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`${active ? "btn btn-ghost text-violet" : "btn btn-ghost"} shrink-0 whitespace-nowrap px-3`}
              >
                <item.icon size={16} aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
          <button
            className="btn btn-ghost shrink-0 whitespace-nowrap px-3"
            onClick={async () => {
              await authClient.signOut();
              queryClient.clear();
              window.location.href = "/";
            }}
          >
            <SignOut size={16} aria-hidden="true" />
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
