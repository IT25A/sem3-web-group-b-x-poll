/**
 * Hardcoded sample questions for the live poll example: one per question type.
 *
 * They have the same shape as the questions that come from the database for participants
 * (`PublicQuestionWithOptions`), so the components in `#lib/components` can be styled with
 * this example and later work unchanged with real polls.
 */
import { parseConfig, type QuestionType } from '#lib/question-types.ts';
import type { PublicQuestionWithOptions } from '#lib/server/db/types.ts';

interface Extra {
	description?: string;
	/** Only what differs from the defaults, the rest is filled in by `parseConfig` */
	config?: object;
	options?: string[];
}

let nextId = 1;

function question(type: QuestionType, text: string, extra: Extra = {}): PublicQuestionWithOptions {
	const config = parseConfig(type, extra.config);
	if (!config.ok) throw new Error(`Invalid sample question "${text}"`);

	const id = nextId++;
	return {
		id,
		poll_id: 1,
		position: id,
		type,
		question_text: text,
		description: extra.description ?? null,
		config: config.value,
		options: (extra.options ?? []).map((label, index) => ({
			id: id * 100 + index + 1,
			question_id: id,
			position: index + 1,
			label
		}))
	} as PublicQuestionWithOptions;
}

export const QUESTIONS: PublicQuestionWithOptions[] = [
	question('info', 'Welcome to the live poll example', {
		description: 'This slide has no answer. Use "Next" in the moderator view to continue.'
	}),
	question('single', 'Which editor do you use most?', {
		options: ['VS Code', 'JetBrains IDE', 'Vim / Neovim', 'Something else']
	}),
	question('multiple', 'Which of these languages do you know?', {
		description: 'Choose one or two.',
		config: { min: 1, max: 2 },
		options: ['TypeScript', 'Python', 'Java', 'Rust', 'Go']
	}),
	question('ranking', 'Rank these topics by how much you like them', {
		description: 'Put your favorite first.',
		options: ['Databases', 'Frontend', 'Networking', 'Security']
	}),
	question('points', 'Distribute 100 points on what the next lecture should cover', {
		config: { total: 100 },
		options: ['Testing', 'Deployment', 'Performance']
	}),
	question('matrix', 'How do you rate these things?', {
		description: '1 = bad, 5 = great',
		options: ['The lecture', 'The exercises', 'The tools']
	}),
	question('slider', 'How many hours do you sleep on a normal night?', {
		config: { min: 0, max: 12, step: 0.5 }
	}),
	question('rating', 'How do you like this live poll?', { config: { max: 5 } }),
	question('number', 'How many cups of coffee did you drink today?', {
		config: { min: 0, max: 20, decimals: 0, unit: 'cups' }
	}),
	question('text', 'What would you improve?', {
		config: { multiline: true, max_length: 300 }
	}),
	question('wordcloud', 'Describe this course in up to three words', {
		config: { max_entries: 3, max_length: 20 }
	}),
	question('date', 'When should the next group meeting take place?', {
		config: { min: '2027-01-01', max: '2027-03-31' }
	}),
	question('time', 'At what time do you start working in the morning?', {
		config: { step_minutes: 15 }
	})
];
