import { act, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { A, B, STRANGER, World } from './fake-backend.ts';
import { open, setOnline, TODAY } from './helpers.tsx';

const pick = { type: 'pick', options: ['Dogs', 'Cats'], text: 'Final answer?' } as const;

let world: World;
beforeEach(() => {
  world = new World();
});

describe('getting in', () => {
  it('asks for an email and password, and explains a wrong one', async () => {
    const { user } = await open(world, null);
    await user.type(screen.getByLabelText('Email'), 'someone@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('do not match');
    expect(screen.getByLabelText('Email')).toHaveValue('someone@example.com');
  });

  it('sends a password reset without saying whether the account exists', async () => {
    const { user } = await open(world, null);
    await user.click(screen.getByRole('button', { name: 'Forgot password' }));
    await user.type(screen.getByLabelText('Email'), 'someone@example.com');
    await user.click(screen.getByRole('button', { name: 'Send the link' }));
    expect(await screen.findByText(/If that address has an account/)).toBeInTheDocument();
  });

  it('turns strangers away', async () => {
    await open(world, STRANGER);
    expect(await screen.findByRole('heading', { name: 'No access' })).toBeInTheDocument();
    expect(world.reads).toEqual([]);
  });
});

describe('today', () => {
  it('creates a question if there is not one yet', async () => {
    await open(world, A);
    expect(await screen.findByLabelText('Your answer')).toBeInTheDocument();
    expect(world.get('days', TODAY)).not.toBeNull();
  });

  it('uses the question that is already there', async () => {
    world.addDay(TODAY, { text: 'What animal would {partner} be?' });
    await open(world, A);
    expect(
      await screen.findByRole('heading', { name: 'What animal would Sam be?' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Sam has not answered yet')).toBeInTheDocument();
  });

  it('says that the partner has answered without asking for what they said', async () => {
    world.addDay(TODAY);
    world.answer(TODAY, B, 'Freshly cut grass');
    await open(world, A);
    expect(await screen.findByText('Sam has answered')).toBeInTheDocument();
    expect(screen.queryByText('Freshly cut grass')).not.toBeInTheDocument();
    expect(world.reads).not.toContain(`${A} answers/${TODAY}_${B}`);
  });

  it('reveals both answers as soon as the second one is in', async () => {
    world.addDay(TODAY);
    const { user } = await open(world, A);
    await user.type(await screen.findByLabelText('Your answer'), '  Bacon  ');
    await user.type(screen.getByLabelText('Guess Sam’s answer'), 'Petrol');
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));

    expect(await screen.findByRole('heading', { name: 'Waiting for Sam' })).toHaveFocus();
    expect(screen.getByText('Bacon')).toBeInTheDocument();
    expect(world.get('answers', `${TODAY}_${A}`)).toMatchObject({
      answer: 'Bacon',
      guess: 'Petrol',
    });

    act(() => world.answer(TODAY, B, 'Old books'));
    expect(await screen.findByText('Old books')).toBeInTheDocument();
    expect(screen.getByText('Petrol')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change my answer' })).not.toBeInTheDocument();
  });

  it('lets an answer be changed until the partner answers', async () => {
    world.addDay(TODAY);
    world.answer(TODAY, A, 'Bacon');
    const { user } = await open(world, A);
    await user.click(await screen.findByRole('button', { name: 'Change my answer' }));
    const box = screen.getByLabelText('Your answer');
    expect(box).toHaveValue('Bacon');
    await user.clear(box);
    await user.type(box, 'Toast');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Toast')).toBeInTheDocument();
    expect(screen.queryByLabelText('Your answer')).not.toBeInTheDocument();
  });

  it('will not submit an empty answer', async () => {
    world.addDay(TODAY);
    const { user } = await open(world, A);
    await user.type(await screen.findByLabelText('Your answer'), '   ');
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Write an answer first.');
    expect(world.get('answers', `${TODAY}_${A}`)).toBeNull();
  });
});

describe('skipping', () => {
  it('reveals nothing, and can be undone by answering', async () => {
    world.addDay(TODAY);
    world.answer(TODAY, B, 'Old books');
    const { user } = await open(world, A);
    await user.click(await screen.findByRole('button', { name: 'Skip' }));
    expect(await screen.findByText('Skipped. No hard feelings.')).toBeInTheDocument();
    expect(screen.queryByText('Old books')).not.toBeInTheDocument();
    expect(world.reads).not.toContain(`${A} answers/${TODAY}_${B}`);

    await user.click(screen.getByRole('button', { name: 'Answer it after all' }));
    await user.type(screen.getByLabelText('Your answer'), 'Bacon');
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));
    expect(await screen.findByText('Old books')).toBeInTheDocument();
  });

  it('is visible to the partner', async () => {
    world.addDay(TODAY);
    world.answer(TODAY, A, 'Bacon');
    world.skip(TODAY, B);
    await open(world, A);
    expect(
      await screen.findByRole('heading', { name: 'Sam skipped this one' }),
    ).toBeInTheDocument();
  });
});

describe('kinds of question', () => {
  it('"who" stores a UID, so that "me" means the same person to both', async () => {
    world.addDay(TODAY, { type: 'who', text: 'Who is messier?' });
    world.answer(TODAY, B, B, A);
    const { user } = await open(world, A);
    const mine = await screen.findByRole('group', { name: 'Your answer' });
    await user.click(within(mine).getByRole('radio', { name: 'Sam' }));
    const guess = screen.getByRole('group', { name: 'Guess Sam’s answer' });
    await user.click(within(guess).getByRole('radio', { name: 'Me' }));
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));

    await waitFor(() =>
      expect(world.get('answers', `${TODAY}_${A}`)).toMatchObject({ answer: B, guess: A }),
    );
    // Both said Sam, so that is a match. Alex guessed Alex, and so did Sam: both wrong.
    expect(await screen.findAllByText('Sam', { selector: 'p' })).toHaveLength(2);
    expect(screen.getAllByText('Not quite')).toHaveLength(2);
  });

  it('"pick" offers two choices, and a guess that can be cleared', async () => {
    world.addDay(TODAY, { ...pick, options: [...pick.options] });
    const { user } = await open(world, A);
    const mine = await screen.findByRole('group', { name: 'Your answer' });
    await user.click(within(mine).getByRole('radio', { name: 'Dogs' }));
    const guess = screen.getByRole('group', { name: 'Guess Sam’s answer' });
    await user.click(within(guess).getByRole('radio', { name: 'Cats' }));
    await user.click(screen.getByRole('button', { name: 'Clear guess' }));
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));
    await waitFor(() =>
      expect(world.get('answers', `${TODAY}_${A}`)).toMatchObject({ answer: 'Dogs' }),
    );
    expect(world.get('answers', `${TODAY}_${A}`)).not.toHaveProperty('guess');
  });

  it('"scale" stores a number from 1 to 10', async () => {
    world.addDay(TODAY, { type: 'scale', text: 'How tidy are you?' });
    const { user } = await open(world, A);
    const mine = await screen.findByRole('group', { name: 'Your answer' });
    expect(within(mine).getAllByRole('radio')).toHaveLength(10);
    await user.click(within(mine).getByRole('radio', { name: '7' }));
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));
    expect(await screen.findByText('7 out of 10')).toBeInTheDocument();
    expect(world.get('answers', `${TODAY}_${A}`)?.answer).toBe(7);
  });
});

describe('when things go wrong', () => {
  it('keeps what was typed when a save fails', async () => {
    world.addDay(TODAY);
    const { user } = await open(world, A);
    await user.type(await screen.findByLabelText('Your answer'), 'Bacon');
    world.failNext = Object.assign(new Error(), { code: 'unavailable' });
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('There is no connection');
    expect(screen.getByLabelText('Your answer')).toHaveValue('Bacon');
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));
    expect(await screen.findByRole('heading', { name: 'Waiting for Sam' })).toBeInTheDocument();
  });

  it('keeps a draft when the app is closed, for that person only', async () => {
    world.addDay(TODAY);
    const first = await open(world, A);
    await first.user.type(await screen.findByLabelText('Your answer'), 'Baco');
    first.unmount();

    const other = await open(world, B);
    expect(await screen.findByLabelText('Your answer')).toHaveValue('');
    other.unmount();

    await open(world, A);
    expect(await screen.findByLabelText('Your answer')).toHaveValue('Baco');
  });

  it('will not submit offline, says why, and recovers', async () => {
    world.addDay(TODAY);
    const { user } = await open(world, A);
    await user.type(await screen.findByLabelText('Your answer'), 'Bacon');
    setOnline(false);
    expect(screen.getByRole('button', { name: 'Submit answer' })).toBeDisabled();
    expect(screen.getByText(/You are offline. Your draft is saved/)).toBeInTheDocument();
    setOnline(true);
    await user.click(screen.getByRole('button', { name: 'Submit answer' }));
    expect(await screen.findByRole('heading', { name: 'Waiting for Sam' })).toBeInTheDocument();
  });

  it('can be opened offline, to read the question and draft an answer', async () => {
    world.addDay(TODAY);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { user } = await open(world, A);
    await user.type(await screen.findByLabelText('Your answer'), 'Bacon');
    expect(screen.getByText(/no telling whether Sam has answered/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit answer' })).toBeDisabled();
    expect(world.reads).not.toContain(`${A} answers/${TODAY}_${B}`);
  });

  it('blames the clock if today cannot be created', async () => {
    world.failNext = Object.assign(new Error(), { code: 'permission-denied' });
    const { user } = await open(world, A);
    expect(await screen.findByRole('alert')).toHaveTextContent('date and time');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText('Your answer')).toBeInTheDocument();
  });
});
