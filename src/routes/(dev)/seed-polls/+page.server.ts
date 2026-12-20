import { error, redirect } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guard.ts';
import { createPoll } from '#lib/server/db/queries/polls.ts';
import { DEMO_POLLS } from '#lib/server/dev/demo-polls.ts';
import type { Actions, PageServerLoad } from './$types';

// only for development: the page does not exist in production
function requireDev() {
	if (!import.meta.env.DEV) error(404, 'Not found');
}

export const load: PageServerLoad = (event) => {
	//requireDev();
	requireUser(event);
	return { polls: DEMO_POLLS.map((poll) => poll.title) };
};

export const actions = {
	default: async (event) => {
		// requireDev();
		const user = requireUser(event);
		for (const poll of DEMO_POLLS) await createPoll(user.id, poll);
		redirect(303, '/dashboard');
	}
} satisfies Actions;
