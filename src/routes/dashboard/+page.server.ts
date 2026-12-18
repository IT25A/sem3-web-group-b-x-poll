import { getAllPolls, getPollById, getQuestionsByPollId } from '#lib/server/db/queries/polls.ts';
import type { PageServerLoad } from './$types';

/**
 * Load function for the dashboard page.
 * Fetches all polls and the active poll based on the URL parameter.
 */
export const load: PageServerLoad = async ({ url }) => {
	const polls = await getAllPolls();

	const id = url.searchParams.get('poll');
	let activePoll = null;
	if (id) {
		const [poll, questions] = await Promise.all([
			getPollById(Number(id)),
			getQuestionsByPollId(Number(id))
		]);
		if (poll) activePoll = { ...poll, questions };
	}

	return { polls, activePoll };
};
