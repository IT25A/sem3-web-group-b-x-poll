/**
 * Everything the app knows about question types: allowed types, `config` and `solution`
 * schemas (with defaults), option rules and validation of whole polls.
 *
 * This file has no SvelteKit or server imports on purpose, so the same validation and
 * metadata can be used in the browser (editor forms) and on the server (queries).
 *
 * Typical use:
 *   - `QUESTION_TYPE_INFO` / `getDefaultConfig(type)` to build the editor
 *   - `validatePoll(input)` for form feedback (returns a list of issues with paths)
 *   - the query functions call the same validation again before writing to the database
 */
import * as v from 'valibot';

export const QUESTION_TYPES = [
	'info',
	'single',
	'multiple',
	'ranking',
	'points',
	'matrix',
	'slider',
	'rating',
	'number',
	'text',
	'wordcloud',
	'date',
	'time'
] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];

/** Whether the value is one of the known question types. */
export function isQuestionType(value: unknown): value is QuestionType {
	return typeof value === 'string' && (QUESTION_TYPES as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// Issues and errors
// ---------------------------------------------------------------------------

export interface Issue {
	/** Dot path to the field, e.g. `questions.2.config.max` (empty = whole input) */
	path: string;
	message: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; issues: Issue[] };

/** Thrown by the query functions when the given data is invalid. */
export class ValidationError extends Error {
	issues: Issue[];

	constructor(issues: Issue[]) {
		super(`Validation failed: ${formatIssues(issues)}`);
		this.name = 'ValidationError';
		this.issues = issues;
	}
}

/** Whether the error is a `ValidationError` (also across module copies). */
export function isValidationError(error: unknown): error is ValidationError {
	return error instanceof ValidationError;
}

/** One line per issue, e.g. for an error message in a form action. */
export function formatIssues(issues: Issue[]): string {
	return issues
		.map((issue) => (issue.path ? `${issue.path}: ${issue.message}` : issue.message))
		.join('; ');
}

/** Joins path parts to the dotted form used in issues, e.g. `questions.2.config.max`. */
export function joinPath(...parts: (string | number | null | undefined)[]): string {
	return parts.filter((part) => part !== null && part !== undefined && part !== '').join('.');
}

/** Converts valibot issues into our simple issue list. */
export function toIssues(issues: v.BaseIssue<unknown>[], prefix = ''): Issue[] {
	return issues.map((issue) => ({
		path: joinPath(prefix, v.getDotPath(issue)),
		message: issue.message
	}));
}

// ---------------------------------------------------------------------------
// Formats
// ---------------------------------------------------------------------------

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** `YYYY-MM-DD` and a real calendar date. */
export function isIsoDate(value: unknown): value is string {
	if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
	const [year, month, day] = value.split('-').map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	return (
		date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
	);
}

/** `HH:MM` (24 hours). */
export function isIsoTime(value: unknown): value is string {
	return typeof value === 'string' && TIME_PATTERN.test(value);
}

// ---------------------------------------------------------------------------
// Config schemas (one per question type, unknown keys are rejected, defaults are filled in)
// ---------------------------------------------------------------------------

function integer(min: number, max: number) {
	return v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
}

const finiteNumber = v.pipe(v.number(), v.finite());
const positiveNumber = v.pipe(
	v.number(),
	v.finite(),
	v.check((value) => value > 0, 'Must be greater than 0')
);
const dateString = v.pipe(
	v.string(),
	v.check((value) => isIsoDate(value), 'Must be a date in the format YYYY-MM-DD')
);
const timeString = v.pipe(
	v.string(),
	v.check((value) => isIsoTime(value), 'Must be a time in the format HH:MM')
);

export const TIME_STEPS = [1, 5, 10, 15, 20, 30, 60] as const;

export const configSchemas = {
	info: v.strictObject({}),
	single: v.strictObject({}),
	multiple: v.strictObject({
		min: v.optional(integer(0, 100), 1),
		max: v.optional(v.nullable(integer(1, 100)), null) // null = no upper limit
	}),
	ranking: v.strictObject({}),
	points: v.strictObject({
		total: v.optional(integer(1, 100000), 100)
	}),
	matrix: v.strictObject({
		scale_min: v.optional(integer(0, 100), 1),
		scale_max: v.optional(integer(1, 100), 5)
	}),
	slider: v.strictObject({
		min: v.optional(finiteNumber, 0),
		max: v.optional(finiteNumber, 100),
		step: v.optional(positiveNumber, 1)
	}),
	rating: v.strictObject({
		max: v.optional(integer(2, 10), 5)
	}),
	number: v.strictObject({
		min: v.optional(v.nullable(finiteNumber), null),
		max: v.optional(v.nullable(finiteNumber), null),
		decimals: v.optional(integer(0, 6), 0),
		unit: v.optional(
			v.nullable(v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(20))),
			null
		)
	}),
	text: v.strictObject({
		multiline: v.optional(v.boolean(), false),
		max_length: v.optional(integer(1, 5000), 500)
	}),
	wordcloud: v.strictObject({
		max_entries: v.optional(integer(1, 10), 3),
		max_length: v.optional(integer(1, 100), 30)
	}),
	date: v.strictObject({
		min: v.optional(v.nullable(dateString), null),
		max: v.optional(v.nullable(dateString), null)
	}),
	time: v.strictObject({
		step_minutes: v.optional(v.picklist(TIME_STEPS), 15)
	})
};

/** The (filled in) config of a question type, e.g. `QuestionConfigMap['slider']`. */
export type QuestionConfigMap = {
	[T in QuestionType]: v.InferOutput<(typeof configSchemas)[T]>;
};

export type QuestionConfig = QuestionConfigMap[QuestionType];

// ---------------------------------------------------------------------------
// Solution schemas (a range, only for slider / number / date / time)
// ---------------------------------------------------------------------------

export const numberSolutionSchema = v.strictObject({ min: finiteNumber, max: finiteNumber });
export const dateSolutionSchema = v.strictObject({ from: dateString, to: dateString });
export const timeSolutionSchema = v.strictObject({ from: timeString, to: timeString });

export type NumberSolution = v.InferOutput<typeof numberSolutionSchema>;
export type DateSolution = v.InferOutput<typeof dateSolutionSchema>;
export type TimeSolution = v.InferOutput<typeof timeSolutionSchema>;
export type RangeSolution = NumberSolution | DateSolution | TimeSolution;

export type QuestionSolutionMap = {
	[T in QuestionType]: T extends 'slider' | 'number'
		? NumberSolution
		: T extends 'date'
			? DateSolution
			: T extends 'time'
				? TimeSolution
				: null;
};

// ---------------------------------------------------------------------------
// Metadata for the editor
// ---------------------------------------------------------------------------

export interface QuestionTypeInfo {
	label: string;
	/** How many options the type needs. `max: 0` means the type has no options. */
	options: { min: number; max: number };
	/**
	 * What a "right answer" looks like:
	 * - `options`: mark options as correct (`is_correct`)
	 * - `range`: `solution` with a range
	 * - `none`: no right answer
	 */
	solution: 'none' | 'options' | 'range';
	/** false for slides (`info`) */
	answerable: boolean;
}

export const MAX_QUESTIONS = 100;
export const MAX_OPTIONS = 30;

export const QUESTION_TYPE_INFO: Record<QuestionType, QuestionTypeInfo> = {
	info: { label: 'Info slide', options: { min: 0, max: 0 }, solution: 'none', answerable: false },
	single: {
		label: 'Single choice',
		options: { min: 2, max: MAX_OPTIONS },
		solution: 'options',
		answerable: true
	},
	multiple: {
		label: 'Multiple choice',
		options: { min: 2, max: MAX_OPTIONS },
		solution: 'options',
		answerable: true
	},
	ranking: {
		label: 'Ranking',
		options: { min: 2, max: MAX_OPTIONS },
		solution: 'none',
		answerable: true
	},
	points: {
		label: 'Distribute points',
		options: { min: 1, max: MAX_OPTIONS },
		solution: 'none',
		answerable: true
	},
	matrix: {
		label: 'Rating matrix',
		options: { min: 1, max: MAX_OPTIONS },
		solution: 'none',
		answerable: true
	},
	slider: { label: 'Slider', options: { min: 0, max: 0 }, solution: 'range', answerable: true },
	rating: { label: 'Star rating', options: { min: 0, max: 0 }, solution: 'none', answerable: true },
	number: { label: 'Number', options: { min: 0, max: 0 }, solution: 'range', answerable: true },
	text: { label: 'Free text', options: { min: 0, max: 0 }, solution: 'none', answerable: true },
	wordcloud: {
		label: 'Word cloud',
		options: { min: 0, max: 0 },
		solution: 'none',
		answerable: true
	},
	date: { label: 'Date', options: { min: 0, max: 0 }, solution: 'range', answerable: true },
	time: { label: 'Time', options: { min: 0, max: 0 }, solution: 'range', answerable: true }
};

function configSchemaOf(type: QuestionType): v.GenericSchema {
	return configSchemas[type];
}

/** The config a new question of this type starts with. */
export function getDefaultConfig<T extends QuestionType>(type: T): QuestionConfigMap[T] {
	const parsed = v.safeParse(configSchemaOf(type), {});
	return parsed.output as QuestionConfigMap[T];
}

// ---------------------------------------------------------------------------
// Config validation
// ---------------------------------------------------------------------------

/**
 * Rules between fields of one config. `optionCount` is only known when validating a whole
 * question.
 */
function checkConfig(type: QuestionType, config: unknown, optionCount?: number): Issue[] {
	const issues: Issue[] = [];
	const add = (field: string, message: string) =>
		issues.push({ path: joinPath('config', field), message });

	switch (type) {
		case 'multiple': {
			const { min, max } = config as QuestionConfigMap['multiple'];
			if (max !== null && max < min) add('max', 'Must be greater than or equal to min');
			if (optionCount !== undefined && min > optionCount) {
				add('min', 'Cannot be larger than the number of options');
			}
			if (optionCount !== undefined && max !== null && max > optionCount) {
				add('max', 'Cannot be larger than the number of options');
			}
			break;
		}
		case 'matrix': {
			const { scale_min, scale_max } = config as QuestionConfigMap['matrix'];
			if (scale_max <= scale_min) add('scale_max', 'Must be greater than scale_min');
			break;
		}
		case 'slider': {
			const { min, max } = config as QuestionConfigMap['slider'];
			if (max <= min) add('max', 'Must be greater than min');
			break;
		}
		case 'number': {
			const { min, max } = config as QuestionConfigMap['number'];
			if (min !== null && max !== null && max < min) {
				add('max', 'Must be greater than or equal to min');
			}
			break;
		}
		case 'date': {
			const { min, max } = config as QuestionConfigMap['date'];
			if (min !== null && max !== null && max < min) {
				add('max', 'Must be the same day as min or later');
			}
			break;
		}
	}
	return issues;
}

/** Validates a config and fills in defaults. `raw` may be missing (= all defaults). */
export function parseConfig<T extends QuestionType>(
	type: T,
	raw: unknown
): Result<QuestionConfigMap[T]> {
	const parsed = v.safeParse(configSchemaOf(type), raw ?? {});
	if (!parsed.success) return { ok: false, issues: toIssues(parsed.issues, 'config') };

	const issues = checkConfig(type, parsed.output);
	if (issues.length > 0) return { ok: false, issues };
	return { ok: true, value: parsed.output as QuestionConfigMap[T] };
}

// ---------------------------------------------------------------------------
// Solution validation
// ---------------------------------------------------------------------------

/**
 * Validates a solution range against the (already valid) config of the question.
 * `raw` null/undefined means "no solution" and gives `null`.
 */
export function parseSolution(
	type: QuestionType,
	raw: unknown,
	config: unknown
): Result<RangeSolution | null> {
	if (raw === null || raw === undefined) return { ok: true, value: null };

	if (QUESTION_TYPE_INFO[type].solution !== 'range') {
		return {
			ok: false,
			issues: [{ path: 'solution', message: 'This question type has no solution range' }]
		};
	}

	const add = (field: string, message: string): Result<RangeSolution | null> => ({
		ok: false,
		issues: [{ path: joinPath('solution', field), message }]
	});

	if (type === 'slider' || type === 'number') {
		const parsed = v.safeParse(numberSolutionSchema, raw);
		if (!parsed.success) return { ok: false, issues: toIssues(parsed.issues, 'solution') };
		const { min, max } = parsed.output;
		if (max < min) return add('max', 'Must be greater than or equal to min');

		const { min: lower, max: upper } = config as { min: number | null; max: number | null };
		if (lower !== null && min < lower) return add('min', `Must be at least ${lower}`);
		if (upper !== null && max > upper) return add('max', `Must be at most ${upper}`);
		return { ok: true, value: parsed.output };
	}

	const schema = type === 'date' ? dateSolutionSchema : timeSolutionSchema;
	const parsed = v.safeParse(schema, raw);
	if (!parsed.success) return { ok: false, issues: toIssues(parsed.issues, 'solution') };
	const { from, to } = parsed.output;
	if (to < from) return add('to', 'Must be the same as from or later');

	if (type === 'date') {
		const { min, max } = config as QuestionConfigMap['date'];
		if (min !== null && from < min) return add('from', `Must be on or after ${min}`);
		if (max !== null && to > max) return add('to', `Must be on or before ${max}`);
	}
	return { ok: true, value: parsed.output };
}

// ---------------------------------------------------------------------------
// Poll input
// ---------------------------------------------------------------------------

const requiredText = (max: number) =>
	v.pipe(v.string(), v.trim(), v.minLength(1, 'Must not be empty'), v.maxLength(max));
const optionalText = (max: number) =>
	v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.maxLength(max))), null);
const id = v.pipe(v.number(), v.integer(), v.minValue(1));

const optionShape = v.object({
	id: v.optional(id),
	label: requiredText(200),
	is_correct: v.optional(v.boolean(), false)
});

const questionShape = v.object({
	id: v.optional(id),
	type: v.picklist(QUESTION_TYPES),
	question_text: requiredText(500),
	description: optionalText(2000),
	config: v.optional(v.unknown()),
	solution: v.optional(v.unknown()),
	options: v.optional(v.pipe(v.array(optionShape), v.maxLength(MAX_OPTIONS)), [])
});

const questionsShape = v.pipe(v.array(questionShape), v.maxLength(MAX_QUESTIONS));

const pollShape = v.object({
	title: requiredText(200),
	description: optionalText(2000),
	questions: v.optional(questionsShape, [])
});

/** What the editor sends: a question as typed in the form (config and solution may be partial). */
export interface QuestionInput {
	id?: number;
	type: QuestionType;
	question_text: string;
	description?: string | null;
	config?: unknown;
	solution?: unknown;
	options?: { id?: number; label: string; is_correct?: boolean }[];
}

export interface PollInput {
	title: string;
	description?: string | null;
	questions?: QuestionInput[];
}

/** A validated and normalized question: full config, trimmed texts, `options` always set. */
export interface ValidQuestion {
	id?: number;
	type: QuestionType;
	question_text: string;
	description: string | null;
	config: QuestionConfig;
	solution: RangeSolution | null;
	options: { id?: number; label: string; is_correct: boolean }[];
}

export interface ValidPoll {
	title: string;
	description: string | null;
	questions: ValidQuestion[];
}

type ParsedQuestion = v.InferOutput<typeof questionShape>;

/** Semantic rules of one question (the shape is already checked). */
function checkQuestion(question: ParsedQuestion, path: string): Result<ValidQuestion> {
	const issues: Issue[] = [];
	const info = QUESTION_TYPE_INFO[question.type];
	const options = question.options;
	const at = (field: string) => joinPath(path, field);

	// options
	if (options.length < info.options.min || options.length > info.options.max) {
		issues.push({
			path: at('options'),
			message:
				info.options.max === 0
					? 'This question type does not use options'
					: `Needs between ${info.options.min} and ${info.options.max} options`
		});
	}

	// correct options
	const correctCount = options.filter((option) => option.is_correct).length;
	if (info.solution !== 'options' && correctCount > 0) {
		issues.push({
			path: at('options'),
			message: 'Correct options can only be marked for single and multiple choice'
		});
	} else if (question.type === 'single' && correctCount > 1) {
		issues.push({ path: at('options'), message: 'Only one option can be correct' });
	}

	// config
	let config: QuestionConfig | null = null;
	const parsedConfig = v.safeParse(configSchemaOf(question.type), question.config ?? {});
	if (!parsedConfig.success) {
		issues.push(...toIssues(parsedConfig.issues, at('config')));
	} else {
		const configIssues = checkConfig(question.type, parsedConfig.output, options.length);
		if (configIssues.length > 0) {
			issues.push(...configIssues.map((issue) => ({ ...issue, path: at(issue.path) })));
		} else {
			config = parsedConfig.output as QuestionConfig;
		}
	}

	// solution (needs a valid config to compare against)
	let solution: RangeSolution | null = null;
	if (config) {
		const parsedSolution = parseSolution(question.type, question.solution, config);
		if (parsedSolution.ok) {
			solution = parsedSolution.value;
		} else {
			issues.push(...parsedSolution.issues.map((issue) => ({ ...issue, path: at(issue.path) })));
		}
	}

	if (issues.length > 0 || !config) return { ok: false, issues };

	return {
		ok: true,
		value: {
			id: question.id,
			type: question.type,
			question_text: question.question_text,
			description: question.description === '' ? null : question.description,
			config,
			solution,
			options: options.map((option) => ({
				id: option.id,
				label: option.label,
				is_correct: option.is_correct
			}))
		}
	};
}

function checkQuestions(questions: ParsedQuestion[], prefix: string): Result<ValidQuestion[]> {
	const issues: Issue[] = [];
	const valid: ValidQuestion[] = [];

	questions.forEach((question, index) => {
		const result = checkQuestion(question, joinPath(prefix, index));
		if (result.ok) valid.push(result.value);
		else issues.push(...result.issues);
	});

	return issues.length > 0 ? { ok: false, issues } : { ok: true, value: valid };
}

/** Validates one question (also useful for a single question card in the editor). */
export function validateQuestion(raw: unknown, path = 'question'): Result<ValidQuestion> {
	const shape = v.safeParse(questionShape, raw);
	if (!shape.success) return { ok: false, issues: toIssues(shape.issues, path) };
	return checkQuestion(shape.output, path);
}

/** Validates a list of questions (used when the structure of a poll is replaced). */
export function validateQuestions(raw: unknown): Result<ValidQuestion[]> {
	const shape = v.safeParse(questionsShape, raw);
	if (!shape.success) return { ok: false, issues: toIssues(shape.issues, 'questions') };
	return checkQuestions(shape.output, 'questions');
}

/**
 * Validates a whole poll with all its questions and returns every problem at once.
 * On success the value is normalized (defaults filled in, texts trimmed).
 */
export function validatePoll(raw: unknown): Result<ValidPoll> {
	const shape = v.safeParse(pollShape, raw);
	if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };

	const questions = checkQuestions(shape.output.questions, 'questions');
	if (!questions.ok) return questions;

	return {
		ok: true,
		value: {
			title: shape.output.title,
			description: shape.output.description === '' ? null : shape.output.description,
			questions: questions.value
		}
	};
}
