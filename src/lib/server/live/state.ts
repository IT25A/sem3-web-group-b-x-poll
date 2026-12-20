/**
 * The live state of running sessions and everything the live pages do with it.
 *
 * Polls, sessions and answers live in the database. Only what changes during a session lives
 * here, in the memory of the server: the current question and what the presenter screen shows
 * for each question (see `View`). After a restart a session continues at the first question;
 * the answers are not lost.
 *
 * The pages (`/s/[code]`, `/sessions/[id]/moderate` and `/present`) only use these functions.
 */
import { createHash } from 'node:crypto';
import { isValidationError, type RangeSolution } from '#lib/question-types.ts';
import { countAnswers, getQuestionResults, submitAnswer } from '#lib/server/db/queries/answers.ts';
import { getPollWithQuestions } from '#lib/server/db/queries/polls.ts';
import { deleteSessionAnswers, endSession } from '#lib/server/db/queries/poll-sessions.ts';
import type {
	PublicQuestionWithOptions,
	QuestionResults,
	QuestionWithOptions,
	SessionWithPoll
} from '#lib/server/db/types.ts';
import { publish } from './hub.ts';

/**
 * What the presenter screen shows for a question, chosen by the moderator:
 * - `question`: only the question, voting is open
 * - `results`: the results, voting is still open
 * - `solution`: results and the correct answer, voting is closed
 */
export type View = 'question' | 'results' | 'solution';
export const VIEWS: readonly View[] = ['question', 'results', 'solution'];

export interface Live {
	sessionId: number;
	pollId: number;
	pollTitle: string;
	expiresAt: number;
	/** As participants see them (no solutions) */
	questions: PublicQuestionWithOptions[];
	/** With solutions, never send these to participants */
	solved: QuestionWithOptions[];
	index: number;
	/** The view per question id; questions without an entry show `question` */
	views: Map<number, View>;
}

const g = globalThis as unknown as { __xpollLives?: Map<number, Live> };
const lives = (g.__xpollLives ??= new Map<number, Live>());
const loading = new Map<number, Promise<Live>>();

const KEEP_AFTER_END_MS = 60 * 60 * 1000;

async function load(session: SessionWithPoll): Promise<Live> {
	const [pub, solved] = await Promise.all([
		getPollWithQuestions(session.poll_id),
		getPollWithQuestions(session.poll_id, { withSolutions: true })
	]);
	if (!pub || !solved) throw new Error(`Poll ${session.poll_id} of session ${session.id} is gone`);

	const live: Live = {
		sessionId: session.id,
		pollId: session.poll_id,
		pollTitle: session.poll_title,
		expiresAt: session.expires_at.getTime(),
		questions: pub.questions,
		solved: solved.questions,
		index: 0,
		views: new Map()
	};
	lives.set(session.id, live);
	return live;
}

/**
 * Reloads texts and solutions of the running sessions of a poll after it was saved. The structure
 * of a poll with sessions cannot change, so the current question and the views stay valid.
 */
export async function refreshLivesOfPoll(pollId: number): Promise<void> {
	for (const live of [...lives.values()]) {
		if (live.pollId !== pollId) continue;
		const [pub, solved] = await Promise.all([
			getPollWithQuestions(pollId),
			getPollWithQuestions(pollId, { withSolutions: true })
		]);
		if (!pub || !solved || pub.questions.length === 0) continue;

		live.pollTitle = pub.title;
		live.questions = pub.questions;
		live.solved = solved.questions;
		live.index = Math.min(live.index, pub.questions.length - 1);
		publish(live.sessionId, 'question'); // the pages reload and show the new texts
	}
}

/** The live state of a session, loaded on first use. */
export async function getLive(session: SessionWithPoll): Promise<Live> {
	for (const [id, live] of lives) {
		if (live.expiresAt + KEEP_AFTER_END_MS < Date.now()) lives.delete(id); // long over
	}

	const cached = lives.get(session.id);
	if (cached) return cached;

	let pending = loading.get(session.id);
	if (!pending) {
		pending = load(session).finally(() => loading.delete(session.id));
		loading.set(session.id, pending);
	}
	return pending;
}

// ---------------------------------------------------------------------------
// What the pages show
// ---------------------------------------------------------------------------

/** The question of the live session that is currently shown. */
export function currentQuestion(live: Live): PublicQuestionWithOptions {
	return live.questions[live.index];
}

/** Position of the current question and the number of questions. */
export function getProgress(live: Live) {
	return { index: live.index, total: live.questions.length };
}

/** All questions with just what is needed for a list. */
export function getQuestionList(live: Live) {
	return live.questions.map((question) => ({
		id: question.id,
		type: question.type,
		text: question.question_text
	}));
}

/** What the presenter screen shows for the current question. */
export function getView(live: Live): View {
	return live.views.get(currentQuestion(live).id) ?? 'question';
}

/** The solution is shown: voting for the current question is closed. */
export function isRevealed(live: Live): boolean {
	return getView(live) === 'solution';
}

/** The results are shown (in the `results` and the `solution` view). */
export function isShowingResults(live: Live): boolean {
	return getView(live) !== 'question';
}

/** Does the current question have a solution the moderator can reveal? */
export function hasSolution(live: Live): boolean {
	const question = live.solved[live.index];
	return question.solution !== null || question.options.some((option) => option.is_correct);
}

export interface RevealedSolution {
	/** Ids of the correct options (single / multiple) */
	optionIds: number[];
	/** The correct range (slider / number / date / time) */
	range: RangeSolution | null;
}

/** The solution of the current question, but only after it was revealed. Otherwise null. */
export function getSolution(live: Live): RevealedSolution | null {
	if (!isRevealed(live) || !hasSolution(live)) return null;
	const question = live.solved[live.index];
	return {
		optionIds: question.options.filter((option) => option.is_correct).map((option) => option.id),
		range: question.solution
	};
}

/** Number of answers to the current question. */
export function getTotalVotes(live: Live): Promise<number> {
	return countAnswers(live.sessionId, currentQuestion(live).id);
}

/** Results of the current question; with `inSolution` once the solution was revealed. */
export function getCurrentResults(live: Live): Promise<QuestionResults> {
	const question = isRevealed(live) ? live.solved[live.index] : currentQuestion(live);
	return getQuestionResults(live.sessionId, question);
}

// ---------------------------------------------------------------------------
// Participants
// ---------------------------------------------------------------------------

/** Anonymous key of a participant in this session (the cookie id, hashed with the session). */
export function voterKey(voterId: string, sessionId: number): string {
	return createHash('sha256').update(`${sessionId}:${voterId}`).digest('hex');
}

export type VoteResult =
	| { status: 'ok' | 'already-voted' | 'stale-question' | 'closed' | 'ended' }
	| { status: 'invalid'; message: string };

/** `raw` is what `answerFromFormData` returns. Only the first answer of a participant counts. */
export async function castVote(
	live: Live,
	voterId: string,
	questionId: number,
	raw: unknown
): Promise<VoteResult> {
	if (live.expiresAt <= Date.now()) return { status: 'ended' };

	const question = currentQuestion(live);
	if (question.id !== questionId) return { status: 'stale-question' };
	if (live.views.get(question.id) === 'solution') return { status: 'closed' };

	try {
		const result = await submitAnswer(
			live.sessionId,
			question.id,
			voterKey(voterId, live.sessionId),
			raw
		);
		if (result === 'saved') publish(live.sessionId, 'votes');
		return { status: result === 'saved' ? 'ok' : 'already-voted' };
	} catch (error) {
		if (isValidationError(error)) return { status: 'invalid', message: error.message };
		throw error;
	}
}

// ---------------------------------------------------------------------------
// Moderator actions
// ---------------------------------------------------------------------------

/** Shows the question at the index (limited to the existing questions) and informs the clients. */
export function goToQuestion(live: Live, index: number): void {
	const clamped = Math.min(Math.max(index, 0), live.questions.length - 1);
	if (clamped === live.index) return;
	live.index = clamped;
	publish(live.sessionId, 'question');
}

/**
 * Chooses what the presenter screen shows for the current question. Info slides have only
 * the `question` view; the `solution` view needs a solution. It closes voting, the other views
 * open it again.
 */
export function setView(live: Live, view: View): void {
	if (currentQuestion(live).type === 'info') return; // nothing to show results of
	if (view === 'solution' && !hasSolution(live)) return;
	live.views.set(currentQuestion(live).id, view);
	// 'question': participants have to see that voting is closed or open again
	publish(live.sessionId, 'question');
}

/** Deletes all answers and starts again at the first question. */
export async function resetSession(live: Live): Promise<void> {
	await deleteSessionAnswers(live.sessionId);
	live.index = 0;
	live.views.clear();
	publish(live.sessionId, 'question');
}

/**
 * Forgets the live state of sessions that were deleted (admin area). The open pages reload
 * and find no session any more.
 */
export function dropLives(sessionIds: number[]): void {
	for (const id of sessionIds) {
		lives.delete(id);
		publish(id, 'question');
	}
}

/** Ends the session in the database and removes its live state. */
export async function endLive(live: Live): Promise<void> {
	await endSession(live.sessionId);
	live.expiresAt = Date.now();
	publish(live.sessionId, 'question'); // pages reload and see that the session is over
	lives.delete(live.sessionId);
}
