import { listPollsForAdmin, type AdminPollStatus } from '#lib/server/db/queries/admin.ts';
import { readListParams } from '../list-params.ts';
import type { PageServerLoad } from './$types';

const STATUSES: AdminPollStatus[] = ['all', 'active', 'archived'];

/** All polls of all users with search (`?q=`), status filter (`?status=`) and pages (`?page=`). */
export const load: PageServerLoad = async ({ url }) => {
	const params = readListParams(url);
	const requested = url.searchParams.get('status') as AdminPollStatus | null;
	const status = requested && STATUSES.includes(requested) ? requested : 'all';
	const polls = await listPollsForAdmin({ ...params, status });
	return { ...polls, ...params, status };
};
