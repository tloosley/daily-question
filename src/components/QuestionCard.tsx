import { categoryEmoji, categoryName, fillPartner } from '../lib/questions.ts';
import type { Day } from '../lib/types.ts';

export function QuestionCard({
  day,
  partnerName,
  showOptions = false,
}: {
  day: Day;
  partnerName: string;
  /** For when the options are no longer on the page as buttons. */
  showOptions?: boolean;
}) {
  const suit = categoryEmoji(day.category);
  return (
    <div className="rounded-3xl bg-card p-5 text-on-card">
      <p className="flex items-center gap-2 text-sm font-medium">
        <span className="text-xl" aria-hidden="true">
          {suit}
        </span>
        {categoryName(day.category)}
      </p>
      <div className="py-6">
        <h2 className="text-[1.65rem] leading-tight">{fillPartner(day.text, partnerName)}</h2>
        {showOptions && day.options && <p className="mt-2 text-lg">{day.options.join(' or ')}</p>}
      </div>
      <p className="rotate-180 text-xl leading-none" aria-hidden="true">
        {suit}
      </p>
    </div>
  );
}
