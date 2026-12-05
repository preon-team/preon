import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { HealthResponseSchema } from "@preon/shared";
import { DemoErrorBoundary } from "./components/DemoErrorBoundary";
import { DemoProvider, useDemo } from "./demo/store";
import { AdminLayout } from "./layouts/AdminLayout";
import { EmployeeLayout } from "./layouts/EmployeeLayout";
import { EmployeeOjtInbox } from "./ojt/OjtEntry";
import { AdminDashboardView } from "./views/AdminDashboardView";
import { AdminDocumentsView } from "./views/AdminDocumentsView";
import { AdminHiresView } from "./views/AdminHiresView";
import { AdminJourneyView } from "./views/AdminJourneyView";
import { AdminOjtView } from "./views/AdminOjtView";
import { AdminPreboardingView } from "./views/AdminPreboardingView";
import { AdminRoleOjtView } from "./views/AdminRoleOjtView";
import { AdminScheduleView } from "./views/AdminScheduleView";
import { AdminSettingsView } from "./views/AdminSettingsView";
import { AdminSpacesView } from "./views/AdminSpacesView";
import { AdminStudioView } from "./views/AdminStudioView";
import { AdminMentorInbox } from "./components/AdminWorkflow";
import { AirCommonTrainingView } from "./views/AirCommonTrainingView";
import { AirWorkbookView } from "./views/AirWorkbookView";
import { EmployeeAuditoriumView } from "./views/EmployeeAuditoriumView";
import { EmployeeJourneyView } from "./views/EmployeeJourneyView";
import { EmployeeLearningView } from "./views/EmployeeLearningView";
import { EmployeePreboardingView } from "./views/AirTemplatePreboarding";
import { EmployeeProfileView } from "./views/EmployeeProfileView";
import { EmployeeAirportView } from "./views/EmployeeAirportView";
import { EmployeeSpaceView } from "./views/EmployeeSpaceView";
import { EmployeeWorkPracticeView } from "./views/EmployeeWorkPracticeView";
import { PreviewRoleView } from "./views/PreviewRoleView";

// Validate shared workspace contract binding at boot.
HealthResponseSchema.parse({
  status: "ok",
  service: "preon-api",
  env: "local",
  timestamp: "2026-11-29T00:00:00.000Z",
});

function EmployeeDepartureGate() {
  const { activeHire } = useDemo();
  return activeHire.offerAccepted && activeHire.preboardingFinished && activeHire.onboardingPhase === "onboarding"
    ? <Outlet />
    : <Navigate to="/employee/preboarding" replace />;
}

export function App() {
  return (
    <DemoErrorBoundary>
      <DemoProvider>
        <Routes>
          <Route path="/" element={<PreviewRoleView />} />

          <Route path="/employee" element={<EmployeeLayout />}>
            <Route index element={<Navigate to="preboarding" replace />} />
            <Route path="preboarding" element={<EmployeePreboardingView />} />
            <Route element={<EmployeeDepartureGate />}>
            <Route path="journey" element={<EmployeeJourneyView />} />
            <Route path="common-training" element={<AirCommonTrainingView />} />
            <Route path="workbook/:station" element={<AirWorkbookView />} />
            <Route path="space" element={<EmployeeSpaceView />} />
            <Route path="space/airport" element={<EmployeeAirportView />} />
            <Route path="practice/:system" element={<EmployeeWorkPracticeView />} />
            <Route
              path="space/auditorium"
              element={<EmployeeAuditoriumView />}
            />
            <Route
              path="learn/:activityId"
              element={<EmployeeLearningView />}
            />
            <Route path="profile" element={<EmployeeProfileView />} />
            <Route path="ojt" element={<EmployeeOjtInbox />} />
            </Route>
          </Route>

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminDashboardView />} />
            <Route path="mentor" element={<AdminMentorInbox standalone />} />
            <Route path="preboarding" element={<AdminPreboardingView />} />
            <Route path="hires" element={<AdminHiresView />} />
            <Route path="documents" element={<AdminDocumentsView />} />
            <Route path="journey" element={<AdminJourneyView />} />
            <Route path="studio" element={<AdminStudioView />} />
            <Route path="spaces" element={<AdminSpacesView />} />
            <Route path="schedule" element={<AdminScheduleView />} />
            <Route path="ojt" element={<AdminOjtView />} />
            <Route path="role-ojt" element={<AdminRoleOjtView />} />
            <Route path="settings" element={<AdminSettingsView />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </DemoProvider>
    </DemoErrorBoundary>
  );
}
