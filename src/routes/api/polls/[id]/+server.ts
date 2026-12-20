/** `/api/polls/[id]`: read (GET), save (PUT), archive or restore (PATCH) and delete (DELETE). */
import { json } from '@sveltejs/kit';
import { api, ApiError, apiUser, idParam, readJson, requirePollRole } from '#lib/server/api.ts';
import {
	archivePoll,
	deletePoll,
	getPollWithQuestions,
	restorePoll,
	savePoll
} from '#lib/server/db/queries/polls.ts';
import { refreshLivesOfPoll } from '#lib/server/live/state.ts';
import type { PollInput } from '#lib/question-types.ts';
import type { RequestHandler } from './$types';

/** The poll with questions, options and solutions, and the role of the user. Any role may read. */
export const GET: RequestHandler = api(async (event) => {
	const user = apiUser(event);
	const pollId = idParam(event);
	const role = await requirePollRole(pollId, user.id);

	const poll = await getPollWithQuestions(pollId, { withSolutions: true });
	if (!poll) throw new ApiError(404, 'not_found', 'Poll not found');
	return json({ ...poll, role });
});

/**
 * Saves the whole poll (owner and editor). Body: `{ title, description, questions,
 * expected_updated_at? }`. With `expected_updated_at` a poll that was saved by someone else in
 * the meantime is answered with `409`. Answers with the saved poll.
 */
export const PUT: RequestHandler = api(async (event) => {
	const user = apiUser(event);
	const pollId = idParam(event);
	const role = await requirePollRole(pollId, user.id, ['owner', 'editor']);

	const { expected_updated_at: expected, ...input } = await readJson(event);
	if (
		expected !== undefined &&
		(typeof expected !== 'string' || Number.isNaN(Date.parse(expected)))
	) {
		throw new ApiError(400, 'bad_request', 'expected_updated_at must be a date');
	}

	const poll = await savePoll(pollId, input as unknown as PollInput, {
		expectedUpdatedAt: expected as string | undefined
	});
	await refreshLivesOfPoll(pollId); // running sessions show the new texts
	return json({ ...poll, role });
});

/**
 * Archives (`{ "archived": true }`) or restores (`{ "archived": false }`) a poll (owner and
 * editor). Archived polls disappear from the normal list; their results stay.
 */
export const PATCH: RequestHandler = api(async (event) => {
	const user = apiUser(event);
	const pollId = idParam(event);
	await requirePollRole(pollId, user.id, ['owner', 'editor']);

	const { archived } = await readJson(event);
	if (typeof archived !== 'boolean') {
		throw new ApiError(422, 'validation', 'archived must be true or false', [
			{ path: 'archived', message: 'Must be true or false' }
		]);
	}
	if (archived) await archivePoll(pollId);
	else await restorePoll(pollId);
	return json({ id: pollId, archived });
});

/** Deletes a poll that has no sessions (owner only). Answers `204`; with sessions `409`. */
export const DELETE: RequestHandler = api(async (event) => {
	const user = apiUser(event);
	const pollId = idParam(event);
	await requirePollRole(pollId, user.id, ['owner']);

	if (!(await deletePoll(pollId))) throw new ApiError(404, 'not_found', 'Poll not found');
	return new Response(null, { status: 204 });
});
