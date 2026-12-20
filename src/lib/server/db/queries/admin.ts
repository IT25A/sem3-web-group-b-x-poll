/**
 * Queries of the admin area: all users and all polls (with search and pages), and deleting
 * them including everything that belongs to them.
 */
import { query, queryOne, transaction, type Db } from '../index.ts';
import type { Page } from '../types.ts';
import { escapeLike, paging } from './paging.ts';

export interface AdminListOptions {
	/** Search term; empty = everything */
	q?: string;
	/** 1-based page number */
	page?: number;
	/** Page size, 1-100 (default 20) */
	limit?: number;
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
export const ADMIN_POLL_STATUSES: readonly AdminPollStatus[] = ['all', 'active', 'archived'];

// $1 = search pattern
const USER_FILTER = `WHERE u.name ILIKE $1 OR u.username ILIKE $1 OR u.email ILIKE $1`;

// $1 = search pattern, $2 = status
const POLL_FILTER = `WHERE (p.title ILIKE $1 OR p.description ILIKE $1 OR u.name ILIKE $1 OR u.username ILIKE $1)
		   AND ($2 = 'all' OR ($2 = 'archived') = (p.archived_at IS NOT NULL))`;

/** `%term%` for ILIKE, with the wildcards of the term escaped. */
function likePattern(q: string | undefined) {
	return `%${escapeLike((q ?? '').trim())}%`;
}

/** All users, newest first; the search matches name, username and e-mail. */
export async function listUsersForAdmin(
	options: AdminListOptions = {}
): Promise<Page<AdminUserRow>> {
	const { limit, page, offset } = paging(options);
	const rows = await query<AdminUserRow & { total: number }>(
		`SELECT u.id, u.name, u.username, u.email, u.created_at,
		        (SELECT count(*)::int FROM polls p WHERE p.owner_id = u.id) AS poll_count,
		        (SELECT count(*)::int FROM poll_sessions s WHERE s.created_by = u.id) AS session_count,
		        count(*) OVER ()::int AS total
		 FROM users u
		 ${USER_FILTER}
		 ORDER BY u.created_at DESC, u.id DESC
		 LIMIT $2 OFFSET $3`,
		[likePattern(options.q), limit, offset]
	);
	return {
		items: rows.map(({ total: _total, ...row }) => row),
		page,
		limit,
		total: await totalOf(rows, `SELECT count(*)::int AS total FROM users u ${USER_FILTER}`, [
			likePattern(options.q)
		])
	};
}

/**
 * All polls of all users, last changed first; the search matches title, description and owner,
 * `status` filters by archived or not.
 */
export async function listPollsForAdmin(
	options: AdminListOptions & { status?: AdminPollStatus } = {}
): Promise<Page<AdminPollRow>> {
	const { limit, page, offset } = paging(options);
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
		 ${POLL_FILTER}
		 ORDER BY p.updated_at DESC, p.id DESC
		 LIMIT $3 OFFSET $4`,
		[likePattern(options.q), status, limit, offset]
	);
	return {
		items: rows.map(({ total: _total, ...row }) => row),
		page,
		limit,
		total: await totalOf(
			rows,
			`SELECT count(*)::int AS total FROM polls p JOIN users u ON u.id = p.owner_id ${POLL_FILTER}`,
			[likePattern(options.q), status]
		)
	};
}

/**
 * The total of a list query: taken from the rows if there are any, otherwise counted (a page
 * behind the last one has no rows, but the total is still needed for the navigation).
 */
async function totalOf(rows: { total: number }[], countSql: string, params: unknown[]) {
	if (rows.length > 0) return rows[0].total;
	return (await queryOne<{ total: number }>(countSql, params))?.total ?? 0;
}

/** Deletes the given sessions with their answers and moderators (by cascade). */
async function deleteSessionsWhere(condition: string, params: unknown[], db: Db) {
	const rows = await query<{ id: number }>(
		`DELETE FROM poll_sessions WHERE ${condition} RETURNING id`,
		params,
		db
	);
	return rows.map((row) => row.id);
}

/**
 * Deletes a poll with everything that belongs to it, also its sessions and answers (unlike
 * `deletePoll`, which refuses polls with sessions). Returns the ids of the deleted sessions,
 * or null if the poll does not exist.
 */
export function deletePollAsAdmin(pollId: number): Promise<number[] | null> {
	return transaction(async (client) => {
		const poll = await queryOne<{ id: number }>(
			`SELECT id FROM polls WHERE id = $1 FOR UPDATE`,
			[pollId],
			client
		);
		if (!poll) return null;
		const sessionIds = await deleteSessionsWhere('poll_id = $1', [pollId], client);
		await query(`DELETE FROM polls WHERE id = $1`, [pollId], client);
		return sessionIds;
	});
}

export interface DeletedUser {
	sub: string;
	/** Polls the user owned; they are deleted with their sessions */
	pollIds: number[];
	sessionIds: number[];
}

/**
 * Deletes a user with all polls they own (including sessions and answers). Sessions the user
 * started on polls of other people stay and are handed over to the owner of that poll;
 * memberships and moderator rights go away. Returns null if the user does not exist.
 */
export function deleteUserAsAdmin(userId: number): Promise<DeletedUser | null> {
	return transaction(async (client) => {
		const user = await queryOne<{ sub: string }>(
			`SELECT sub FROM users WHERE id = $1 FOR UPDATE`,
			[userId],
			client
		);
		if (!user) return null;

		const polls = await query<{ id: number }>(
			`SELECT id FROM polls WHERE owner_id = $1 FOR UPDATE`,
			[userId],
			client
		);
		const pollIds = polls.map((poll) => poll.id);
		const sessionIds = await deleteSessionsWhere('poll_id = ANY($1::int[])', [pollIds], client);
		await query(`DELETE FROM polls WHERE owner_id = $1`, [userId], client);
		await query(
			`UPDATE poll_sessions s SET created_by = p.owner_id
			 FROM polls p WHERE p.id = s.poll_id AND s.created_by = $1`,
			[userId],
			client
		);
		await query(`DELETE FROM users WHERE id = $1`, [userId], client);
		return { sub: user.sub, pollIds, sessionIds };
	});
}
