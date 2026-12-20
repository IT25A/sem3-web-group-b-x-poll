/** `/api/sessions/[id]`: end a session. */
import { json } from '@sveltejs/kit';
import { api, ApiError, apiUser, idParam, readJson } from '#lib/server/api.ts';
import {
	getSessionAccess,
	getSessionById,
	isSessionActive
} from '#lib/server/db/queries/poll-sessions.ts';
import { endLive, getLive } from '#lib/server/live/state.ts';
import type { RequestHandler } from './$types';

/**
 * Ends a session (host and moderators only). Body: `{ "ended": true }`, a session cannot be
 * reopened. The join code stops working, the results stay. Ending an ended session is fine.
 */
export const PATCH: RequestHandler = api(async (event) => {
	const user = apiUser(event);
	const sessionId = idParam(event);

	const session = await getSessionById(sessionId);
	if (!session) throw new ApiError(404, 'not_found', 'Session not found');
	const access = await getSessionAccess(sessionId, user.id);
	if (!access?.isModerator)
		throw new ApiError(403, 'forbidden', 'You are not a moderator of this session');

	const { ended } = await readJson(event);
	if (ended !== true) {
		throw new ApiError(422, 'validation', 'Only "ended": true is possible', [
			{ path: 'ended', message: 'Must be true' }
		]);
	}

	if (isSessionActive(session)) await endLive(await getLive(session));
	return json({ id: sessionId, ended: true });
});
