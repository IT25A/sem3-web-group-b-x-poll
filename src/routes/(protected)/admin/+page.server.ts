import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** /admin has no page of its own, the user list is the start. */
export const load: PageServerLoad = () => {
	redirect(307, '/admin/users');
};
