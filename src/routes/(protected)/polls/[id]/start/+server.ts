import { error, redirect } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guard.ts';
import { getPollRole } from '#lib/server/db/queries/polls.ts';
import { CannotStartSessionError, createSession } from '#lib/server/db/queries/poll-sessions.ts';

/** Starts a session of the poll (everybody with a role may) and opens the moderator view. */
export async function POST(event) {
	const user = requireUser(event);
	const pollId = Number(event.params.id);
	if (!Number.isInteger(pollId)) error(404, 'Poll not found');
	if (!(await getPollRole(pollId, user.id))) error(403, 'You have no access to this poll');

	let session;
	try {
		session = await createSession(pollId, user.id);
	} catch (cause) {
		if (cause instanceof CannotStartSessionError) {
			error(409, 'The poll is archived or has no questions yet');
		}
		throw cause;
	}
	redirect(303, `/sessions/${session.id}/moderate`);
}
