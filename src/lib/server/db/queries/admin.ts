/**
 * Read-only overviews for the admin pages: all users and all polls, with search and pages.
 */
import { query } from '../index.ts';

/** One page of a list plus the total number of matches (for the page navigation). */
export interface AdminPage<T> {
	items: T[];
	total: number;
}

export interface AdminListOptions {
	/** Search term; empty = everything */
	search?: string;
	/** 1-based page number */
	page?: number;
	pageSize?: number;
}

export interface AdminUserRow {
	id: number;
	name: string;
	username: string | null;
	email: string | null;
	created_at: Date;
	/** Polls the user owns (archived ones included) */
	poll_count: number;
	/** Sessions the user started */
	session_count: number;
}

export interface AdminPollRow {
	id: number;
	title: string;
	description: string | null;
	owner_name: string;
	owner_username: string | null;
	created_at: Date;
	updated_at: Date;
	archived_at: Date | null;
	question_count: number;
	session_count: number;
	/** Answers over all sessions of the poll */
	answer_count: number;
}

export type AdminPollStatus = 'all' | 'active' | 'archived';

/** `%term%` for ILIKE, with the wildcards of the term escaped. */
function likePattern(search: string | undefined) {
	return `%${(search ?? '').trim().replace(/[\\%_]/g, '\\$&')}%`;
}

function limits({ page = 1, pageSize = 25 }: AdminListOptions) {
	const size = Math.min(Math.max(Math.trunc(pageSize), 1), 100);
	const number = Math.max(Math.trunc(page), 1);
	return { limit: size, offset: (number - 1) * size };
}

/** All users, newest first; the search matches name, username and e-mail. */
export async function listUsersForAdmin(
	options: AdminListOptions = {}
): Promise<AdminPage<AdminUserRow>> {
	const { limit, offset } = limits(options);
	const rows = await query<AdminUserRow & { total: number }>(
		`SELECT u.id, u.name, u.username, u.email, u.created_at,
		        (SELECT count(*)::int FROM polls p WHERE p.owner_id = u.id) AS poll_count,
		        (SELECT count(*)::int FROM poll_sessions s WHERE s.created_by = u.id) AS session_count,
		        count(*) OVER ()::int AS total
		 FROM users u
		 WHERE u.name ILIKE $1 OR u.username ILIKE $1 OR u.email ILIKE $1
		 ORDER BY u.created_at DESC, u.id DESC
		 LIMIT $2 OFFSET $3`,
		[likePattern(options.search), limit, offset]
	);
	return { items: rows.map(({ total: _total, ...row }) => row), total: rows[0]?.total ?? 0 };
}

/**
 * All polls of all users, last changed first; the search matches title, description and owner,
 * `status` filters by archived or not.
 */
export async function listPollsForAdmin(
	options: AdminListOptions & { status?: AdminPollStatus } = {}
): Promise<AdminPage<AdminPollRow>> {
	const { limit, offset } = limits(options);
	const status = options.status ?? 'all';
	const rows = await query<AdminPollRow & { total: number }>(
		`SELECT p.id, p.title, p.description, p.created_at, p.updated_at, p.archived_at,
		        u.name AS owner_name, u.username AS owner_username,
		        (SELECT count(*)::int FROM questions q WHERE q.poll_id = p.id) AS question_count,
		        (SELECT count(*)::int FROM poll_sessions s WHERE s.poll_id = p.id) AS session_count,
		        (SELECT count(*)::int FROM answers a JOIN poll_sessions s ON s.id = a.session_id
		          WHERE s.poll_id = p.id) AS answer_count,
		        count(*) OVER ()::int AS total
		 FROM polls p
		 JOIN users u ON u.id = p.owner_id
		 WHERE (p.title ILIKE $1 OR p.description ILIKE $1 OR u.name ILIKE $1 OR u.username ILIKE $1)
		   AND ($2 = 'all' OR ($2 = 'archived') = (p.archived_at IS NOT NULL))
		 ORDER BY p.updated_at DESC, p.id DESC
		 LIMIT $3 OFFSET $4`,
		[likePattern(options.search), status, limit, offset]
	);
	return { items: rows.map(({ total: _total, ...row }) => row), total: rows[0]?.total ?? 0 };
}
