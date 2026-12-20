import { requireUser } from '#lib/server/auth/guard.ts';
import { createPoll } from '#lib/server/db/queries/polls.ts';
import type { Actions, PageServerLoad } from './$types';
import { fail, redirect } from '@sveltejs/kit';

export const load: PageServerLoad = async (event) => {
	const user = requireUser(event);
};

export const actions = {
	'create-poll': async (event) => {
		const user = requireUser(event);
		const formData = await event.request.formData();

		const title = String(formData.get('title')).trim();
		let description: string | null = String(formData.get('description')).trim();

		if (title.length === 0) {
			return fail(400, { message: 'Title is required' });
		}

		if (description.length === 0) {
			description = null;
		}

		let pollId: number;
		try {
			const newPoll = await createPoll(user.id, { title, description });
			pollId = newPoll.id;
		} catch (error) {
			return fail(500, { message: 'Failed to create poll' });
		}
		return redirect(303, `/polls/${pollId}/edit`);
	}
} satisfies Actions;
