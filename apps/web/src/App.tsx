import { Navigate, Route, Routes } from "react-router-dom";
import { HealthResponseSchema } from "@preon/shared";
import { DemoErrorBoundary } from "./components/DemoErrorBoundary";
import { DemoProvider } from "./demo/store";
import { AdminLayout } from "./layouts/AdminLayout";
import { EmployeeLayout } from "./layouts/EmployeeLayout";
import { AdminDashboardView } from "./views/AdminDashboardView";
import { AdminDocumentsView } from "./views/AdminDocumentsView";
import { AdminHiresView } from "./views/AdminHiresView";
import { AdminJourneyView } from "./views/AdminJourneyView";
import { AdminOjtView } from "./views/AdminOjtView";
import { AdminPreboardingView } from "./views/AdminPreboardingView";
import { AdminScheduleView } from "./views/AdminScheduleView";
import { AdminSettingsView } from "./views/AdminSettingsView";
import { AdminSpacesView } from "./views/AdminSpacesView";
import { AdminStudioView } from "./views/AdminStudioView";
import { EmployeeAuditoriumView } from "./views/EmployeeAuditoriumView";
import { EmployeeHomeView } from "./views/EmployeeHomeView";
import { EmployeeJourneyView } from "./views/EmployeeJourneyView";
import { EmployeeLearningView } from "./views/EmployeeLearningView";
import { EmployeePreboardingView } from "./views/EmployeePreboardingView";
import { EmployeeProfileView } from "./views/EmployeeProfileView";
import { EmployeeSpaceView } from "./views/EmployeeSpaceView";
import { PortalView } from "./views/PortalView";

// Validate shared workspace contract binding at boot.
HealthResponseSchema.parse({
  status: "ok",
  service: "preon-api",
  env: "local",
  timestamp: "2026-11-29T00:00:00.000Z",
});

export function App() {
  return (
    <DemoErrorBoundary>
      <DemoProvider>
        <Routes>
          <Route path="/" element={<PortalView />} />

          {/* PreOn for Employee — independent layout, Editorial + Immersive Learning, persistent Guide */}
          <Route path="/employee" element={<EmployeeLayout />}>
            <Route index element={<EmployeeHomeView />} />
            <Route path="preboarding" element={<EmployeePreboardingView />} />
            <Route path="journey" element={<EmployeeJourneyView />} />
            <Route path="space" element={<EmployeeSpaceView />} />
            <Route
              path="space/auditorium"
              element={<EmployeeAuditoriumView />}
            />
            <Route
              path="learn/:activityId"
              element={<EmployeeLearningView />}
            />
            <Route path="profile" element={<EmployeeProfileView />} />
          </Route>

          {/* PreOn for Business — independent layout, Professional SaaS, zero Guide/role-switch */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardView />} />
            <Route path="preboarding" element={<AdminPreboardingView />} />
            <Route path="hires" element={<AdminHiresView />} />
            <Route path="documents" element={<AdminDocumentsView />} />
            <Route path="journey" element={<AdminJourneyView />} />
            <Route path="studio" element={<AdminStudioView />} />
            <Route path="spaces" element={<AdminSpacesView />} />
            <Route path="schedule" element={<AdminScheduleView />} />
            <Route path="ojt" element={<AdminOjtView />} />
            <Route path="settings" element={<AdminSettingsView />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </DemoProvider>
    </DemoErrorBoundary>
  );
}
