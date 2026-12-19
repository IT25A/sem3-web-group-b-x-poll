/**
 * Validation of answers given by participants, checked against the question's `config` and options.
 * Like question-types.ts, this file works in the browser and on the server.
 *
 * Typical use in a form action:
 *   const raw = answerFromFormData(question, await request.formData());
 *   await submitAnswer(session.id, question.id, voterKey, raw); // validates again, may throw
 *
 * Field names used by `answerFromFormData` (so the answer form can be built to match):
 *   single / multiple  `option` (radio or checkbox with the option id as value)
 *   ranking            `order` (option ids, repeated, in the chosen order)
 *   points / matrix    `value:<optionId>` (one number input per option)
 *   slider/number/rating  `number`
 *   text               `text`
 *   wordcloud          `texts` (repeated, empty ones are ignored)
 *   date / time        `date` / `time`
 */
import * as v from 'valibot';
import {
	isIsoDate,
	isIsoTime,
	parseConfig,
	toIssues,
	type QuestionConfigMap,
	type QuestionType,
	type Result
} from './question-types.ts';

/** The part of a question that is needed to check an answer. */
export interface AnswerableQuestion {
	type: QuestionType;
	config: unknown;
	options: { id: number }[];
}

/** A validated and normalized answer. */
export type AnswerInput =
	| { type: 'single' | 'multiple'; optionIds: number[] }
	| { type: 'ranking'; order: number[] }
	| { type: 'points' | 'matrix'; values: { optionId: number; value: number }[] }
	| { type: 'slider' | 'number' | 'rating'; number: number }
	| { type: 'text'; text: string }
	| { type: 'wordcloud'; texts: string[] }
	| { type: 'date'; date: string }
	| { type: 'time'; time: string };

const id = v.pipe(v.number(), v.integer());
const finiteNumber = v.pipe(v.number(), v.finite());

const shapes = {
	choice: v.object({ optionIds: v.array(id) }),
	ranking: v.object({ order: v.array(id) }),
	values: v.object({ values: v.array(v.object({ optionId: id, value: finiteNumber })) }),
	number: v.object({ number: finiteNumber }),
	text: v.object({ text: v.string() }),
	words: v.object({ texts: v.array(v.string()) }),
	date: v.object({ date: v.string() }),
	time: v.object({ time: v.string() })
};

function configOf<T extends QuestionType>(type: T, raw: unknown): QuestionConfigMap[T] {
	const result = parseConfig(type, raw);
	if (!result.ok) throw new Error(`Stored config of a ${type} question is invalid`);
	return result.value;
}

function invalid(path: string, message: string): Result<never> {
	return { ok: false, issues: [{ path, message }] };
}

function hasDuplicates(values: unknown[]): boolean {
	return new Set(values).size !== values.length;
}

/**
 * Checks `raw` against the question and returns the normalized answer.
 * `raw` is what the form sends, e.g. `{ optionIds: [3] }` for a single choice question.
 */
export function parseAnswer(question: AnswerableQuestion, raw: unknown): Result<AnswerInput> {
	const optionIds = new Set(question.options.map((option) => option.id));
	const knows = (ids: number[]) => ids.every((optionId) => optionIds.has(optionId));

	switch (question.type) {
		case 'info':
			return invalid('', 'This question cannot be answered');

		case 'single': {
			const shape = v.safeParse(shapes.choice, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const ids = shape.output.optionIds;
			if (ids.length !== 1) return invalid('optionIds', 'Select exactly one option');
			if (!knows(ids)) return invalid('optionIds', 'Unknown option');
			return { ok: true, value: { type: 'single', optionIds: ids } };
		}

		case 'multiple': {
			const config = configOf('multiple', question.config);
			const shape = v.safeParse(shapes.choice, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const ids = shape.output.optionIds;
			const max = config.max ?? question.options.length;
			if (hasDuplicates(ids)) return invalid('optionIds', 'Each option can only be selected once');
			if (!knows(ids)) return invalid('optionIds', 'Unknown option');
			if (ids.length < config.min || ids.length > max) {
				return invalid('optionIds', `Select between ${config.min} and ${max} options`);
			}
			return { ok: true, value: { type: 'multiple', optionIds: ids } };
		}

		case 'ranking': {
			const shape = v.safeParse(shapes.ranking, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const order = shape.output.order;
			if (!knows(order) || hasDuplicates(order) || order.length !== question.options.length) {
				return invalid('order', 'Every option must be ranked exactly once');
			}
			return { ok: true, value: { type: 'ranking', order } };
		}

		case 'points': {
			const config = configOf('points', question.config);
			const shape = v.safeParse(shapes.values, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const values = shape.output.values;
			const ids = values.map((entry) => entry.optionId);
			if (!knows(ids) || hasDuplicates(ids)) return invalid('values', 'Unknown or repeated option');
			if (values.some((entry) => !Number.isInteger(entry.value) || entry.value < 0)) {
				return invalid('values', 'Points must be whole numbers of 0 or more');
			}
			const sum = values.reduce((total, entry) => total + entry.value, 0);
			if (sum !== config.total) return invalid('values', `Distribute exactly ${config.total} points`);
			return { ok: true, value: { type: 'points', values } };
		}

		case 'matrix': {
			const config = configOf('matrix', question.config);
			const shape = v.safeParse(shapes.values, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const values = shape.output.values;
			const ids = values.map((entry) => entry.optionId);
			if (!knows(ids) || hasDuplicates(ids) || ids.length !== question.options.length) {
				return invalid('values', 'Every statement needs exactly one rating');
			}
			const outOfScale = values.some(
				(entry) =>
					!Number.isInteger(entry.value) ||
					entry.value < config.scale_min ||
					entry.value > config.scale_max
			);
			if (outOfScale) {
				return invalid('values', `Ratings must be between ${config.scale_min} and ${config.scale_max}`);
			}
			return { ok: true, value: { type: 'matrix', values } };
		}

		case 'slider': {
			const config = configOf('slider', question.config);
			const shape = v.safeParse(shapes.number, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const value = shape.output.number;
			if (value < config.min || value > config.max) {
				return invalid('number', `Must be between ${config.min} and ${config.max}`);
			}
			const steps = (value - config.min) / config.step;
			if (Math.abs(steps - Math.round(steps)) > 1e-9) {
				return invalid('number', `Must be a multiple of ${config.step}`);
			}
			return { ok: true, value: { type: 'slider', number: value } };
		}

		case 'rating': {
			const config = configOf('rating', question.config);
			const shape = v.safeParse(shapes.number, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const value = shape.output.number;
			if (!Number.isInteger(value) || value < 1 || value > config.max) {
				return invalid('number', `Must be a whole number from 1 to ${config.max}`);
			}
			return { ok: true, value: { type: 'rating', number: value } };
		}

		case 'number': {
			const config = configOf('number', question.config);
			const shape = v.safeParse(shapes.number, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const value = shape.output.number;
			if (config.min !== null && value < config.min) {
				return invalid('number', `Must be at least ${config.min}`);
			}
			if (config.max !== null && value > config.max) {
				return invalid('number', `Must be at most ${config.max}`);
			}
			const factor = 10 ** config.decimals;
			if (Math.abs(value * factor - Math.round(value * factor)) > 1e-6) {
				return invalid('number', `At most ${config.decimals} decimal places are allowed`);
			}
			return { ok: true, value: { type: 'number', number: value } };
		}

		case 'text': {
			const config = configOf('text', question.config);
			const shape = v.safeParse(shapes.text, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const text = shape.output.text.trim();
			if (text === '') return invalid('text', 'Must not be empty');
			if (text.length > config.max_length) {
				return invalid('text', `Must be at most ${config.max_length} characters`);
			}
			if (!config.multiline && /[\r\n]/.test(text)) {
				return invalid('text', 'Line breaks are not allowed');
			}
			return { ok: true, value: { type: 'text', text } };
		}

		case 'wordcloud': {
			const config = configOf('wordcloud', question.config);
			const shape = v.safeParse(shapes.words, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const texts = shape.output.texts.map((text) => text.trim());
			if (texts.length < 1 || texts.length > config.max_entries) {
				return invalid('texts', `Enter between 1 and ${config.max_entries} words`);
			}
			if (texts.some((text) => text === '' || text.length > config.max_length)) {
				return invalid('texts', `Each entry must have 1 to ${config.max_length} characters`);
			}
			// the same word twice from one person would count double
			const seen = new Set<string>();
			const unique = texts.filter((text) => {
				const key = text.toLowerCase();
				if (seen.has(key)) return false;
				seen.add(key);
				return true;
			});
			return { ok: true, value: { type: 'wordcloud', texts: unique } };
		}

		case 'date': {
			const config = configOf('date', question.config);
			const shape = v.safeParse(shapes.date, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const date = shape.output.date;
			if (!isIsoDate(date)) return invalid('date', 'Must be a date in the format YYYY-MM-DD');
			if (config.min !== null && date < config.min) {
				return invalid('date', `Must be on or after ${config.min}`);
			}
			if (config.max !== null && date > config.max) {
				return invalid('date', `Must be on or before ${config.max}`);
			}
			return { ok: true, value: { type: 'date', date } };
		}

		case 'time': {
			const config = configOf('time', question.config);
			const shape = v.safeParse(shapes.time, raw);
			if (!shape.success) return { ok: false, issues: toIssues(shape.issues) };
			const time = shape.output.time;
			if (!isIsoTime(time)) return invalid('time', 'Must be a time in the format HH:MM');
			const minutes = Number(time.slice(3, 5));
			if (minutes % config.step_minutes !== 0) {
				return invalid('time', `Minutes must be a multiple of ${config.step_minutes}`);
			}
			return { ok: true, value: { type: 'time', time } };
		}
	}
}

// ---------------------------------------------------------------------------
// Form helper
// ---------------------------------------------------------------------------

function text(value: FormDataEntryValue | null): string {
	return typeof value === 'string' ? value : '';
}

/** Empty or missing becomes NaN, which the validation rejects as "not a number". */
function numberOf(value: FormDataEntryValue | null): number {
	const raw = text(value).trim();
	return raw === '' ? NaN : Number(raw);
}

/**
 * Builds the raw answer object from a submitted form (see the field names at the top of this
 * file). The result is not validated yet, pass it to `parseAnswer` or `submitAnswer`.
 */
export function answerFromFormData(
	question: Pick<AnswerableQuestion, 'type' | 'options'>,
	form: FormData
): Record<string, unknown> {
	switch (question.type) {
		case 'single':
		case 'multiple':
			return { optionIds: form.getAll('option').map(numberOf) };
		case 'ranking':
			return { order: form.getAll('order').map(numberOf) };
		case 'points':
		case 'matrix':
			return {
				values: question.options.flatMap((option) => {
					const entry = form.get(`value:${option.id}`);
					return text(entry).trim() === ''
						? []
						: [{ optionId: option.id, value: numberOf(entry) }];
				})
			};
		case 'slider':
		case 'number':
		case 'rating':
			return { number: numberOf(form.get('number')) };
		case 'text':
			return { text: text(form.get('text')) };
		case 'wordcloud':
			return {
				texts: form
					.getAll('texts')
					.map((entry) => text(entry).trim())
					.filter((entry) => entry !== '')
			};
		case 'date':
			return { date: text(form.get('date')) };
		case 'time':
			return { time: text(form.get('time')) };
		case 'info':
			return {};
	}
}
