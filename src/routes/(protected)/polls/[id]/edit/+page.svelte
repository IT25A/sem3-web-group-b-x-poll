<script lang="ts">
	import AppShell from '#lib/components/AppShell.svelte';
	import PollEditor from '#lib/components/editor/PollEditor.svelte';

	const { data } = $props();
</script>

<svelte:head>
	<title>{data.poll.title} · Editor · x-poll</title>
</svelte:head>

<AppShell view="Editor" width="medium">
	<!-- a new editor for every poll, so a draft is never carried over to another poll -->
	{#key data.poll.id}
		<PollEditor poll={data.poll} role={data.role} locked={data.locked} />
	{/key}
</AppShell>
