import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Draft } from './editor-draft.ts';
import {
	clearStoredDraft,
	draftKey,
	readStoredDraft,
	writeStoredDraft,
	type DraftStorage
} from './editor-storage.ts';

/** A storage in memory. */
function memoryStorage(): DraftStorage & { data: Map<string, string> } {
	const data = new Map<string, string>();
	return {
		data,
		getItem: (key) => data.get(key) ?? null,
		setItem: (key, value) => void data.set(key, value),
		removeItem: (key) => void data.delete(key)
	};
}

const draft: Draft = { title: 'Test', description: '', questions: [] };

test('a written draft can be read again', () => {
	const storage = memoryStorage();
	writeStoredDraft(storage, 7, draft, '2026-12-20T10:00:00.000Z', new Date('2026-12-20T10:05:00Z'));

	const stored = readStoredDraft(storage, 7);
	assert.deepEqual(stored?.draft, draft);
	assert.equal(stored?.base, '2026-12-20T10:00:00.000Z');
	assert.equal(stored?.stored_at, '2026-12-20T10:05:00.000Z');
});

test('drafts of different polls do not mix', () => {
	const storage = memoryStorage();
	writeStoredDraft(storage, 1, draft, 'a');
	assert.equal(readStoredDraft(storage, 2), null);
	assert.ok(storage.data.has(draftKey(1)));
});

test('a cleared draft is gone', () => {
	const storage = memoryStorage();
	writeStoredDraft(storage, 1, draft, 'a');
	clearStoredDraft(storage, 1);
	assert.equal(readStoredDraft(storage, 1), null);
});

test('broken data counts as no draft', () => {
	const storage = memoryStorage();
	storage.setItem(draftKey(1), 'not json');
	assert.equal(readStoredDraft(storage, 1), null);

	storage.setItem(draftKey(1), JSON.stringify({ draft: { title: 5 }, base: 'a' }));
	assert.equal(readStoredDraft(storage, 1), null);
});

test('a storage that throws does not break the editor', () => {
	const broken: DraftStorage = {
		getItem: () => {
			throw new Error('blocked');
		},
		setItem: () => {
			throw new Error('full');
		},
		removeItem: () => {
			throw new Error('blocked');
		}
	};
	assert.equal(readStoredDraft(broken, 1), null);
	writeStoredDraft(broken, 1, draft, 'a');
	clearStoredDraft(broken, 1);
});
