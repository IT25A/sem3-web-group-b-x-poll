import { requireUser } from '#lib/server/auth/guard.ts';
import { listPollsWithQuestionsForUser } from '#lib/server/db/queries/polls.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const user = requireUser(event);
	const polls = await listPollsWithQuestionsForUser(user.id);
	return { polls };
};
