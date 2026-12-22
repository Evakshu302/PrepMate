import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import PublicLayout from '../components/layout/PublicLayout';
import AuthLayout from '../components/layout/AuthLayout';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from '../components/layout/ProtectedRoute';
import GuestRoute from '../components/layout/GuestRoute';
import ScrollToTop from '../components/layout/ScrollToTop';
import Spinner from '../components/common/Spinner';

const HomePage = lazy(() => import('../pages/public/HomePage'));
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'));
const ProfilePage = lazy(() => import('../pages/app/ProfilePage'));
const DashboardPage = lazy(() => import('../pages/app/DashboardPage'));
const DsaPage = lazy(() => import('../pages/app/DsaPage'));
const QuestionDetailPage = lazy(() => import('../pages/app/QuestionDetailPage'));
const SubjectsPage = lazy(() => import('../pages/app/SubjectsPage'));
const SubjectDetailPage = lazy(() => import('../pages/app/SubjectDetailPage'));
const BookmarksPage = lazy(() => import('../pages/app/BookmarksPage'));
const RoadmapsPage = lazy(() => import('../pages/app/RoadmapsPage'));
const RoadmapDetailPage = lazy(() => import('../pages/app/RoadmapDetailPage'));
const MockInterviewsPage = lazy(() => import('../pages/app/MockInterviewsPage'));
const UiPreview = import.meta.env.DEV ? lazy(() => import('../pages/UiPreview')) : null;
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'));

const AdminPage = lazy(() => import('../pages/app/PlaceholderPages').then((m) => ({ default: m.AdminPage })));
const CompaniesPage = lazy(() => import('../pages/app/PlaceholderPages').then((m) => ({ default: m.CompaniesPage })));
const ProgressPage = lazy(() => import('../pages/app/PlaceholderPages').then((m) => ({ default: m.ProgressPage })));

function PageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <Spinner size="lg" label="Loading page" />
    </div>
  );
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<PublicLayout />}>
            <Route index element={<HomePage />} />
          </Route>

          {UiPreview && <Route path="/ui-preview" element={<UiPreview />} />}

          <Route element={<AuthLayout />}>
            <Route element={<GuestRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/dsa" element={<DsaPage />} />
              <Route path="/dsa/:slug" element={<QuestionDetailPage />} />
              <Route path="/subjects" element={<SubjectsPage />} />
              <Route path="/subjects/:slug" element={<SubjectDetailPage />} />
              <Route path="/companies" element={<CompaniesPage />} />
              <Route path="/roadmaps" element={<RoadmapsPage />} />
              <Route path="/roadmaps/:slug" element={<RoadmapDetailPage />} />
              <Route path="/bookmarks" element={<BookmarksPage />} />
              <Route path="/progress" element={<ProgressPage />} />
              <Route path="/mock-interviews" element={<MockInterviewsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route element={<ProtectedRoute requiredRole="admin" />}>
                <Route path="/admin" element={<AdminPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
