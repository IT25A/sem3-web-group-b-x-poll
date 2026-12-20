<script lang="ts">
	import { enhance } from '$app/forms';
</script>

<main>
	<form method="post" action="?/create-poll" use:enhance>
		<input type="text" name="title" placeholder="Title" />
		<textarea name="description" placeholder="Description"></textarea>
		<button type="submit">Create Poll</button>
	</form>
</main>

<style>
	main {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		height: 100vh;
	}
</style>
