import { useEffect, useRef, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';

const TABS: { to: string; label: string; icon: ReactNode }[] = [
  {
    to: '/',
    label: 'Today',
    icon: (
      <>
        <rect x="6" y="3" width="12" height="18" rx="2.5" />
        <path d="M10 9.5a2 2 0 1 1 2.8 1.8c-.6.3-.8.7-.8 1.4M12 15.6v.1" />
      </>
    ),
  },
  {
    to: '/settings',
    label: 'Settings',
    icon: (
      <>
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
      </>
    ),
  },
];

/** The page area and the tab bar. */
export function Shell() {
  const { pathname } = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  // A new page starts at the top, with focus on it rather than on the tab that was pressed.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <main
        ref={main}
        tabIndex={-1}
        className="mx-auto max-w-xl space-y-5 px-4 pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] pb-[calc(env(safe-area-inset-bottom)+6.5rem)] outline-none"
      >
        <Outlet />
      </main>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-hairline bg-surface pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto flex max-w-xl">
          {TABS.map((tab) => (
            <li key={tab.to} className="flex-1">
              <NavLink
                to={tab.to}
                end={tab.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium -outline-offset-4 ${isActive ? 'text-accent' : 'text-muted'}`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`rounded-full px-4 py-1 ${isActive ? 'bg-accent-soft' : ''}`}
                      aria-hidden="true"
                    >
                      <svg
                        width="24"
                        height="24"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        {tab.icon}
                      </svg>
                    </span>
                    {tab.label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
