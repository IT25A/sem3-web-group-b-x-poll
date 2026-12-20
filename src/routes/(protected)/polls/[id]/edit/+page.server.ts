import type { PageServerLoad } from './$types';
import { requireUser } from '#lib/server/auth/guard.ts';
import { getPollRole, getPollWithQuestions } from '#lib/server/db/queries/polls.ts';

export const load: PageServerLoad = async (event) => {
	const user = requireUser(event);

	const pollId = Number(event.params.id);
	if (isNaN(pollId)) return { poll: null, userRole: null };

	const userRole = await getPollRole(pollId, user.id);
	const poll = await getPollWithQuestions(pollId);
	return { poll, userRole };
};
