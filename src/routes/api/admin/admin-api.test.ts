/** The admin endpoints, called like SvelteKit would call them (the database is faked). */
import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { fakeDb } from '../../../test/fake-db.ts';
import { bodyOf, fakeEvent, type FakeEventOptions } from '../../../test/event.ts';
import { GET as listPolls } from './polls/+server.ts';
import { DELETE as deletePoll } from './polls/[id]/+server.ts';
import { GET as listUsers } from './users/+server.ts';
import { DELETE as deleteUser } from './users/[id]/+server.ts';

const ADMIN = { userId: 1, isAdmin: true };

type Handler = (event: never) => Promise<Response> | Response;
const call = (handler: Handler, options: FakeEventOptions) =>
	handler(fakeEvent(options) as never) as Promise<Response>;

beforeEach(() => fakeDb.reset());

describe('access', () => {
	for (const [name, handler, method] of [
		['GET /api/admin/users', listUsers, 'GET'],
		['DELETE /api/admin/users/[id]', deleteUser, 'DELETE'],
		['GET /api/admin/polls', listPolls, 'GET'],
		['DELETE /api/admin/polls/[id]', deletePoll, 'DELETE']
	] as const) {
		test(`${name}: 401 logged out, 403 for normal users`, async () => {
			const params = { id: '2' };
			assert.equal((await call(handler, { method, params })).status, 401);
			assert.equal((await call(handler, { method, params, userId: 3 })).status, 403);
			assert.equal(fakeDb.queries.length, 0);
		});
	}
});

describe('GET /api/admin/users', () => {
	test('answers with a page and passes the query on', async () => {
		fakeDb.reset(() => [{ id: 3, name: 'Ada', total: 1 }]);
		const response = await call(listUsers, { ...ADMIN, url: '/api/admin/users?q=ad&limit=5' });
		assert.equal(response.status, 200);
		assert.deepEqual(await bodyOf(response), {
			items: [{ id: 3, name: 'Ada' }],
			page: 1,
			limit: 5,
			total: 1
		});
		assert.deepEqual(fakeDb.queries[0].params, ['%ad%', 5, 0]);
	});

	test('a bad page is a 400', async () => {
		const response = await call(listUsers, { ...ADMIN, url: '/api/admin/users?page=x' });
		assert.equal(response.status, 400);
		assert.equal((await bodyOf(response)).error.code, 'bad_request');
	});
});

describe('GET /api/admin/polls', () => {
	test('filters by status', async () => {
		const response = await call(listPolls, { ...ADMIN, url: '/api/admin/polls?status=active' });
		assert.equal(response.status, 200);
		assert.equal(fakeDb.queries[0].params[1], 'active');
	});

	test('an unknown status is a 400', async () => {
		const response = await call(listPolls, { ...ADMIN, url: '/api/admin/polls?status=old' });
		assert.equal(response.status, 400);
		assert.match((await bodyOf(response)).error.message, /all, active, archived/);
	});
});

describe('DELETE /api/admin/polls/[id]', () => {
	test('204 when deleted', async () => {
		fakeDb.reset((sql) => (sql.startsWith('SELECT') ? [{ id: 2 }] : []));
		const response = await call(deletePoll, { ...ADMIN, method: 'DELETE', params: { id: '2' } });
		assert.equal(response.status, 204);
	});

	test('404 for an unknown or invalid id', async () => {
		for (const id of ['2', 'abc']) {
			const response = await call(deletePoll, { ...ADMIN, method: 'DELETE', params: { id } });
			assert.equal(response.status, 404);
		}
	});
});

describe('DELETE /api/admin/users/[id]', () => {
	test('admins cannot delete themselves', async () => {
		const response = await call(deleteUser, { ...ADMIN, method: 'DELETE', params: { id: '1' } });
		assert.equal(response.status, 409);
		assert.equal(fakeDb.queries.length, 0);
	});

	test('404 for an unknown user', async () => {
		const response = await call(deleteUser, { ...ADMIN, method: 'DELETE', params: { id: '9' } });
		assert.equal(response.status, 404);
	});

	test('204 when deleted', async () => {
		fakeDb.reset((sql) => (sql.startsWith('SELECT sub') ? [{ sub: 'oidc|9' }] : []));
		const response = await call(deleteUser, { ...ADMIN, method: 'DELETE', params: { id: '9' } });
		assert.equal(response.status, 204);
		assert.ok(fakeDb.statements().some((q) => q.sql === 'DELETE FROM users WHERE id = $1'));
	});
});
