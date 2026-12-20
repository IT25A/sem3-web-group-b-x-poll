import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import type { QuestionWithOptions } from '#lib/server/db/types.ts';
import { fakeDb } from '../../../test/fake-db.ts';
import { eventStream } from './hub.ts';
import {
	castVote,
	currentQuestion,
	dropLives,
	endLive,
	getCurrentResults,
	getLive,
	getProgress,
	getQuestionList,
	getSolution,
	getTotalVotes,
	getView,
	goToQuestion,
	hasSolution,
	isRevealed,
	isShowingResults,
	resetSession,
	setView,
	voterKey,
	type Live
} from './state.ts';

/** A poll with a single choice question (option 2 is correct), an info slide and a slider. */
function questions(): QuestionWithOptions[] {
	return [
		{
			id: 1,
			poll_id: 1,
			position: 0,
			type: 'single',
			question_text: 'Best colour?',
			description: null,
			config: {},
			solution: null,
			options: [
				{ id: 1, question_id: 1, position: 0, label: 'Red', is_correct: false },
				{ id: 2, question_id: 1, position: 1, label: 'Lime', is_correct: true }
			]
		},
		{
			id: 2,
			poll_id: 1,
			position: 1,
			type: 'info',
			question_text: 'Break',
			description: null,
			config: {},
			solution: null,
			options: []
		},
		{
			id: 3,
			poll_id: 1,
			position: 2,
			type: 'slider',
			question_text: 'How many?',
			description: null,
			config: { min: 0, max: 10, step: 1 },
			solution: null,
			options: []
		}
	] as unknown as QuestionWithOptions[];
}

function makeLive(overrides: Partial<Live> = {}): Live {
	const solved = questions();
	return {
		sessionId: 100,
		pollId: 1,
		pollTitle: 'Quiz',
		expiresAt: Date.now() + 60_000,
		questions: solved.map(({ solution: _s, ...q }) => ({
			...q,
			options: q.options.map(({ is_correct: _c, ...o }) => o)
		})) as Live['questions'],
		solved,
		index: 0,
		views: new Map(),
		...overrides
	};
}

/** Collects the events that the open pages of the session receive. */
async function listen(sessionId: number) {
	const reader = eventStream(sessionId).body!.getReader();
	await reader.read(); // retry line
	const decoder = new TextDecoder();
	return {
		async next() {
			return decoder.decode((await reader.read()).value).split('\n')[0];
		},
		close: () => reader.cancel()
	};
}

beforeEach(() => fakeDb.reset());

describe('what the pages show', () => {
	test('progress, list and current question', () => {
		const live = makeLive({ index: 2 });
		assert.deepEqual(getProgress(live), { index: 2, total: 3 });
		assert.equal(currentQuestion(live).id, 3);
		assert.deepEqual(getQuestionList(live)[0], { id: 1, type: 'single', text: 'Best colour?' });
	});

	test('participants never get the correct options', () => {
		const live = makeLive();
		assert.ok(!('is_correct' in currentQuestion(live).options[0]));
		assert.ok(!('solution' in currentQuestion(live)));
	});

	test('a question starts in the question view', () => {
		const live = makeLive();
		assert.equal(getView(live), 'question');
		assert.equal(isShowingResults(live), false);
		assert.equal(isRevealed(live), false);
		assert.equal(getSolution(live), null);
	});

	test('the solution is only given after it was revealed', () => {
		const live = makeLive();
		assert.equal(hasSolution(live), true);
		setView(live, 'results');
		assert.equal(isShowingResults(live), true);
		assert.equal(getSolution(live), null);

		setView(live, 'solution');
		assert.equal(isRevealed(live), true);
		assert.deepEqual(getSolution(live), { optionIds: [2], range: null });
	});

	test('a range solution counts as a solution', () => {
		const live = makeLive({ index: 2 });
		assert.equal(hasSolution(live), false);
		live.solved[2].solution = { min: 3, max: 4 } as never;
		assert.equal(hasSolution(live), true);
		setView(live, 'solution');
		assert.deepEqual(getSolution(live), { optionIds: [], range: { min: 3, max: 4 } });
	});
});

describe('moderator actions', () => {
	test('goToQuestion stays inside the poll and informs the pages', async () => {
		const live = makeLive();
		const page = await listen(live.sessionId);
		goToQuestion(live, 99);
		assert.equal(live.index, 2);
		assert.equal(await page.next(), 'event: question');
		goToQuestion(live, -1);
		assert.equal(live.index, 0);
		await page.close();
	});

	test('info slides and questions without solution keep their view', () => {
		const live = makeLive({ index: 1 });
		setView(live, 'results');
		assert.equal(getView(live), 'question');

		goToQuestion(live, 2);
		setView(live, 'solution'); // the slider has no solution
		assert.equal(getView(live), 'question');
	});

	test('reset deletes the answers and starts again', async () => {
		const live = makeLive({ index: 2 });
		live.views.set(3, 'results');
		await resetSession(live);
		assert.equal(live.index, 0);
		assert.equal(live.views.size, 0);
		assert.match(fakeDb.statements()[0].sql, /DELETE FROM answers WHERE session_id = \$1/);
		assert.deepEqual(fakeDb.statements()[0].params, [100]);
	});

	test('ending marks the session as over', async () => {
		const live = makeLive();
		await endLive(live);
		assert.ok(live.expiresAt <= Date.now());
		assert.match(fakeDb.statements()[0].sql, /UPDATE poll_sessions SET expires_at = now\(\)/);
	});

	test('dropped sessions tell their pages to reload', async () => {
		const page = await listen(555);
		dropLives([555]);
		assert.equal(await page.next(), 'event: question');
		await page.close();
	});
});

describe('voting', () => {
	test('the voter key is anonymous and differs per session', () => {
		const key = voterKey('cookie-id', 1);
		assert.match(key, /^[0-9a-f]{64}$/);
		assert.equal(key, voterKey('cookie-id', 1));
		assert.notEqual(key, voterKey('cookie-id', 2));
		assert.ok(!key.includes('cookie-id'));
	});

	test('no votes after the end, for another question or after the solution', async () => {
		assert.deepEqual(await castVote(makeLive({ expiresAt: Date.now() - 1 }), 'v', 1, {}), {
			status: 'ended'
		});
		assert.deepEqual(await castVote(makeLive(), 'v', 3, {}), { status: 'stale-question' });

		const revealed = makeLive();
		setView(revealed, 'solution');
		assert.deepEqual(await castVote(revealed, 'v', 1, {}), { status: 'closed' });
		assert.equal(fakeDb.queries.length, 0); // the database was not asked
	});

	test('a question that is not in the session is invalid', async () => {
		const result = await castVote(makeLive(), 'v', 1, { optionId: 2 });
		assert.equal(result.status, 'invalid');
	});

	test('counts and results are read for the current question', async () => {
		fakeDb.reset(() => [{ count: 4 }]);
		const live = makeLive();
		await getTotalVotes(live).catch(() => {});
		await getCurrentResults(live).catch(() => {});
		assert.ok(fakeDb.statements().every((q) => q.params.includes(100)));
	});
});

describe('getLive()', () => {
	test('loads the poll once and keeps it', async () => {
		const solved = questions();
		// one query per call: the poll with its questions as JSON
		fakeDb.reset(() => [{ id: 1, title: 'Quiz', questions: solved }]);
		const session = {
			id: 200,
			poll_id: 1,
			poll_title: 'Quiz',
			created_by: 1,
			join_code: 'ABC123',
			created_at: new Date(),
			expires_at: new Date(Date.now() + 60_000)
		};
		const [first, second] = await Promise.all([getLive(session), getLive(session)]);
		assert.equal(first, second);
		const queries = fakeDb.queries.length;
		assert.equal(await getLive(session), first);
		assert.equal(fakeDb.queries.length, queries); // cached
		assert.equal(queries, 2); // public questions and the ones with solutions
		assert.equal(first.sessionId, 200);
		assert.equal(first.index, 0);
		assert.equal(first.questions.length, 3);
		dropLives([200]);
	});
});
