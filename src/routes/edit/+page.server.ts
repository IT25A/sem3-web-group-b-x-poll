import { error } from '@sveltejs/kit';
import { getPollWithQuestionsById } from '#lib/server/db/queries/polls.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const id = url.searchParams.get('poll');
	if (!id || isNaN(Number(id))) {
		error(400, 'Invalid poll ID');
	}
	const poll = await getPollWithQuestionsById(Number(id));
	if (!poll) {
		error(404, 'Poll not found');
	}
	return { poll };
};

export const actions = {};
