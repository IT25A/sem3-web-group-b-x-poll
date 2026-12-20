import { redirect } from '@sveltejs/kit';
import { auth } from '#lib/server/auth/index.ts';
import type { RequestHandler } from './$types';

/** Logs the user out (deletes the session cookies) and goes back to the start page; a plain form POST, works without JavaScript. */
export const POST: RequestHandler = async ({ request }) => {
	await auth.api.signOut({ headers: request.headers });
	redirect(303, '/');
};
