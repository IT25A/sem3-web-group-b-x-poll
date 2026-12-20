<script lang="ts">
	import { enhance } from '$app/forms';

	let { form } = $props();
</script>

<h1>Welcome to SvelteKit</h1>

<form method="POST" action="?/join" use:enhance>
	<label>
		Join code
		<input
			name="code"
			value={form?.code ?? ''}
			maxlength="6"
			autocomplete="off"
			autocapitalize="characters"
			required
		/>
	</label>
	<button>Join</button>
	{#if form?.message}<p>{form.message}</p>{/if}
</form>

<p>
	Visit <a href="https://svelte.dev/docs/kit">svelte.dev/docs/kit</a> to read the documentation.
</p>
<p>
	Also check out <a href="/oidc-example">the OIDC example</a>.
</p>
<a href="/polls/new"><button> Create new Poll here</button></a>
<p>
	Give our <a href="/poll">SSE live poll prototype</a> a try.
</p>
