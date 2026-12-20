import { fail, redirect } from '@sveltejs/kit';
import { getSessionByCode } from '#lib/server/db/queries/poll-sessions.ts';
import type { Actions } from './$types';

export const actions = {
	/** The code field of the start page: checks the code and opens the participant page. */
	join: async ({ request }) => {
		const form = await request.formData();
		const code = String(form.get('code') ?? '').replace(/\s/g, '');

		const session = await getSessionByCode(code);
		if (!session) return fail(404, { message: 'Code not found or session ended.', code });

		redirect(303, `/s/${session.join_code}`);
	}
} satisfies Actions;
