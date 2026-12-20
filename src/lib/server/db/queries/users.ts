import { query, queryOne } from '../index.ts';
import type { NewUser, User } from '../types.ts';

const USER_COLUMNS = 'id, sub, username, name, email, created_at';

/**
 * Creates the user on the first login and updates name, username and e-mail on later ones.
 * People are identified by the OIDC subject (`sub`) of the identity provider.
 */
export async function upsertUser(user: NewUser): Promise<User> {
	return (await queryOne<User>(
		`INSERT INTO users (sub, username, name, email)
		 VALUES ($1, $2, $3, $4)
		 ON CONFLICT (sub) DO UPDATE
		 SET username = EXCLUDED.username,
		     name = EXCLUDED.name,
		     email = EXCLUDED.email
		 RETURNING ${USER_COLUMNS}`,
		[user.sub, user.username ?? null, user.name, user.email ?? null]
	))!;
}

/** Finds a user by database id. */
export function getUserById(id: number) {
	return queryOne<User>(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
}

/** Finds a user by the OIDC subject. */
export function getUserBySub(sub: string) {
	return queryOne<User>(`SELECT ${USER_COLUMNS} FROM users WHERE sub = $1`, [sub]);
}

/**
 * Finds people by name, username or e-mail (for adding members or moderators).
 * Only people who have logged in at least once exist here.
 * With `excludePollId` the owner and the members of that poll are left out.
 */
export function searchUsers(
	term: string,
	options: { excludePollId?: number; limit?: number } = {}
) {
	const pattern = `%${term.trim().replace(/[\\%_]/g, '\\$&')}%`;
	return query<User>(
		`SELECT ${USER_COLUMNS}
		 FROM users u
		 WHERE (u.name ILIKE $1 OR u.username ILIKE $1 OR u.email ILIKE $1)
		   AND ($2::int IS NULL OR (
		         NOT EXISTS (SELECT 1 FROM poll_members m WHERE m.poll_id = $2 AND m.user_id = u.id)
		         AND NOT EXISTS (SELECT 1 FROM polls p WHERE p.id = $2 AND p.owner_id = u.id)
		       ))
		 ORDER BY u.name, u.id
		 LIMIT $3`,
		[pattern, options.excludePollId ?? null, options.limit ?? 10]
	);
}
