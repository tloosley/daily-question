import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { describeError } from '../lib/errors.ts';

const BUTTONS = {
  primary: 'bg-accent text-on-accent font-semibold px-5',
  secondary: 'border border-line bg-surface text-ink font-medium px-5',
  quiet: 'text-accent font-medium underline underline-offset-4 px-2',
};

export function Button({
  look = 'secondary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof BUTTONS }) {
  return (
    <button
      type="button"
      {...props}
      className={`min-h-11 rounded-full py-2 transition active:scale-[0.98] disabled:opacity-60 ${BUTTONS[look]} ${className}`}
    />
  );
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl border border-hairline bg-surface p-5 ${className}`}>
      {children}
    </section>
  );
}

/** Something the person needs to know. Read out as soon as it appears if `urgent`. */
export function Notice({ children, urgent = false }: { children: ReactNode; urgent?: boolean }) {
  return (
    <div
      role={urgent ? 'alert' : 'status'}
      className="rounded-2xl border-l-4 border-accent bg-accent-soft px-4 py-3"
    >
      {children}
    </div>
  );
}

export function ErrorNotice({ error, children }: { error: unknown; children?: ReactNode }) {
  if (!error) return null;
  return (
    <Notice urgent>
      <p>{describeError(error)}</p>
      {children}
    </Notice>
  );
}

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="grid min-h-48 place-items-center">
      <span className="card-back block h-20 w-14 animate-pulse rounded-xl" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** A heading that takes focus when it appears, so that keyboards and screen readers follow along. */
export function FocusHeading({ children, active }: { children: ReactNode; active: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (active) ref.current?.focus();
  }, [active]);
  return (
    <h2 ref={ref} tabIndex={-1} className="text-xl outline-none">
      {children}
    </h2>
  );
}

export const inputClass =
  'block w-full rounded-2xl border border-line bg-surface px-4 py-3 text-base text-ink placeholder:text-muted';
