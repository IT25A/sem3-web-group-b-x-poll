import { upsertUser } from '#lib/server/db/queries/users.ts';

/**
 * Remembers which users are already in the database. Better Auth runs without a database,
 * so the user row is created/updated here; the memo keeps this to one write per login
 * (or per change of name, e-mail or username) instead of one per request.
 */
const knownUsers = new Map<string, { id: number; fingerprint: string }>();

/** Creates or updates the database row of the logged-in user; returns its id (null on error). */
export async function syncUser(user: NonNullable<App.Locals['user']>): Promise<number | null> {
	const fingerprint = JSON.stringify([user.username, user.name, user.email]);
	const known = knownUsers.get(user.sub);
	if (known?.fingerprint === fingerprint) return known.id;

	try {
		const row = await upsertUser({
			sub: user.sub,
			username: user.username,
			name: user.name,
			email: user.email
		});
		knownUsers.set(user.sub, { id: row.id, fingerprint });
		return row.id;
	} catch (error) {
		// a database problem must not break every page, only the pages that need the user id
		console.error('Could not sync user to the database', error);
		return known?.id ?? null;
	}
}

/** Forgets a deleted user, so a new row is created if the person logs in again. */
export function forgetUser(sub: string): void {
	knownUsers.delete(sub);
}
