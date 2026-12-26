import type { BankQuestion, Depth, Occasion, QuestionType } from '../src/lib/types.ts';

export interface ParsedBank {
  categories: { code: string; name: string }[];
  questions: BankQuestion[];
}

const DEPTHS: Record<string, Depth> = { Light: 1, Medium: 2, Deep: 3 };

const OCCASIONS: Record<string, Occasion> = {
  Anniversary: 'anniversary',
  "Person A's birthday": 'birthdayA',
  "Person B's birthday": 'birthdayB',
  "Valentine's Day": 'valentines',
  "New Year's Day": 'newYear',
};

const SPECIAL = 'SPEC';

/**
 * Turns QUESTIONS.md into data. It is deliberately strict: anything inside a category that it
 * does not recognise stops the build, so that a typo cannot silently drop a question.
 */
export function parseQuestions(markdown: string): ParsedBank {
  const bank: ParsedBank = { categories: [], questions: [] };
  let code: string | null = null;
  let depth: Depth | null = null;
  let expected = 1;

  markdown.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    const fail = (why: string): never => {
      throw new Error(`QUESTIONS.md line ${index + 1}: ${why}: "${line}"`);
    };
    if (!line) return;

    const category = /^## (.+) \(([A-Z]+)\)$/.exec(line);
    if (category) {
      code = category[2]!;
      if (bank.categories.some((c) => c.code === code)) fail('duplicate category code');
      bank.categories.push({ code, name: category[1]! });
      depth = null;
      expected = 1;
      return;
    }
    if (!code) return; // The introduction, before the first category.

    const heading = /^### (.+)$/.exec(line);
    if (heading) {
      depth = DEPTHS[heading[1]!] ?? fail('unknown depth');
      return;
    }

    const item = /^(\d+)\. (?:\[([^\]]+)\] )?(.+)$/.exec(line);
    if (!item) return fail('not a question');
    const [, number, tag, rest] = item as unknown as [string, string, string | undefined, string];
    if (Number(number) !== expected) fail(`expected number ${expected}`);
    expected += 1;

    let type: QuestionType = 'text';
    let options: string[] | null = null;
    if (tag === 'who' || tag === 'scale') {
      type = tag;
    } else if (tag) {
      const pick = /^pick: (.+) \/ (.+)$/.exec(tag);
      if (!pick) return fail('unknown tag');
      type = 'pick';
      options = [pick[1]!, pick[2]!];
    }

    let text = rest;
    let occasion: Occasion | null = null;
    if (code === SPECIAL) {
      const special = /^\(([^)]+)\) (.+)$/.exec(rest);
      occasion = (special && OCCASIONS[special[1]!]) || fail('unknown special date');
      text = special![2]!;
    } else if (!depth) {
      fail('question before a depth heading');
    }

    bank.questions.push({
      id: `${code}-${number.padStart(2, '0')}`,
      category: code,
      depth: code === SPECIAL ? null : depth,
      type,
      options,
      text,
      occasion,
    });
  });

  return bank;
}
