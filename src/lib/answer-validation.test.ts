// Run with: node --test src/lib/question-types.test.ts src/lib/answer-validation.test.ts
// (on some Node 22 versions add --experimental-strip-types)
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { answerFromFormData, parseAnswer, type AnswerableQuestion } from './answer-validation.ts';
import { getDefaultConfig, type QuestionType } from './question-types.ts';

function question(
	type: QuestionType,
	config: Record<string, unknown> = {},
	optionIds: number[] = []
): AnswerableQuestion {
	return {
		type,
		config: { ...getDefaultConfig(type), ...config },
		options: optionIds.map((id) => ({ id }))
	};
}

const ok = (q: AnswerableQuestion, raw: unknown) => parseAnswer(q, raw).ok;

describe('choice questions', () => {
	const single = question('single', {}, [1, 2, 3]);

	it('single needs exactly one known option', () => {
		assert.equal(ok(single, { optionIds: [2] }), true);
		assert.equal(ok(single, { optionIds: [] }), false);
		assert.equal(ok(single, { optionIds: [1, 2] }), false);
		assert.equal(ok(single, { optionIds: [99] }), false);
		assert.equal(ok(single, { optionIds: ['2'] }), false);
		assert.equal(ok(single, {}), false);
	});

	it('multiple respects min, max and duplicates', () => {
		const multiple = question('multiple', { min: 1, max: 2 }, [1, 2, 3]);
		assert.equal(ok(multiple, { optionIds: [1] }), true);
		assert.equal(ok(multiple, { optionIds: [1, 3] }), true);
		assert.equal(ok(multiple, { optionIds: [] }), false);
		assert.equal(ok(multiple, { optionIds: [1, 2, 3] }), false);
		assert.equal(ok(multiple, { optionIds: [1, 1] }), false);
		assert.equal(ok(multiple, { optionIds: [4] }), false);
	});

	it('multiple without max allows all options', () => {
		const multiple = question('multiple', { min: 1, max: null }, [1, 2, 3]);
		assert.equal(ok(multiple, { optionIds: [1, 2, 3] }), true);
	});

	it('ranking needs every option exactly once', () => {
		const ranking = question('ranking', {}, [1, 2, 3]);
		assert.equal(ok(ranking, { order: [3, 1, 2] }), true);
		assert.equal(ok(ranking, { order: [1, 2] }), false);
		assert.equal(ok(ranking, { order: [1, 1, 2] }), false);
		assert.equal(ok(ranking, { order: [1, 2, 4] }), false);
	});
});

describe('value questions with options', () => {
	it('points must add up to the total', () => {
		const points = question('points', { total: 100 }, [1, 2]);
		const result = parseAnswer(points, {
			values: [
				{ optionId: 1, value: 70 },
				{ optionId: 2, value: 30 }
			]
		});
		assert.equal(result.ok, true);
		assert.equal(ok(points, { values: [{ optionId: 1, value: 70 }] }), false);
		assert.equal(
			ok(points, {
				values: [
					{ optionId: 1, value: 120 },
					{ optionId: 2, value: -20 }
				]
			}),
			false
		);
		assert.equal(
			ok(points, {
				values: [
					{ optionId: 1, value: 50.5 },
					{ optionId: 2, value: 49.5 }
				]
			}),
			false
		);
		assert.equal(
			ok(points, {
				values: [
					{ optionId: 1, value: 50 },
					{ optionId: 1, value: 50 }
				]
			}),
			false
		);
	});

	it('matrix needs one rating per statement within the scale', () => {
		const matrix = question('matrix', { scale_min: 1, scale_max: 5 }, [1, 2]);
		const rating = (a: number, b: number) => ({
			values: [
				{ optionId: 1, value: a },
				{ optionId: 2, value: b }
			]
		});
		assert.equal(ok(matrix, rating(5, 1)), true);
		assert.equal(ok(matrix, rating(6, 1)), false);
		assert.equal(ok(matrix, rating(0, 1)), false);
		assert.equal(ok(matrix, { values: [{ optionId: 1, value: 3 }] }), false);
	});
});

describe('number questions', () => {
	it('slider checks range and step', () => {
		const slider = question('slider', { min: 0, max: 10, step: 2 });
		assert.equal(ok(slider, { number: 4 }), true);
		assert.equal(ok(slider, { number: 5 }), false);
		assert.equal(ok(slider, { number: 12 }), false);
		assert.equal(ok(slider, { number: -2 }), false);
		assert.equal(ok(slider, { number: NaN }), false);
		assert.equal(ok(question('slider', { min: 0, max: 1, step: 0.1 }), { number: 0.3 }), true);
	});

	it('rating needs a whole number from 1 to max', () => {
		const rating = question('rating', { max: 5 });
		assert.equal(ok(rating, { number: 1 }), true);
		assert.equal(ok(rating, { number: 5 }), true);
		assert.equal(ok(rating, { number: 0 }), false);
		assert.equal(ok(rating, { number: 6 }), false);
		assert.equal(ok(rating, { number: 2.5 }), false);
	});

	it('number checks bounds and decimals', () => {
		const number = question('number', { min: 0, max: 100, decimals: 1 });
		assert.equal(ok(number, { number: 12.5 }), true);
		assert.equal(ok(number, { number: 12.55 }), false);
		assert.equal(ok(number, { number: -1 }), false);
		assert.equal(ok(number, { number: 101 }), false);
		assert.equal(ok(question('number'), { number: -1000000 }), true);
		assert.equal(ok(question('number'), { number: 1.5 }), false);
	});
});

describe('text questions', () => {
	it('text is trimmed and limited', () => {
		const text = question('text', { max_length: 5 });
		assert.deepEqual(parseAnswer(text, { text: '  hi  ' }), {
			ok: true,
			value: { type: 'text', text: 'hi' }
		});
		assert.equal(ok(text, { text: '   ' }), false);
		assert.equal(ok(text, { text: 'too long' }), false);
		assert.equal(ok(text, { text: 'a\nb' }), false);
		assert.equal(ok(question('text', { multiline: true }), { text: 'a\nb' }), true);
	});

	it('wordcloud limits entries and removes repeated words', () => {
		const words = question('wordcloud', { max_entries: 3, max_length: 5 });
		assert.deepEqual(parseAnswer(words, { texts: ['fun', 'Fun', 'loud'] }), {
			ok: true,
			value: { type: 'wordcloud', texts: ['fun', 'loud'] }
		});
		assert.equal(ok(words, { texts: [] }), false);
		assert.equal(ok(words, { texts: ['a', 'b', 'c', 'd'] }), false);
		assert.equal(ok(words, { texts: ['toolong'] }), false);
		assert.equal(ok(words, { texts: [''] }), false);
	});
});

describe('date and time questions', () => {
	it('date must be real and inside the range', () => {
		const date = question('date', { min: '2027-01-01', max: '2027-12-31' });
		assert.equal(ok(date, { date: '2027-02-10' }), true);
		assert.equal(ok(date, { date: '2026-12-31' }), false);
		assert.equal(ok(date, { date: '2027-02-30' }), false);
		assert.equal(ok(date, { date: '10.02.2027' }), false);
		assert.equal(ok(question('date'), { date: '1999-01-01' }), true);
	});

	it('time must match the step', () => {
		const time = question('time', { step_minutes: 15 });
		assert.equal(ok(time, { time: '09:45' }), true);
		assert.equal(ok(time, { time: '09:10' }), false);
		assert.equal(ok(time, { time: '24:00' }), false);
		assert.equal(ok(time, { time: '9:00' }), false);
		assert.equal(ok(question('time', { step_minutes: 60 }), { time: '10:00' }), true);
		assert.equal(ok(question('time', { step_minutes: 60 }), { time: '10:30' }), false);
	});

	it('info questions cannot be answered', () => {
		assert.equal(ok(question('info'), {}), false);
	});
});

describe('answerFromFormData', () => {
	function form(entries: [string, string][]) {
		const data = new FormData();
		for (const [key, value] of entries) data.append(key, value);
		return data;
	}

	it('builds the raw answer for each field layout', () => {
		const choice = question('multiple', {}, [1, 2]);
		assert.deepEqual(answerFromFormData(choice, form([['option', '1'], ['option', '2']])), {
			optionIds: [1, 2]
		});

		const points = question('points', {}, [1, 2]);
		assert.deepEqual(
			answerFromFormData(points, form([['value:1', '60'], ['value:2', '']])),
			{ values: [{ optionId: 1, value: 60 }] }
		);

		assert.deepEqual(
			answerFromFormData(question('wordcloud'), form([['texts', ' a '], ['texts', ''], ['texts', 'b']])),
			{ texts: ['a', 'b'] }
		);
		assert.deepEqual(answerFromFormData(question('date'), form([['date', '2027-02-10']])), {
			date: '2027-02-10'
		});
	});

	it('gives answers that parseAnswer can check', () => {
		const slider = question('slider');
		assert.equal(ok(slider, answerFromFormData(slider, form([['number', '42']]))), true);
		assert.equal(ok(slider, answerFromFormData(slider, form([['number', '']]))), false);
		assert.equal(ok(slider, answerFromFormData(slider, form([['number', 'abc']]))), false);
	});
});
