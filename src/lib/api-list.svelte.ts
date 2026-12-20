/**
 * A paged list from the JSON API (`{ items, page, limit, total }`) with filters, loaded in the
 * browser. Filters and page are mirrored into the address bar, so a reload or a shared link
 * shows the same list.
 */
import { replaceState } from '$app/navigation';
import { callApi } from '#lib/api-client.ts';
import type { Page } from '#lib/server/db/types.ts';

/** A paged API list with filters, loading state and error; see the module comment. */
export class ApiList<T> {
	/** The current page of results; null until the first answer */
	result = $state<Page<T> | null>(null);
	error = $state<string | null>(null);
	loading = $state(false);
	/** Filter values by query parameter name, e.g. `{ q: 'test', status: 'all' }` */
	filters: Record<string, string> = $state({});
	page = $state(1);

	#endpoint: string;
	#limit: number;
	#defaults: Record<string, string>;
	/** Number of the newest request; older answers are ignored */
	#request = 0;

	/**
	 * @param endpoint e.g. `/api/admin/users`; may carry fixed parameters (`/api/polls?archived=true`)
	 * @param params query of the page URL, to start with its filters and page
	 * @param defaults the filters with their default values (defaults are left out of the URL)
	 */
	constructor(
		endpoint: string,
		params: Pick<URLSearchParams, 'get'>,
		defaults: Record<string, string>,
		limit = 20
	) {
		this.#endpoint = endpoint;
		this.#limit = limit;
		this.#defaults = defaults;
		for (const [name, value] of Object.entries(defaults)) {
			this.filters[name] = params.get(name) ?? value;
		}
		this.page = Math.max(Number.parseInt(params.get('page') ?? '1', 10) || 1, 1);
	}

	/** The query string of the current filters and page, without defaults. */
	#query(): URLSearchParams {
		const params = new URLSearchParams();
		for (const [name, value] of Object.entries(this.filters)) {
			const trimmed = value.trim();
			if (trimmed !== '' && trimmed !== this.#defaults[name]) params.set(name, trimmed);
		}
		if (this.page > 1) params.set('page', String(this.page));
		return params;
	}

	/** Loads the current page; mirrors filters and page into the address bar. */
	async load(): Promise<void> {
		const params = this.#query();
		const query = params.toString();
		replaceState(query ? `?${query}` : location.pathname, {});

		const request = ++this.#request;
		this.loading = true;
		params.set('limit', String(this.#limit));
		const separator = this.#endpoint.includes('?') ? '&' : '?';
		const response = await callApi<Page<T>>('GET', `${this.#endpoint}${separator}${params}`);
		if (request !== this.#request) return; // a newer request is on its way

		this.loading = false;
		if (response.ok) {
			this.result = response.data;
			this.error = null;
		} else {
			this.error = response.error.message;
		}
	}

	/** Applies changed filters: back to the first page. */
	search(): Promise<void> {
		this.page = 1;
		return this.load();
	}

	goTo(page: number): Promise<void> {
		this.page = page;
		return this.load();
	}
}
