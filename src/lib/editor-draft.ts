/**
 * The poll as the editor holds it while it is being edited ("draft"), and the functions that
 * change it. No Svelte and no server code, so it can be tested with `node --test`.
 *
 * `toDraft` turns a stored poll into a draft, `toInput` turns the draft into what the API
 * expects (`PUT /api/polls/[id]`), `validateDraft` checks it with the same rules as the server.
 */
import {
	QUESTION_TYPE_INFO,
	getDefaultConfig,
	validatePoll,
	type Issue,
	type PollInput,
	type QuestionType
} from '#lib/question-types.ts';
import type { PollWithQuestions } from '#lib/server/db/types.ts';

export interface DraftOption {
	/** only for `{#each}`, never sent */
	key: string;
	id?: number;
	label: string;
	is_correct: boolean;
}

export interface DraftQuestion {
	/** only for `{#each}`, never sent */
	key: string;
	id?: number;
	type: QuestionType;
	question_text: string;
	/** `''` instead of null, so it can be bound to an input */
	description: string;
	// the fields depend on the type, see `configSchemas` in question-types.ts
	config: Record<string, any>;
	solution: Record<string, any> | null;
	options: DraftOption[];
}

export interface Draft {
	title: string;
	description: string;
	questions: DraftQuestion[];
}

let counter = 0;
const nextKey = () => `k${++counter}`;

/** A stored poll as a draft (copies everything, so editing never touches the original). */
export function toDraft(
	poll: Pick<PollWithQuestions, 'title' | 'description' | 'questions'>
): Draft {
	return {
		title: poll.title,
		description: poll.description ?? '',
		questions: poll.questions.map((question) => ({
			key: nextKey(),
			id: question.id,
			type: question.type,
			question_text: question.question_text,
			description: question.description ?? '',
			config: { ...question.config },
			solution: question.solution ? { ...question.solution } : null,
			options: question.options.map((option) => ({
				key: nextKey(),
				id: option.id,
				label: option.label,
				is_correct: option.is_correct
			}))
		}))
	};
}

/**
 * The config as the API expects it: unknown keys are dropped, an empty field means "default"
 * (or `null` for the settings that can be unset, such as a minimum).
 */
export function cleanConfig(type: QuestionType, config: Record<string, any>) {
	const defaults = getDefaultConfig(type) as Record<string, unknown>;
	const result: Record<string, unknown> = {};
	for (const [name, value] of Object.entries(config)) {
		if (!(name in defaults)) continue;
		const empty =
			value === '' || value === undefined || (typeof value === 'number' && isNaN(value));
		if (empty) {
			if (defaults[name] === null) result[name] = null;
			continue;
		}
		result[name] = value;
	}
	return result;
}

/** What the API expects in the body of `PUT /api/polls/[id]` (and `POST /api/polls`). */
export function toInput(draft: Draft): PollInput {
	return {
		title: draft.title,
		description: draft.description,
		questions: draft.questions.map((question) => ({
			id: question.id,
			type: question.type,
			question_text: question.question_text,
			description: question.description,
			config: cleanConfig(question.type, question.config),
			// only the types with a range have a solution
			solution: QUESTION_TYPE_INFO[question.type].solution === 'range' ? question.solution : null,
			options: question.options.map((option) => ({
				id: option.id,
				label: option.label,
				is_correct: option.is_correct
			}))
		}))
	};
}

/** The draft as text, to see whether something changed since the last save. */
export function snapshot(draft: Draft): string {
	return JSON.stringify(toInput(draft));
}

/** All problems of the draft, found with the validation the server uses (paths like `questions.2.config.max`). */
export function validateDraft(draft: Draft): Issue[] {
	const input = toInput(draft);
	const result = validatePoll(input);
	if (result.ok) return [];

	// A wrong title stops the validation before the questions are looked at. Report the
	// problems of the questions too, so they do not appear one after the other.
	const headBroken = result.issues.some((issue) => !issue.path.startsWith('questions'));
	if (!headBroken) return result.issues;
	const rest = validatePoll({ ...input, title: 'title', description: null });
	const known = new Set(result.issues.map((issue) => `${issue.path}|${issue.message}`));
	const more = rest.ok
		? []
		: rest.issues.filter((issue) => !known.has(`${issue.path}|${issue.message}`));
	return [...result.issues, ...more.filter((issue) => issue.path.startsWith('questions'))];
}

/** The issues of question `index` with the path relative to the question (`config.max`). */
export function issuesOfQuestion(issues: Issue[], index: number): Issue[] {
	const prefix = `questions.${index}`;
	return issues
		.filter((issue) => issue.path === prefix || issue.path.startsWith(`${prefix}.`))
		.map((issue) => ({ ...issue, path: issue.path.slice(prefix.length + 1) }));
}

/** The issues that belong to the poll itself (title, description). */
export function issuesOfPoll(issues: Issue[]): Issue[] {
	return issues.filter((issue) => !issue.path.startsWith('questions'));
}

function blankOption(): DraftOption {
	return { key: nextKey(), label: '', is_correct: false };
}

/** An empty option (for the "add option" button). */
export const newOption = blankOption;

/** A new, empty question with the default settings and as many empty options as the type needs. */
export function newQuestion(type: QuestionType = 'single'): DraftQuestion {
	return {
		key: nextKey(),
		type,
		question_text: '',
		description: '',
		config: { ...getDefaultConfig(type) },
		solution: null,
		options: Array.from({ length: QUESTION_TYPE_INFO[type].options.min }, blankOption)
	};
}

/** The settings of the question are still the defaults of its type. */
function hasDefaultConfig(question: DraftQuestion): boolean {
	const defaults = getDefaultConfig(question.type) as Record<string, unknown>;
	const config = cleanConfig(question.type, question.config);
	return Object.entries(defaults).every(([name, value]) => (config[name] ?? value) === value);
}

/** Would changing the type lose something the user entered (settings, solution, options)? */
export function losesDataOnChange(question: DraftQuestion, type: QuestionType): boolean {
	const target = QUESTION_TYPE_INFO[type];
	const filled = question.options.filter((option) => option.label.trim() !== '').length;
	return (
		!hasDefaultConfig(question) ||
		question.solution !== null ||
		(question.options.some((option) => option.is_correct) && target.solution !== 'options') ||
		filled > target.options.max
	);
}

/**
 * The question with another type: settings and solution go back to the defaults, the options
 * (their texts) stay as far as the new type has options, and the minimum number is filled up.
 */
export function changeType(question: DraftQuestion, type: QuestionType): DraftQuestion {
	const target = QUESTION_TYPE_INFO[type];
	const keepCorrect = target.solution === 'options';

	let seenCorrect = false;
	const options = question.options.slice(0, target.options.max).map((option) => {
		const correct = keepCorrect && option.is_correct && !(type === 'single' && seenCorrect);
		seenCorrect ||= correct;
		return { key: option.key, label: option.label, is_correct: correct };
	});
	while (options.length < target.options.min) options.push(blankOption());

	return {
		key: question.key,
		id: question.id,
		type,
		question_text: question.question_text,
		description: question.description,
		config: { ...getDefaultConfig(type) },
		solution: null,
		options
	};
}

/** A copy of the question (new keys, no ids, so it becomes a new question when saved). */
export function copyQuestion(question: DraftQuestion): DraftQuestion {
	return {
		key: nextKey(),
		type: question.type,
		question_text: question.question_text,
		description: question.description,
		config: JSON.parse(JSON.stringify(question.config)),
		solution: question.solution ? JSON.parse(JSON.stringify(question.solution)) : null,
		options: question.options.map((option) => ({
			key: nextKey(),
			label: option.label,
			is_correct: option.is_correct
		}))
	};
}

/** The range a new solution starts with (for slider, number, date and time questions). */
export function defaultSolution(
	type: QuestionType,
	config: Record<string, any>
): Record<string, any> | null {
	switch (type) {
		case 'slider':
			return { min: config.min ?? 0, max: config.max ?? 100 };
		case 'number':
			return { min: config.min ?? 0, max: config.max ?? 0 };
		case 'date':
			return { from: config.min ?? '', to: config.min ?? '' };
		case 'time':
			return { from: '09:00', to: '09:00' };
		default:
			return null;
	}
}

/** Moves the item at `from` to the position `to` (does nothing outside the list). */
export function moveItem<T>(items: T[], from: number, to: number): void {
	if (from === to || to < 0 || to >= items.length || from < 0 || from >= items.length) return;
	const [item] = items.splice(from, 1);
	items.splice(to, 0, item);
}
