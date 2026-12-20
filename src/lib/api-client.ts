/** Calls of the JSON API (`/api/...`) from the browser. */
import type { Issue } from '#lib/question-types.ts';

/** The `error` of an API answer (see `src/lib/server/api.ts`). */
export interface ApiFailure {
	code: string;
	message: string;
	issues?: Issue[];
}

export type ApiResult<T> =
	| { ok: true; status: number; data: T }
	| { ok: false; status: number; error: ApiFailure };

/**
 * Sends a request to the API and returns the answer as a result. It never throws: a server
 * that cannot be reached is a failure with status `0`. `body` is sent as JSON.
 */
export async function callApi<T = unknown>(
	method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
	url: string,
	body?: unknown
): Promise<ApiResult<T>> {
	try {
		const response = await fetch(url, {
			method,
			headers: body === undefined ? undefined : { 'content-type': 'application/json' },
			body: body === undefined ? undefined : JSON.stringify(body)
		});

		let data: any = null;
		try {
			const text = await response.text();
			data = text ? JSON.parse(text) : null;
		} catch {
			// not JSON (e.g. an error page of a proxy)
		}

		if (response.ok) return { ok: true, status: response.status, data: data as T };
		const error: ApiFailure = data?.error ?? {
			code: 'error',
			message: `The request failed (${response.status})`
		};
		return { ok: false, status: response.status, error };
	} catch {
		return {
			ok: false,
			status: 0,
			error: { code: 'network', message: 'The server cannot be reached' }
		};
	}
}
