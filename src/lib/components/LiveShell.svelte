<script lang="ts">
	/**
	 * Shared shell of all live views (vote, presentation, moderator, results), used by the
	 * /poll prototype and the real sessions: brand bar, page background, font and the
	 * spacing / shape tokens the views use.
	 * Colours come from the global tokens in variables.css; in dark mode these views use their
	 * own lime accent (see the `data-palette` styles below).
	 */
	import '@fontsource-variable/schibsted-grotesk/index.css';
	import type { Snippet } from 'svelte';

	let {
		view = null,
		homeHref = null,
		meta,
		children
	}: {
		/** Name of the view in the bar, e.g. "Moderator" */
		view?: string | null;
		/** Where the logo links to; null for a plain logo (participants should not leave) */
		homeHref?: string | null;
		/** Extra info on the right side of the bar, e.g. poll title and join code */
		meta?: Snippet;
		children: Snippet;
	} = $props();
</script>

<!-- data-palette makes variables.css recalculate the colour tokens for this subtree -->
<div class="live" data-palette="lime">
	<header class="topbar">
		<svelte:element
			this={homeHref ? 'a' : 'span'}
			class="brand"
			href={homeHref ?? undefined}
			aria-label={homeHref ? 'x-poll, back to the overview' : undefined}
		>
			<span class="logo" aria-hidden="true">x</span>
			<span>x-poll</span>
		</svelte:element>
		{#if view}
			<span class="view-name">{view}</span>
		{/if}
		{#if meta}
			<div class="meta">{@render meta()}</div>
		{/if}
	</header>

	{@render children()}
</div>

<style>
	.live {
		/* spacing scale */
		--space-1: 0.25rem;
		--space-2: 0.5rem;
		--space-3: 0.75rem;
		--space-4: 1rem;
		--space-5: 1.5rem;
		--space-6: 2rem;
		--space-8: 3rem;

		/* shapes: boxes (cards, fields, buttons, labels) have hard edges. Components use these
		   tokens (with a rounded fallback for other pages), so the corners can be brought back
		   here in one place. Circular badges (✓, numbers) stay round on purpose. */
		--radius-sm: 0;
		--radius-md: 0;
		--radius-lg: 0;
		--radius-full: 0;

		/* elevation: soft in light mode, nearly invisible in dark mode */
		--shadow-card:
			0 1px 2px light-dark(oklch(0% 0 0 / 0.06), oklch(0% 0 0 / 0.4)),
			0 4px 16px light-dark(oklch(0% 0 0 / 0.06), oklch(0% 0 0 / 0.3));

		--ease-out: cubic-bezier(0.22, 1, 0.36, 1);

		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		background: var(--color-background-secondary);
		color: var(--color-foreground-primary);
		/* only the live views use this font, the rest of the app keeps Open Sans (base.css) */
		font-family: 'Schibsted Grotesk Variable', 'Open Sans Variable', system-ui, sans-serif;
	}

	/* ---------- dark mode: lime accent with near-neutral greys ----------
	   variables.css recalculates all colour tokens on [data-palette] elements from their own
	   --primary / --neutral, so overriding these two recolours the whole live view.
	   Light mode keeps the team's default blue. */
	.live {
		--accent-dark: oklch(88% 0.2 125);
		/* chroma of the dark greys: 0 = pure grey, 0.015 = as tinted as the team default */
		--grey-tint: 0.002;
	}

	@media (prefers-color-scheme: dark) {
		:global(:root:not([data-theme='light'])) .live {
			--primary: var(--accent-dark);
			--neutral: oklch(from var(--accent-dark) 50% var(--grey-tint) h);
		}
	}
	:global(:root[data-theme='dark']) .live {
		--primary: var(--accent-dark);
		--neutral: oklch(from var(--accent-dark) 50% var(--grey-tint) h);
	}

	/* form controls do not inherit the font by default */
	.live :global(:is(button, input, select, textarea)) {
		font-family: inherit;
	}

	.topbar {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-5);
		background: var(--color-background-primary);
		border-bottom: 1px solid var(--color-stroke-subtle);
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		font-weight: 700;
		font-size: 1.125rem;
		color: var(--color-foreground-primary);
		text-decoration: none;
	}

	.logo {
		display: grid;
		place-items: center;
		width: 1.75rem;
		height: 1.75rem;
		border-radius: var(--radius-sm);
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
		font-weight: 800;
		line-height: 1;
	}

	.view-name {
		color: var(--color-foreground-secondary);
		font-weight: 500;
		padding-left: var(--space-3);
		border-left: 1px solid var(--color-stroke-default);
	}

	.meta {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-width: 0;
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
	}

	@media (max-width: 30rem) {
		.topbar {
			padding: var(--space-3) var(--space-4);
		}
	}
</style>
