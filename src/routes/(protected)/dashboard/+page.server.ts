import { requireUser } from '#lib/server/auth/guard.ts';
import { listPollsForUser } from '#lib/server/db/queries/polls.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const user = requireUser(event);
	const polls = await listPollsForUser(user.id, {});
	return { polls };
};
