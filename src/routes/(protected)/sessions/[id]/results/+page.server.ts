import { error } from '@sveltejs/kit';
import { getSessionResults } from '#lib/server/db/queries/answers.ts';
import { isSessionActive } from '#lib/server/db/queries/poll-sessions.ts';
import { requireResultsAccess } from '#lib/server/live/access.ts';

/** Loads the results of a session (moderators only). */
export async function load(event) {
	const { session } = await requireResultsAccess(event);
	const results = await getSessionResults(session.id);
	if (!results) error(404, 'Session not found');

	return {
		...results,
		isActive: isSessionActive(session)
	};
}
