import { BrowserRouter, Route, Routes } from 'react-router-dom';
import PublicLayout from '../components/layout/PublicLayout';
import AuthLayout from '../components/layout/AuthLayout';
import AppLayout from '../components/layout/AppLayout';
import ProtectedRoute from '../components/layout/ProtectedRoute';
import ScrollToTop from '../components/layout/ScrollToTop';
import HomePage from '../pages/public/HomePage';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import UiPreview from '../pages/UiPreview';
import NotFoundPage from '../pages/NotFoundPage';
import {
  AdminPage,
  BookmarksPage,
  CompaniesPage,
  DashboardPage,
  DsaPage,
  MockInterviewsPage,
  ProfilePage,
  ProgressPage,
  QuestionDetailPage,
  RoadmapsPage,
  SubjectsPage,
} from '../pages/app/PlaceholderPages';

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
        </Route>

        <Route path="/ui-preview" element={<UiPreview />} />

        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/dsa" element={<DsaPage />} />
            <Route path="/dsa/:slug" element={<QuestionDetailPage />} />
            <Route path="/subjects" element={<SubjectsPage />} />
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/roadmaps" element={<RoadmapsPage />} />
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
    </BrowserRouter>
  );
}
