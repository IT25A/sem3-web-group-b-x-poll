import { error, fail } from '@sveltejs/kit';
import { answerFromFormData } from '#lib/answer-validation.ts';
import { getVoterAnswer } from '#lib/server/db/queries/answers.ts';
import { getSessionByCode, isSessionActive } from '#lib/server/db/queries/poll-sessions.ts';
import {
	castVote,
	currentQuestion,
	getLive,
	isRevealed,
	voterKey
} from '#lib/server/live/state.ts';
import { getVoterId } from '#lib/server/live/voter.ts';

const ENDED = 'This session has ended.';

/** Loads the participant view of the session with the join code. */
export async function load({ params, cookies, url, depends }) {
	depends('app:poll');
	const session = await getSessionByCode(params.code, { includeEnded: true });
	if (!session) error(404, 'Session not found');
	const eventsUrl = `/s/${session.join_code}/events`;

	// the thank-you page instead of the question
	if (!isSessionActive(session)) {
		return { ended: true as const, pollTitle: session.poll_title, eventsUrl };
	}

	const live = await getLive(session);
	const question = currentQuestion(live);
	const key = voterKey(getVoterId(cookies, url), session.id);

	return {
		ended: false as const,
		question,
		hasVoted: (await getVoterAnswer(session.id, question.id, key)) !== null,
		closed: isRevealed(live), // the solution was revealed, no more answers
		pollTitle: live.pollTitle,
		eventsUrl
	};
}

export const actions = {
	default: async ({ params, request, cookies, url }) => {
		const session = await getSessionByCode(params.code);
		if (!session) return fail(410, { message: ENDED });

		const live = await getLive(session);
		const form = await request.formData();

		const result = await castVote(
			live,
			getVoterId(cookies, url),
			Number(form.get('questionId')),
			answerFromFormData(currentQuestion(live), form)
		);
		switch (result.status) {
			case 'ended':
				return fail(410, { message: ENDED });
			case 'closed':
				return fail(409, { message: 'Voting for this question is closed.' });
			case 'stale-question':
				return fail(409, { message: 'This question is no longer active.' });
			case 'invalid':
				return fail(400, { message: result.message });
		}
		// 'ok' and 'already-voted' both result in a reload with the current state
	}
};
