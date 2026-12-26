export type QuestionType = 'text' | 'who' | 'pick' | 'scale';
export type Depth = 1 | 2 | 3;
export type Occasion = 'anniversary' | 'birthdayA' | 'birthdayB' | 'valentines' | 'newYear';

/** The part of a question that is copied into `days/{date}`. */
export interface QuestionSnapshot {
  text: string;
  type: QuestionType;
  /** The two choices for a "pick" question, otherwise null. */
  options: string[] | null;
  category: string;
  /** Null for special-date and home-made questions. */
  depth: Depth | null;
}

export interface BankQuestion extends QuestionSnapshot {
  id: string;
  /** Set only for special-date questions. */
  occasion: Occasion | null;
}

export interface Day extends QuestionSnapshot {
  date: string;
  questionId: string;
}

/** Text, a chosen option, "a", "b", "both", or a number from 1 to 10. */
export type AnswerValue = string | number;

export interface Answer {
  date: string;
  uid: string;
  answer: AnswerValue;
  guess?: AnswerValue;
  /** Milliseconds since the epoch. */
  createdAt: number;
  updatedAt: number;
}

export type DayState = 'answered' | 'skipped';

export interface Status {
  date: string;
  uid: string;
  state: DayState;
}

export type Judgement = 'spot-on' | 'close' | 'not-quite';

export interface Reaction {
  date: string;
  uid: string;
  emoji?: string;
  comment?: string;
  judgement?: Judgement;
}

/** What to change in a reaction. A field set to undefined is removed. */
export type ReactionChange = Partial<Pick<Reaction, 'emoji' | 'comment' | 'judgement'>>;

export interface CustomQuestion {
  id: string;
  authorUid: string;
  text: string;
  type: QuestionType;
  options?: string[];
  createdAt: number;
  usedOn?: string;
}

export interface Couple {
  /** Always "a" and "b". They stand for the two people everywhere else, as `uid`. */
  members: [string, string];
  /** What people type to sign in, and what the app calls them. */
  names: Record<string, string>;
  startDate: string;
  /** MM-DD */
  anniversary: string;
  /** MM-DD */
  birthdays: Record<string, string>;
}
