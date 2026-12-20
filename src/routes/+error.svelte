<script lang="ts">
	/** Error page of all routes (404, 403, 500 ...), in the same shell as the other pages. */
	import { page } from '$app/state';
	import LiveShell from '#lib/components/LiveShell.svelte';

	const TITLES: Record<number, string> = {
		403: 'No access',
		404: 'Page not found'
	};

	/** SvelteKit's own messages only repeat the title */
	const DEFAULT_MESSAGES = ['Not Found', 'Internal Error', 'Forbidden'];

	let title = $derived(TITLES[page.status] ?? 'Something went wrong');
	let message = $derived(
		page.error?.message && !DEFAULT_MESSAGES.includes(page.error.message)
			? page.error.message
			: null
	);
</script>

<svelte:head>
	<title>{title} - x-poll</title>
</svelte:head>

<LiveShell homeHref="/">
	<main class="page">
		<article class="card">
			<p class="eyebrow">Error {page.status}</p>
			<h1>{title}</h1>
			{#if message}
				<p>{message}</p>
			{/if}
			<p class="back"><a href="/">← Back to the start page</a></p>
		</article>
	</main>
</LiveShell>

<style>
	.page {
		display: grid;
		justify-items: center;
		padding: var(--space-8) var(--space-4);
	}

	.card {
		box-sizing: border-box;
		width: 100%;
		max-width: 36rem;
		padding: var(--space-6) var(--space-5);
		border: 1px solid var(--color-stroke-subtle);
		border-top: 4px solid var(--color-stroke-accent);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
	}

	.eyebrow {
		margin: 0 0 var(--space-3);
		color: var(--color-foreground-accent);
		font-size: 0.875rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0 0 var(--space-4);
		font-size: clamp(1.75rem, 4vw, 2.25rem);
		line-height: 1.15;
	}

	p {
		margin: 0;
		color: var(--color-foreground-secondary);
		line-height: 1.6;
	}

	.back {
		margin-top: var(--space-5);
	}

	.back a {
		color: var(--color-foreground-accent);
		font-weight: 600;
		text-decoration: none;
	}

	.back a:hover {
		text-decoration: underline;
	}
</style>
