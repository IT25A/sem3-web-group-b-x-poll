<script lang="ts">
	const { data } = $props();

	const poll = $derived(data.poll);
</script>

{#if poll}
	<main>
		<h1>Editor ({poll.title})</h1>
	</main>
{:else}
	<p>No poll with this ID found.</p>
{/if}
