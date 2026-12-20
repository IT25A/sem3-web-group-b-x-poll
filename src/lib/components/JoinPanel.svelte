<script lang="ts">
	/**
	 * Sidebar of the presenter screen: QR code and link to join, the join code and the live
	 * number of answers. Expects the spacing tokens of `LiveShell`.
	 */
	let {
		qrSvg,
		joinUrl,
		code = null,
		answers = null
	}: {
		/** SVG markup generated on the server by the qrcode package */
		qrSvg: string;
		joinUrl: string;
		/** Join code to type in, if the session has one */
		code?: string | null;
		/** Number of answers to the current question; null hides the counter (info slides) */
		answers?: number | null;
	} = $props();

	// "https://host/s/ABC123" → "host/s/ABC123", easier to read from the back row
	const shortUrl = $derived(joinUrl.replace(/^https?:\/\//, ''));
</script>

<aside class="join">
	<p class="join-title">Join and vote</p>
	<!-- trusted: generated on our server from our own URL -->
	<div class="qr">{@html qrSvg}</div>
	<p class="url">{shortUrl}</p>
	{#if code}
		<p class="code"><span>Code</span><strong>{code}</strong></p>
	{/if}

	{#if answers !== null}
		<div class="counter">
			<span class="count">{answers}</span>
			<span class="count-label">{answers === 1 ? 'answer' : 'answers'}</span>
		</div>
	{/if}
</aside>

<style>
	.join {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-3);
		align-self: start;
		position: sticky;
		top: var(--space-6);
		padding: var(--space-5);
		border-radius: var(--radius-lg);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
		text-align: center;
	}

	.join-title {
		margin: 0;
		font-weight: 700;
		font-size: 1.125rem;
	}

	/* QR codes need dark modules on a light background, also in dark mode */
	.qr {
		width: 100%;
		padding: var(--space-3);
		box-sizing: border-box;
		border-radius: var(--radius-md);
		background: white;
	}

	.qr :global(svg) {
		display: block;
		width: 100%;
		height: auto;
	}

	.url {
		margin: 0;
		font-weight: 600;
		color: var(--color-foreground-accent);
		overflow-wrap: anywhere;
	}

	.code {
		display: flex;
		flex-direction: column;
		margin: 0;
	}

	.code span {
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
	}

	.code strong {
		font-size: clamp(1.75rem, 2.6vw, 2.5rem);
		font-weight: 800;
		letter-spacing: 0.12em;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}

	.counter {
		display: flex;
		flex-direction: column;
		align-items: center;
		width: 100%;
		margin-top: var(--space-2);
		padding-top: var(--space-4);
		border-top: 1px solid var(--color-stroke-subtle);
	}

	.count {
		font-size: clamp(2.5rem, 4vw, 3.5rem);
		font-weight: 800;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	.count-label {
		color: var(--color-foreground-secondary);
	}

	@media (max-width: 48rem) {
		.join {
			position: static;
		}

		.qr {
			max-width: 14rem;
		}
	}
</style>
