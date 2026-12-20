import {
  BarChart3,
  Bookmark,
  Building2,
  Map,
  MessagesSquare,
  Shield,
} from 'lucide-react';
import PlaceholderPage from '../../components/common/PlaceholderPage';

export function CompaniesPage() {
  return (
    <PlaceholderPage
      icon={Building2}
      title="Company Preparation"
      description="Company-specific questions and interview experiences arrive in Phase 10."
      phaseLabel="Phase 10"
    />
  );
}

export function RoadmapsPage() {
  return (
    <PlaceholderPage
      icon={Map}
      title="Preparation Roadmaps"
      description="Guided roadmaps with task checklists arrive in Phase 12."
      phaseLabel="Phase 12"
    />
  );
}

export function BookmarksPage() {
  return (
    <PlaceholderPage
      icon={Bookmark}
      title="Bookmarks"
      description="Everything you bookmark across DSA, companies, and roadmaps will live here. Bookmarks arrive in Phase 11."
      phaseLabel="Phase 11"
    />
  );
}

export function ProgressPage() {
  return (
    <PlaceholderPage
      icon={BarChart3}
      title="My Progress"
      description="Topic-wise progress and analytics charts arrive in Phase 13."
      phaseLabel="Phase 13"
    />
  );
}

export function MockInterviewsPage() {
  return (
    <PlaceholderPage
      icon={MessagesSquare}
      title="Mock Interviews"
      description="Schedule mock interviews and review feedback here. This module arrives in Phase 14."
      phaseLabel="Phase 14"
    />
  );
}

export function AdminPage() {
  return (
    <PlaceholderPage
      icon={Shield}
      title="Admin Dashboard"
      description="User management and content administration arrive in Phase 15. This page is already restricted to admins by the route guard."
      phaseLabel="Phase 15"
    />
  );
}
