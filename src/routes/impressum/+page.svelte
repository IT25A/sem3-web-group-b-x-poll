<script lang="ts">
	/**
	 * Legal notice of the student project. Non-commercial, so § 5 DDG (full Impressum with
	 * address) does not apply; name and e-mail are given voluntarily.
	 */
	import LiveShell from '#lib/components/LiveShell.svelte';

	const RESPONSIBLE = ['Hendrik Bernhardt', 'Jendrik Riedel', 'Melvin Focke'];
	const EMAIL = 'hendrik.bernhardt@web.de';
</script>

<svelte:head>
	<title>Legal notice · x-poll</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<LiveShell view="Legal notice" homeHref="/">
	<main class="page">
		<article class="card">
			<p class="eyebrow">Impressum</p>
			<h1>Legal notice</h1>

			<section>
				<h2>Responsible for this website</h2>
				<address>
					{#each RESPONSIBLE as name (name)}{name}<br />{/each}
					E-mail: <a href="mailto:{EMAIL}">{EMAIL}</a>
				</address>
			</section>

			<section>
				<h2>About this project</h2>
				<p>
					x-poll is a non-commercial student project, created in the course “Webprogrammierung” at
					the Berlin School of Economics and Law (HWR Berlin). It is not an official service of the
					university.
				</p>
				<p class="note">
					As a non-commercial project without any business purpose, this website is not a
					business-like digital service in the sense of § 5 DDG.
				</p>
			</section>

			<section>
				<h2>Liability for content and links</h2>
				<p>
					We create the content of these pages with care, but cannot guarantee that it is correct,
					complete or up to date. We are not responsible for the content of external websites we
					link to; their operators are. If we learn of illegal content, we remove it at once.
				</p>
			</section>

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
		max-width: 44rem;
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
		margin: 0 0 var(--space-5);
		font-size: clamp(1.75rem, 4vw, 2.25rem);
		line-height: 1.15;
	}

	section {
		padding: var(--space-4) 0;
		border-top: 1px solid var(--color-stroke-subtle);
	}

	h2 {
		margin: 0 0 var(--space-2);
		font-size: 1.0625rem;
	}

	p,
	address {
		margin: 0;
		color: var(--color-foreground-secondary);
		font-style: normal;
		line-height: 1.6;
	}

	.note {
		margin-top: var(--space-3);
		font-size: 0.9375rem;
	}

	address a {
		color: var(--color-foreground-accent);
	}

	.back {
		margin-top: var(--space-4);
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
