import { error } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guard.ts';
import { getPollRole, getPollWithQuestions, isPollLocked } from '#lib/server/db/queries/polls.ts';
import type { PageServerLoad } from './$types';

/**
 * The poll for the editor: with solutions, with the role of the user and whether its structure
 * is locked (it has sessions). Without any role the poll is not revealed (404).
 */
export const load: PageServerLoad = async (event) => {
	const user = requireUser(event);

	const pollId = Number(event.params.id);
	if (!Number.isInteger(pollId) || pollId < 1) error(404, 'Poll not found');

	const role = await getPollRole(pollId, user.id);
	if (!role) error(404, 'Poll not found');

	const poll = await getPollWithQuestions(pollId, { withSolutions: true });
	if (!poll) error(404, 'Poll not found');

	return { poll, role, locked: await isPollLocked(pollId) };
};
