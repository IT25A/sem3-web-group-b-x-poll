// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			user: {
				email: string;
				emailVerified: boolean;
				name: string;
				username: string;
				sub: string;
				/** OIDC groups; missing for sessions from before the groups scope was requested */
				groups?: string[] | null;
			} | null;
			/** Id of the user in our database (`users.id`), null if logged out or the sync failed */
			userId: number | null;
			/** Member of the ADMIN_GROUP OIDC group */
			isAdmin: boolean;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
