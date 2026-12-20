/** `/api/admin/users/[id]`: delete a user (DELETE), admins only. */
import { api, ApiError, apiAdmin, idParam } from '#lib/server/api.ts';
import { forgetUser } from '#lib/server/auth/user-sync.ts';
import { deleteUserAsAdmin } from '#lib/server/db/queries/admin.ts';
import { dropLives } from '#lib/server/live/state.ts';
import type { RequestHandler } from './$types';

/**
 * Deletes the user with their polls, sessions and answers (see `deleteUserAsAdmin`).
 * Answers `204`; `404` if there is no such user, `409` for the own account.
 */
export const DELETE: RequestHandler = api(async (event) => {
	const admin = apiAdmin(event);
	const userId = idParam(event);
	if (userId === admin.id) {
		throw new ApiError(409, 'conflict', 'You cannot delete your own account');
	}

	const deleted = await deleteUserAsAdmin(userId);
	if (!deleted) throw new ApiError(404, 'not_found', 'User not found');
	forgetUser(deleted.sub);
	dropLives(deleted.sessionIds);
	return new Response(null, { status: 204 });
});
