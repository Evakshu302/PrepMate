import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bookmark,
  BookOpen,
  Building2,
  Code2,
  LayoutDashboard,
  LogOut,
  Map,
  MessagesSquare,
  Shield,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/dsa', label: 'DSA Practice', icon: Code2 },
  { to: '/subjects', label: 'Core CS', icon: BookOpen },
  { to: '/companies', label: 'Companies', icon: Building2 },
  { to: '/roadmaps', label: 'Roadmaps', icon: Map },
  { to: '/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { to: '/progress', label: 'My Progress', icon: BarChart3 },
  { to: '/mock-interviews', label: 'Mock Interviews', icon: MessagesSquare },
  { to: '/profile', label: 'Profile', icon: User },
];

const itemClasses = ({ isActive }) =>
  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-brand-50 text-brand-700 dark:bg-brand-600/15 dark:text-brand-100'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
  }`;

function SidebarNav({ onNavigate }) {
  const { isAdmin } = useAuth();

  return (
    <nav aria-label="App" className="space-y-1 p-3">
      {navItems.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} className={itemClasses} onClick={onNavigate}>
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
      {isAdmin && (
        <NavLink to="/admin" className={itemClasses} onClick={onNavigate}>
          <Shield className="h-5 w-5 shrink-0" aria-hidden="true" />
          Admin
        </NavLink>
      )}
    </nav>
  );
}

export default function Sidebar({ mobileOpen = false, onCloseMobile }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleMobileLogout = async () => {
    onCloseMobile?.();
    await logout();
    navigate('/login');
  };

  return (
    <>
      <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 overflow-y-auto border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 md:block">
        <SidebarNav />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button type="button" aria-label="Close navigation menu" onClick={onCloseMobile} className="absolute inset-0 bg-slate-950/50" />
          <aside className="animate-fade-in absolute inset-y-0 left-0 w-64 overflow-y-auto bg-white shadow-popover dark:bg-slate-950">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <span className="font-bold">PrepMate</span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <SidebarNav onNavigate={onCloseMobile} />
            <div className="border-t border-slate-200 p-3 dark:border-slate-800">
              <button
                type="button"
                onClick={handleMobileLogout}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
