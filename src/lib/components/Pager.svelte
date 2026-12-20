<script lang="ts">
	/** Previous / next navigation of a paged list; keeps the other query parameters (search, filter). */
	import { page as pageState } from '$app/state';

	let {
		page,
		pageSize,
		total
	}: {
		/** Current page, 1-based */
		page: number;
		pageSize: number;
		/** Number of matches over all pages */
		total: number;
	} = $props();

	const pageCount = $derived(Math.max(Math.ceil(total / pageSize), 1));
	const first = $derived(total === 0 ? 0 : (page - 1) * pageSize + 1);
	const last = $derived(Math.min(page * pageSize, total));

	function hrefFor(target: number) {
		const params = new URLSearchParams(pageState.url.search);
		if (target <= 1) params.delete('page');
		else params.set('page', String(target));
		const query = params.toString();
		return query ? `?${query}` : pageState.url.pathname;
	}
</script>

<nav class="pager" aria-label="Pages">
	<span class="range">{first}–{last} of {total}</span>
	{#if page > 1}
		<a href={hrefFor(page - 1)} rel="prev">← Previous</a>
	{:else}
		<span class="disabled" aria-hidden="true">← Previous</span>
	{/if}
	<span class="current">Page {Math.min(page, pageCount)} of {pageCount}</span>
	{#if page < pageCount}
		<a href={hrefFor(page + 1)} rel="next">Next →</a>
	{:else}
		<span class="disabled" aria-hidden="true">Next →</span>
	{/if}
</nav>

<style>
	.pager {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: var(--space-4, 1rem);
		margin-top: var(--space-4, 1rem);
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
		font-variant-numeric: tabular-nums;
	}

	.range {
		margin-right: auto;
	}

	a {
		color: var(--color-foreground-accent);
		font-weight: 600;
		text-decoration: none;
	}

	a:hover {
		text-decoration: underline;
	}

	.disabled {
		opacity: 0.4;
	}
</style>
