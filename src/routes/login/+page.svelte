<script lang="ts">
	import { page } from '$app/state';
	import { authClient } from '#lib/auth-client.ts';

	const target = $derived(page.url.searchParams.get('redirect_to'));

	// only allow relative redirects to prevent open redirect vulnerabilities; default is the dashboard
	const redirectTo = $derived(
		target?.startsWith('/') && !target.startsWith('//') ? target : '/dashboard'
	);

	function login() {
		return authClient.signIn.social({ provider: 'oidc', callbackURL: redirectTo });
	}
</script>

<h1>Sign in</h1>
{#if target}
	<p>Access to <i>{redirectTo}</i> is restricted. Please sign in to continue.</p>
{/if}
<button onclick={login}>Sign in with IT25A</button>
