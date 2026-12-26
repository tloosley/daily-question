import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '../src/lib/dates.ts';
import { A, B, World } from './fake-backend.ts';
import { open, setOnline, TODAY } from './helpers.tsx';

const ago = (days: number) => addDays(TODAY, -days);
const past = () => screen.findByRole('region', { name: 'Past days' });

let world: World;
beforeEach(() => {
  world = new World();
});

describe('history', () => {
  beforeEach(() => {
    world.addDay(ago(1), { text: 'Yesterday?' });
    world.addDay(ago(2), { text: 'Two days ago?', category: 'KID' });
    world.addDay(ago(3), { text: 'Three days ago?' });
    world.addDay(ago(40), { text: 'Forty days ago?' });
    world.answer(ago(1), A, 'one');
    world.answer(ago(1), B, 'one');
    world.answer(ago(2), A, 'two');
    world.skip(ago(3), A);
    world.answer(ago(40), B, 'forty');
  });

  it('lists past days, newest first, with where each one stands', async () => {
    await open(world, A, '/history');
    const rows = within(await past()).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/Yesterday\?.*Both answered/),
      expect.stringMatching(/Two days ago\?.*Waiting for Sam/),
      expect.stringMatching(/Three days ago\?.*You skipped/),
    ]);
  });

  it('puts days waiting for you at the top, however old they are', async () => {
    await open(world, A, '/history');
    const heading = await screen.findByRole('heading', { name: 'Your turn' });
    expect(await within(heading.parentElement!).findByText('Forty days ago?')).toBeInTheDocument();
    expect(within(heading.parentElement!).getAllByRole('listitem')).toHaveLength(1);
  });

  it('loads 30 more days at a time, until the start', async () => {
    const { user } = await open(world, A, '/history');
    await past();
    expect(within(await past()).queryByText('Forty days ago?')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show 30 more days' }));
    expect(await within(await past()).findByText('Forty days ago?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show 30 more days' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Show 30 more days' })).not.toBeInTheDocument(),
    );
  });

  it('filters by category, unanswered and starred', async () => {
    world.data.set(`stars/${A}/${ago(1)}`, ago(1));
    const { user } = await open(world, A, '/history');
    const rows = async () => within(await past()).queryAllByRole('listitem').length;

    await user.selectOptions(await screen.findByLabelText('Category'), 'KID');
    expect(await rows()).toBe(1);
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(await rows()).toBe(3);
    await user.click(screen.getByRole('button', { name: 'Unanswered' }));
    expect(await rows()).toBe(1);
    expect(within(await past()).getByText('Three days ago?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unanswered' }));
    await user.click(screen.getByRole('button', { name: 'Starred' }));
    expect(within(await past()).getByText('Yesterday?')).toBeInTheDocument();
    expect(await rows()).toBe(1);
  });

  it('is as you left it when you come back', async () => {
    const { user } = await open(world, A, '/history');
    await user.selectOptions(await screen.findByLabelText('Category'), 'KID');
    await user.click(within(await past()).getByRole('link'));
    await user.click(await screen.findByRole('link', { name: '← Back' }));
    expect(await screen.findByLabelText('Category')).toHaveValue('KID');
  });

  it('shows what is on the device when offline', async () => {
    await open(world, A, '/history');
    await past();
    setOnline(false);
    expect(await screen.findByText(/You are offline/)).toBeInTheDocument();
    expect(within(await past()).getAllByRole('listitem')).toHaveLength(3);
  });
});

describe('catching up on a past day', () => {
  it('follows the same reveal rule, then clears it from "Your turn"', async () => {
    world.addDay(ago(5));
    world.answer(ago(5), B, 'Old books');
    const { user } = await open(world, A, '/history');
    const turn = (await screen.findByRole('heading', { name: 'Your turn' })).parentElement!;
    await user.click(await within(turn).findByText('What is your favourite smell?'));

    expect(await screen.findByText('Sam has answered')).toBeInTheDocument();
    expect(world.reads).not.toContain(`${A} answers/${ago(5)}_${B}`);
    await user.type(await screen.findByLabelText('Your answer'), 'Bacon');
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));
    expect(await screen.findByText('Old books')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: '← Back' }));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Your turn' })).not.toBeInTheDocument(),
    );
  });

  it('explains a day with no question', async () => {
    await open(world, A, `/day/${ago(6)}`);
    expect(await screen.findByText(/There was no question this day/)).toBeInTheDocument();
  });

  it('will not open the future', async () => {
    await open(world, A, `/day/${addDays(TODAY, 1)}`);
    expect(await screen.findByRole('heading', { name: 'History' })).toBeInTheDocument();
  });
});

describe('after the reveal', () => {
  const mine = `${ago(1)}_${A}`;
  beforeEach(() => {
    world.addDay(ago(1));
    world.answer(ago(1), A, 'Bacon');
    world.answer(ago(1), B, 'Old books', 'Toast');
  });

  it('lets you react, change your mind, comment and judge, without losing any of it', async () => {
    const { user } = await open(world, A, `/day/${ago(1)}`);
    await user.click(await screen.findByRole('button', { name: 'Funny' }));
    await waitFor(() => expect(world.get('reactions', mine)).toMatchObject({ emoji: '😂' }));
    await user.click(await screen.findByRole('button', { name: 'Close' }));
    await waitFor(() => expect(world.get('reactions', mine)?.judgement).toBe('close'));
    await user.type(screen.getByLabelText('Comment'), 'Classic you');
    await user.click(screen.getByRole('button', { name: 'Save comment' }));
    await waitFor(() =>
      expect(world.get('reactions', mine)).toMatchObject({
        emoji: '😂',
        judgement: 'close',
        comment: 'Classic you',
      }),
    );
    const funny = await screen.findByRole('button', { name: 'Funny', pressed: true });
    await waitFor(() => expect(funny).toBeEnabled());
    await user.click(funny);
    await waitFor(() => expect(world.get('reactions', mine)?.emoji).toBeUndefined());
    expect(world.get('reactions', mine)?.comment).toBe('Classic you');
  });

  it("shows the partner's reaction, comment and verdict", async () => {
    world.answer(ago(2), A, 'x');
    world.addDay(ago(2));
    world.data.delete(`answers/${ago(2)}_${A}`);
    world.answer(ago(2), A, 'Bacon', 'Petrol');
    world.answer(ago(2), B, 'Old books');
    world.react(ago(2), B, { emoji: '🙈', comment: 'Petrol?!', judgement: 'not-quite' });
    await open(world, A, `/day/${ago(2)}`);
    expect(await screen.findByText('Petrol?!')).toBeInTheDocument();
    expect(screen.getByText('Not quite')).toBeInTheDocument();
    expect(screen.getByText('Oh dear')).toBeInTheDocument();
  });

  it('keeps stars private to one person', async () => {
    const first = await open(world, A, `/day/${ago(1)}`);
    await first.user.click(await screen.findByRole('button', { name: /Star this one/ }));
    expect(await screen.findByRole('button', { name: /Starred/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    first.unmount();
    await open(world, B, `/day/${ago(1)}`);
    expect(await screen.findByRole('button', { name: /Star this one/ })).toBeInTheDocument();
  });

  it('offers no reactions before the reveal', async () => {
    world.addDay(ago(3));
    world.answer(ago(3), A, 'Bacon');
    await open(world, A, `/day/${ago(3)}`);
    expect(await screen.findByRole('heading', { name: 'Waiting for Sam' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'React' })).not.toBeInTheDocument();
  });
});
