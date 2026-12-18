import { getPollById, getQuestionsByPollId } from '#lib/server/db/queries/polls.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const id = url.searchParams.get('poll');
	let activePoll = null;
	if (id) {
		const [poll, questions] = await Promise.all([
			getPollById(Number(id)),
			getQuestionsByPollId(Number(id))
		]);
		if (poll) activePoll = { ...poll, questions };
	}

	return { activePoll };
};
