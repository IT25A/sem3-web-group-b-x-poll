<script lang="ts">
	import '#lib/variables.css';
	import '#lib/base.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>
<nav>
	<a href="/">X-poll</a>
</nav>
{@render children()}

<style>
	:global(.tempBox) {
		border: 1px solid black;
	}
	nav {
		background-color: var(--color-background-secondary);
		width: 100%;
		margin: 0;
		font-weight: bold;
		font-size: 1.5rem;
		a {
			display: inline-block;
			text-decoration: none;
			padding: 0.5rem;
			color: var(--color-foreground-primary);
		}
	}
</style>
