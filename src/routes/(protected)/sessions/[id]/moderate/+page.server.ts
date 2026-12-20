import { redirect, type RequestEvent } from '@sveltejs/kit';
import { countAnswersPerQuestion } from '#lib/server/db/queries/answers.ts';
import { requireActiveModerator } from '#lib/server/live/access.ts';
import {
	currentQuestion,
	endLive,
	getLive,
	getProgress,
	getQuestionList,
	getTotalVotes,
	getView,
	goToQuestion,
	hasSolution,
	isRevealed,
	isShowingResults,
	resetSession,
	setView,
	VIEWS,
	type View
} from '#lib/server/live/state.ts';

/** Moderators only; the live state of the session of this request. */
async function liveOf(event: RequestEvent) {
	const { session } = await requireActiveModerator(event);
	return { session, live: await getLive(session) };
}

/** Loads the moderator view of a session. */
export async function load(event) {
	event.depends('app:poll');
	const { session, live } = await liveOf(event);
	const answerCounts = await countAnswersPerQuestion(session.id);

	return {
		question: currentQuestion(live),
		...getProgress(live),
		// with the number of answers, so the moderator sees which questions are done
		questions: getQuestionList(live).map((entry) => ({
			...entry,
			votes: answerCounts.get(entry.id) ?? 0
		})),
		view: getView(live),
		showResults: isShowingResults(live),
		totalVotes: await getTotalVotes(live),
		revealed: isRevealed(live),
		hasSolution: hasSolution(live),
		pollTitle: live.pollTitle,
		sessionId: session.id,
		code: session.join_code,
		joinUrl: new URL(`/s/${session.join_code}`, event.url.origin).toString(),
		eventsUrl: `/s/${session.join_code}/events`
	};
}

export const actions = {
	next: async (event) => {
		const { live } = await liveOf(event);
		goToQuestion(live, getProgress(live).index + 1);
	},
	previous: async (event) => {
		const { live } = await liveOf(event);
		goToQuestion(live, getProgress(live).index - 1);
	},
	goTo: async (event) => {
		const { live } = await liveOf(event);
		const form = await event.request.formData();
		goToQuestion(live, Number(form.get('index')));
	},
	setView: async (event) => {
		const { live } = await liveOf(event);
		const view = String((await event.request.formData()).get('view'));
		if (VIEWS.includes(view as View)) setView(live, view as View);
	},
	reset: async (event) => {
		const { live } = await liveOf(event);
		await resetSession(live);
	},
	end: async (event) => {
		const { session, live } = await liveOf(event);
		await endLive(live);
		redirect(303, `/sessions/${session.id}/results`);
	}
};
