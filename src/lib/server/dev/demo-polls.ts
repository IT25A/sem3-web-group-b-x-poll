/** Demo polls for development: `/seed-polls` creates them for the logged-in user. */
import type { PollInput, QuestionInput } from '#lib/question-types.ts';
import { QUESTIONS } from '#lib/server/poll/questions.ts';

/** One question per type (the sample questions of the /poll prototype), with a few solutions. */
function allTypes(): QuestionInput[] {
	return QUESTIONS.map((question): QuestionInput => {
		const input: QuestionInput = {
			type: question.type,
			question_text: question.question_text,
			description: question.description,
			config: question.config,
			options: question.options.map((option) => ({ label: option.label }))
		};
		if (question.type === 'single') input.options![0].is_correct = true;
		if (question.type === 'multiple') {
			input.options![0].is_correct = true;
			input.options![1].is_correct = true;
		}
		if (question.type === 'slider') input.solution = { min: 7, max: 8 };
		if (question.type === 'number') input.solution = { min: 2, max: 4 };
		return input;
	});
}

export const DEMO_POLLS: PollInput[] = [
	{
		title: 'Demo: all question types',
		description: 'One question of every type, some with a correct answer.',
		questions: allTypes()
	},
	{
		title: 'Demo: quick check',
		description: 'Three short questions.',
		questions: [
			{
				type: 'single',
				question_text: 'Is the live poll working?',
				options: [{ label: 'Yes', is_correct: true }, { label: 'No' }, { label: 'Maybe' }]
			},
			{ type: 'rating', question_text: 'How do you like it?' },
			{ type: 'text', question_text: 'Any comments?' }
		]
	},
	{
		title: 'Demo: no questions yet',
		description: 'A poll without questions (the start button is disabled).'
	}
];
