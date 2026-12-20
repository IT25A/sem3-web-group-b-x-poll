/** `/api/polls`: list the polls of the user (GET) and create a poll (POST). */
import { json } from '@sveltejs/kit';
import { api, ApiError, apiUser, intParam, readJson } from '#lib/server/api.ts';
import { createPoll, searchPollsForUser } from '#lib/server/db/queries/polls.ts';
import type { PollInput } from '#lib/question-types.ts';
import type { RequestHandler } from './$types';

const ROLES = ['owner', 'editor', 'viewer'] as const;

/**
 * Query: `q` (title contains), `role` (owner, editor, viewer), `archived` (true lists the
 * archived polls), `page` (from 1) and `limit` (1-100, default 20).
 * Answer: `{ items, page, limit, total }`.
 */
export const GET: RequestHandler = api(async (event) => {
	const user = apiUser(event);
	const { searchParams } = event.url;

	const role = searchParams.get('role') ?? undefined;
	if (role !== undefined && !(ROLES as readonly string[]).includes(role)) {
		throw new ApiError(400, 'bad_request', `role must be one of ${ROLES.join(', ')}`);
	}
	const archived = searchParams.get('archived');
	if (archived !== null && archived !== 'true' && archived !== 'false') {
		throw new ApiError(400, 'bad_request', 'archived must be true or false');
	}

	const page = await searchPollsForUser(user.id, {
		q: searchParams.get('q') ?? undefined,
		role: role as (typeof ROLES)[number] | undefined,
		archived: archived === 'true',
		page: intParam(event.url, 'page'),
		limit: intParam(event.url, 'limit')
	});
	return json(page);
});

/**
 * Body: `{ title, description?, questions? }`. Answers `201` with the new poll and its
 * location. The user becomes the owner.
 */
export const POST: RequestHandler = api(async (event) => {
	const user = apiUser(event);
	const body = await readJson(event);

	const poll = await createPoll(user.id, body as unknown as PollInput);
	return json(
		{ ...poll, role: 'owner' },
		{ status: 201, headers: { Location: `/api/polls/${poll.id}` } }
	);
});
