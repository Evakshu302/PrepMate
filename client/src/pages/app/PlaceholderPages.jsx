import {
  BarChart3,
  Building2,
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
