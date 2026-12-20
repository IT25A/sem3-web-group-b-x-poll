import { requireLogin } from '#lib/server/auth/guard.ts';

/** Requires a login for all pages in this group and passes the user on. */
export function load(event) {
	const { email, emailVerified, name, username, sub } = requireLogin(event);
	return { user: { email, emailVerified, name, username, sub }, isAdmin: event.locals.isAdmin };
}
