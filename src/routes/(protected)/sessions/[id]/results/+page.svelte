<script lang="ts">
	import QuestionResults from '#lib/components/QuestionResults.svelte';

	let { data } = $props();
</script>

<p><a href="/dashboard" class="back">← Zurück zum Dashboard</a></p>

<h1>Results: {data.session.poll_title}</h1>
<p>
	{data.participants} participant(s) · started {new Date(data.session.created_at).toLocaleString()}
	{#if data.isActive}· still running (code {data.session.join_code}){/if}
</p>
{#if data.isActive}
	<p><a href="/sessions/{data.session.id}/moderate">Back to the moderator view</a></p>
{/if}

{#each data.questions as { question, results } (question.id)}
	<section>
		<h2>{question.question_text}</h2>
		{#if question.description}<p>{question.description}</p>{/if}
		{#if results.kind !== 'none'}
			<QuestionResults {question} {results} />
			{#if 'inSolution' in results && results.inSolution !== undefined}
				<p>{results.inSolution} of {results.total} answer(s) are in the correct range.</p>
			{/if}
		{/if}
	</section>
{/each}

<style>
	.back {
		display: inline-block;
		padding: 0.25em 0.5em;
		border: 1px solid currentColor;
		border-radius: 0.25em;
		text-decoration: none;
		color: inherit;
	}
</style>
