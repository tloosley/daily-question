import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Link, NavigationType, Outlet, useLocation, useNavigationType } from 'react-router';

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
    to: '/history',
    label: 'History',
    icon: (
      <>
        <rect x="8" y="3" width="11" height="15" rx="2.5" />
        <path d="M5 7v11a3 3 0 0 0 3 3h7" />
      </>
    ),
  },
  {
    to: '/about',
    label: 'About us',
    icon: (
      <>
        <path d="M9.5 15.5H8l-3.5 3v-3.6A3 3 0 0 1 3 12.3V7.5a3 3 0 0 1 3-3h7a3 3 0 0 1 3 3" />
        <path d="M14.5 10H18a3 3 0 0 1 3 3v2.5a3 3 0 0 1-1.5 2.6V21l-3-2.5h-2a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3z" />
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
  const { key, pathname } = useLocation();
  const section = pathname.startsWith('/day/') ? '/history' : pathname;
  const goingBack = useNavigationType() === NavigationType.Pop;
  const main = useRef<HTMLElement>(null);
  const firstKey = useRef(key);
  const scrolled = useRef(new Map<string, number>());

  useEffect(() => {
    window.history.scrollRestoration = 'manual';
  }, []);

  // Going back returns to the same place. A new page starts at the top. Either way, focus moves to
  // the page rather than staying on the link that was pressed.
  useLayoutEffect(() => {
    if (firstKey.current !== key) {
      firstKey.current = '';
      window.scrollTo(0, goingBack ? (scrolled.current.get(key) ?? 0) : 0);
      main.current?.focus({ preventScroll: true });
    }
    const positions = scrolled.current;
    const remember = () => positions.set(key, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [key, goingBack]);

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
          {TABS.map(({ to, label, icon }) => {
            const active = to === section;
            return (
              <li key={to} className="flex-1">
                <Link
                  to={to}
                  aria-current={active ? (to === pathname ? 'page' : 'true') : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-medium -outline-offset-4 ${active ? 'text-accent' : 'text-muted'}`}
                >
                  <span
                    className={`rounded-full px-4 py-1 ${active ? 'bg-accent-soft' : ''}`}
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
                      {icon}
                    </svg>
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
