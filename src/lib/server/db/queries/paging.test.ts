import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE, escapeLike, paging } from './paging.ts';

test('defaults to the first page', () => {
	assert.deepEqual(paging({}), { limit: DEFAULT_PAGE_SIZE, page: 1, offset: 0 });
});

test('calculates the offset', () => {
	assert.deepEqual(paging({ page: 3, limit: 10 }), { limit: 10, page: 3, offset: 20 });
});

test('limits page and page size', () => {
	assert.deepEqual(paging({ page: 0, limit: 0 }), { limit: 1, page: 1, offset: 0 });
	assert.deepEqual(paging({ page: -5, limit: 1000 }), {
		limit: MAX_PAGE_SIZE,
		page: 1,
		offset: 0
	});
	assert.deepEqual(paging({ page: 2.7, limit: 5.9 }), { limit: 5, page: 2, offset: 5 });
});

test('escapes the LIKE wildcards', () => {
	assert.equal(escapeLike('100%_done\\'), '100\\%\\_done\\\\');
	assert.equal(escapeLike('plain text'), 'plain text');
});
