import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Loading } from './components/ui';
import AppLayout from './layouts/AppLayout';
import ActivityPage from './pages/ActivityPage';
import AuthPage from './pages/AuthPage';
import CurrentShift from './pages/CurrentShift';
import HandoverDetails from './pages/HandoverDetails';
import HandoverForm from './pages/HandoverForm';
import HandoverList from './pages/HandoverList';
import NotFound from './pages/NotFound';
import { AcceptInvitation, CompanyRegister, JoinWorkspace, WorkspaceSelect } from './pages/Onboarding';
import { CompanySettings, Departments, Invitations, JoinRequests, RoleManagement } from './pages/Organization';
import Profile from './pages/Profile';
import Readiness from './pages/Readiness';
import ResourceCreate from './pages/ResourceCreate';
import ResourceDetails from './pages/ResourceDetails';
import ResourceList from './pages/ResourceList';
import Settings from './pages/Settings';
import Team from './pages/Team';
import ProtectedRoute from './routes/ProtectedRoute';

// Loaded only when needed, to keep the first download small.
const Dashboard = lazy(() => import('./pages/Dashboard'));

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage key="login" mode="login" />} />
      <Route path="/register" element={<AuthPage key="register" mode="register" />} />
      <Route path="/register/company" element={<CompanyRegister />} />
      <Route path="/accept-invitation" element={<AcceptInvitation />} />
      {/* Signed in, but not yet inside a company. */}
      <Route element={<ProtectedRoute workspace={false} />}>
        <Route path="/join" element={<JoinWorkspace />} />
        <Route path="/workspaces" element={<WorkspaceSelect />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Suspense fallback={<Loading />}><Dashboard /></Suspense>} />
          <Route path="handovers" element={<HandoverList />} />
          <Route path="handovers/new" element={<HandoverForm />} />
          <Route path="handovers/:id" element={<HandoverDetails />} />
          <Route path="handovers/:id/edit" element={<HandoverForm />} />
          {['incidents', 'tasks'].map((type) => (
            <Route key={type} path={type}>
              <Route index element={<ResourceList type={type} />} />
              <Route path="new" element={<ResourceCreate type={type} />} />
              <Route path=":id" element={<ResourceDetails type={type} />} />
            </Route>
          ))}
          <Route path="activity" element={<ActivityPage />} />
          <Route path="current-shift" element={<CurrentShift />} />
          <Route path="history" element={<HandoverList history />} />
          <Route path="team" element={<Team />} />
          <Route path="readiness" element={<Readiness />} />
          <Route path="departments" element={<Departments />} />
          <Route path="company" element={<CompanySettings />} />
          <Route path="invitations" element={<Invitations />} />
          <Route path="join-requests" element={<JoinRequests />} />
          <Route path="roles" element={<RoleManagement />} />
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}
