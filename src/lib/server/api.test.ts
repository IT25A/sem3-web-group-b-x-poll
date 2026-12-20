import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { json } from '@sveltejs/kit';
import { ValidationError } from '#lib/question-types.ts';
import {
	PollConflictError,
	PollLockedError,
	PollNotFoundError
} from '#lib/server/db/queries/polls.ts';
import { fakeDb } from '../../test/fake-db.ts';
import { bodyOf, fakeEvent } from '../../test/event.ts';
import {
	ApiError,
	api,
	apiAdmin,
	apiUser,
	idParam,
	intParam,
	readJson,
	requirePollRole
} from './api.ts';

/** Status and body of a handler that throws `error`. */
async function answerTo(error: unknown) {
	const response = await api(() => {
		throw error;
	})(fakeEvent());
	return { status: response.status, body: await bodyOf(response) };
}

describe('api()', () => {
	test('passes a normal response through', async () => {
		const response = await api(() => json({ hello: 'world' }))(fakeEvent());
		assert.equal(response.status, 200);
		assert.deepEqual(await bodyOf(response), { hello: 'world' });
	});

	test('turns an ApiError into a JSON error', async () => {
		assert.deepEqual(await answerTo(new ApiError(418, 'teapot', 'No coffee')), {
			status: 418,
			body: { error: { code: 'teapot', message: 'No coffee' } }
		});
	});

	test('a ValidationError is a 422 with the issues', async () => {
		const issues = [{ path: 'title', message: 'Required' }];
		assert.deepEqual(await answerTo(new ValidationError(issues)), {
			status: 422,
			body: { error: { code: 'validation', message: 'The data is invalid', issues } }
		});
	});

	test('maps the errors of the poll queries', async () => {
		assert.equal((await answerTo(new PollNotFoundError(1))).status, 404);
		const conflict = await answerTo(new PollConflictError(1));
		assert.equal(conflict.status, 409);
		assert.equal(conflict.body.error.code, 'conflict');
		const locked = await answerTo(new PollLockedError(1));
		assert.equal(locked.status, 409);
		assert.equal(locked.body.error.code, 'locked');
	});

	test('unknown errors are thrown again (SvelteKit answers 500)', async () => {
		await assert.rejects(answerTo(new Error('boom')), /boom/);
	});
});

describe('apiUser() and apiAdmin()', () => {
	test('logged out is a 401', () => {
		assert.throws(() => apiUser(fakeEvent()), { status: 401, code: 'unauthorized' });
		assert.throws(() => apiAdmin(fakeEvent()), { status: 401 });
	});

	test('returns the user with the database id', () => {
		const user = apiUser(fakeEvent({ userId: 7 }));
		assert.equal(user.id, 7);
		assert.equal(user.sub, 'sub-7');
	});

	test('a user without a database row is a 500', () => {
		const event = fakeEvent({ userId: 7 });
		event.locals.userId = null;
		assert.throws(() => apiUser(event), { status: 500 });
	});

	test('only admins pass apiAdmin', () => {
		assert.throws(() => apiAdmin(fakeEvent({ userId: 1 })), { status: 403, code: 'forbidden' });
		assert.equal(apiAdmin(fakeEvent({ userId: 1, isAdmin: true })).id, 1);
	});
});

describe('parameters', () => {
	test('idParam accepts positive integers only', () => {
		assert.equal(idParam(fakeEvent({ params: { id: '12' } })), 12);
		assert.equal(idParam(fakeEvent({ params: { pollId: '3' } }), 'pollId'), 3);
		for (const id of ['0', '-1', '1.5', 'abc', '']) {
			assert.throws(() => idParam(fakeEvent({ params: { id } })), { status: 404 });
		}
		assert.throws(() => idParam(fakeEvent()), { status: 404 });
	});

	test('intParam is optional, but must be valid when given', () => {
		const url = new URL('http://localhost/api?page=2&empty=&bad=x&zero=0');
		assert.equal(intParam(url, 'page'), 2);
		assert.equal(intParam(url, 'missing'), undefined);
		assert.equal(intParam(url, 'empty'), undefined);
		assert.throws(() => intParam(url, 'bad'), { status: 400, message: /bad must be/ });
		assert.throws(() => intParam(url, 'zero'), { status: 400 });
	});
});

describe('readJson()', () => {
	test('returns the JSON object', async () => {
		assert.deepEqual(await readJson(fakeEvent({ body: { a: 1 } })), { a: 1 });
	});

	test('an empty body is only fine when optional', async () => {
		assert.deepEqual(await readJson(fakeEvent({ method: 'POST' }), { optional: true }), {});
		await assert.rejects(readJson(fakeEvent({ method: 'POST' })), { status: 400 });
	});

	test('rejects invalid JSON and everything that is not an object', async () => {
		await assert.rejects(readJson(fakeEvent({ body: '{nope' })), {
			status: 400,
			message: 'The body must be JSON'
		});
		for (const body of ['[1,2]', 'null', '42', '"text"']) {
			await assert.rejects(readJson(fakeEvent({ body })), {
				status: 400,
				message: 'The body must be a JSON object'
			});
		}
	});
});

describe('requirePollRole()', () => {
	beforeEach(() => fakeDb.reset());

	test('no role hides the poll (404)', async () => {
		fakeDb.reset(() => []);
		await assert.rejects(requirePollRole(1, 2), { status: 404 });
		assert.deepEqual(fakeDb.statements()[0].params, [1, 2]);
	});

	test('a role outside the allowed ones is a 403', async () => {
		fakeDb.reset(() => [{ role: 'viewer' }]);
		await assert.rejects(requirePollRole(1, 2, ['owner', 'editor']), { status: 403 });
	});

	test('returns an allowed role', async () => {
		fakeDb.reset(() => [{ role: 'owner' }]);
		assert.equal(await requirePollRole(1, 2), 'owner');
	});
});
