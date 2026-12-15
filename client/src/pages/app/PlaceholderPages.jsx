import { useParams } from 'react-router-dom';
import {
  BarChart3,
  Bookmark,
  BookOpen,
  Building2,
  Code2,
  LayoutDashboard,
  Map,
  MessagesSquare,
  Shield,
  User,
} from 'lucide-react';
import PlaceholderPage from '../../components/common/PlaceholderPage';

export function DashboardPage() {
  return (
    <PlaceholderPage
      icon={LayoutDashboard}
      title="Dashboard"
      description="Your personalized dashboard — solved counts, streaks, recent activity, and quick links — is built in Phase 6."
      phaseLabel="Phase 6"
    />
  );
}

export function DsaPage() {
  return (
    <PlaceholderPage
      icon={Code2}
      title="DSA Question Bank"
      description="Browse, search, and filter DSA questions by topic and difficulty here. The question bank arrives in Phase 7, with the code editor in Phase 8."
      phaseLabel="Phase 7–8"
    />
  );
}

export function QuestionDetailPage() {
  const { slug } = useParams();
  return (
    <PlaceholderPage
      icon={Code2}
      title={`Question: ${slug ?? ''}`}
      description="Problem statement, examples, hints, and the Monaco code editor for this question arrive in Phase 8. The route parameter above proves dynamic routing works."
      phaseLabel="Phase 8"
      backTo="/dsa"
      backLabel="Back to DSA questions"
    />
  );
}

export function SubjectsPage() {
  return (
    <PlaceholderPage
      icon={BookOpen}
      title="Core CS Preparation"
      description="Operating Systems, DBMS, Computer Networks and more — with MCQs and explanations — arrive in Phase 9."
      phaseLabel="Phase 9"
    />
  );
}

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

export function ProfilePage() {
  return (
    <PlaceholderPage
      icon={User}
      title="Your Profile"
      description="Profile settings arrive alongside authentication in Phase 4."
      phaseLabel="Phase 4"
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
