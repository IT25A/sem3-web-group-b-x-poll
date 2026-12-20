<script lang="ts">
	/** Switches between light, dark and system theme (kept in LocalStorage, see `theme.ts`). */
	import { onMount } from 'svelte';
	import { applyTheme, readTheme, type Theme } from '#lib/theme.ts';

	const OPTIONS: { value: Theme; label: string }[] = [
		{ value: 'light', label: 'Hell' },
		{ value: 'dark', label: 'Dunkel' },
		{ value: 'system', label: 'System' }
	];

	let theme = $state<Theme>('system');

	onMount(() => {
		theme = readTheme(localStorage);
	});

	function choose(value: Theme) {
		theme = value;
		applyTheme(value, localStorage, document.documentElement);
	}
</script>

<div class="theme" role="group" aria-label="Farbschema">
	{#each OPTIONS as option (option.value)}
		<button
			type="button"
			aria-pressed={theme === option.value}
			onclick={() => choose(option.value)}
		>
			{option.label}
		</button>
	{/each}
</div>

<style>
	.theme {
		display: inline-flex;
		gap: 0.25rem;
	}
	button[aria-pressed='true'] {
		font-weight: bold;
		text-decoration: underline;
	}
</style>
