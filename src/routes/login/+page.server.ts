import { redirect } from '@sveltejs/kit';

/** Sends users who are already signed in away from the login page. */
export function load({ locals }) {
	if (locals.user) redirect(303, '/dashboard');
}
