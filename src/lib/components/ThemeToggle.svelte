<script lang="ts">
	/** Switches between light, dark and system theme (kept in LocalStorage, see `theme.ts`). */
	import { onMount } from 'svelte';
	import { applyTheme, readTheme, type Theme } from '#lib/theme.ts';

	const OPTIONS: { value: Theme; label: string; icon: string }[] = [
		{ value: 'light', label: 'Light', icon: '☀' },
		{ value: 'dark', label: 'Dark', icon: '☾' },
		{ value: 'system', label: 'System', icon: 'A' }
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

<div class="theme" role="group" aria-label="Colour theme">
	{#each OPTIONS as option (option.value)}
		<button
			type="button"
			aria-pressed={theme === option.value}
			aria-label={option.label}
			title={option.label}
			onclick={() => choose(option.value)}
		>
			<span aria-hidden="true">{option.icon}</span>
		</button>
	{/each}
</div>

<style>
	.theme {
		display: inline-flex;
		flex: none;
		border: 1px solid var(--color-stroke-default);
	}

	button {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		padding: 0;
		border: none;
		background: none;
		color: var(--color-foreground-secondary);
		font: inherit;
		font-size: 0.9375rem;
		font-weight: 700;
		line-height: 1;
		cursor: pointer;
	}

	button + button {
		border-left: 1px solid var(--color-stroke-default);
	}

	button:hover {
		background: var(--color-state-secondary-hover);
		color: var(--color-foreground-primary);
	}

	button[aria-pressed='true'] {
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
	}
</style>
