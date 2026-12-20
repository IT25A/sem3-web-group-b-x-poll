/** `/api/admin/users`: all users (GET), admins only. */
import { json } from '@sveltejs/kit';
import { api, apiAdmin, intParam } from '#lib/server/api.ts';
import { listUsersForAdmin } from '#lib/server/db/queries/admin.ts';
import type { RequestHandler } from './$types';

/**
 * Query: `q` (name, username or e-mail contains), `page` (from 1) and `limit` (1-100,
 * default 20). Answer: `{ items, page, limit, total }`, newest users first.
 */
export const GET: RequestHandler = api(async (event) => {
	apiAdmin(event);
	const page = await listUsersForAdmin({
		q: event.url.searchParams.get('q') ?? undefined,
		page: intParam(event.url, 'page'),
		limit: intParam(event.url, 'limit')
	});
	return json(page);
});
