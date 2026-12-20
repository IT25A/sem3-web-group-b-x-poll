/** `/api/sessions`: list the sessions the user moderates or may see the results of. */
import { json } from '@sveltejs/kit';
import { api, ApiError, apiUser, intParam } from '#lib/server/api.ts';
import { searchSessionsForUser } from '#lib/server/db/queries/poll-sessions.ts';
import type { RequestHandler } from './$types';

/**
 * Query: `status` (running or ended), `poll_id`, `q` (title of the poll contains), `page`
 * (from 1) and `limit` (1-100, default 20). Newest first.
 * Answer: `{ items, page, limit, total }`.
 */
export const GET: RequestHandler = api(async (event) => {
	const user = apiUser(event);

	const status = event.url.searchParams.get('status') ?? undefined;
	if (status !== undefined && status !== 'running' && status !== 'ended') {
		throw new ApiError(400, 'bad_request', 'status must be running or ended');
	}

	const page = await searchSessionsForUser(user.id, {
		status,
		pollId: intParam(event.url, 'poll_id'),
		q: event.url.searchParams.get('q') ?? undefined,
		page: intParam(event.url, 'page'),
		limit: intParam(event.url, 'limit')
	});
	return json(page);
});
