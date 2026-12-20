/**
 * Sessions (one live run of a poll with a join code) and their moderators.
 *
 * Like the poll queries, these functions do not check permissions. Use `getSessionAccess`
 * (moderate / view results) and `getPollRole` (start a session: any role works) first.
 */
import { randomInt } from 'node:crypto';
import { query, queryOne } from '../index.ts';
import { escapeLike, paging } from './paging.ts';
import type {
	Page,
	PollSession,
	SessionAccess,
	SessionListItem,
	SessionModerator,
	SessionWithPoll
} from '../types.ts';

/** The poll does not exist, is archived or has no questions. */
export class CannotStartSessionError extends Error {
	constructor(pollId: number) {
		super(`Poll ${pollId} cannot be started: not found, archived or without questions`);
		this.name = 'CannotStartSessionError';
	}
}

// No 0/O and 1/I/L: the code is read from a screen and typed on a phone
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const DEFAULT_LIFETIME_HOURS = 12;

function generateJoinCode(): string {
	let code = '';
	for (let i = 0; i < CODE_LENGTH; i++) {
		code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
	}
	return code;
}

function isUniqueViolation(error: unknown): boolean {
	return (
		typeof error === 'object' && error !== null && (error as { code?: unknown }).code === '23505'
	);
}

const SESSION_COLUMNS = `s.id, s.poll_id, s.created_by, s.join_code, s.created_at, s.expires_at`;

/**
 * Starts a session of a poll. The creator is its host (and moderator). `hours` is how long
 * the join code works (default 12), the results stay forever.
 */
export async function createSession(
	pollId: number,
	userId: number,
	options: { hours?: number } = {}
): Promise<PollSession> {
	// a code collision is very unlikely, a few retries make it practically impossible
	for (let attempt = 1; ; attempt++) {
		try {
			const session = await queryOne<PollSession>(
				`INSERT INTO poll_sessions (poll_id, created_by, join_code, expires_at)
				 SELECT p.id, $2::int, $3::text, now() + make_interval(hours => $4::int)
				 FROM polls p
				 WHERE p.id = $1
				   AND p.archived_at IS NULL
				   AND EXISTS (SELECT 1 FROM questions q WHERE q.poll_id = p.id)
				 RETURNING id, poll_id, created_by, join_code, created_at, expires_at`,
				[pollId, userId, generateJoinCode(), options.hours ?? DEFAULT_LIFETIME_HOURS]
			);
			if (!session) throw new CannotStartSessionError(pollId);
			return session;
		} catch (error) {
			if (!isUniqueViolation(error) || attempt >= 5) throw error;
		}
	}
}

const SESSION_WITH_POLL = `
	SELECT ${SESSION_COLUMNS}, p.title AS poll_title
	FROM poll_sessions s
	JOIN polls p ON p.id = s.poll_id`;

/**
 * For joining and live control: only finds sessions whose code has not expired.
 * `includeEnded: true` also finds ended ones (to tell "ended" from "never existed").
 */
export function getSessionByCode(code: string, options: { includeEnded?: boolean } = {}) {
	return queryOne<SessionWithPoll>(
		`${SESSION_WITH_POLL}
		 WHERE s.join_code = $1 ${options.includeEnded ? '' : 'AND s.expires_at > now()'}`,
		[code.trim().toUpperCase()]
	);
}

/** For the results pages: also finds sessions with an expired code. */
export function getSessionById(id: number) {
	return queryOne<SessionWithPoll>(`${SESSION_WITH_POLL} WHERE s.id = $1`, [id]);
}

// Is user $1 the host or a moderator of session s?
const IS_MODERATOR = `(s.created_by = $1 OR EXISTS (
	SELECT 1 FROM session_moderators sm WHERE sm.session_id = s.id AND sm.user_id = $1
))`;

// Does user $1 have any role on the poll p of session s?
const HAS_POLL_ACCESS = `(p.owner_id = $1 OR EXISTS (
	SELECT 1 FROM poll_members m WHERE m.poll_id = p.id AND m.user_id = $1
))`;

/**
 * All sessions a user may see results of (as moderator or via the poll), newest first,
 * with the number of participants. `active: true` lists only the running ones.
 */
export function listSessionsForUser(userId: number, options: { active?: boolean } = {}) {
	return query<SessionListItem>(
		`SELECT ${SESSION_COLUMNS}, p.title AS poll_title,
		        (SELECT count(DISTINCT a.voter_key)::int FROM answers a WHERE a.session_id = s.id) AS participants,
		        ${IS_MODERATOR} AS is_moderator
		 FROM poll_sessions s
		 JOIN polls p ON p.id = s.poll_id
		 WHERE (${IS_MODERATOR} OR ${HAS_POLL_ACCESS})
		   ${options.active ? 'AND s.expires_at > now()' : ''}
		 ORDER BY s.created_at DESC, s.id DESC`,
		[userId]
	);
}

/** Filters and page of `searchSessionsForUser`. */
export interface SessionSearch {
	/** `running`: the join code still works, `ended`: it does not */
	status?: 'running' | 'ended';
	pollId?: number;
	/** the title of the poll contains this text (case does not matter) */
	q?: string;
	page?: number;
	limit?: number;
}

/**
 * Like `listSessionsForUser` (the sessions a user may see results of, newest first), but with
 * filters and pagination and the total number of matches.
 */
export async function searchSessionsForUser(
	userId: number,
	search: SessionSearch = {}
): Promise<Page<SessionListItem>> {
	const { page, limit, offset } = paging(search);
	const params: unknown[] = [userId];
	const where = [`(${IS_MODERATOR} OR ${HAS_POLL_ACCESS})`];
	if (search.status === 'running') where.push(`s.expires_at > now()`);
	if (search.status === 'ended') where.push(`s.expires_at <= now()`);
	if (search.pollId !== undefined) {
		params.push(search.pollId);
		where.push(`s.poll_id = $${params.length}`);
	}
	if (search.q?.trim()) {
		params.push(`%${escapeLike(search.q.trim())}%`);
		where.push(`p.title ILIKE $${params.length}`);
	}
	const from = `FROM poll_sessions s JOIN polls p ON p.id = s.poll_id WHERE ${where.join(' AND ')}`;

	const count = await queryOne<{ count: number }>(`SELECT count(*)::int AS count ${from}`, params);
	const items = await query<SessionListItem>(
		`SELECT ${SESSION_COLUMNS}, p.title AS poll_title,
		        (SELECT count(DISTINCT a.voter_key)::int FROM answers a WHERE a.session_id = s.id) AS participants,
		        ${IS_MODERATOR} AS is_moderator
		 ${from}
		 ORDER BY s.created_at DESC, s.id DESC
		 LIMIT ${limit} OFFSET ${offset}`,
		params
	);
	return { items, page, limit, total: count?.count ?? 0 };
}

/** What a user may do in a session, or null if the session does not exist. */
export async function getSessionAccess(
	sessionId: number,
	userId: number
): Promise<SessionAccess | null> {
	const row = await queryOne<{ is_moderator: boolean; can_view_results: boolean }>(
		`SELECT ${IS_MODERATOR} AS is_moderator,
		        (${IS_MODERATOR} OR ${HAS_POLL_ACCESS}) AS can_view_results
		 FROM poll_sessions s
		 JOIN polls p ON p.id = s.poll_id
		 WHERE s.id = $2`,
		[userId, sessionId]
	);
	return row ? { isModerator: row.is_moderator, canViewResults: row.can_view_results } : null;
}

// ---------------------------------------------------------------------------
// Moderators
// ---------------------------------------------------------------------------

/** Additional moderators (the host is not listed, see `PollSession.created_by`). */
export function listSessionModerators(sessionId: number) {
	return query<SessionModerator>(
		`SELECT sm.session_id, sm.user_id, u.name, u.username, u.email
		 FROM session_moderators sm
		 JOIN users u ON u.id = sm.user_id
		 WHERE sm.session_id = $1
		 ORDER BY u.name, u.id`,
		[sessionId]
	);
}

/** Returns false if the user already was a moderator. */
export async function addSessionModerator(sessionId: number, userId: number): Promise<boolean> {
	const rows = await query(
		`INSERT INTO session_moderators (session_id, user_id)
		 VALUES ($1, $2)
		 ON CONFLICT DO NOTHING
		 RETURNING session_id`,
		[sessionId, userId]
	);
	return rows.length > 0;
}

/** Removes a moderator from a session. */
export async function removeSessionModerator(sessionId: number, userId: number): Promise<boolean> {
	const rows = await query(
		`DELETE FROM session_moderators WHERE session_id = $1 AND user_id = $2 RETURNING session_id`,
		[sessionId, userId]
	);
	return rows.length > 0;
}

// ---------------------------------------------------------------------------
// End and cleanup
// ---------------------------------------------------------------------------

/** Is the join code still valid? (Ended sessions have `expires_at` in the past.) */
export function isSessionActive(session: Pick<PollSession, 'expires_at'>): boolean {
	return session.expires_at.getTime() > Date.now();
}

/**
 * Ends a session now: the join code stops working, the results stay.
 * Returns false if the session was unknown or already over.
 */
export async function endSession(sessionId: number): Promise<boolean> {
	const rows = await query(
		`UPDATE poll_sessions SET expires_at = now()
		 WHERE id = $1 AND expires_at > now()
		 RETURNING id`,
		[sessionId]
	);
	return rows.length > 0;
}

/** Deletes all answers of a session (the "reset" button while testing). Returns the count. */
export async function deleteSessionAnswers(sessionId: number): Promise<number> {
	const rows = await query(`DELETE FROM answers WHERE session_id = $1 RETURNING id`, [sessionId]);
	return rows.length;
}
