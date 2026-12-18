import { getAllPollsWithQuestions } from '#lib/server/db/queries/polls.ts';
import type { PageServerLoad } from './$types';

/**
 * Load function for the dashboard page.
 * Fetches all polls and the active poll based on the URL parameter.
 */
export const load: PageServerLoad = async ({ url }) => {
	const polls = await getAllPollsWithQuestions();
	return { polls };
};
