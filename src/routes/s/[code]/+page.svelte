<script lang="ts">
	import { enhance } from '$app/forms';
	import { useLiveUpdates } from '#lib/live.ts';
	import QuestionForm from '#lib/components/QuestionForm.svelte';

	let { data, form } = $props();

	useLiveUpdates(['question']); // participants only care about question changes
</script>

{#if data.ended}
	<h1>Thank you for participating!</h1>
	<p>The session “{data.pollTitle}” has ended.</p>
{:else}
	<h1>{data.question.question_text}</h1>
	{#if data.question.description}<p>{data.question.description}</p>{/if}

	{#if data.question.type === 'info'}
		<p>Waiting for the next question…</p>
	{:else if data.closed}
		<p>Voting for this question is closed. Waiting for the next question…</p>
	{:else if data.hasVoted}
		<p>Thanks, your vote is in. Waiting for the next question…</p>
	{:else}
		<!-- the key resets the fields when the question changes -->
		{#key data.question.id}
			<form method="POST" use:enhance>
				<input type="hidden" name="questionId" value={data.question.id} />
				<QuestionForm question={data.question} />
				<button>Send</button>
			</form>
		{/key}
		{#if form?.message}<p>{form.message}</p>{/if}
	{/if}
{/if}
