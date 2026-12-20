import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { fakeDb } from '../../../../test/fake-db.ts';
import {
	deletePollAsAdmin,
	deleteUserAsAdmin,
	listPollsForAdmin,
	listUsersForAdmin
} from './admin.ts';

beforeEach(() => fakeDb.reset());

const user = (id: number, total: number) => ({ id, name: `User ${id}`, total });

describe('listUsersForAdmin()', () => {
	test('returns a page and takes the total from the rows', async () => {
		fakeDb.reset(() => [user(2, 5), user(1, 5)]);
		const page = await listUsersForAdmin({ q: 'us', page: 1, limit: 2 });
		assert.deepEqual(page, {
			items: [
				{ id: 2, name: 'User 2' },
				{ id: 1, name: 'User 1' }
			],
			page: 1,
			limit: 2,
			total: 5
		});
		assert.equal(fakeDb.queries.length, 1); // no extra count query
		assert.deepEqual(fakeDb.queries[0].params, ['%us%', 2, 0]);
	});

	test('escapes the search and trims it', async () => {
		await listUsersForAdmin({ q: '  50%_off ' });
		assert.equal(fakeDb.queries[0].params[0], '%50\\%\\_off%');
	});

	test('counts separately behind the last page', async () => {
		fakeDb.reset((sql) => (sql.includes('LIMIT') ? [] : [{ total: 3 }]));
		const page = await listUsersForAdmin({ page: 9 });
		assert.equal(page.total, 3);
		assert.deepEqual(page.items, []);
		assert.equal(fakeDb.queries.length, 2);
		assert.match(fakeDb.queries[1].sql, /count\(\*\)::int AS total FROM users/);
	});
});

describe('listPollsForAdmin()', () => {
	test('passes the status filter and paging', async () => {
		fakeDb.reset(() => [{ id: 4, title: 'Quiz', total: 1 }]);
		const page = await listPollsForAdmin({ status: 'archived', page: 2, limit: 10 });
		assert.deepEqual(page.items, [{ id: 4, title: 'Quiz' }]);
		assert.deepEqual(fakeDb.queries[0].params, ['%%', 'archived', 10, 10]);
	});

	test('the status defaults to all and an empty result counts 0', async () => {
		const page = await listPollsForAdmin();
		assert.equal(fakeDb.queries[0].params[1], 'all');
		assert.equal(page.total, 0);
	});
});

describe('deletePollAsAdmin()', () => {
	test('null if the poll does not exist, nothing is deleted', async () => {
		assert.equal(await deletePollAsAdmin(1), null);
		assert.equal(fakeDb.statements().length, 1);
		assert.deepEqual(
			fakeDb.queries.map((q) => q.sql).filter((sql) => !sql.includes(' ')),
			['BEGIN', 'COMMIT']
		);
	});

	test('deletes the sessions and the poll in one transaction', async () => {
		fakeDb.reset((sql) => {
			if (sql.startsWith('SELECT id FROM polls')) return [{ id: 1 }];
			if (sql.startsWith('DELETE FROM poll_sessions')) return [{ id: 10 }, { id: 11 }];
			return [];
		});
		assert.deepEqual(await deletePollAsAdmin(1), [10, 11]);
		const sqls = fakeDb.queries.map((q) => q.sql);
		assert.equal(sqls[0], 'BEGIN');
		assert.equal(sqls.at(-1), 'COMMIT');
		assert.ok(sqls.some((sql) => sql.startsWith('DELETE FROM polls WHERE id = $1')));
	});

	test('rolls back when a statement fails', async () => {
		fakeDb.reset((sql) => {
			if (sql.startsWith('SELECT')) return [{ id: 1 }];
			throw new Error('database down');
		});
		await assert.rejects(deletePollAsAdmin(1), /database down/);
		assert.equal(fakeDb.queries.at(-1)!.sql, 'ROLLBACK');
	});
});

describe('deleteUserAsAdmin()', () => {
	test('null for an unknown user', async () => {
		assert.equal(await deleteUserAsAdmin(5), null);
	});

	test('deletes owned polls, hands over other sessions, deletes the user', async () => {
		fakeDb.reset((sql) => {
			if (sql.startsWith('SELECT sub')) return [{ sub: 'oidc|5' }];
			if (sql.startsWith('SELECT id FROM polls')) return [{ id: 1 }, { id: 2 }];
			if (sql.startsWith('DELETE FROM poll_sessions')) return [{ id: 20 }];
			return [];
		});
		assert.deepEqual(await deleteUserAsAdmin(5), {
			sub: 'oidc|5',
			pollIds: [1, 2],
			sessionIds: [20]
		});
		const statements = fakeDb.statements();
		const sessions = statements.find((q) => q.sql.startsWith('DELETE FROM poll_sessions'))!;
		assert.deepEqual(sessions.params, [[1, 2]]);
		assert.ok(statements.some((q) => q.sql.startsWith('UPDATE poll_sessions')));
		assert.equal(statements.at(-1)!.sql, 'DELETE FROM users WHERE id = $1');
	});
});
