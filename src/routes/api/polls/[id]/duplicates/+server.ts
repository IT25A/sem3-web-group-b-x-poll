/** `/api/polls/[id]/duplicates`: copies a poll. */
import { json } from '@sveltejs/kit';
import { api, ApiError, apiUser, idParam, readJson, requirePollRole } from '#lib/server/api.ts';
import { duplicatePoll } from '#lib/server/db/queries/polls.ts';
import type { RequestHandler } from './$types';

/**
 * Copies the poll (with solutions, without members and sessions) for the user, who becomes
 * the owner of the copy. Any role may copy. Optional body: `{ title }`. Answers `201`.
 */
export const POST: RequestHandler = api(async (event) => {
	const user = apiUser(event);
	const pollId = idParam(event);
	await requirePollRole(pollId, user.id);

	const { title } = await readJson(event, { optional: true });
	if (title !== undefined && typeof title !== 'string') {
		throw new ApiError(422, 'validation', 'title must be text', [
			{ path: 'title', message: 'Must be text' }
		]);
	}

	const copy = await duplicatePoll(pollId, user.id, { title: title as string | undefined });
	return json(
		{ ...copy, role: 'owner' },
		{ status: 201, headers: { Location: `/api/polls/${copy.id}` } }
	);
});
