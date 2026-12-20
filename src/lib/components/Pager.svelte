<script lang="ts">
	/** Previous / next navigation of a paged list (`{ page, limit, total }` of the API). */
	let {
		page,
		limit,
		total,
		disabled = false,
		onpage
	}: {
		/** Current page, 1-based */
		page: number;
		/** Page size */
		limit: number;
		/** Number of matches over all pages */
		total: number;
		/** E.g. while the next page loads */
		disabled?: boolean;
		/** Called with the page to show */
		onpage: (page: number) => void;
	} = $props();

	const pageCount = $derived(Math.max(Math.ceil(total / limit), 1));
	const first = $derived(total === 0 ? 0 : Math.min((page - 1) * limit + 1, total));
	const last = $derived(Math.min(page * limit, total));
</script>

<nav class="pager" aria-label="Pages">
	<span class="range">{first}–{last} of {total}</span>
	<button type="button" disabled={disabled || page <= 1} onclick={() => onpage(page - 1)}>
		← Previous
	</button>
	<span class="current">Page {Math.min(page, pageCount)} of {pageCount}</span>
	<button type="button" disabled={disabled || page >= pageCount} onclick={() => onpage(page + 1)}>
		Next →
	</button>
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

	button {
		padding: 0;
		border: none;
		background: none;
		color: var(--color-foreground-accent);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	button:hover:not(:disabled) {
		text-decoration: underline;
	}

	button:disabled {
		cursor: default;
		opacity: 0.4;
	}
</style>
