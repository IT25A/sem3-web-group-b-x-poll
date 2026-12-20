<script lang="ts">
	import { useLiveUpdates } from '#lib/live.ts';
	import QuestionResults from '#lib/components/QuestionResults.svelte';

	let { data } = $props();

	useLiveUpdates(['question', 'votes', 'results']);
</script>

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

<div class="qr">{@html data.qrSvg}</div>
<p>{data.joinUrl}</p>

<style>
	.qr {
		width: 12rem;
	}
</style>
