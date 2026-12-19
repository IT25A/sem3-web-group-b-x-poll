import { fail } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guard.ts';
import { createPoll, listPollsForUser } from '#lib/server/db/queries/polls.ts';
import { formatIssues, isValidationError } from '#lib/question-types.ts';
import type { PollInput, QuestionInput, QuestionType } from '#lib/server/db/types.ts';
import type { Actions, PageServerLoad } from './$types';

// the types this form can create so far
const QUESTION_TYPES: QuestionType[] = ['single', 'multiple', 'text', 'rating'];

export const load: PageServerLoad = async (event) => {
	const user = requireUser(event);
	const polls = await listPollsForUser(user.id);
	return { polls };
};

export const actions = {
	createPoll: async (event) => {
		const user = requireUser(event);
		const formData = await event.request.formData();
		const questionCount = Number(formData.get('questionCount'));

		const questions: QuestionInput[] = [];
		for (let i = 0; i < questionCount; i++) {
			const optionCount = Number(formData.get(`questions/${i}/optionCount`));
			const options: { label: string }[] = [];

			for (let j = 0; j < optionCount; j++) {
				options.push({ label: String(formData.get(`questions/${i}/options/${j}`)) });
			}

			const questionType = String(formData.get(`questions/${i}/type`));
			if (!QUESTION_TYPES.includes(questionType as QuestionType)) {
				return fail(400, { message: `Invalid question type: ${questionType}` });
			}

			questions.push({
				type: questionType as QuestionType,
				question_text: String(formData.get(`questions/${i}/text`)),
				// text and rating questions have no options
				options: questionType === 'single' || questionType === 'multiple' ? options : []
			});
		}

		const input: PollInput = {
			title: String(formData.get('title')),
			description: String(formData.get('description')),
			questions
		};

		try {
			await createPoll(user.id, input);
		} catch (error) {
			if (isValidationError(error)) return fail(400, { message: formatIssues(error.issues) });
			throw error;
		}
	}
} satisfies Actions;
