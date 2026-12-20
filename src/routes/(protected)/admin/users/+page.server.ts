import { listUsersForAdmin } from '#lib/server/db/queries/admin.ts';
import { readListParams } from '../list-params.ts';
import type { PageServerLoad } from './$types';

/** All users with search (`?q=`) and pages (`?page=`). */
export const load: PageServerLoad = async ({ url }) => {
	const params = readListParams(url);
	const users = await listUsersForAdmin(params);
	return { ...users, ...params };
};
