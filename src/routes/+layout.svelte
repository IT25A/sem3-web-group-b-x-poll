<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import '@fontsource-variable/open-sans/index.css';
	import '#lib/styles/variables.css';
	import '#lib/styles/base.css';
	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<!-- SVG icon follows light / dark mode; iOS home screen uses the PNG (light colours) -->
	<link rel="icon" href={favicon} type="image/svg+xml" />
	<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
</svelte:head>

{@render children()}
