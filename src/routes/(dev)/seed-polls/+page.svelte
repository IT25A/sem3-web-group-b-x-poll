<script lang="ts">
	let { data } = $props();
</script>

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
