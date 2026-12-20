import { fail } from '@sveltejs/kit';
import { answerFromFormData } from '#lib/answer-validation.ts';
import { castVote, getCurrentQuestion, getVoteOf } from '#lib/server/poll/store.ts';
import { getVoterId } from '#lib/server/poll/voter.ts';

/** Loads the prototype voting view. */
export function load({ cookies, url, depends }) {
	depends('app:poll');
	const voterId = getVoterId(cookies, url);
	const question = getCurrentQuestion();
	return { question, hasVoted: getVoteOf(voterId, question.id) !== null };
}

export const actions = {
	default: async ({ request, cookies, url }) => {
		const voterId = getVoterId(cookies, url);
		const form = await request.formData();
		const question = getCurrentQuestion();

		const result = castVote(
			voterId,
			Number(form.get('questionId')),
			answerFromFormData(question, form)
		);
		if (result.status === 'stale-question') {
			return fail(409, { message: 'This question is no longer active.' });
		}
		if (result.status === 'invalid') {
			return fail(400, { message: result.message });
		}
		// 'ok' and 'already-voted' both result in a reload with the current state
	}
};
