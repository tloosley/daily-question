import type {
  Answer,
  AnswerValue,
  Couple,
  CustomQuestion,
  Day,
  Reaction,
  ReactionChange,
  Status,
} from '../lib/types.ts';

export interface Account {
  uid: string;
  email: string;
}

/** Collections that are read one document at a time, by ID. */
export interface Documents {
  days: Day;
  answers: Answer;
  status: Status;
  reactions: Reaction;
}

export type NewQuestion = Pick<CustomQuestion, 'authorUid' | 'text' | 'type' | 'options'>;

/**
 * Everything the screens need from Firebase. Keeping it behind an interface means that the screens
 * can be tested without one.
 */
export interface Backend {
  // Accounts
  onAccount(callback: (account: Account | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  /** Also removes everything the app has stored on this device. */
  signOut(): Promise<void>;

  /** The couple as last seen on this device, for a quick or offline start. */
  cachedCouple(): Promise<Couple | null>;
  /** Null if this account is not one of the two members. */
  loadCouple(): Promise<Couple | null>;

  /**
   * Reads one document, and keeps listening if `live`. The value is null if the document does not
   * exist, and undefined if that cannot be known because the device is offline.
   */
  observe<K extends keyof Documents>(
    collection: K,
    id: string,
    live: boolean,
    onValue: (value: Documents[K] | null | undefined) => void,
    onError: (error: unknown) => void,
  ): () => void;

  /** Chooses and saves the question for today, unless the other person got there first. */
  createDay(date: string, couple: Couple): Promise<void>;

  // Each of these needs a connection, and fails rather than waiting for one.
  submitAnswer(date: string, uid: string, answer: AnswerValue, guess?: AnswerValue): Promise<void>;
  skipDay(date: string, uid: string): Promise<void>;
  /** Changes part of this person's reaction to a day, leaving the rest as it is. */
  saveReaction(date: string, uid: string, change: ReactionChange): Promise<void>;
  setStar(uid: string, date: string, starred: boolean): Promise<void>;
  addQuestion(question: NewQuestion): Promise<void>;
  deleteQuestion(id: string): Promise<void>;

  // These read as little as they can: whatever cannot have changed comes from this device. Offline,
  // they return whatever is on this device.

  /** Every question between two dates, oldest first. */
  loadDays(from: string, to: string): Promise<Day[]>;
  /** Who answered or skipped on each of these dates, which must be in order. */
  loadStatuses(dates: string[], uids: string[]): Promise<Status[]>;
  /** The dates this person has starred. */
  loadStars(uid: string): Promise<string[]>;
  /** Both people's answers, for dates that they have both answered. */
  loadRevealed(
    dates: string[],
    me: string,
    partner: string,
    onProgress?: (done: number) => void,
  ): Promise<Answer[]>;
  /** This person's own answers, for dates that have not been revealed yet. */
  loadOwn(dates: string[], uid: string): Promise<Answer[]>;
  loadReactions(): Promise<Reaction[]>;
  /** The questions this person has written, newest first. Never the other person's. */
  loadQuestions(authorUid: string): Promise<CustomQuestion[]>;
}
