<script lang="ts">
	/** Shows the results of one question. `results` has the shape `QuestionResults` from db/types.ts. */
	import type { PublicQuestionWithOptions, QuestionResults } from '#lib/server/db/types.ts';

	let { question, results }: { question: PublicQuestionWithOptions; results: QuestionResults } =
		$props();

	const round = (value: number | null) =>
		value === null ? '–' : String(Math.round(value * 100) / 100);
</script>

{#snippet bar(label: string, value: number, max: number, text: string)}
	<div class="row">
		<span class="label">{label}</span>
		<div
			class="bar"
			role="progressbar"
			aria-label={label}
			aria-valuenow={value}
			aria-valuemin="0"
			aria-valuemax={max}
		>
			<div style:width="{max > 0 ? (value / max) * 100 : 0}%"></div>
		</div>
		<span class="value">{text}</span>
	</div>
{/snippet}

<p>{results.total} answer(s)</p>

{#if results.kind === 'options'}
	{#each results.options as option (option.optionId)}
		{@render bar(option.label, option.count, results.total, String(option.count))}
	{/each}
{:else if results.kind === 'ranking'}
	<!-- sorted by average place, 1 is the best -->
	{#each results.options as option (option.optionId)}
		{@render bar(
			option.label,
			option.avgRank === null ? 0 : question.options.length + 1 - option.avgRank,
			question.options.length,
			`Ø place ${round(option.avgRank)}`
		)}
	{/each}
{:else if results.kind === 'option_values'}
	{@const max =
		question.type === 'points'
			? question.config.total
			: question.type === 'matrix'
				? question.config.scale_max
				: 1}
	{#each results.options as option (option.optionId)}
		{@render bar(option.label, option.avg ?? 0, max, `Ø ${round(option.avg)}`)}
	{/each}
{:else if results.kind === 'numbers'}
	<p>
		Average {round(results.avg)} · Median {round(results.median)} · Min {round(results.min)} · Max {round(
			results.max
		)}
	</p>
	{@const most = Math.max(0, ...results.distribution.map((entry) => entry.count))}
	{#each results.distribution as entry (entry.value)}
		{@render bar(String(entry.value), entry.count, most, String(entry.count))}
	{/each}
{:else if results.kind === 'texts'}
	<ul>
		{#each results.entries as entry}
			<li>{entry}</li>
		{/each}
	</ul>
{:else if results.kind === 'words'}
	{@const most = Math.max(1, ...results.words.map((entry) => entry.count))}
	<p class="words">
		{#each results.words as entry (entry.word)}
			<span style:font-size="{1 + entry.count / most}rem">{entry.word}</span>
		{/each}
	</p>
{:else if results.kind === 'dates' || results.kind === 'times'}
	{@const most = Math.max(0, ...results.distribution.map((entry) => entry.count))}
	{#each results.distribution as entry (entry.value)}
		{@render bar(entry.value, entry.count, most, String(entry.count))}
	{/each}
{/if}

<style>
	.row {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin: 0.5rem 0;
	}
	.label {
		width: 12rem;
	}
	.bar {
		height: 1.5rem;
		width: 100%;
		background: #ccc;
	}
	.bar > div {
		height: 100%;
		background: #0a0;
		transition: width 0.3s ease-in-out;
	}
	.words {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
	}
</style>
