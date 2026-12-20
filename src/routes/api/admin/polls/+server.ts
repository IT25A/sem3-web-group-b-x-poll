/** `/api/admin/polls`: the polls of all users (GET), admins only. */
import { json } from '@sveltejs/kit';
import { api, ApiError, apiAdmin, intParam } from '#lib/server/api.ts';
import {
	ADMIN_POLL_STATUSES,
	listPollsForAdmin,
	type AdminPollStatus
} from '#lib/server/db/queries/admin.ts';
import type { RequestHandler } from './$types';

/**
 * Query: `q` (title, description or owner contains), `status` (all, active, archived; default
 * all), `page` (from 1) and `limit` (1-100, default 20).
 * Answer: `{ items, page, limit, total }`, last changed first.
 */
export const GET: RequestHandler = api(async (event) => {
	apiAdmin(event);
	const status = event.url.searchParams.get('status') ?? 'all';
	if (!(ADMIN_POLL_STATUSES as readonly string[]).includes(status)) {
		throw new ApiError(
			400,
			'bad_request',
			`status must be one of ${ADMIN_POLL_STATUSES.join(', ')}`
		);
	}
	const page = await listPollsForAdmin({
		q: event.url.searchParams.get('q') ?? undefined,
		status: status as AdminPollStatus,
		page: intParam(event.url, 'page'),
		limit: intParam(event.url, 'limit')
	});
	return json(page);
});
