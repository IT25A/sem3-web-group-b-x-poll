<script lang="ts">
	/** Log-out button; posts to /logout, so it also works without JavaScript. Style it via `class`. */
	let { label = 'Log out', class: className = '' }: { label?: string; class?: string } = $props();
</script>

<form method="POST" action="/logout" class="logout">
	<button class={className}>{label}</button>
</form>

<style>
	.logout {
		display: contents;
	}
</style>
