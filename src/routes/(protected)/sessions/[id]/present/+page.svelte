<script lang="ts">
	import { useLiveUpdates } from '#lib/live.ts';
	import QuestionResults from '#lib/components/QuestionResults.svelte';

	let { data } = $props();

	useLiveUpdates(['question', 'votes', 'results']);

	const correctLabels = $derived(
		!data.ended && data.solution
			? data.question.options
					.filter((option) => data.solution?.optionIds.includes(option.id))
					.map((option) => option.label)
			: []
	);
</script>

{#if data.ended}
	<h1>The poll session has ended.</h1>
	<p>Thank you for participating!</p>
{:else}
	<h1>{data.question.question_text}</h1>
	{#if data.question.description}<p>{data.question.description}</p>{/if}

	{#if data.question.type !== 'info'}
		<p>{data.totalVotes} vote(s) received</p>
	{/if}

	{#if data.results}
		<QuestionResults question={data.question} results={data.results} />
	{:else if data.question.options.length > 0}
		<ul>
			{#each data.question.options as option (option.id)}
				<li>{option.label}</li>
			{/each}
		</ul>
	{/if}

	{#if data.solution}
		<h2>Correct answer</h2>
		{#if correctLabels.length > 0}
			<ul>
				{#each correctLabels as label}
					<li>{label}</li>
				{/each}
			</ul>
		{/if}
		{#if data.solution.range}
			{@const range = data.solution.range}
			<p>
				{'min' in range ? `${range.min} to ${range.max}` : `${range.from} to ${range.to}`}
			</p>
		{/if}
	{/if}

	<p>Code <strong>{data.code}</strong></p>
	<div class="qr">{@html data.qrSvg}</div>
	<p>{data.joinUrl}</p>
{/if}

<style>
	.qr {
		width: 12rem;
	}
</style>
