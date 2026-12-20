// Run with: node --test src/lib/editor-draft.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { QUESTION_TYPES, QUESTION_TYPE_INFO, validatePoll } from './question-types.ts';
import {
	changeType,
	cleanConfig,
	copyQuestion,
	defaultSolution,
	issuesOfPoll,
	issuesOfQuestion,
	losesDataOnChange,
	moveItem,
	newQuestion,
	snapshot,
	toDraft,
	toInput,
	validateDraft
} from './editor-draft.ts';

const stored = {
	title: 'Poll',
	description: null,
	questions: [
		{
			id: 10,
			poll_id: 1,
			position: 1,
			type: 'single',
			question_text: 'Pick',
			description: null,
			config: {},
			solution: null,
			options: [
				{ id: 100, question_id: 10, position: 1, label: 'A', is_correct: true },
				{ id: 101, question_id: 10, position: 2, label: 'B', is_correct: false }
			]
		},
		{
			id: 11,
			poll_id: 1,
			position: 2,
			type: 'slider',
			question_text: 'How much',
			description: 'Hint',
			config: { min: 0, max: 10, step: 1 },
			solution: { min: 2, max: 4 },
			options: []
		}
	]
} as any;

describe('toDraft / toInput', () => {
	it('copies a stored poll and turns null into empty text', () => {
		const draft = toDraft(stored);
		assert.equal(draft.description, '');
		assert.equal(draft.questions[0].description, '');
		assert.equal(draft.questions[1].description, 'Hint');
		assert.equal(draft.questions[0].options[0].id, 100);
		draft.questions[1].config.max = 99;
		assert.equal(stored.questions[1].config.max, 10, 'the original is untouched');
	});

	it('gives input that validates and keeps ids, config and solution', () => {
		const input = toInput(toDraft(stored));
		assert.equal(input.questions?.[0].id, 10);
		assert.deepEqual(input.questions?.[1].config, { min: 0, max: 10, step: 1 });
		assert.deepEqual(input.questions?.[1].solution, { min: 2, max: 4 });
		assert.equal(validatePoll(input).ok, true);
	});

	it('drops solutions of types without a range', () => {
		const draft = toDraft(stored);
		draft.questions[0].solution = { min: 1, max: 2 };
		assert.equal(toInput(draft).questions?.[0].solution, null);
	});

	it('snapshot changes with every edit', () => {
		const draft = toDraft(stored);
		const before = snapshot(draft);
		assert.equal(snapshot(toDraft(stored)), before);
		draft.questions[0].options[1].label = 'B!';
		assert.notEqual(snapshot(draft), before);
	});
});

describe('cleanConfig', () => {
	it('turns empty nullable settings into null and leaves out other empty ones', () => {
		assert.deepEqual(cleanConfig('multiple', { min: 2, max: '' }), { min: 2, max: null });
		assert.deepEqual(cleanConfig('multiple', { min: undefined, max: undefined }), { max: null });
		assert.deepEqual(cleanConfig('number', { min: '', max: 5, decimals: 2, unit: '' }), {
			min: null,
			max: 5,
			decimals: 2,
			unit: null
		});
		assert.deepEqual(cleanConfig('date', { min: '', max: '2027-01-01' }), {
			min: null,
			max: '2027-01-01'
		});
	});

	it('drops keys the type does not know', () => {
		assert.deepEqual(cleanConfig('rating', { max: 5, bogus: 1 }), { max: 5 });
	});
});

describe('newQuestion', () => {
	it('has the defaults and enough empty options for every type', () => {
		for (const type of QUESTION_TYPES) {
			const question = newQuestion(type);
			assert.equal(question.options.length, QUESTION_TYPE_INFO[type].options.min, type);
			assert.equal(question.solution, null);
		}
		assert.deepEqual(newQuestion('rating').config, { max: 5 });
	});

	it('is valid once texts are filled in', () => {
		for (const type of QUESTION_TYPES) {
			const question = newQuestion(type);
			question.question_text = 'Q';
			question.options.forEach((option, i) => (option.label = `O${i}`));
			const draft = { title: 'T', description: '', questions: [question] };
			assert.deepEqual(validateDraft(draft), [], type);
		}
	});
});

describe('changeType', () => {
	it('keeps the option texts between types with options and resets the settings', () => {
		const question = newQuestion('multiple');
		question.options = ['A', 'B', 'C'].map((label, i) => ({
			key: `x${i}`,
			label,
			is_correct: i < 2
		}));
		question.config.min = 2;
		const ranking = changeType(question, 'ranking');
		assert.deepEqual(
			ranking.options.map((o) => o.label),
			['A', 'B', 'C']
		);
		assert.ok(ranking.options.every((o) => !o.is_correct));
		assert.deepEqual(ranking.config, {});
	});

	it('keeps only the first correct option for single choice', () => {
		const question = newQuestion('multiple');
		question.options = ['A', 'B'].map((label, i) => ({ key: `y${i}`, label, is_correct: true }));
		assert.deepEqual(
			changeType(question, 'single').options.map((o) => o.is_correct),
			[true, false]
		);
	});

	it('removes options for types without and fills up for types that need some', () => {
		const single = newQuestion('single');
		assert.equal(changeType(single, 'slider').options.length, 0);
		assert.equal(changeType(newQuestion('slider'), 'points').options.length, 1);
		assert.equal(changeType(single, 'info').type, 'info');
	});

	it('keeps text, description and key', () => {
		const question = newQuestion('text');
		question.question_text = 'Q';
		question.description = 'D';
		const changed = changeType(question, 'number');
		assert.deepEqual(
			[changed.key, changed.question_text, changed.description],
			[question.key, 'Q', 'D']
		);
	});
});

describe('losesDataOnChange', () => {
	it('is false for a fresh question and between similar types', () => {
		assert.equal(losesDataOnChange(newQuestion('single'), 'multiple'), false);
		const question = newQuestion('single');
		question.options[0].label = 'A';
		assert.equal(losesDataOnChange(question, 'ranking'), false);
	});

	it('is true for changed settings, a solution, lost correct options or lost option texts', () => {
		const slider = newQuestion('slider');
		slider.config.max = 50;
		assert.equal(losesDataOnChange(slider, 'rating'), true);

		const withSolution = newQuestion('number');
		withSolution.solution = { min: 1, max: 2 };
		assert.equal(losesDataOnChange(withSolution, 'text'), true);

		const correct = newQuestion('single');
		correct.options[0].is_correct = true;
		assert.equal(losesDataOnChange(correct, 'ranking'), true);

		const texts = newQuestion('single');
		texts.options[0].label = 'A';
		assert.equal(losesDataOnChange(texts, 'text'), true);
	});
});

describe('validation helpers', () => {
	it('finds problems and sorts them by question', () => {
		const draft = toDraft(stored);
		draft.title = '  ';
		draft.questions[0].options.pop();
		draft.questions[1].config.max = -5;
		const issues = validateDraft(draft);
		assert.ok(issuesOfPoll(issues).some((issue) => issue.path === 'title'));
		assert.ok(issuesOfQuestion(issues, 0).some((issue) => issue.path === 'options'));
		assert.ok(issuesOfQuestion(issues, 1).some((issue) => issue.path.startsWith('config')));
		assert.equal(issuesOfQuestion(issues, 2).length, 0);
	});
});

describe('copyQuestion, defaultSolution, moveItem', () => {
	it('copies without ids and with new keys', () => {
		const original = toDraft(stored).questions[0];
		const copy = copyQuestion(original);
		assert.equal(copy.id, undefined);
		assert.notEqual(copy.key, original.key);
		assert.equal(copy.options[0].id, undefined);
		assert.deepEqual(
			copy.options.map((o) => o.label),
			['A', 'B']
		);
	});

	it('gives a starting range per type', () => {
		assert.deepEqual(defaultSolution('slider', { min: 5, max: 9 }), { min: 5, max: 9 });
		assert.deepEqual(defaultSolution('time', {}), { from: '09:00', to: '09:00' });
		assert.deepEqual(defaultSolution('date', { min: null }), { from: '', to: '' });
		assert.equal(defaultSolution('single', {}), null);
	});

	it('moves items and ignores impossible moves', () => {
		const items = ['a', 'b', 'c'];
		moveItem(items, 0, 2);
		assert.deepEqual(items, ['b', 'c', 'a']);
		moveItem(items, 0, -1);
		moveItem(items, 2, 3);
		assert.deepEqual(items, ['b', 'c', 'a']);
	});
});
