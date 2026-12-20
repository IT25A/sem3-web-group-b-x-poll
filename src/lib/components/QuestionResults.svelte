<script lang="ts">
	/**
	 * Shows the results of one question with a chart that fits its type:
	 * bars for choices, a leaderboard for rankings, a donut for distributed points, a scale with
	 * the average for matrix rows, column charts for numbers / dates / times and tag chips for
	 * word clouds. `results` has the shape `QuestionResults` from db/types.ts.
	 * Sizes are in `em`, so the parent decides how big everything is (e.g. the presenter screen).
	 */
	import { dateBins, formatDate, numberBins, timeBins, type Bin } from '#lib/chart-bins.ts';
	import type { PublicQuestionWithOptions, QuestionResults } from '#lib/server/db/types.ts';
	import ColumnChart from './ColumnChart.svelte';

	let { question, results }: { question: PublicQuestionWithOptions; results: QuestionResults } =
		$props();

	const PALETTE_SIZE = 8;

	const round = (value: number | null, digits = 1) =>
		value === null ? '–' : String(Number(value.toFixed(digits)));

	const percent = (value: number) => `${Math.round(value * 100)} %`;

	/**
	 * Donut segments (in percent of the circle) from the average points per option,
	 * with `points`: all points the option got (average × number of answers).
	 */
	function donutSegments(
		options: { optionId: number; label: string; avg: number | null; count: number }[]
	) {
		const sum = options.reduce((total, option) => total + (option.avg ?? 0), 0);
		let offset = 0;
		return options.map((option, index) => {
			const share = sum > 0 ? (option.avg ?? 0) / sum : 0;
			const points = Math.round((option.avg ?? 0) * option.count);
			const segment = { ...option, share, points, offset, color: index % PALETTE_SIZE };
			offset += share * 100;
			return segment;
		});
	}

	/** The columns of a column chart for numeric, date and time results. */
	function binsFor(results: QuestionResults): Bin[] {
		if (results.kind === 'numbers') {
			switch (question.type) {
				case 'rating':
					return numberBins(results.distribution, { min: 1, max: question.config.max, step: 1 });
				case 'slider':
					return numberBins(results.distribution, question.config);
				case 'number':
					return numberBins(results.distribution, {
						min: question.config.min,
						max: question.config.max,
						step: 1 / 10 ** question.config.decimals
					});
			}
		}
		if (results.kind === 'dates' && question.type === 'date') {
			return dateBins(results.distribution, question.config);
		}
		if (results.kind === 'times' && question.type === 'time') {
			return timeBins(results.distribution, question.config.step_minutes);
		}
		return [];
	}
</script>

<div class="results">
	{#if results.kind === 'options'}
		<!-- single / multiple choice: horizontal bars, share of all participants -->
		{#each results.options as option (option.optionId)}
			{@const share = results.total > 0 ? option.count / results.total : 0}
			<div class="bar-row">
				<span class="bar-label">{option.label}</span>
				<div class="track">
					<div class="fill" style:width="{share * 100}%"></div>
				</div>
				<span class="bar-value">
					{option.count}
					<small>{percent(share)}</small>
				</span>
			</div>
		{/each}
	{:else if results.kind === 'ranking'}
		<!-- leaderboard, sorted by average place (1 is the best) -->
		<ol class="ranking">
			{#each results.options as option, index (option.optionId)}
				<li class:top={index === 0}>
					<span class="place">{index + 1}</span>
					<span class="rank-label">{option.label}</span>
					<span class="rank-avg">Ø place {round(option.avgRank)}</span>
				</li>
			{/each}
		</ol>
	{:else if results.kind === 'option_values' && question.type === 'points'}
		<!-- points: share of all distributed points. r = 100 / 2π gives a circumference of 100,
		     so dash lengths are percentages; offset 25 starts the first segment at 12 o'clock -->
		{@const segments = donutSegments(results.options)}
		<div class="donut-layout">
			<svg class="donut" viewBox="0 0 42 42" role="img" aria-label="Share of points">
				<circle class="donut-track" cx="21" cy="21" r="15.9155" />
				{#each segments as segment (segment.optionId)}
					{#if segment.share > 0}
						<circle
							class="donut-segment"
							cx="21"
							cy="21"
							r="15.9155"
							style:stroke="var(--c{segment.color})"
							stroke-dasharray="{segment.share * 100} {100 - segment.share * 100}"
							stroke-dashoffset={25 - segment.offset}
						/>
					{/if}
				{/each}
			</svg>
			<ul class="legend">
				{#each segments as segment (segment.optionId)}
					<li>
						<span class="swatch" style:background="var(--c{segment.color})"></span>
						<span class="legend-label">{segment.label}</span>
						<span class="legend-points">{segment.points} pts</span>
						<strong>{percent(segment.share)}</strong>
					</li>
				{/each}
			</ul>
		</div>
	{:else if results.kind === 'option_values' && question.type === 'matrix'}
		<!-- matrix: per row the average on the answer scale -->
		{@const { scale_min, scale_max } = question.config}
		{@const ticks = Array.from({ length: scale_max - scale_min + 1 }, (_, i) => scale_min + i)}
		<div class="matrix">
			{#each results.options as option (option.optionId)}
				<div class="matrix-row">
					<p class="matrix-label">{option.label}</p>
					<div class="scale">
						<div class="scale-line"></div>
						{#if option.avg !== null}
							<span
								class="marker"
								style:left="{((option.avg - scale_min) / (scale_max - scale_min)) * 100}%"
							>
								{round(option.avg)}
							</span>
						{/if}
					</div>
					<div class="ticks" aria-hidden="true">
						{#each ticks as tick (tick)}<span>{tick}</span>{/each}
					</div>
				</div>
			{/each}
		</div>
	{:else if results.kind === 'numbers'}
		<dl class="stats">
			<div>
				<dt>Average</dt>
				<dd>{round(results.avg)}</dd>
			</div>
			<div>
				<dt>Median</dt>
				<dd>{round(results.median)}</dd>
			</div>
			<div>
				<dt>Min</dt>
				<dd>{round(results.min)}</dd>
			</div>
			<div>
				<dt>Max</dt>
				<dd>{round(results.max)}</dd>
			</div>
		</dl>
		<ColumnChart bins={binsFor(results)} label="Answers per value" />
	{:else if results.kind === 'dates'}
		<ColumnChart bins={binsFor(results)} label="Answers per date" />
		<!-- the exact dates behind the columns, in date order; the most voted are highlighted -->
		{@const most = Math.max(0, ...results.distribution.map((entry) => entry.count))}
		<ul class="dates">
			{#each results.distribution as entry (entry.value)}
				<li class:top={entry.count === most}>
					<time datetime={entry.value}>{formatDate(entry.value)}</time>
					<span class="date-count">{entry.count}</span>
				</li>
			{/each}
		</ul>
	{:else if results.kind === 'times'}
		<ColumnChart bins={binsFor(results)} label="Answers per time" />
	{:else if results.kind === 'texts'}
		<ul class="texts">
			{#each results.entries as entry, index (index)}
				<li>{entry}</li>
			{/each}
		</ul>
	{:else if results.kind === 'words'}
		{@const most = Math.max(1, ...results.words.map((entry) => entry.count))}
		<ul class="words">
			{#each results.words as entry, index (entry.word)}
				<li
					style:--color="var(--c{index % PALETTE_SIZE})"
					style:font-size="{1 + (entry.count / most) * 1.4}em"
				>
					{entry.word}
					{#if entry.count > 1}<small>×{entry.count}</small>{/if}
				</li>
			{/each}
		</ul>
	{/if}

	{#if results.kind !== 'none'}
		<p class="total">{results.total} {results.total === 1 ? 'answer' : 'answers'}</p>
	{/if}
</div>

<style>
	.results {
		/* categorical colours: hues spread around the primary colour */
		--c0: var(--primary);
		--c1: oklch(from var(--primary) 0.7 0.15 calc(h + 140));
		--c2: oklch(from var(--primary) 0.78 0.15 calc(h - 180));
		--c3: oklch(from var(--primary) 0.65 0.18 calc(h + 70));
		--c4: oklch(from var(--primary) 0.68 0.17 calc(h - 120));
		--c5: oklch(from var(--primary) 0.72 0.13 calc(h - 60));
		--c6: oklch(from var(--primary) 0.6 0.12 calc(h + 30));
		--c7: oklch(from var(--primary) 0.75 0.14 calc(h + 100));
	}

	.total {
		margin: 1.2em 0 0;
		color: var(--color-foreground-secondary);
		font-size: 0.85em;
	}

	/* ---------- bars (single / multiple) ---------- */
	.bar-row {
		display: grid;
		grid-template-columns: minmax(6rem, 14em) 1fr minmax(4.5em, auto);
		align-items: center;
		gap: 0.5em 1em;
		margin: 0.6em 0;
	}

	.bar-label {
		font-weight: 500;
		overflow-wrap: anywhere;
	}

	.track {
		height: 1.6em;
		border-radius: var(--radius-sm, 0.4em);
		background: var(--color-background-tertiary);
		overflow: hidden;
	}

	.fill {
		height: 100%;
		border-radius: inherit;
		background: var(--color-background-accent);
		transition: width 0.5s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.bar-value {
		font-weight: 700;
		text-align: end;
		font-variant-numeric: tabular-nums;
	}

	.bar-value small {
		margin-left: 0.3em;
		font-weight: 500;
		color: var(--color-foreground-secondary);
	}

	/* ---------- ranking leaderboard ---------- */
	.ranking {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5em;
	}

	.ranking li {
		display: flex;
		align-items: center;
		gap: 1em;
		padding: 0.6em 1em;
		border-radius: var(--radius-md, 0.6em);
		background: var(--color-background-secondary);
	}

	.ranking li.top {
		background: var(--color-background-accent-subtle);
		font-size: 1.15em;
	}

	.place {
		flex: none;
		display: grid;
		place-items: center;
		width: 2em;
		height: 2em;
		border-radius: 50%;
		background: var(--color-background-tertiary);
		font-weight: 800;
	}

	.top .place {
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
	}

	.rank-label {
		flex: 1;
		font-weight: 600;
	}

	.rank-avg {
		color: var(--color-foreground-secondary);
		font-size: 0.85em;
		font-variant-numeric: tabular-nums;
	}

	/* ---------- donut (points) ---------- */
	.donut-layout {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2em;
	}

	.donut {
		width: 14em;
		max-width: 100%;
	}

	.donut circle {
		fill: none;
		stroke-width: 6;
	}

	.donut-track {
		stroke: var(--color-background-tertiary);
	}

	.donut-segment {
		transition:
			stroke-dasharray 0.5s cubic-bezier(0.22, 1, 0.36, 1),
			stroke-dashoffset 0.5s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.legend {
		flex: 1;
		min-width: 12em;
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.6em;
	}

	.legend li {
		display: flex;
		align-items: center;
		gap: 0.7em;
	}

	.swatch {
		flex: none;
		width: 1em;
		height: 1em;
		border-radius: var(--radius-sm, 0.25em);
	}

	.legend-label {
		flex: 1;
	}

	.legend-points {
		color: var(--color-foreground-secondary);
		font-variant-numeric: tabular-nums;
	}

	/* fixed width so the percentages line up in one column */
	.legend strong {
		min-width: 3.5em;
		text-align: end;
	}

	.legend strong {
		font-variant-numeric: tabular-nums;
	}

	/* ---------- matrix: average on the scale ---------- */
	.matrix {
		display: flex;
		flex-direction: column;
		gap: 1.4em;
	}

	.matrix-label {
		margin: 0 0 0.5em;
		text-align: center;
		font-weight: 600;
	}

	.scale {
		position: relative;
		height: 2.2em;
		margin: 0 1em;
	}

	.scale-line {
		position: absolute;
		top: 50%;
		left: 0;
		right: 0;
		height: 0.4em;
		translate: 0 -50%;
		border-radius: var(--radius-full, 1em);
		background: var(--color-background-tertiary);
	}

	.marker {
		position: absolute;
		top: 50%;
		translate: -50% -50%;
		display: grid;
		place-items: center;
		min-width: 2.2em;
		height: 2.2em;
		padding: 0 0.3em;
		box-sizing: border-box;
		border-radius: var(--radius-full, 1.1em);
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
		font-weight: 700;
		font-size: 0.9em;
		transition: left 0.5s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.ticks {
		display: flex;
		justify-content: space-between;
		margin: 0.3em 1em 0;
		color: var(--color-foreground-secondary);
		font-size: 0.75em;
	}

	/* the tick numbers sit centred under their position on the line */
	.ticks span {
		width: 0;
		display: flex;
		justify-content: center;
	}

	/* ---------- numbers: key figures ---------- */
	.stats {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6em;
		margin: 0 0 1.4em;
	}

	.stats div {
		padding: 0.4em 0.9em;
		border-radius: var(--radius-sm, 0.5em);
		background: var(--color-background-secondary);
	}

	.stats dt {
		color: var(--color-foreground-secondary);
		font-size: 0.75em;
	}

	.stats dd {
		margin: 0;
		font-weight: 700;
		font-size: 1.2em;
		font-variant-numeric: tabular-nums;
	}

	/* ---------- dates: the exact answers under the chart ---------- */
	.dates {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5em;
		margin: 1.2em 0 0;
		padding: 0;
		list-style: none;
		font-size: 0.85em;
	}

	.dates li {
		display: flex;
		align-items: center;
		gap: 0.6em;
		padding: 0.3em 0.4em 0.3em 0.8em;
		border-radius: var(--radius-sm, 0.5em);
		background: var(--color-background-secondary);
		border: 1px solid var(--color-stroke-subtle);
	}

	.dates li.top {
		background: var(--color-background-accent-subtle);
		border-color: var(--color-stroke-accent);
		font-weight: 600;
	}

	.date-count {
		min-width: 1.6em;
		padding: 0 0.4em;
		box-sizing: border-box;
		border-radius: var(--radius-sm, 0.35em);
		background: var(--color-background-tertiary);
		text-align: center;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.top .date-count {
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
	}

	/* ---------- free text ---------- */
	.texts {
		display: flex;
		flex-direction: column;
		gap: 0.5em;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.texts li {
		padding: 0.6em 0.9em;
		border-radius: var(--radius-sm, 0.5em);
		background: var(--color-background-secondary);
	}

	/* ---------- word cloud: every word is its own chip ---------- */
	.words {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 0.5em;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.words li {
		padding: 0.15em 0.6em;
		border-radius: var(--radius-sm, 0.4em);
		border: 1px solid color-mix(in oklch, var(--color) 55%, transparent);
		background: color-mix(in oklch, var(--color) 18%, transparent);
		font-weight: 700;
		line-height: 1.3;
	}

	.words small {
		font-size: 0.55em;
		font-weight: 600;
		color: var(--color-foreground-secondary);
	}

	@media (prefers-reduced-motion: reduce) {
		.fill,
		.marker,
		.donut-segment {
			transition: none;
		}
	}
</style>
