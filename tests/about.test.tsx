import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { addDays, monthsBefore } from '../src/lib/dates.ts';
import { A, B, World } from './fake-backend.ts';
import { open, TODAY } from './helpers.tsx';

const ago = (days: number) => addDays(TODAY, -days);

let world: World;
beforeEach(() => {
  world = new World();
  world.addDay(ago(1), { text: 'What is {partner} like before 8 am?', category: 'DAY' });
  world.answer(ago(1), A, 'A bear');
  world.answer(ago(1), B, 'Delightful');
  world.addDay(ago(2), { text: 'Dogs or cats?', type: 'pick', options: ['Dogs', 'Cats'] });
  world.answer(ago(2), A, 'Dogs', 'Dogs');
  world.answer(ago(2), B, 'Dogs');
  world.addDay(ago(3), { text: 'Still waiting?' });
  world.answer(ago(3), B, 'A secret');
});

describe('about us', () => {
  it('shows the numbers', async () => {
    await open(world, A, '/about');
    const stat = async (label: string) =>
      (await screen.findByText(label)).parentElement!.textContent;
    expect(await stat('Days you both answered')).toContain('2');
    expect(await stat('Streak')).toContain('2days in a row');
    expect(await stat('Matching answers')).toContain('1out of 1');
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('No guesses scored yet')).toBeInTheDocument();
  });

  it('groups what has been revealed by category, and nothing else', async () => {
    const { user } = await open(world, A, '/about');
    await user.click(await screen.findByText('Food and everyday life'));
    expect(screen.getByText('Delightful')).toBeVisible();
    expect(screen.getByText(/What is Sam like before 8 am/)).toBeVisible();
    expect(screen.queryByText('Still waiting?')).not.toBeInTheDocument();
    expect(screen.queryByText('A secret')).not.toBeInTheDocument();
  });

  it('searches questions and answers', async () => {
    const { user } = await open(world, A, '/about');
    const box = await screen.findByLabelText('Search questions and answers');
    await user.type(box, 'BEAR sam');
    expect(screen.getByRole('status')).toHaveTextContent('1 found');
    expect(screen.getByText('A bear')).toBeInTheDocument();
    await user.clear(box);
    await user.type(box, 'secret');
    expect(screen.getByRole('status')).toHaveTextContent('Nothing found');
  });

  it('looks back a month and a year', async () => {
    const month = monthsBefore(TODAY, 1);
    world.addDay(month, { text: 'A month ago?' });
    world.answer(month, A, 'Then');
    world.answer(month, B, 'Also then');
    await open(world, A, '/about');
    const section = (await screen.findByRole('heading', { name: 'On this day' })).parentElement!;
    expect(within(section).getByText('One month ago')).toBeInTheDocument();
    expect(within(section).getByText('Also then')).toBeInTheDocument();
    expect(within(section).queryByText('One year ago')).not.toBeInTheDocument();
  });

  it('is polite when there is nothing yet', async () => {
    await open(new World(), A, '/about');
    expect(await screen.findByText(/Once you have both answered/)).toBeInTheDocument();
  });
});

describe('writing a question', () => {
  it('saves it, lists it for its author, and says how private it is', async () => {
    const { user } = await open(world, A, '/settings');
    expect(screen.getByText(/not locked by the database/)).toBeInTheDocument();
    await user.type(await screen.findByLabelText('Your question'), 'Tea or coffee?');
    await user.selectOptions(screen.getByLabelText('Kind of answer'), 'pick');
    await user.click(screen.getByRole('button', { name: 'Save question' }));
    expect(screen.getByRole('alert')).toHaveTextContent('two different options');
    await user.type(screen.getByLabelText('First option'), 'Tea');
    await user.type(screen.getByLabelText('Second option'), 'Coffee');
    await user.click(screen.getByRole('button', { name: 'Save question' }));

    expect(await screen.findByText('Saved. Act natural.')).toBeInTheDocument();
    expect(screen.getByLabelText('Your question')).toHaveValue('');
    expect(world.all('custom')).toEqual([
      expect.objectContaining({ authorUid: A, type: 'pick', options: ['Tea', 'Coffee'] }),
    ]);
    await user.click(screen.getByRole('button', { name: 'Delete “Tea or coffee?”' }));
    await waitFor(() => expect(world.all('custom')).toEqual([]));
  });

  it("never shows the partner's unused questions", async () => {
    world.data.set('custom/one', {
      id: 'one',
      authorUid: B,
      text: 'Surprise?',
      type: 'text',
      createdAt: 1,
    });
    await open(world, A, '/settings');
    await screen.findByLabelText('Your question');
    expect(screen.queryByText('Surprise?')).not.toBeInTheDocument();
  });
});

describe('settings', () => {
  it('changes the theme and remembers it', async () => {
    const { user } = await open(world, A, '/settings');
    await user.click(await screen.findByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('dq:theme')).toBe('dark');
    await user.click(screen.getByRole('radio', { name: 'Light' }));
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('exports everything that person may read, and nothing they may not', async () => {
    world.addDay(ago(4));
    world.answer(ago(4), A, 'Only mine so far');
    world.data.set('custom/one', {
      id: 'one',
      authorUid: B,
      text: 'Surprise?',
      type: 'text',
      createdAt: 1,
    });
    let exported: File | undefined;
    URL.createObjectURL = vi.fn((file: Blob) => {
      exported = file as File;
      return 'blob:test';
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    const { user } = await open(world, A, '/settings');
    await user.click(await screen.findByRole('button', { name: 'Prepare export' }));
    await user.click(await screen.findByRole('button', { name: 'Save the file' }));
    expect(await screen.findByText(/Exported/)).toBeInTheDocument();

    expect(exported?.name).toBe(`daily-question-${TODAY}.json`);
    const contents = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(exported!);
    });
    expect(contents).toContain('Delightful');
    expect(contents).toContain('Only mine so far');
    expect(contents).not.toContain('A secret');
    expect(contents).not.toContain('Surprise?');
    expect((JSON.parse(contents) as { answers: unknown[] }).answers).toHaveLength(5);
  });

  it('asks before signing out', async () => {
    const { user } = await open(world, A, '/settings');
    await user.click(await screen.findByRole('button', { name: 'Sign out…' }));
    expect(screen.getByRole('alert')).toHaveTextContent('unsent drafts');
    await user.click(screen.getByRole('button', { name: 'Stay signed in' }));
    expect(screen.getByRole('button', { name: 'Sign out…' })).toBeInTheDocument();
  });
});
