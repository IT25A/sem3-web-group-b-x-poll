/**
 * Keeps an unsaved editor draft in the browser (LocalStorage), so a closed tab or a crash
 * does not lose work. Pure functions on a `Storage`-like object, so they can be tested.
 */
import type { Draft } from './editor-draft.ts';

/** The part of `Storage` that is used here. */
export type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** A draft as it is stored. */
export interface StoredDraft {
	draft: Draft;
	/** `updated_at` of the saved poll the draft was started from */
	base: string;
	/** when the draft was written (ISO text) */
	stored_at: string;
}

/** The LocalStorage key of the draft of one poll. */
export function draftKey(pollId: number): string {
	return `x-poll:draft:${pollId}`;
}

/** Whether a parsed value looks like a stored draft. */
function isStoredDraft(value: unknown): value is StoredDraft {
	if (typeof value !== 'object' || value === null) return false;
	const { draft, base, stored_at } = value as Partial<StoredDraft>;
	return (
		typeof base === 'string' &&
		typeof stored_at === 'string' &&
		typeof draft === 'object' &&
		draft !== null &&
		typeof draft.title === 'string' &&
		Array.isArray(draft.questions)
	);
}

/** Reads the stored draft of a poll; unreadable or broken data counts as "no draft". */
export function readStoredDraft(storage: DraftStorage, pollId: number): StoredDraft | null {
	try {
		const text = storage.getItem(draftKey(pollId));
		if (text === null) return null;
		const value: unknown = JSON.parse(text);
		return isStoredDraft(value) ? value : null;
	} catch {
		return null;
	}
}

/** Stores the draft; a full or blocked storage is ignored (the draft is a convenience only). */
export function writeStoredDraft(
	storage: DraftStorage,
	pollId: number,
	draft: Draft,
	base: string,
	now: Date = new Date()
): void {
	const value: StoredDraft = { draft, base, stored_at: now.toISOString() };
	try {
		storage.setItem(draftKey(pollId), JSON.stringify(value));
	} catch {
		// ignore
	}
}

/** Removes the stored draft of a poll. */
export function clearStoredDraft(storage: DraftStorage, pollId: number): void {
	try {
		storage.removeItem(draftKey(pollId));
	} catch {
		// ignore
	}
}
