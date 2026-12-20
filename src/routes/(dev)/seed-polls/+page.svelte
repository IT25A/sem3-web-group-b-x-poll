<script lang="ts">
	let { data } = $props();
</script>

<svelte:head>
	<title>Seed polls - Dev - x-poll</title>
</svelte:head>

<h1>Create demo polls</h1>
<p>Development only. Creates these polls for you:</p>
<ul>
	{#each data.polls as title}
		<li>{title}</li>
	{/each}
</ul>

<form method="POST">
	<button>Create demo polls</button>
</form>
