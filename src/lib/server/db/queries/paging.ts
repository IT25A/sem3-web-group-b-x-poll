/** Shared by the list queries that return a `Page`. */

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** Normalizes `page` (from 1) and `limit` and calculates the SQL offset. */
export function paging(options: { page?: number; limit?: number }) {
	const limit = Math.min(
		Math.max(Math.trunc(options.limit ?? DEFAULT_PAGE_SIZE), 1),
		MAX_PAGE_SIZE
	);
	const page = Math.max(Math.trunc(options.page ?? 1), 1);
	return { limit, page, offset: (page - 1) * limit };
}

/** Escapes `%`, `_` and `\` so user input can be used inside a LIKE pattern. */
export function escapeLike(text: string): string {
	return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}
