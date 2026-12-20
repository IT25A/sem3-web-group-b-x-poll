import { requireUser } from '#lib/server/auth/guard.ts';
import { listPollsWithQuestionsForUser } from '#lib/server/db/queries/polls.ts';
import { listSessionsForUser } from '#lib/server/db/queries/poll-sessions.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const user = requireUser(event);
	const polls = await listPollsWithQuestionsForUser(user.id);

	// newest first; a session is running as long as its join code has not expired
	const sessions = await listSessionsForUser(user.id);
	const now = Date.now();
	const runningSessions = sessions.filter((s) => s.expires_at.getTime() > now);
	const pastSessions = sessions.filter((s) => s.expires_at.getTime() <= now);

	return { polls, runningSessions, pastSessions };
};
