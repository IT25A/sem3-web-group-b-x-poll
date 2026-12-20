import { parseAnswer, type AnswerInput } from '#lib/answer-validation.ts';
import { formatIssues } from '#lib/question-types.ts';
import type { PublicQuestionWithOptions, QuestionResults } from '#lib/server/db/types.ts';
import { publish } from './hub';
import { QUESTIONS } from './questions';
import { buildResults } from './results';

type PollState = {
	questionIndex: number;
	showResults: boolean;
	votes: Map<number, Map<string, AnswerInput>>; // questionId -> voterId -> answer
};

const g = globalThis as unknown as { __xpollState?: PollState };
const state =
	g.__xpollState ?? ({ questionIndex: 0, showResults: false, votes: new Map() } as PollState);
g.__xpollState = state;

export type VoteResult =
	{ status: 'ok' | 'already-voted' | 'stale-question' } | { status: 'invalid'; message: string };

/** The question the prototype poll is currently showing. */
export function getCurrentQuestion(): PublicQuestionWithOptions {
	return QUESTIONS[state.questionIndex];
}

/** All questions with just what is needed for a list. */
export function getQuestionList() {
	return QUESTIONS.map((question) => ({
		id: question.id,
		type: question.type,
		text: question.question_text
	}));
}

/** Position of the current question and the number of questions. */
export function getProgress() {
	return { index: state.questionIndex, total: QUESTIONS.length };
}

/** Whether the results are shown to the voters. */
export function getShowResults(): boolean {
	return state.showResults;
}

/** The answer of a participant, or null if they have not answered yet. */
export function getVoteOf(voterId: string, questionId: number): AnswerInput | null {
	return state.votes.get(questionId)?.get(voterId) ?? null;
}

/** Number of votes for a question. */
export function getTotalVotes(questionId: number): number {
	return state.votes.get(questionId)?.size ?? 0;
}

/** Vote counts per option of a question. */
export function getResults(question: PublicQuestionWithOptions): QuestionResults {
	return buildResults(question, [...(state.votes.get(question.id)?.values() ?? [])]);
}

/** `raw` is what `answerFromFormData` returns. Only the first answer of a participant counts. */
export function castVote(voterId: string, questionId: number, raw: unknown): VoteResult {
	const question = getCurrentQuestion();
	if (question.id !== questionId) return { status: 'stale-question' };

	const answer = parseAnswer(question, raw);
	if (!answer.ok) return { status: 'invalid', message: formatIssues(answer.issues) };

	let votes = state.votes.get(questionId);
	if (!votes) {
		votes = new Map();
		state.votes.set(questionId, votes);
	}
	if (votes.has(voterId)) return { status: 'already-voted' };

	votes.set(voterId, answer.value);
	publish('votes');
	return { status: 'ok' };
}

/** Shows the question at the index. */
export function goToQuestion(index: number): void {
	const clamped = Math.min(Math.max(index, 0), QUESTIONS.length - 1);
	if (clamped === state.questionIndex) return;
	state.questionIndex = clamped;
	state.showResults = false; // every new question starts with results hidden
	publish('question');
}

/** Shows or hides the results. */
export function setShowResults(show: boolean): void {
	state.showResults = show;
	publish('results');
}

/** Deletes all votes and goes back to the first question. */
export function resetPoll(): void {
	state.votes.clear();
	state.questionIndex = 0;
	state.showResults = false;
	publish('question');
}
