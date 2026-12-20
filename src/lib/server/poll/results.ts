/**
 * Calculates the results of a question from the stored answers.
 *
 * The result has the same shape as `getQuestionResults` from the database queries
 * (`QuestionResults`), so the result component works with both.
 */
import type { AnswerInput } from '#lib/answer-validation.ts';
import type {
	PublicQuestionWithOptions,
	QuestionResults,
	ValueCount
} from '#lib/server/db/types.ts';

function countValues<T extends string | number>(values: T[]): ValueCount<T>[] {
	const counts = new Map<T, number>();
	for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
	return [...counts]
		.map(([value, count]) => ({ value, count }))
		.sort((a, b) => (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
}

function average(values: number[]): number | null {
	return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values: number[]): number | null {
	if (values.length === 0) return null;
	const sorted = [...values].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Builds the result summary of a question from the stored answers. */
export function buildResults(
	question: PublicQuestionWithOptions,
	answers: AnswerInput[]
): QuestionResults {
	const total = answers.length;

	switch (question.type) {
		case 'info':
			return { kind: 'none', total: 0 };

		case 'single':
		case 'multiple': {
			const ids = answers.flatMap((answer) => ('optionIds' in answer ? answer.optionIds : []));
			return {
				kind: 'options',
				total,
				options: question.options.map((option) => ({
					optionId: option.id,
					label: option.label,
					count: ids.filter((id) => id === option.id).length
				}))
			};
		}

		case 'ranking': {
			const orders = answers.flatMap((answer) => ('order' in answer ? [answer.order] : []));
			const options = question.options.map((option) => {
				const ranks = orders.map((order) => order.indexOf(option.id) + 1);
				return {
					optionId: option.id,
					label: option.label,
					avgRank: average(ranks),
					count: ranks.length
				};
			});
			// best average rank first, options nobody ranked at the end
			options.sort((a, b) => (a.avgRank ?? Infinity) - (b.avgRank ?? Infinity));
			return { kind: 'ranking', total, options };
		}

		case 'points':
		case 'matrix': {
			const entries = answers.flatMap((answer) => ('values' in answer ? answer.values : []));
			return {
				kind: 'option_values',
				total,
				options: question.options.map((option) => {
					const values = entries
						.filter((entry) => entry.optionId === option.id)
						.map((entry) => entry.value);
					return {
						optionId: option.id,
						label: option.label,
						avg: average(values),
						count: values.length
					};
				})
			};
		}

		case 'slider':
		case 'number':
		case 'rating': {
			const numbers = answers.flatMap((answer) => ('number' in answer ? [answer.number] : []));
			return {
				kind: 'numbers',
				total,
				avg: average(numbers),
				min: numbers.length ? Math.min(...numbers) : null,
				max: numbers.length ? Math.max(...numbers) : null,
				median: median(numbers),
				distribution: countValues(numbers)
			};
		}

		case 'text':
			return {
				kind: 'texts',
				total,
				entries: answers.flatMap((answer) => ('text' in answer ? [answer.text] : []))
			};

		case 'wordcloud': {
			const words = answers
				.flatMap((answer) => ('texts' in answer ? answer.texts : []))
				.map((word) => word.toLowerCase());
			return {
				kind: 'words',
				total,
				words: countValues(words)
					.map(({ value, count }) => ({ word: value, count }))
					.sort((a, b) => b.count - a.count)
			};
		}

		case 'date':
			return {
				kind: 'dates',
				total,
				distribution: countValues(answers.flatMap((a) => ('date' in a ? [a.date] : [])))
			};

		case 'time':
			return {
				kind: 'times',
				total,
				distribution: countValues(answers.flatMap((a) => ('time' in a ? [a.time] : [])))
			};
	}
}
