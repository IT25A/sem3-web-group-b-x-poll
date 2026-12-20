/** `/api/admin/polls/[id]`: delete any poll (DELETE), admins only. */
import { api, ApiError, apiAdmin, idParam } from '#lib/server/api.ts';
import { deletePollAsAdmin } from '#lib/server/db/queries/admin.ts';
import { dropLives } from '#lib/server/live/state.ts';
import type { RequestHandler } from './$types';

/**
 * Deletes the poll with its questions, sessions and answers, also when it already has
 * sessions (unlike `DELETE /api/polls/[id]`). Answers `204`; `404` if there is no such poll.
 */
export const DELETE: RequestHandler = api(async (event) => {
	apiAdmin(event);
	const sessionIds = await deletePollAsAdmin(idParam(event));
	if (!sessionIds) throw new ApiError(404, 'not_found', 'Poll not found');
	dropLives(sessionIds);
	return new Response(null, { status: 204 });
});
