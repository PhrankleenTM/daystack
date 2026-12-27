import { Route, Routes } from "react-router";
import { LandingPage } from "./pages/LandingPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { AuthPage } from "./pages/AuthPage";
import { TodayPage } from "./pages/TodayPage";
import { CalendarPage } from "./pages/CalendarPage";
import { ProgressPage } from "./pages/ProgressPage";
import { SettingsPage } from "./pages/SettingsPage";
import { AdminRoadmapPage } from "./pages/AdminRoadmapPage";
import { AdminUsersPage } from "./pages/AdminUsersPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/sign-up" element={<AuthPage />} />
      <Route path="/sign-in" element={<AuthPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/today" element={<TodayPage />} />
      <Route path="/onboarding" element={<TodayPage />} />
      <Route path="/calendar" element={<CalendarPage />} />
      <Route path="/progress" element={<ProgressPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/admin/roadmap" element={<AdminRoadmapPage />} />
      <Route path="/admin/users" element={<AdminUsersPage />} />
      <Route path="/admin-roadmap" element={<AdminRoadmapPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
