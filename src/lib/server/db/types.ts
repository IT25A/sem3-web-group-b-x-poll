import type {
	QuestionConfigMap,
	QuestionSolutionMap,
	QuestionType
} from '../../question-types.ts';

export type {
	PollInput,
	QuestionConfig,
	QuestionInput,
	QuestionType,
	RangeSolution
} from '../../question-types.ts';
export type { AnswerInput } from '../../answer-validation.ts';

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------

export interface User {
	id: number;
	sub: string;
	username: string | null;
	name: string;
	email: string | null;
	created_at: Date;
}

export interface NewUser {
	sub: string;
	username?: string | null;
	name: string;
	email?: string | null;
}

// ---------------------------------------------------------------------------
// Polls, questions, options
// ---------------------------------------------------------------------------

export interface Poll {
	id: number;
	owner_id: number;
	title: string;
	description: string | null;
	created_at: Date;
	updated_at: Date;
	archived_at: Date | null;
}

/** The role of a user on a poll. `owner` is `polls.owner_id`, the others are `poll_members`. */
export type PollRole = 'owner' | 'editor' | 'viewer';
export type MemberRole = Exclude<PollRole, 'owner'>;

export interface PollMember {
	poll_id: number;
	user_id: number;
	role: MemberRole;
	name: string;
	username: string | null;
	email: string | null;
}

export interface QuestionOption {
	id: number;
	question_id: number;
	position: number;
	label: string;
	is_correct: boolean;
}

/** An option as participants may see it (without the solution). */
export type PublicQuestionOption = Omit<QuestionOption, 'is_correct'>;

type QuestionOf<T extends QuestionType> = {
	id: number;
	poll_id: number;
	position: number;
	type: T;
	question_text: string;
	description: string | null;
	config: QuestionConfigMap[T];
	solution: QuestionSolutionMap[T] | null;
};

/** A question; `type` narrows `config` and `solution` (e.g. `question.config.step` for sliders). */
export type Question = { [T in QuestionType]: QuestionOf<T> }[QuestionType];
export type QuestionWithOptions = Question & { options: QuestionOption[] };

/** A question as participants may see it: no `solution`, no `is_correct`. */
export type PublicQuestion = DistributiveOmit<Question, 'solution'>;
export type PublicQuestionWithOptions = PublicQuestion & { options: PublicQuestionOption[] };

export type PollWithQuestions = Poll & { questions: QuestionWithOptions[] };
export type PublicPollWithQuestions = Poll & { questions: PublicQuestionWithOptions[] };

export type PollListItem = Poll & { role: PollRole; question_count: number };
export type PollWithQuestionsListItem = PublicPollWithQuestions & { role: PollRole };

/** One page of a list, `total` counts all matches (for the page links). */
export interface Page<T> {
	items: T[];
	page: number;
	limit: number;
	total: number;
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

export interface PollSession {
	id: number;
	poll_id: number;
	created_by: number;
	join_code: string;
	created_at: Date;
	expires_at: Date;
}

export interface SessionWithPoll extends PollSession {
	poll_title: string;
}

export interface SessionListItem extends SessionWithPoll {
	participants: number;
	is_moderator: boolean;
}

export interface SessionModerator {
	session_id: number;
	user_id: number;
	name: string;
	username: string | null;
	email: string | null;
}

export interface SessionAccess {
	isModerator: boolean;
	canViewResults: boolean;
}

// ---------------------------------------------------------------------------
// Answers and results
// ---------------------------------------------------------------------------

export type SubmitAnswerResult = 'saved' | 'already_answered';

export interface OptionCount {
	optionId: number;
	label: string;
	count: number;
}

export interface RankedOption {
	optionId: number;
	label: string;
	/** Average rank (1 = best), null if nobody ranked it yet */
	avgRank: number | null;
	count: number;
}

export interface OptionAverage {
	optionId: number;
	label: string;
	/** Average points (points) or average rating (matrix), null if there is no value yet */
	avg: number | null;
	count: number;
}

export interface ValueCount<T> {
	value: T;
	count: number;
}

/**
 * Results of one question in one session. `total` is the number of participants who answered.
 * `inSolution` is only set if the question was passed in with its `solution` (so do not pass
 * the solution before the moderator reveals the answer).
 */
export type QuestionResults =
	| { kind: 'none'; total: number }
	| { kind: 'options'; total: number; options: OptionCount[] }
	| { kind: 'ranking'; total: number; options: RankedOption[] }
	| { kind: 'option_values'; total: number; options: OptionAverage[] }
	| {
			kind: 'numbers';
			total: number;
			avg: number | null;
			min: number | null;
			max: number | null;
			median: number | null;
			distribution: ValueCount<number>[];
			inSolution?: number;
	  }
	| { kind: 'texts'; total: number; entries: string[] }
	| { kind: 'words'; total: number; words: { word: string; count: number }[] }
	| {
			kind: 'dates' | 'times';
			total: number;
			distribution: ValueCount<string>[];
			inSolution?: number;
	  };

export interface SessionResults {
	session: SessionWithPoll;
	participants: number;
	questions: { question: QuestionWithOptions; results: QuestionResults }[];
}
