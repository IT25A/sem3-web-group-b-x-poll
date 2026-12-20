/**
 * Helpers for the JSON API under `/api`.
 *
 * Every handler is wrapped in `api(...)`: it turns thrown errors into a JSON body
 * `{ "error": { "code", "message", "issues"? } }` with the matching HTTP status, so the
 * handlers can just throw. Unlike the pages, the API answers `401` instead of redirecting.
 */
import { json, type RequestEvent } from '@sveltejs/kit';
import { isValidationError, type Issue } from '#lib/question-types.ts';
import {
	PollConflictError,
	PollLockedError,
	PollNotFoundError,
	getPollRole
} from '#lib/server/db/queries/polls.ts';
import type { PollRole } from '#lib/server/db/types.ts';

/** An error with the HTTP status it is answered with. */
export class ApiError extends Error {
	status: number;
	code: string;
	issues?: Issue[];

	constructor(status: number, code: string, message: string, issues?: Issue[]) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.code = code;
		this.issues = issues;
	}
}

function errorResponse(status: number, code: string, message: string, issues?: Issue[]) {
	return json({ error: { code, message, ...(issues ? { issues } : {}) } }, { status });
}

/** Wraps a handler: `ApiError` and the known database errors become JSON error responses. */
export function api<E extends RequestEvent>(handler: (event: E) => Response | Promise<Response>) {
	return async (event: E): Promise<Response> => {
		try {
			return await handler(event);
		} catch (error) {
			if (error instanceof ApiError) {
				return errorResponse(error.status, error.code, error.message, error.issues);
			}
			if (isValidationError(error)) {
				return errorResponse(422, 'validation', 'The data is invalid', error.issues);
			}
			if (error instanceof PollNotFoundError) {
				return errorResponse(404, 'not_found', 'Poll not found');
			}
			if (error instanceof PollConflictError) {
				return errorResponse(409, 'conflict', 'The poll was changed by someone else');
			}
			if (error instanceof PollLockedError) {
				return errorResponse(
					409,
					'locked',
					'The poll already has sessions: only texts, correct answers and solutions can change'
				);
			}
			throw error; // unknown: SvelteKit answers with a 500
		}
	};
}

/** The logged-in user with the database id, or a `401`. */
export function apiUser(event: RequestEvent) {
	if (!event.locals.user) throw new ApiError(401, 'unauthorized', 'Not logged in');
	if (event.locals.userId == null) {
		throw new ApiError(500, 'internal', 'The user could not be loaded from the database');
	}
	return { ...event.locals.user, id: event.locals.userId };
}

/** The logged-in admin (member of ADMIN_GROUP): `401` if logged out, `403` for everyone else. */
export function apiAdmin(event: RequestEvent) {
	const user = apiUser(event);
	if (!event.locals.isAdmin) throw new ApiError(403, 'forbidden', 'Only admins may do this');
	return user;
}

/** A numeric route parameter such as `[id]`; anything else is a `404`. */
export function idParam(event: RequestEvent, name = 'id'): number {
	const id = Number((event.params as Record<string, string | undefined>)[name]);
	if (!Number.isInteger(id) || id < 1) throw new ApiError(404, 'not_found', 'Not found');
	return id;
}

/**
 * The JSON object in the body of the request. With `optional`, an empty body gives `{}`.
 * Anything else that is not a JSON object is a `400`.
 */
export async function readJson(
	event: RequestEvent,
	options: { optional?: boolean } = {}
): Promise<Record<string, unknown>> {
	const text = await event.request.text();
	if (options.optional && text.trim() === '') return {};
	let body: unknown;
	try {
		body = JSON.parse(text);
	} catch {
		throw new ApiError(400, 'bad_request', 'The body must be JSON');
	}
	if (body === null || typeof body !== 'object' || Array.isArray(body)) {
		throw new ApiError(400, 'bad_request', 'The body must be a JSON object');
	}
	return body as Record<string, unknown>;
}

/** An optional positive integer query parameter; anything else is a `400`. */
export function intParam(url: URL, name: string): number | undefined {
	const text = url.searchParams.get(name);
	if (text === null || text === '') return undefined;
	const value = Number(text);
	if (!Number.isInteger(value) || value < 1) {
		throw new ApiError(400, 'bad_request', `${name} must be a positive integer`);
	}
	return value;
}

/**
 * The role of the user on a poll. No role at all is a `404` (the poll is not revealed), a role
 * that is not in `allowed` is a `403`.
 */
export async function requirePollRole(
	pollId: number,
	userId: number,
	allowed: readonly PollRole[] = ['owner', 'editor', 'viewer']
): Promise<PollRole> {
	const role = await getPollRole(pollId, userId);
	if (!role) throw new ApiError(404, 'not_found', 'Poll not found');
	if (!allowed.includes(role)) throw new ApiError(403, 'forbidden', 'You may not do this');
	return role;
}
