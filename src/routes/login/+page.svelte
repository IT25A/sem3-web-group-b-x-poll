<script lang="ts">
	import { page } from '$app/state';
	import { authClient } from '#lib/auth-client.ts';
	import LiveShell from '#lib/components/LiveShell.svelte';

	const target = $derived(page.url.searchParams.get('redirect_to'));

	// only allow relative redirects to prevent open redirect vulnerabilities; default is the dashboard
	const redirectTo = $derived(
		target?.startsWith('/') && !target.startsWith('//') ? target : '/dashboard'
	);

	let signingIn = $state(false);

	async function login() {
		signingIn = true;
		// on success the browser leaves for the login server; only an error comes back here
		const result = await authClient.signIn.social({ provider: 'oidc', callbackURL: redirectTo });
		if (result?.error) signingIn = false;
	}
</script>

<svelte:head>
	<title>Log in · x-poll</title>
</svelte:head>

<LiveShell homeHref="/">
	<main class="page">
		<section class="card" aria-labelledby="login-title">
			<p class="eyebrow">Log in</p>
			<h1 id="login-title">Welcome to x-poll</h1>
			{#if target}
				<p class="notice" role="status">Please log in to open <code>{redirectTo}</code>.</p>
			{/if}
			<p class="text">
				Log in with your IT25A account to create polls, start live sessions and see your results.
			</p>
			<button class="login" onclick={login} disabled={signingIn}>
				{signingIn ? 'Redirecting…' : 'Log in with IT25A'}
			</button>
			<p class="join">
				Just want to vote? <a href="/#join-code">Join a poll with a code</a> – no account needed.
			</p>
		</section>
	</main>
</LiveShell>

<style>
	.page {
		display: grid;
		place-items: center;
		padding: var(--space-8) var(--space-4);
	}

	.card {
		box-sizing: border-box;
		width: 100%;
		max-width: 28rem;
		padding: var(--space-6) var(--space-5);
		border: 1px solid var(--color-stroke-subtle);
		border-top: 4px solid var(--color-stroke-accent);
		border-radius: var(--radius-lg);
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
		font-size: 1.75rem;
		line-height: 1.2;
	}

	.notice {
		margin: 0 0 var(--space-4);
		padding: var(--space-3) var(--space-4);
		border-left: 4px solid var(--color-stroke-accent);
		background: var(--color-background-secondary);
		color: var(--color-foreground-primary);
	}

	.notice code {
		font-size: 0.9375em;
		overflow-wrap: anywhere;
	}

	.text {
		margin: 0 0 var(--space-5);
		color: var(--color-foreground-secondary);
		line-height: 1.5;
	}

	.login {
		width: 100%;
		padding: var(--space-4);
		border: none;
		border-radius: var(--radius-md);
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
		font: inherit;
		font-size: 1.0625rem;
		font-weight: 600;
		cursor: pointer;
		transition: background-color 0.15s;
	}

	.login:hover:not(:disabled) {
		background: var(--color-state-accent-hover);
	}

	.login:disabled {
		cursor: progress;
		opacity: 0.7;
	}

	.join {
		margin: var(--space-5) 0 0;
		padding-top: var(--space-4);
		border-top: 1px solid var(--color-stroke-subtle);
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
	}

	.join a {
		color: var(--color-foreground-accent);
		font-weight: 600;
	}
</style>
