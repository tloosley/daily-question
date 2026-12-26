import type { ReactNode } from 'react';

/** A centred page with no tab bar, for everything that happens before the app itself. */
export function PlainPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <h1 className="text-3xl">{title}</h1>
      {children}
    </main>
  );
}
