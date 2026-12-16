import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 text-center sm:px-6 md:flex-row md:justify-between md:text-left">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-bold leading-tight">PrepMate</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Prepare. Practice. Get placed.</p>
          </div>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
          <Link to="/" className="hover:text-brand-600 dark:hover:text-brand-400">Home</Link>
          {import.meta.env.DEV && (
            <Link to="/ui-preview" className="hover:text-brand-600 dark:hover:text-brand-400">Design system</Link>
          )}
          <Link to="/login" className="hover:text-brand-600 dark:hover:text-brand-400">Log in</Link>
          <Link to="/register" className="hover:text-brand-600 dark:hover:text-brand-400">Register</Link>
        </nav>

        <p className="text-xs text-slate-500 dark:text-slate-400">© {new Date().getFullYear()} PrepMate</p>
      </div>
    </footer>
  );
}
