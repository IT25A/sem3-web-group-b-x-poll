import { error, redirect, type RequestEvent } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guard.ts';
import {
	getSessionAccess,
	getSessionById,
	isSessionActive
} from '#lib/server/db/queries/poll-sessions.ts';

function sessionIdOf(event: RequestEvent): number {
	const id = Number(event.params.id);
	if (!Number.isInteger(id)) error(404, 'Session not found');
	return id;
}

/** Login + the user is host or moderator of the session (`/sessions/[id]/…`). */
export async function requireModerator(event: RequestEvent) {
	const user = requireUser(event);
	const session = await getSessionById(sessionIdOf(event));
	if (!session) error(404, 'Session not found');

	const access = await getSessionAccess(session.id, user.id);
	if (!access?.isModerator) error(403, 'You are not a moderator of this session');
	return { user, session };
}

/** Like `requireModerator`, but a session that is over goes to its results instead. */
export async function requireActiveModerator(event: RequestEvent) {
	const result = await requireModerator(event);
	if (!isSessionActive(result.session)) redirect(303, `/sessions/${result.session.id}/results`);
	return result;
}

/** Login + the user may see the results (moderators and members of the poll). */
export async function requireResultsAccess(event: RequestEvent) {
	const user = requireUser(event);
	const session = await getSessionById(sessionIdOf(event));
	if (!session) error(404, 'Session not found');

	const access = await getSessionAccess(session.id, user.id);
	if (!access?.canViewResults) error(403, 'You may not view the results of this session');
	return { user, session };
}
