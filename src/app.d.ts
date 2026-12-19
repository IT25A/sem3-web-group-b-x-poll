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
			} | null;
			/** Id of the user in our database (`users.id`), null if logged out or the sync failed */
			userId: number | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
