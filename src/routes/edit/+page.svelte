<script lang="ts">
	const { data } = $props();
</script>

<h1>Edit Poll</h1>
{#if data.poll}
	<h2>{data.poll.title}</h2>
	<p>{data.poll.description}</p>
	{#each data.poll.questions as question}
		<p>{question.question_text}</p>
		<ul>
			{#each question.answers as answer (answer.id)}
				<li>{answer.answer_text}</li>
			{/each}
		</ul>
	{/each}
{:else}
	<p>No poll found.</p>
{/if}
