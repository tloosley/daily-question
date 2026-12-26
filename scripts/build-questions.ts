// Generates src/generated/questions.ts from QUESTIONS.md. Runs before dev, typecheck, test and build.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseQuestions } from './parse-questions.ts';

const source = new URL('../QUESTIONS.md', import.meta.url);
const folder = new URL('../src/generated/', import.meta.url);
const target = new URL('questions.ts', folder);

const { categories, questions } = parseQuestions(readFileSync(source, 'utf8'));
const rows = (items: unknown[]) => items.map((item) => `  ${JSON.stringify(item)},`).join('\n');
const output = `// Generated from QUESTIONS.md by scripts/build-questions.ts. Do not edit.
import type { BankQuestion } from '../lib/types.ts';

export const CATEGORIES: { code: string; name: string }[] = [
${rows(categories)}
];

export const QUESTIONS: BankQuestion[] = [
${rows(questions)}
];
`;

// Left alone when unchanged, so checks can run side by side without tripping over each other.
if (!existsSync(target) || readFileSync(target, 'utf8') !== output) {
  mkdirSync(folder, { recursive: true });
  writeFileSync(target, output);
}
console.log(`${questions.length} questions in ${categories.length} categories`);
