import { Link, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { authClient } from "../lib/auth";

const navItems = [
  { to: "/today", label: "Today" },
  { to: "/calendar", label: "Calendar" },
  { to: "/progress", label: "Progress" },
  { to: "/settings", label: "Settings" },
  { to: "/admin/roadmap", label: "Admin roadmap" },
  { to: "/admin/users", label: "Users" },
];

export function Nav() {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();

  return (
    <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
      <Link className="text-lg font-bold text-ink" to="/">Daystack</Link>
      <nav className="flex flex-wrap items-center gap-2 text-sm">
        {navItems.map((item) => {
          const active = pathname === item.to || pathname.startsWith(`${item.to}/`);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={active ? "btn btn-ghost text-violet" : "btn btn-ghost"}
            >
              {item.label}
            </Link>
          );
        })}
        <button
          className="btn btn-ghost"
          onClick={async () => {
            await authClient.signOut();
            queryClient.clear();
            window.location.href = "/";
          }}
        >
          Sign out
        </button>
      </nav>
    </header>
  );
}
