// Inserts dummy polls for development:
//   npm run dummyQuestions             adds all of them once
//   npm run dummyQuestions -- 5        adds 5 polls (more than there are: starts over at the first)
//   npm run dummyQuestions -- --clear  deletes them again
// Owner is the user with DUMMY_USER_ID, or the first user in the database (log in once first).
import { Client } from 'pg';
import { formatIssues, validatePoll } from '../src/lib/question-types.ts';

// --- helpers to keep the data below short -----------------------------------
const single = (text, options, extra = {}) => ({ type: 'single', text, config: {}, options, ...extra });
const multiple = (text, options, min = 1, max = null, extra = {}) =>
	({ type: 'multiple', text, config: { min, max }, options, ...extra });
const ranking = (text, options) => ({ type: 'ranking', text, config: {}, options });
const points = (text, options, total = 100) => ({ type: 'points', text, config: { total }, options });
const matrix = (text, options, scale_min = 1, scale_max = 5) =>
	({ type: 'matrix', text, config: { scale_min, scale_max }, options });
const slider = (text, min, max, step = 1, solution = null) =>
	({ type: 'slider', text, config: { min, max, step }, solution });
const rating = (text, max = 5) => ({ type: 'rating', text, config: { max } });
const number = (text, config = {}, solution = null) => ({
	type: 'number',
	text,
	config: { min: null, max: null, decimals: 0, unit: null, ...config },
	solution
});
const text = (q, max_length = 500, multiline = false) =>
	({ type: 'text', text: q, config: { multiline, max_length } });
const wordcloud = (q, max_entries = 3, max_length = 30) =>
	({ type: 'wordcloud', text: q, config: { max_entries, max_length } });
const date = (q, min = null, max = null, solution = null) =>
	({ type: 'date', text: q, config: { min, max }, solution });
const time = (q, step_minutes = 15, solution = null) =>
	({ type: 'time', text: q, config: { step_minutes }, solution });
const info = (q, description) => ({ type: 'info', text: q, config: {}, description });

// --- the polls ---------------------------------------------------------------
const polls = [
	{
		title: 'Lunch?',
		description: null,
		questions: [single('Pizza or pasta?', ['Pizza', 'Pasta'])]
	},
	{
		title: 'Weekly team check-in',
		description: 'Quick pulse check for the team. Takes about two minutes.',
		questions: [
			rating('How was your week overall?'),
			slider('How stressed do you feel right now?', 0, 10),
			text('Anything blocking you?', 300, true)
		]
	},
	{
		title: 'Introduction to Web Development – Lecture 3: CSS Layouts, Flexbox, Grid and Responsive Design in Practice',
		description:
			'This poll accompanies the third lecture. We will check what you remember from last week, ' +
			'find out which layout techniques you have already used, and collect open questions for the ' +
			'Q&A at the end. Answers are anonymous and do not count towards your grade. Please answer ' +
			'honestly — it helps us adjust the pace of the course.',
		questions: [
			info('Welcome back!', 'Grab a coffee, we start in a minute.'),
			multiple(
				'Which of these have you already used?',
				['Flexbox', 'CSS Grid', 'Floats', 'Container queries', 'Subgrid', 'None of these'],
				1
			),
			single('Which property makes a flex container wrap its items?', ['flex-wrap', 'flex-flow-wrap', 'wrap', 'display: wrap'], {
				correct: [0]
			}),
			matrix('How confident are you with…', ['Flexbox', 'Grid', 'Media queries', 'Container queries']),
			wordcloud('One word: how do you feel about CSS?', 1, 20),
			text('What should we explain again?', 1000, true)
		]
	},
	{
		title: 'Sprint 14 retrospective',
		description: 'What went well, what did not, and what we change next sprint.',
		questions: [
			rating('How satisfied are you with this sprint?', 10),
			text('What went well?', 500, true),
			text('What should we improve?', 500, true),
			points('Where should we spend our improvement time?', ['Tests', 'Documentation', 'Refactoring', 'Tooling'], 100)
		]
	},
	{
		title: 'Christmas party 🎄',
		description: 'Help us plan the end-of-year party!',
		questions: [
			date('Which date suits you best?', '2026-12-01', '2026-12-23'),
			time('When should we start?', 30),
			multiple('What food would you like?', ['Raclette', 'Buffet', 'Pizza', 'Vegan options', 'Dessert bar'], 1, 3),
			single('Secret Santa?', ['Yes, count me in', 'No thanks'])
		]
	},
	{
		title: 'Quiz: Capitals of Europe',
		description: 'Ten seconds per question. No googling!',
		questions: [
			single('Capital of Portugal?', ['Porto', 'Lisbon', 'Madrid', 'Faro'], { correct: [1] }),
			single('Capital of Slovenia?', ['Ljubljana', 'Bratislava', 'Zagreb'], { correct: [0] }),
			single('Capital of Finland?', ['Oslo', 'Helsinki', 'Tallinn', 'Stockholm'], { correct: [1] }),
			multiple('Which of these are capitals?', ['Bern', 'Zurich', 'Vienna', 'Milan', 'Riga'], 1, null, {
				correct: [0, 2, 4]
			}),
			number('How many countries are in the EU?', { min: 0, max: 60 }, { min: 27, max: 27 })
		]
	},
	{
		title: 'Feedback',
		description: '',
		questions: [rating('How did you like the session?'), text('Comments')]
	},
	{
		title: 'Which programming language should we use for the next semester project?',
		description: null,
		questions: [
			ranking('Rank these languages', ['TypeScript', 'Python', 'Java', 'Go', 'Rust', 'C#']),
			single('Frontend framework?', ['Svelte', 'React', 'Vue', 'Angular', 'No framework'])
		]
	},
	{
		title: 'Office climate survey',
		description:
			'We want to know how comfortable you are in the office. The facilities team reads every answer.',
		questions: [
			slider('Preferred room temperature', 16, 26, 0.5, { min: 20, max: 22 }),
			single('Window open or closed?', ['Open', 'Closed', 'Tilted', "Don't care"]),
			matrix('Rate the following', ['Lighting', 'Noise level', 'Air quality', 'Desks', 'Chairs'], 1, 10),
			text('Anything else?', 500, true)
		]
	},
	{
		title: 'Q',
		description: 'Shortest title possible.',
		questions: [single('Yes or no?', ['Yes', 'No'])]
	},
	{
		title: 'Math warm-up',
		description: 'Estimate, do not calculate.',
		questions: [
			number('What is 17 × 23?', {}, { min: 391, max: 391 }),
			number('Square root of 2 (two decimals)', { decimals: 2 }, { min: 1.41, max: 1.42 }),
			slider('What percentage of the earth is covered by water?', 0, 100, 1, { min: 70, max: 72 }),
			number('How far is the moon?', { unit: 'km', min: 0 }, { min: 356000, max: 407000 })
		]
	},
	{
		title: 'Book club: next read',
		description: 'Vote for the book we read in January.',
		questions: [
			ranking('Rank your favourites', ['Project Hail Mary', 'Klara and the Sun', 'The Midnight Library', 'Dune']),
			single('Meeting format?', ['In person', 'Online', 'Hybrid'])
		]
	},
	{
		title: 'Archived: old onboarding survey',
		description: 'Kept for reference only.',
		archived: true,
		questions: [rating('How was your first week?'), text('What was confusing?', 500, true)]
	},
	{
		title: 'Daily stand-up time',
		description: null,
		questions: [
			time('Best time for the daily stand-up?', 15, { from: '09:00', to: '10:00' }),
			multiple('Which days?', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], 1, 5)
		]
	},
	{
		title: 'Brainstorming: name for our poll app',
		description: 'Be creative. Silly names welcome.',
		questions: [
			wordcloud('Suggest up to three names', 3, 25),
			points('Distribute 10 points among the shortlist', ['PollPal', 'VoteBox', 'AskAway', 'Quorum'], 10)
		]
	},
	{
		title: 'Exam preparation – Databases',
		description:
			'Practice questions for the databases exam. Covers normalization, joins, indexes and transactions. ' +
			'The correct answers are revealed after each question.',
		questions: [
			single('Which normal form removes transitive dependencies?', ['1NF', '2NF', '3NF', 'BCNF'], { correct: [2] }),
			multiple('Which are valid JOIN types in PostgreSQL?', ['INNER', 'LEFT', 'OUTER LEFT', 'FULL', 'CROSS'], 1, null, {
				correct: [0, 1, 3, 4]
			}),
			single('What does the I in ACID stand for?', ['Integrity', 'Isolation', 'Index', 'Identity'], { correct: [1] }),
			ranking('Order the steps of a transaction', ['BEGIN', 'Statements', 'COMMIT']),
			matrix('How well do you understand…', ['Normalization', 'Joins', 'Indexes', 'Transactions'])
		]
	},
	{
		title: 'Movie night',
		description: 'Friday, 8 pm, room 204.',
		questions: [
			single('Genre?', ['Comedy', 'Horror', 'Sci-Fi', 'Documentary']),
			rating('How hungry will you be?', 3)
		]
	},
	{
		title: 'Customer satisfaction survey for the new self-service portal (beta)',
		description: 'Your feedback decides which features we build next.',
		questions: [
			rating('How easy was it to find what you needed?', 10),
			single('Did you complete your task?', ['Yes', 'Partly', 'No']),
			points('Which features matter most to you?', ['Invoices', 'Contract changes', 'Support chat', 'Dark mode', 'Mobile app'], 100),
			slider('How likely are you to recommend us?', 0, 10),
			text('What should we improve first?', 2000, true)
		]
	},
	{
		title: 'Empty draft',
		description: 'A poll without questions yet.',
		questions: []
	},
	{
		title: 'Birthday trip',
		description: null,
		questions: [
			date('When should we go?', '2027-03-01', '2027-06-30'),
			single('Where to?', ['Hamburg', 'Amsterdam', 'Copenhagen', 'Prague']),
			number('Budget per person', { unit: '€', min: 0, max: 2000 }),
			info('Thanks!', 'We will send the details by mail.')
		]
	}
];

// --- validate with the app's own rules (also fills in config defaults) --------
const validPolls = polls.map((poll) => {
	const result = validatePoll({
		title: poll.title,
		description: poll.description,
		questions: poll.questions.map((q) => ({
			type: q.type,
			question_text: q.text,
			description: q.description ?? null,
			config: q.config,
			solution: q.solution ?? null,
			options: (q.options ?? []).map((label, i) => ({ label, is_correct: q.correct?.includes(i) ?? false }))
		}))
	});
	if (!result.ok) throw new Error(`Invalid dummy poll "${poll.title}": ${formatIssues(result.issues)}`);
	return { ...result.value, archived: poll.archived ?? false };
});

if (process.argv.includes('--check')) {
	console.log(`All ${validPolls.length} dummy polls are valid.`);
	process.exit(0);
}

// --- how many polls to add (optional first number argument) -------------------
const countArg = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
const count = countArg === undefined ? validPolls.length : Number(countArg);
if (!Number.isInteger(count) || count < 1) {
	console.error(`Invalid number of polls: "${countArg}". Use a whole number of at least 1.`);
	process.exit(1);
}

// --- database ----------------------------------------------------------------
const client = new Client({
	user: process.env.POSTGRES_USER,
	password: process.env.POSTGRES_PASSWORD,
	database: process.env.POSTGRES_DB,
	host: process.env.POSTGRES_HOST,
	port: Number(process.env.POSTGRES_PORT)
});
await client.connect();

try {
	await client.query('BEGIN');

	if (process.argv.includes('--clear')) {
		// Dummy polls are recognised by their titles. Polls that were already run in a
		// session are kept, because their sessions reference them.
		const { rowCount } = await client.query(
			`DELETE FROM polls p
			 WHERE p.title = ANY($1)
			   AND NOT EXISTS (SELECT 1 FROM poll_sessions s WHERE s.poll_id = p.id)`,
			[polls.map((p) => p.title)]
		);
		await client.query('COMMIT');
		console.log(`Deleted ${rowCount} dummy polls.`);
	} else {
		await insertDummyPolls();
		await client.query('COMMIT');
	}
} catch (error) {
	await client.query('ROLLBACK');
	throw error;
} finally {
	await client.end();
}

async function insertDummyPolls() {
	const ownerId =
		Number(process.env.DUMMY_USER_ID) ||
		(await client.query('SELECT id FROM users ORDER BY id LIMIT 1')).rows[0]?.id;
	if (!ownerId) throw new Error('No user found. Log in once (or set DUMMY_USER_ID) before adding dummy polls.');

	for (let i = 0; i < count; i++) {
		const poll = validPolls[i % validPolls.length];
		// spread created/updated over the last weeks so sorting looks realistic
		const daysAgo = count - i;
		const { rows } = await client.query(
			`INSERT INTO polls (owner_id, title, description, created_at, updated_at, archived_at)
			 VALUES ($1, $2, $3, now() - make_interval(days => $4 + 7), now() - make_interval(days => $4),
			         CASE WHEN $5 THEN now() - make_interval(days => $4) END)
			 RETURNING id`,
			[ownerId, poll.title, poll.description, daysAgo, poll.archived]
		);
		const pollId = rows[0].id;

		for (const [position, q] of poll.questions.entries()) {
			const { rows: qRows } = await client.query(
				`INSERT INTO questions (poll_id, position, type, question_text, description, config, solution)
				 VALUES ($1, $2, $3, $4, $5, $6, $7)
				 RETURNING id`,
				[pollId, position, q.type, q.question_text, q.description, q.config, q.solution]
			);
			for (const [optPos, option] of q.options.entries()) {
				await client.query(
					`INSERT INTO question_options (question_id, position, label, is_correct)
					 VALUES ($1, $2, $3, $4)`,
					[qRows[0].id, optPos, option.label, option.is_correct]
				);
			}
		}
	}

	console.log(`Inserted ${count} polls for user ${ownerId}.`);
}
