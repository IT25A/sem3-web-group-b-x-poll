// Run with: node --test src/lib/question-types.test.ts src/lib/answer-validation.test.ts
// (on some Node 22 versions add --experimental-strip-types)
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	QUESTION_TYPES,
	QUESTION_TYPE_INFO,
	getDefaultConfig,
	parseConfig,
	parseSolution,
	validatePoll,
	validateQuestion,
	validateQuestions
} from './question-types.ts';

const options = (...labels: string[]) => labels.map((label) => ({ label }));

describe('getDefaultConfig', () => {
	it('returns a complete config for every type', () => {
		for (const type of QUESTION_TYPES) {
			const config = getDefaultConfig(type);
			assert.equal(typeof config, 'object', type);
			assert.equal(parseConfig(type, config).ok, true, type);
		}
	});

	it('has the documented defaults', () => {
		assert.deepEqual(getDefaultConfig('slider'), { min: 0, max: 100, step: 1 });
		assert.deepEqual(getDefaultConfig('multiple'), { min: 1, max: null });
		assert.deepEqual(getDefaultConfig('text'), { multiline: false, max_length: 500 });
		assert.deepEqual(getDefaultConfig('time'), { step_minutes: 15 });
	});
});

describe('parseConfig', () => {
	it('fills in defaults for a partial config', () => {
		const result = parseConfig('slider', { max: 10 });
		assert.deepEqual(result, { ok: true, value: { min: 0, max: 10, step: 1 } });
	});

	it('treats a missing config like an empty one', () => {
		assert.deepEqual(parseConfig('rating', undefined), { ok: true, value: { max: 5 } });
	});

	it('rejects unknown keys', () => {
		const result = parseConfig('slider', { maxx: 10 });
		assert.equal(result.ok, false);
	});

	it('rejects wrong types and values', () => {
		assert.equal(parseConfig('slider', { step: 0 }).ok, false);
		assert.equal(parseConfig('slider', { min: 'a' }).ok, false);
		assert.equal(parseConfig('rating', { max: 11 }).ok, false);
		assert.equal(parseConfig('time', { step_minutes: 7 }).ok, false);
		assert.equal(parseConfig('date', { min: '2027-02-30' }).ok, false);
	});

	it('checks rules between fields', () => {
		assert.equal(parseConfig('slider', { min: 10, max: 10 }).ok, false);
		assert.equal(parseConfig('matrix', { scale_min: 3, scale_max: 2 }).ok, false);
		assert.equal(parseConfig('multiple', { min: 3, max: 2 }).ok, false);
		assert.equal(parseConfig('number', { min: 5, max: 1 }).ok, false);
		assert.equal(parseConfig('date', { min: '2027-03-01', max: '2027-02-01' }).ok, false);
	});
});

describe('parseSolution', () => {
	it('accepts a range inside the slider config', () => {
		const config = getDefaultConfig('slider');
		assert.deepEqual(parseSolution('slider', { min: 40, max: 60 }, config), {
			ok: true,
			value: { min: 40, max: 60 }
		});
		// an exact value is a range of width zero
		assert.equal(parseSolution('slider', { min: 50, max: 50 }, config).ok, true);
	});

	it('rejects a range outside the config or with min > max', () => {
		const config = getDefaultConfig('slider');
		assert.equal(parseSolution('slider', { min: 90, max: 120 }, config).ok, false);
		assert.equal(parseSolution('slider', { min: 60, max: 40 }, config).ok, false);
	});

	it('accepts open number configs', () => {
		const config = getDefaultConfig('number');
		assert.equal(parseSolution('number', { min: -5, max: 1000 }, config).ok, true);
	});

	it('validates dates and times', () => {
		const dateConfig = getDefaultConfig('date');
		assert.equal(parseSolution('date', { from: '2027-02-10', to: '2027-02-12' }, dateConfig).ok, true);
		assert.equal(parseSolution('date', { from: '2027-02-12', to: '2027-02-10' }, dateConfig).ok, false);
		assert.equal(parseSolution('date', { from: '10.02.2027', to: '2027-02-12' }, dateConfig).ok, false);

		const timeConfig = getDefaultConfig('time');
		assert.equal(parseSolution('time', { from: '09:00', to: '10:30' }, timeConfig).ok, true);
		assert.equal(parseSolution('time', { from: '25:00', to: '26:00' }, timeConfig).ok, false);
	});

	it('respects the date range of the config', () => {
		const config = { min: '2027-01-01', max: '2027-12-31' };
		assert.equal(parseSolution('date', { from: '2026-12-31', to: '2027-02-01' }, config).ok, false);
	});

	it('gives null for no solution and rejects it for other types', () => {
		assert.deepEqual(parseSolution('slider', null, getDefaultConfig('slider')), {
			ok: true,
			value: null
		});
		assert.equal(parseSolution('text', { min: 1, max: 2 }, {}).ok, false);
	});
});

describe('validateQuestion', () => {
	it('normalizes a minimal question', () => {
		const result = validateQuestion({ type: 'slider', question_text: '  How hard?  ' });
		assert.equal(result.ok, true);
		if (result.ok) {
			assert.equal(result.value.question_text, 'How hard?');
			assert.deepEqual(result.value.config, { min: 0, max: 100, step: 1 });
			assert.equal(result.value.solution, null);
			assert.deepEqual(result.value.options, []);
			assert.equal(result.value.description, null);
		}
	});

	it('needs the right number of options', () => {
		assert.equal(
			validateQuestion({ type: 'single', question_text: 'x', options: options('A') }).ok,
			false
		);
		assert.equal(
			validateQuestion({ type: 'single', question_text: 'x', options: options('A', 'B') }).ok,
			true
		);
		assert.equal(
			validateQuestion({ type: 'text', question_text: 'x', options: options('A', 'B') }).ok,
			false
		);
	});

	it('only allows correct options for single and multiple choice', () => {
		const ranking = validateQuestion({
			type: 'ranking',
			question_text: 'x',
			options: [{ label: 'A', is_correct: true }, { label: 'B' }]
		});
		assert.equal(ranking.ok, false);

		const multiple = validateQuestion({
			type: 'multiple',
			question_text: 'x',
			options: [
				{ label: 'A', is_correct: true },
				{ label: 'B', is_correct: true }
			]
		});
		assert.equal(multiple.ok, true);
	});

	it('allows only one correct option for single choice', () => {
		const result = validateQuestion({
			type: 'single',
			question_text: 'x',
			options: [
				{ label: 'A', is_correct: true },
				{ label: 'B', is_correct: true }
			]
		});
		assert.equal(result.ok, false);
	});

	it('compares multiple choice limits with the option count', () => {
		const result = validateQuestion({
			type: 'multiple',
			question_text: 'x',
			config: { min: 1, max: 5 },
			options: options('A', 'B', 'C')
		});
		assert.equal(result.ok, false);
		if (!result.ok) assert.equal(result.issues[0].path, 'question.config.max');
	});

	it('rejects a solution for types without one and checks it against the config', () => {
		assert.equal(
			validateQuestion({ type: 'text', question_text: 'x', solution: { min: 1, max: 2 } }).ok,
			false
		);
		assert.equal(
			validateQuestion({
				type: 'slider',
				question_text: 'x',
				config: { min: 0, max: 10 },
				solution: { min: 4, max: 20 }
			}).ok,
			false
		);
		assert.equal(
			validateQuestion({
				type: 'slider',
				question_text: 'x',
				config: { min: 0, max: 10 },
				solution: { min: 4, max: 6 }
			}).ok,
			true
		);
	});

	it('rejects unknown types and empty texts', () => {
		assert.equal(validateQuestion({ type: 'bogus', question_text: 'x' }).ok, false);
		assert.equal(validateQuestion({ type: 'text', question_text: '   ' }).ok, false);
	});
});

describe('validatePoll', () => {
	const poll = {
		title: ' Demo ',
		description: '',
		questions: [
			{ type: 'single', question_text: 'Editor?', options: options('VS Code', 'Vim') },
			{ type: 'slider', question_text: 'Hard?', config: { max: 10 } }
		]
	};

	it('normalizes a valid poll', () => {
		const result = validatePoll(poll);
		assert.equal(result.ok, true);
		if (result.ok) {
			assert.equal(result.value.title, 'Demo');
			assert.equal(result.value.description, null);
			assert.deepEqual(result.value.questions[1].config, { min: 0, max: 10, step: 1 });
			assert.equal(result.value.questions[0].options[0].is_correct, false);
		}
	});

	it('accepts a poll without questions', () => {
		assert.equal(validatePoll({ title: 'Empty' }).ok, true);
	});

	it('reports all problems with paths', () => {
		const result = validatePoll({
			title: '',
			questions: [
				{ type: 'single', question_text: 'x', options: options('A') },
				{ type: 'slider', question_text: 'y', config: { min: 5, max: 1 } }
			]
		});
		assert.equal(result.ok, false);
		if (!result.ok) {
			const paths = result.issues.map((issue) => issue.path);
			assert.ok(paths.includes('title'));
		}

		const nested = validatePoll({
			title: 'ok',
			questions: [
				{ type: 'single', question_text: 'x', options: options('A', 'B') },
				{ type: 'slider', question_text: 'y', config: { min: 5, max: 1 } },
				{ type: 'single', question_text: 'z', options: options('A') }
			]
		});
		assert.equal(nested.ok, false);
		if (!nested.ok) {
			const paths = nested.issues.map((issue) => issue.path);
			assert.ok(paths.includes('questions.1.config.max'), paths.join());
			assert.ok(paths.includes('questions.2.options'), paths.join());
		}
	});

	it('rejects unknown config keys inside a poll', () => {
		const result = validatePoll({
			title: 'x',
			questions: [{ type: 'text', question_text: 'x', config: { multiline: true, foo: 1 } }]
		});
		assert.equal(result.ok, false);
	});

	it('rejects non-objects', () => {
		assert.equal(validatePoll(null).ok, false);
		assert.equal(validatePoll('poll').ok, false);
	});
});

describe('validateQuestions', () => {
	it('validates a list', () => {
		assert.equal(validateQuestions([{ type: 'text', question_text: 'x' }]).ok, true);
		assert.equal(validateQuestions([{ type: 'text', question_text: '' }]).ok, false);
		assert.equal(validateQuestions('nope').ok, false);
	});
});

describe('QUESTION_TYPE_INFO', () => {
	it('describes every type', () => {
		for (const type of QUESTION_TYPES) assert.ok(QUESTION_TYPE_INFO[type].label, type);
	});
});
