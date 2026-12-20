/** A minimal SvelteKit `RequestEvent` for calling API handlers in tests. */
import type { RequestEvent } from '@sveltejs/kit';

export interface FakeEventOptions {
	method?: string;
	url?: string;
	params?: Record<string, string>;
	/** Sent as the request body; objects are turned into JSON */
	body?: unknown;
	/** Logged in as this user (database id); omit for a logged-out request */
	userId?: number;
	isAdmin?: boolean;
}

export function fakeEvent(options: FakeEventOptions = {}): RequestEvent {
	const url = new URL(options.url ?? '/api', 'http://localhost');
	const body =
		options.body === undefined
			? undefined
			: typeof options.body === 'string'
				? options.body
				: JSON.stringify(options.body);
	const loggedIn = options.userId !== undefined;
	return {
		url,
		params: options.params ?? {},
		request: new Request(url, { method: options.method ?? (body ? 'POST' : 'GET'), body }),
		locals: {
			user: loggedIn
				? { sub: `sub-${options.userId}`, name: 'Test User', email: 't@example.org' }
				: null,
			userId: loggedIn ? options.userId : null,
			isAdmin: options.isAdmin ?? false
		}
	} as unknown as RequestEvent;
}

/** The JSON body of a response (or null for an empty one). */
export async function bodyOf(response: Response): Promise<any> {
	const text = await response.text();
	return text ? JSON.parse(text) : null;
}
