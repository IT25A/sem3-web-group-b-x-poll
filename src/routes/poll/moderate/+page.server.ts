import {
	getCurrentQuestion,
	getProgress,
	getQuestionList,
	getShowResults,
	getTotalVotes,
	goToQuestion,
	resetPoll,
	setShowResults
} from '#lib/server/poll/store.ts';

/** Loads the prototype moderator view. */
export function load({ depends }) {
	depends('app:poll');
	const question = getCurrentQuestion();
	return {
		question,
		...getProgress(),
		// with the answer count, so the list can mark questions that were already voted on
		questions: getQuestionList().map((entry) => ({ ...entry, votes: getTotalVotes(entry.id) })),
		showResults: getShowResults(),
		totalVotes: getTotalVotes(question.id)
	};
}

export const actions = {
	next: () => {
		goToQuestion(getProgress().index + 1);
	},
	previous: () => {
		goToQuestion(getProgress().index - 1);
	},
	goTo: async ({ request }) => {
		const form = await request.formData();
		goToQuestion(Number(form.get('index')));
	},
	toggleResults: () => {
		setShowResults(!getShowResults());
	},
	reset: () => {
		resetPoll();
	}
};
