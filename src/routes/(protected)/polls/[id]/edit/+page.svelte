<script lang="ts">
	import PollEditor from '#lib/components/editor/PollEditor.svelte';

	const { data } = $props();
</script>

<svelte:head>
	<title>Editor: {data.poll.title}</title>
</svelte:head>

<main>
	<!-- a new editor for every poll, so a draft is never carried over to another poll -->
	{#key data.poll.id}
		<PollEditor poll={data.poll} role={data.role} locked={data.locked} />
	{/key}
</main>

<style>
	main {
		max-width: 48rem;
		margin: 2rem auto;
		padding: 0 1rem;
	}
</style>
