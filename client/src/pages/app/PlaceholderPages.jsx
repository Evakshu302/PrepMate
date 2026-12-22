import {
  BarChart3,
  Building2,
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
