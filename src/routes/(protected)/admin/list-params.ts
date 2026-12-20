/** Reads `?q=` and `?page=` of the admin lists. */
export function readListParams(url: URL) {
	const search = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const page = Math.max(Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1, 1);
	return { search, page, pageSize: 25 };
}
