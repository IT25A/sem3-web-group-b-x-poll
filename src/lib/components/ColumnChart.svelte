<script lang="ts">
	/**
	 * Vertical column chart ("Säulendiagramm") for distributions. Each bin is one column with its
	 * count on top. With many columns only every n-th x label is shown so they do not overlap.
	 * Sizes are in `em`, so the chart scales with the font size of its container.
	 */
	import type { Bin } from '#lib/chart-bins.ts';

	let { bins, label }: { bins: Bin[]; label: string } = $props();

	const highest = $derived(Math.max(1, ...bins.map((bin) => bin.count)));
	// at most ~16 visible x labels (13 weeks of a quarter still get one each)
	const labelEvery = $derived(Math.max(1, Math.ceil(bins.length / 16)));
</script>

{#if bins.length === 0}
	<p class="empty">No answers yet.</p>
{:else}
	<figure class="chart" style:--columns={bins.length}>
		<div class="plot" role="img" aria-label={label}>
			{#each bins as bin, index (index)}
				<div class="column" title="{bin.title}: {bin.count}">
					<span class="count" class:zero={bin.count === 0}>{bin.count}</span>
					<div class="bar" style:height="{(bin.count / highest) * 100}%"></div>
				</div>
			{/each}
		</div>
		<div class="axis" aria-hidden="true">
			{#each bins as bin, index (index)}
				<span class:hidden={index % labelEvery !== 0}>{bin.label}</span>
			{/each}
		</div>
		<!-- the same data as text for screen readers -->
		<figcaption class="sr-only">
			{label}:
			{#each bins as bin, index (index)}{bin.title}: {bin.count}{index < bins.length - 1
					? ', '
					: ''}{/each}
		</figcaption>
	</figure>
{/if}

<style>
	.chart {
		margin: 0;
	}

	.plot,
	.axis {
		display: grid;
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
		gap: clamp(2px, 0.6em, 0.75rem);
	}

	.plot {
		height: 13em;
		align-items: end;
		border-bottom: 2px solid var(--color-stroke-default);
	}

	.column {
		height: 100%;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		align-items: center;
		gap: 0.25em;
		min-width: 0;
	}

	.count {
		font-size: 0.8em;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.count.zero {
		visibility: hidden;
	}

	.bar {
		width: 100%;
		max-width: 4em;
		/* keeps a sliver visible for columns that just got their first answer */
		min-height: 2px;
		border-radius: var(--radius-sm, 0.3em) var(--radius-sm, 0.3em) 0 0;
		background: var(--color-background-accent);
		transition: height 0.5s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.axis {
		margin-top: 0.4em;
	}

	.axis span {
		font-size: 0.75em;
		color: var(--color-foreground-secondary);
		text-align: center;
		white-space: nowrap;
		/* wide labels may overflow into hidden neighbours, they stay centred */
		justify-self: center;
		font-variant-numeric: tabular-nums;
	}

	.axis .hidden {
		visibility: hidden;
	}

	.empty {
		color: var(--color-foreground-secondary);
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	@media (prefers-reduced-motion: reduce) {
		.bar {
			transition: none;
		}
	}
</style>
