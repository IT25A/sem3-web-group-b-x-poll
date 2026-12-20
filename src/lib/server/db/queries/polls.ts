/**
 * Polls with their questions, options and members.
 *
 * These functions only talk to the database. They do NOT check who is allowed to call them:
 * use `getPollRole` first (owner/editor may edit, any role may view) in the page or action.
 *
 * Writing functions validate their input (config, solution, options) and throw a
 * `ValidationError` with a list of issues if something is wrong.
 */
import { query, queryOne, transaction, type Db } from '../index.ts';
import {
	ValidationError,
	validatePoll,
	validateQuestions,
	type Issue,
	type PollInput,
	type QuestionInput,
	type ValidQuestion
} from '../../../question-types.ts';
import type {
	MemberRole,
	PollListItem,
	PollMember,
	PollRole,
	PollWithQuestions,
	PollWithQuestionsListItem,
	PublicPollWithQuestions
} from '../types.ts';

export class PollNotFoundError extends Error {
	constructor(pollId: number) {
		super(`Poll ${pollId} not found`);
		this.name = 'PollNotFoundError';
	}
}

/** The structure of a poll cannot change once it has been run in a session. */
export class PollLockedError extends Error {
	constructor(pollId: number) {
		super(`Poll ${pollId} already has sessions`);
		this.name = 'PollLockedError';
	}
}

const POLL_COLUMNS = `p.id, p.owner_id, p.title, p.description, p.created_at, p.updated_at, p.archived_at`;

// The role of user $1 on poll p (needs `MEMBER_JOIN` on the same user)
const ROLE_EXPRESSION = `CASE WHEN p.owner_id = $1 THEN 'owner' ELSE m.role END`;
const MEMBER_JOIN = `LEFT JOIN poll_members m ON m.poll_id = p.id AND m.user_id = $1`;

/**
 * SQL subquery: JSON array of the questions of poll `p` with their options.
 * Without solutions the result has no `solution` and no `is_correct` (safe for participants).
 */
function questionsJson(withSolutions: boolean): string {
	const solution = withSolutions ? `, 'solution', q.solution` : '';
	const isCorrect = withSolutions ? `, 'is_correct', o.is_correct` : '';
	return `
		COALESCE((
			SELECT json_agg(
				json_build_object(
					'id', q.id,
					'poll_id', q.poll_id,
					'position', q.position,
					'type', q.type,
					'question_text', q.question_text,
					'description', q.description,
					'config', q.config${solution},
					'options', COALESCE((
						SELECT json_agg(
							json_build_object(
								'id', o.id,
								'question_id', o.question_id,
								'position', o.position,
								'label', o.label${isCorrect}
							) ORDER BY o.position
						)
						FROM question_options o
						WHERE o.question_id = q.id
					), '[]'::json)
				) ORDER BY q.position
			)
			FROM questions q
			WHERE q.poll_id = p.id
		), '[]'::json)`;
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

/** The polls a user owns or is a member of, newest change first. */
export function listPollsForUser(
	userId: number,
	options: { archived?: boolean; limit?: number } = {}
) {
	const params: unknown[] = [userId, options.archived ?? false];
	if (options.limit !== undefined) params.push(options.limit);

	return query<PollListItem>(
		`SELECT ${POLL_COLUMNS},
		        ${ROLE_EXPRESSION} AS role,
		        (SELECT count(*)::int FROM questions q WHERE q.poll_id = p.id) AS question_count
		 FROM polls p
		 ${MEMBER_JOIN}
		 WHERE (p.owner_id = $1 OR m.user_id IS NOT NULL)
		   AND (p.archived_at IS NOT NULL) = $2
		 ORDER BY p.updated_at DESC, p.id DESC
		 ${options.limit !== undefined ? `LIMIT $3` : ''}`,
		params
	);
}

/** Like `listPollsForUser`, but with all questions (without solutions), for overview pages. */
export function listPollsWithQuestionsForUser(userId: number) {
	return query<PollWithQuestionsListItem>(
		`SELECT ${POLL_COLUMNS},
		        ${ROLE_EXPRESSION} AS role,
		        ${questionsJson(false)} AS questions
		 FROM polls p
		 ${MEMBER_JOIN}
		 WHERE (p.owner_id = $1 OR m.user_id IS NOT NULL)
		   AND p.archived_at IS NULL
		 ORDER BY p.updated_at DESC, p.id DESC`,
		[userId]
	);
}

/**
 * One poll with its questions and options.
 * `withSolutions: true` is for editors and moderators, the default is safe for participants.
 */
export function getPollWithQuestions(
	pollId: number,
	options: { withSolutions: true },
	db?: Db
): Promise<PollWithQuestions | null>;
export function getPollWithQuestions(
	pollId: number,
	options?: { withSolutions?: false },
	db?: Db
): Promise<PublicPollWithQuestions | null>;
export function getPollWithQuestions(
	pollId: number,
	options: { withSolutions?: boolean } = {},
	db?: Db
): Promise<PollWithQuestions | PublicPollWithQuestions | null> {
	return queryOne<PollWithQuestions | PublicPollWithQuestions>(
		`SELECT ${POLL_COLUMNS},
		        ${questionsJson(options.withSolutions ?? false)} AS questions
		 FROM polls p
		 WHERE p.id = $1`,
		[pollId],
		db
	);
}

/** The role of a user on a poll, or null if the user has no access. */
export async function getPollRole(pollId: number, userId: number): Promise<PollRole | null> {
	const row = await queryOne<{ role: PollRole | null }>(
		`SELECT CASE WHEN p.owner_id = $2 THEN 'owner' ELSE m.role END AS role
		 FROM polls p
		 LEFT JOIN poll_members m ON m.poll_id = p.id AND m.user_id = $2
		 WHERE p.id = $1`,
		[pollId, userId]
	);
	return row?.role ?? null;
}

/** True once a session was started for the poll. */
export async function isPollLocked(pollId: number, db?: Db): Promise<boolean> {
	const row = await queryOne<{ locked: boolean }>(
		`SELECT EXISTS (SELECT 1 FROM poll_sessions WHERE poll_id = $1) AS locked`,
		[pollId],
		db
	);
	return row?.locked ?? false;
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

async function insertQuestions(db: Db, pollId: number, questions: ValidQuestion[]) {
	for (const [index, question] of questions.entries()) {
		const row = (await queryOne<{ id: number }>(
			`INSERT INTO questions (poll_id, position, type, question_text, description, config, solution)
			 VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
			 RETURNING id`,
			[
				pollId,
				index + 1,
				question.type,
				question.question_text,
				question.description,
				JSON.stringify(question.config),
				question.solution ? JSON.stringify(question.solution) : null
			],
			db
		))!;

		if (question.options.length > 0) {
			// all options of the question in one statement, keeping their order
			await query(
				`INSERT INTO question_options (question_id, position, label, is_correct)
				 SELECT $1::int, t.pos::int, t.label, t.is_correct
				 FROM unnest($2::text[], $3::boolean[]) WITH ORDINALITY AS t(label, is_correct, pos)`,
				[
					row.id,
					question.options.map((option) => option.label),
					question.options.map((option) => option.is_correct)
				],
				db
			);
		}
	}
}

/** Creates a poll with all its questions and options. `input` is validated first. */
export async function createPoll(ownerId: number, input: PollInput): Promise<PollWithQuestions> {
	const result = validatePoll(input);
	if (!result.ok) throw new ValidationError(result.issues);
	const poll = result.value;

	return transaction(async (client) => {
		const row = (await queryOne<{ id: number }>(
			`INSERT INTO polls (owner_id, title, description)
			 VALUES ($1, $2, $3)
			 RETURNING id`,
			[ownerId, poll.title, poll.description],
			client
		))!;
		await insertQuestions(client, row.id, poll.questions);
		return (await getPollWithQuestions(row.id, { withSolutions: true }, client))!;
	});
}

async function lockPoll(db: Db, pollId: number) {
	const row = await queryOne<{ id: number }>(
		`SELECT id FROM polls WHERE id = $1 FOR UPDATE`,
		[pollId],
		db
	);
	if (!row) throw new PollNotFoundError(pollId);
}

/**
 * Replaces ALL questions and options of a poll (structure change). Only possible as long as
 * no session was started, otherwise a `PollLockedError` is thrown.
 * After the first session use `updatePollContent` (texts and solutions) or `duplicatePoll`.
 */
export async function replacePollQuestions(
	pollId: number,
	questions: QuestionInput[]
): Promise<PollWithQuestions> {
	const result = validateQuestions(questions);
	if (!result.ok) throw new ValidationError(result.issues);

	return transaction(async (client) => {
		await lockPoll(client, pollId);
		if (await isPollLocked(pollId, client)) throw new PollLockedError(pollId);

		await query(`DELETE FROM questions WHERE poll_id = $1`, [pollId], client);
		await insertQuestions(client, pollId, result.value);
		await query(`UPDATE polls SET updated_at = now() WHERE id = $1`, [pollId], client);
		return (await getPollWithQuestions(pollId, { withSolutions: true }, client))!;
	});
}

/**
 * Changes that are allowed at any time: everything is optional, questions and options are
 * addressed by id. Nothing here changes how existing answers are interpreted.
 */
export interface PollContentPatch {
	title?: string;
	description?: string | null;
	questions?: {
		id: number;
		question_text?: string;
		description?: string | null;
		/** a range or null to remove it; leave out to keep the current one */
		solution?: unknown;
		options?: { id: number; label?: string; is_correct?: boolean }[];
	}[];
}

/**
 * Updates title, description, question and option texts, correct options and solutions.
 * Works for locked polls too. The result is validated as a whole (the number in an issue path
 * is the position of the question in the poll).
 */
export async function updatePollContent(
	pollId: number,
	patch: PollContentPatch
): Promise<PollWithQuestions> {
	return transaction(async (client) => {
		await lockPoll(client, pollId);
		const existing = (await getPollWithQuestions(pollId, { withSolutions: true }, client))!;
		const issues: Issue[] = [];

		// unknown ids
		const patches = new Map<number, NonNullable<PollContentPatch['questions']>[number]>();
		(patch.questions ?? []).forEach((questionPatch, i) => {
			const question = existing.questions.find((q) => q.id === questionPatch.id);
			if (!question) {
				issues.push({ path: `questions.${i}.id`, message: 'Unknown question' });
				return;
			}
			patches.set(question.id, questionPatch);
			(questionPatch.options ?? []).forEach((optionPatch, j) => {
				if (!question.options.some((option) => option.id === optionPatch.id)) {
					issues.push({ path: `questions.${i}.options.${j}.id`, message: 'Unknown option' });
				}
			});
		});

		// current values with the patch applied, validated like a new poll
		const head = validatePoll({
			title: patch.title ?? existing.title,
			description: patch.description === undefined ? existing.description : patch.description
		});
		if (!head.ok) issues.push(...head.issues);

		const merged: QuestionInput[] = existing.questions.map((question) => {
			const questionPatch = patches.get(question.id);
			return {
				id: question.id,
				type: question.type,
				question_text: questionPatch?.question_text ?? question.question_text,
				description:
					questionPatch?.description === undefined
						? question.description
						: questionPatch.description,
				config: question.config,
				solution:
					questionPatch?.solution === undefined ? question.solution : questionPatch.solution,
				options: question.options.map((option) => {
					const optionPatch = questionPatch?.options?.find((entry) => entry.id === option.id);
					return {
						id: option.id,
						label: optionPatch?.label ?? option.label,
						is_correct: optionPatch?.is_correct ?? option.is_correct
					};
				})
			};
		});
		const questions = validateQuestions(merged);
		if (!questions.ok) issues.push(...questions.issues);

		if (issues.length > 0 || !head.ok || !questions.ok) throw new ValidationError(issues);

		await query(
			`UPDATE polls SET title = $2, description = $3, updated_at = now() WHERE id = $1`,
			[pollId, head.value.title, head.value.description],
			client
		);
		for (const [index, question] of questions.value.entries()) {
			const current = existing.questions[index];
			await query(
				`UPDATE questions
				 SET question_text = $2, description = $3, solution = $4::jsonb
				 WHERE id = $1 AND poll_id = $5`,
				[
					current.id,
					question.question_text,
					question.description,
					question.solution ? JSON.stringify(question.solution) : null,
					pollId
				],
				client
			);
			for (const [optionIndex, option] of question.options.entries()) {
				await query(
					`UPDATE question_options SET label = $2, is_correct = $3
					 WHERE id = $1 AND question_id = $4`,
					[current.options[optionIndex].id, option.label, option.is_correct, current.id],
					client
				);
			}
		}

		return (await getPollWithQuestions(pollId, { withSolutions: true }, client))!;
	});
}

/** Copies a poll (including solutions, without members and sessions) for a new owner. */
export async function duplicatePoll(
	pollId: number,
	ownerId: number,
	options: { title?: string } = {}
): Promise<PollWithQuestions> {
	const original = await getPollWithQuestions(pollId, { withSolutions: true });
	if (!original) throw new PollNotFoundError(pollId);

	return createPoll(ownerId, {
		title: options.title ?? `${original.title.slice(0, 190)} (copy)`,
		description: original.description,
		questions: original.questions.map((question) => ({
			type: question.type,
			question_text: question.question_text,
			description: question.description,
			config: question.config,
			solution: question.solution,
			options: question.options.map((option) => ({
				label: option.label,
				is_correct: option.is_correct
			}))
		}))
	});
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

/** Hides a poll from the lists, results stay. Returns false if it was not found or archived. */
export async function archivePoll(pollId: number): Promise<boolean> {
	const rows = await query(
		`UPDATE polls SET archived_at = now(), updated_at = now()
		 WHERE id = $1 AND archived_at IS NULL
		 RETURNING id`,
		[pollId]
	);
	return rows.length > 0;
}

export async function restorePoll(pollId: number): Promise<boolean> {
	const rows = await query(
		`UPDATE polls SET archived_at = NULL, updated_at = now()
		 WHERE id = $1 AND archived_at IS NOT NULL
		 RETURNING id`,
		[pollId]
	);
	return rows.length > 0;
}

/**
 * Deletes a poll with questions, options and members. Only possible without sessions
 * (throws `PollLockedError` otherwise, archive the poll instead). Returns false if not found.
 */
export function deletePoll(pollId: number): Promise<boolean> {
	return transaction(async (client) => {
		const exists = await queryOne<{ id: number }>(
			`SELECT id FROM polls WHERE id = $1 FOR UPDATE`,
			[pollId],
			client
		);
		if (!exists) return false;
		if (await isPollLocked(pollId, client)) throw new PollLockedError(pollId);
		await query(`DELETE FROM polls WHERE id = $1`, [pollId], client);
		return true;
	});
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

export function listPollMembers(pollId: number) {
	return query<PollMember>(
		`SELECT m.poll_id, m.user_id, m.role, u.name, u.username, u.email
		 FROM poll_members m
		 JOIN users u ON u.id = m.user_id
		 WHERE m.poll_id = $1
		 ORDER BY u.name, u.id`,
		[pollId]
	);
}

/**
 * Adds a member or changes the role of an existing one. The owner cannot be added
 * (returns false then).
 */
export async function addPollMember(
	pollId: number,
	userId: number,
	role: MemberRole
): Promise<boolean> {
	const rows = await query(
		`INSERT INTO poll_members (poll_id, user_id, role)
		 SELECT $1::int, $2::int, $3::text
		 WHERE NOT EXISTS (SELECT 1 FROM polls WHERE id = $1 AND owner_id = $2)
		 ON CONFLICT (poll_id, user_id) DO UPDATE SET role = EXCLUDED.role
		 RETURNING poll_id`,
		[pollId, userId, role]
	);
	return rows.length > 0;
}

export async function setPollMemberRole(
	pollId: number,
	userId: number,
	role: MemberRole
): Promise<boolean> {
	const rows = await query(
		`UPDATE poll_members SET role = $3 WHERE poll_id = $1 AND user_id = $2 RETURNING poll_id`,
		[pollId, userId, role]
	);
	return rows.length > 0;
}

export async function removePollMember(pollId: number, userId: number): Promise<boolean> {
	const rows = await query(
		`DELETE FROM poll_members WHERE poll_id = $1 AND user_id = $2 RETURNING poll_id`,
		[pollId, userId]
	);
	return rows.length > 0;
}

/** Makes another user the owner. The previous owner stays as editor. */
export function transferPollOwnership(pollId: number, newOwnerId: number): Promise<void> {
	return transaction(async (client) => {
		const poll = await queryOne<{ owner_id: number }>(
			`SELECT owner_id FROM polls WHERE id = $1 FOR UPDATE`,
			[pollId],
			client
		);
		if (!poll) throw new PollNotFoundError(pollId);
		if (poll.owner_id === newOwnerId) return;

		await query(
			`DELETE FROM poll_members WHERE poll_id = $1 AND user_id = $2`,
			[pollId, newOwnerId],
			client
		);
		await query(
			`INSERT INTO poll_members (poll_id, user_id, role)
			 VALUES ($1, $2, 'editor')
			 ON CONFLICT (poll_id, user_id) DO UPDATE SET role = 'editor'`,
			[pollId, poll.owner_id],
			client
		);
		await query(
			`UPDATE polls SET owner_id = $2, updated_at = now() WHERE id = $1`,
			[pollId, newOwnerId],
			client
		);
	});
}
