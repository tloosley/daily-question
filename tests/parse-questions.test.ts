import { describe, expect, it } from 'vitest';
import { parseQuestions } from '../scripts/parse-questions.ts';
import { CATEGORIES, QUESTIONS } from '../src/generated/questions.ts';
import source from '../QUESTIONS.md?raw';

const find = (id: string) => QUESTIONS.find((q) => q.id === id);

describe('the question bank', () => {
  it('has 365 questions with unique IDs', () => {
    expect(QUESTIONS).toHaveLength(365);
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(365);
  });

  it('has 12 categories of 20 light, 5 medium and 5 deep, plus 5 special dates', () => {
    expect(CATEGORIES).toHaveLength(13);
    for (const { code } of CATEGORIES) {
      const depths = [1, 2, 3, null].map(
        (depth) => QUESTIONS.filter((q) => q.category === code && q.depth === depth).length,
      );
      expect(depths).toEqual(code === 'SPEC' ? [0, 0, 0, 5] : [20, 5, 5, 0]);
    }
  });

  it('is up to date with QUESTIONS.md and keeps the wording exactly', () => {
    expect(parseQuestions(source).questions).toEqual(QUESTIONS);
    for (const q of QUESTIONS) expect(source).toContain(q.text);
  });

  it('reads each kind of question', () => {
    expect(find('FAV-01')).toMatchObject({ type: 'text', depth: 1, options: null });
    expect(find('FAV-15')).toMatchObject({
      type: 'who',
      text: 'Who has the better taste in music?',
    });
    expect(find('FAV-20')).toMatchObject({ type: 'scale' });
    expect(find('FUT-05')).toMatchObject({
      type: 'pick',
      options: ['Old and characterful', 'New and practical'],
      text: 'Which home?',
    });
    expect(find('SPEC-02')).toMatchObject({
      occasion: 'birthdayA',
      text: 'What do you wish for the birthday person this year?',
    });
  });
});

describe('parseQuestions', () => {
  const bank = (lines: string) => () => parseQuestions(`## Test (TST)\n${lines}`);

  it.each([
    ['a number out of order', '### Light\n2. Which?'],
    ['an unknown tag', '### Light\n1. [whom] Which?'],
    ['a pick with one option', '### Light\n1. [pick: Tea] Which?'],
    ['an unknown depth', '### Bottomless\n1. Which?'],
    ['a question with no depth', '1. Which?'],
    ['a line that is not a question', '### Light\nWhich?'],
  ])('refuses %s', (_, lines) => {
    expect(bank(lines)).toThrow(/line \d+/);
  });
});
