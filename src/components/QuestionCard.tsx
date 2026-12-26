import { categoryEmoji, categoryName, fillPartner } from '../lib/questions.ts';
import type { Day } from '../lib/types.ts';

export function QuestionCard({ day, partnerName }: { day: Day; partnerName: string }) {
  const suit = categoryEmoji(day.category);
  return (
    <div className="rounded-3xl bg-card p-5 text-on-card">
      <p className="flex items-center gap-2 text-sm font-medium">
        <span className="text-xl" aria-hidden="true">
          {suit}
        </span>
        {categoryName(day.category)}
      </p>
      <h2 className="py-6 text-[1.65rem] leading-tight">{fillPartner(day.text, partnerName)}</h2>
      <p className="rotate-180 text-xl leading-none" aria-hidden="true">
        {suit}
      </p>
    </div>
  );
}
