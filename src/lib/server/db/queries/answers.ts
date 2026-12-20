/**
 * Answers of participants and the results of a session.
 *
 * Participants are anonymous: an answer belongs to a `voterKey` (the random cookie token of the
 * participant) in one session. Whether a question is currently open for answers is live state
 * of the app and not checked here.
 */
import { query, queryOne, transaction } from '../index.ts';
import { parseAnswer, type AnswerInput } from '../../../answer-validation.ts';
import { ValidationError, type QuestionType, type RangeSolution } from '../../../question-types.ts';
import { getPollWithQuestions } from './polls.ts';
import { getSessionById } from './poll-sessions.ts';
import type {
	OptionAverage,
	OptionCount,
	QuestionResults,
	QuestionWithOptions,
	RankedOption,
	SessionResults,
	SubmitAnswerResult,
	ValueCount
} from '../types.ts';

// ---------------------------------------------------------------------------
// Submitting
// ---------------------------------------------------------------------------

interface StoredValue {
	option_id: number | null;
	position: number | null;
	value_number: number | null;
	value_text: string | null;
	value_date: string | null;
	value_time: string | null;
}

const NO_VALUE: StoredValue = {
	option_id: null,
	position: null,
	value_number: null,
	value_text: null,
	value_date: null,
	value_time: null
};

/** One row per `answer_values` row for a validated answer. */
function toStoredValues(answer: AnswerInput): StoredValue[] {
	switch (answer.type) {
		case 'single':
		case 'multiple':
			return answer.optionIds.map((optionId) => ({ ...NO_VALUE, option_id: optionId }));
		case 'ranking':
			return answer.order.map((optionId, index) => ({
				...NO_VALUE,
				option_id: optionId,
				position: index + 1
			}));
		case 'points':
		case 'matrix':
			return answer.values.map((entry) => ({
				...NO_VALUE,
				option_id: entry.optionId,
				value_number: entry.value
			}));
		case 'slider':
		case 'number':
		case 'rating':
			return [{ ...NO_VALUE, value_number: answer.number }];
		case 'text':
			return [{ ...NO_VALUE, value_text: answer.text }];
		case 'wordcloud':
			return answer.texts.map((text) => ({ ...NO_VALUE, value_text: text }));
		case 'date':
			return [{ ...NO_VALUE, value_date: answer.date }];
		case 'time':
			return [{ ...NO_VALUE, value_time: answer.time }];
	}
}

/** The question as needed for validation, only if it belongs to the poll of the session. */
async function getQuestionForSession(sessionId: number, questionId: number) {
	const row = await queryOne<{ type: QuestionType; config: unknown; option_ids: number[] }>(
		`SELECT q.type, q.config,
		        COALESCE(json_agg(o.id ORDER BY o.position) FILTER (WHERE o.id IS NOT NULL), '[]'::json) AS option_ids
		 FROM poll_sessions s
		 JOIN questions q ON q.poll_id = s.poll_id
		 LEFT JOIN question_options o ON o.question_id = q.id
		 WHERE s.id = $1 AND q.id = $2
		 GROUP BY q.id`,
		[sessionId, questionId]
	);
	if (!row) return null;
	return { type: row.type, config: row.config, options: row.option_ids.map((id) => ({ id })) };
}

/**
 * Saves the answer of a participant. `raw` is validated against the question (see
 * `answerFromFormData` and `parseAnswer`), invalid data throws a `ValidationError`.
 * The first answer counts: a second one is ignored and gives `'already_answered'`.
 */
export async function submitAnswer(
	sessionId: number,
	questionId: number,
	voterKey: string,
	raw: unknown
): Promise<SubmitAnswerResult> {
	const question = await getQuestionForSession(sessionId, questionId);
	if (!question) {
		throw new ValidationError([
			{ path: 'questionId', message: 'This question does not belong to the session' }
		]);
	}

	const parsed = parseAnswer(question, raw);
	if (!parsed.ok) throw new ValidationError(parsed.issues);

	return transaction(async (client) => {
		const answer = await queryOne<{ id: number }>(
			`INSERT INTO answers (session_id, question_id, voter_key)
			 VALUES ($1, $2, $3)
			 ON CONFLICT (session_id, question_id, voter_key) DO NOTHING
			 RETURNING id`,
			[sessionId, questionId, voterKey],
			client
		);
		if (!answer) return 'already_answered';

		for (const value of toStoredValues(parsed.value)) {
			await query(
				`INSERT INTO answer_values
				   (answer_id, option_id, position, value_number, value_text, value_date, value_time)
				 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
				[
					answer.id,
					value.option_id,
					value.position,
					value.value_number,
					value.value_text,
					value.value_date,
					value.value_time
				],
				client
			);
		}
		return 'saved';
	});
}

/** What a participant has submitted for a question (same shape as `AnswerInput`), or null. */
export async function getVoterAnswer(
	sessionId: number,
	questionId: number,
	voterKey: string
): Promise<AnswerInput | null> {
	const rows = await query<StoredValue & { type: QuestionType }>(
		`SELECT q.type, av.option_id, av.position,
		        av.value_number::float8 AS value_number, av.value_text,
		        av.value_date::text AS value_date, av.value_time::text AS value_time
		 FROM answers a
		 JOIN questions q ON q.id = a.question_id
		 LEFT JOIN answer_values av ON av.answer_id = a.id
		 WHERE a.session_id = $1 AND a.question_id = $2 AND a.voter_key = $3
		 ORDER BY av.position NULLS LAST, av.id`,
		[sessionId, questionId, voterKey]
	);
	if (rows.length === 0) return null;

	const type = rows[0].type;
	// a row without any value only appears for an answer with no selection
	const values = rows.filter(
		(row) =>
			row.option_id !== null ||
			row.value_number !== null ||
			row.value_text !== null ||
			row.value_date !== null ||
			row.value_time !== null
	);
	const optionIds = values.map((row) => row.option_id as number);

	switch (type) {
		case 'single':
		case 'multiple':
			return { type, optionIds };
		case 'ranking':
			return { type, order: optionIds };
		case 'points':
		case 'matrix':
			return {
				type,
				values: values.map((row) => ({
					optionId: row.option_id as number,
					value: row.value_number as number
				}))
			};
		case 'slider':
		case 'number':
		case 'rating':
			return { type, number: values[0].value_number as number };
		case 'text':
			return { type, text: values[0].value_text as string };
		case 'wordcloud':
			return { type, texts: values.map((row) => row.value_text as string) };
		case 'date':
			return { type, date: values[0].value_date as string };
		case 'time':
			return { type, time: (values[0].value_time as string).slice(0, 5) };
		default:
			return null;
	}
}

/** Number of different participants who answered at least one question. */
export async function countParticipants(sessionId: number): Promise<number> {
	const row = await queryOne<{ count: number }>(
		`SELECT count(DISTINCT voter_key)::int AS count FROM answers WHERE session_id = $1`,
		[sessionId]
	);
	return row?.count ?? 0;
}

/** Number of participants who answered one question. */
export async function countAnswers(sessionId: number, questionId: number): Promise<number> {
	const row = await queryOne<{ count: number }>(
		`SELECT count(*)::int AS count FROM answers WHERE session_id = $1 AND question_id = $2`,
		[sessionId, questionId]
	);
	return row?.count ?? 0;
}

/** Number of answers per question of a session, in one query; questions without answers are missing. */
export async function countAnswersPerQuestion(sessionId: number): Promise<Map<number, number>> {
	const rows = await query<{ question_id: number; count: number }>(
		`SELECT question_id, count(*)::int AS count FROM answers WHERE session_id = $1 GROUP BY question_id`,
		[sessionId]
	);
	return new Map(rows.map((row) => [row.question_id, row.count]));
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

/** What `getQuestionResults` needs; a `QuestionWithOptions` fits. */
export interface ResultQuestion {
	id: number;
	type: QuestionType;
	options: { id: number; label: string }[];
	/** Only pass this after the moderator revealed the answer, it adds `inSolution`. */
	solution?: RangeSolution | null;
}

// the values of one question in one session ($1 = session id, $2 = question id)
const VALUES_OF_QUESTION = `
	FROM answer_values av
	JOIN answers a ON a.id = av.answer_id
	WHERE a.session_id = $1 AND a.question_id = $2`;

// per option: the answer values of one question in one session
const OPTION_VALUES = `
	LEFT JOIN (
		SELECT av.id, av.option_id, av.position, av.value_number
		${VALUES_OF_QUESTION}
	) av ON av.option_id = o.id
	WHERE o.question_id = $2`;

/** Sum of the counts of all values in the (inclusive) range. Works for numbers and ISO strings. */
function countInRange<T extends number | string>(
	distribution: ValueCount<T>[],
	from: T,
	to: T
): number {
	return distribution
		.filter((entry) => entry.value >= from && entry.value <= to)
		.reduce((sum, entry) => sum + entry.count, 0);
}

/** The results of one question in one session, in a shape that fits the question type. */
export async function getQuestionResults(
	sessionId: number,
	question: ResultQuestion
): Promise<QuestionResults> {
	const params = [sessionId, question.id];
	const { total } = (await queryOne<{ total: number }>(
		`SELECT count(*)::int AS total FROM answers WHERE session_id = $1 AND question_id = $2`,
		params
	))!;

	switch (question.type) {
		case 'info':
			return { kind: 'none', total };

		case 'single':
		case 'multiple': {
			const options = await query<OptionCount>(
				`SELECT o.id AS "optionId", o.label, count(av.id)::int AS count
				 FROM question_options o
				 ${OPTION_VALUES}
				 GROUP BY o.id ORDER BY o.position`,
				params
			);
			return { kind: 'options', total, options };
		}

		case 'ranking': {
			const options = await query<RankedOption>(
				`SELECT o.id AS "optionId", o.label,
				        avg(av.position)::float8 AS "avgRank", count(av.id)::int AS count
				 FROM question_options o
				 ${OPTION_VALUES}
				 GROUP BY o.id ORDER BY avg(av.position) NULLS LAST, o.position`,
				params
			);
			return { kind: 'ranking', total, options };
		}

		case 'points':
		case 'matrix': {
			const options = await query<OptionAverage>(
				`SELECT o.id AS "optionId", o.label,
				        avg(av.value_number)::float8 AS avg, count(av.id)::int AS count
				 FROM question_options o
				 ${OPTION_VALUES}
				 GROUP BY o.id ORDER BY o.position`,
				params
			);
			return { kind: 'option_values', total, options };
		}

		case 'slider':
		case 'number':
		case 'rating': {
			const stats = (await queryOne<{
				avg: number | null;
				min: number | null;
				max: number | null;
				median: number | null;
			}>(
				`SELECT avg(av.value_number)::float8 AS avg,
				        min(av.value_number)::float8 AS min,
				        max(av.value_number)::float8 AS max,
				        percentile_cont(0.5) WITHIN GROUP (ORDER BY av.value_number)::float8 AS median
				 ${VALUES_OF_QUESTION}`,
				params
			))!;
			const distribution = await query<ValueCount<number>>(
				`SELECT av.value_number::float8 AS value, count(*)::int AS count
				 ${VALUES_OF_QUESTION}
				 GROUP BY av.value_number ORDER BY av.value_number`,
				params
			);
			const solution = question.solution as { min: number; max: number } | null | undefined;
			return {
				kind: 'numbers',
				total,
				...stats,
				distribution,
				...(solution ? { inSolution: countInRange(distribution, solution.min, solution.max) } : {})
			};
		}

		case 'text': {
			const rows = await query<{ value_text: string }>(
				`SELECT av.value_text
				 ${VALUES_OF_QUESTION}
				 ORDER BY a.created_at DESC, av.id DESC
				 LIMIT 200`,
				params
			);
			return { kind: 'texts', total, entries: rows.map((row) => row.value_text) };
		}

		case 'wordcloud': {
			const words = await query<{ word: string; count: number }>(
				`SELECT lower(trim(av.value_text)) AS word, count(*)::int AS count
				 ${VALUES_OF_QUESTION}
				 GROUP BY 1 ORDER BY count DESC, word
				 LIMIT 100`,
				params
			);
			return { kind: 'words', total, words };
		}

		case 'date': {
			const distribution = await query<ValueCount<string>>(
				`SELECT av.value_date::text AS value, count(*)::int AS count
				 ${VALUES_OF_QUESTION}
				 GROUP BY av.value_date ORDER BY av.value_date`,
				params
			);
			const solution = question.solution as { from: string; to: string } | null | undefined;
			return {
				kind: 'dates',
				total,
				distribution,
				...(solution ? { inSolution: countInRange(distribution, solution.from, solution.to) } : {})
			};
		}

		case 'time': {
			const rows = await query<ValueCount<string>>(
				`SELECT av.value_time::text AS value, count(*)::int AS count
				 ${VALUES_OF_QUESTION}
				 GROUP BY av.value_time ORDER BY av.value_time`,
				params
			);
			// stored as HH:MM:SS, the app works with HH:MM
			const distribution = rows.map((row) => ({ value: row.value.slice(0, 5), count: row.count }));
			const solution = question.solution as { from: string; to: string } | null | undefined;
			return {
				kind: 'times',
				total,
				distribution,
				...(solution ? { inSolution: countInRange(distribution, solution.from, solution.to) } : {})
			};
		}
	}
}

/**
 * Results of a whole session for the results page: every question of the poll with its
 * results and solution. Only for moderators and poll members (check `getSessionAccess`).
 */
export async function getSessionResults(sessionId: number): Promise<SessionResults | null> {
	const session = await getSessionById(sessionId);
	if (!session) return null;

	const poll = await getPollWithQuestions(session.poll_id, { withSolutions: true });
	if (!poll) return null;

	const questions: { question: QuestionWithOptions; results: QuestionResults }[] = [];
	for (const question of poll.questions) {
		questions.push({ question, results: await getQuestionResults(sessionId, question) });
	}

	return { session, participants: await countParticipants(sessionId), questions };
}
