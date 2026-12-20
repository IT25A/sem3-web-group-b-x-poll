<script lang="ts">
	import { enhance } from '$app/forms';
	import LiveShell from '#lib/components/LiveShell.svelte';
	import LogoutButton from '#lib/components/LogoutButton.svelte';

	let { data, form } = $props();

	let joining = $state(false);

	const FEATURES = [
		{
			number: '01',
			title: 'Live Voting',
			text: 'Participants join with a six-character code or a QR code, no account needed.',
			points: [
				'Works on any phone, tablet or laptop',
				'One answer per person and question',
				'Questions change live for everyone'
			]
		},
		{
			number: '02',
			title: 'Presenter Screen',
			text: 'Results appear on the big screen the moment the answers come in.',
			points: [
				'Bars, column charts, donuts and word clouds',
				'Join code and QR code always visible',
				'Reveal the correct answer when you are ready'
			]
		},
		{
			number: '03',
			title: 'Moderation',
			text: 'You control the pace of the session from a separate view.',
			points: [
				'12 question types plus info slides',
				'Show or hide results per question',
				'All results saved after the session'
			]
		}
	];
</script>

<svelte:head>
	<title>x-poll - Live polls for lectures and events</title>
	<meta
		name="description"
		content="Create live polls, let your audience vote from their phones and show the results in real time."
	/>
</svelte:head>

<LiveShell>
	{#snippet meta()}
		<!-- the main action is a filled button, log-out a quiet text button next to it -->
		{#if data.loggedIn}
			<LogoutButton class="bar-logout" />
			<a class="bar-button" href="/dashboard">Dashboard →</a>
		{:else}
			<a class="bar-button" href="/login">Log in</a>
		{/if}
	{/snippet}

	<header class="hero">
		<div class="inner hero-grid">
			<div class="intro">
				<p class="eyebrow">Live polling application</p>
				<h1>Ask your audience.<br /><span>Get answers in real time.</span></h1>
				<p class="lead">
					Live polls for lectures, seminars and events at HWR Berlin. Your audience votes from their
					phones, the results appear on the big screen as the answers come in.
				</p>
				<div class="actions">
					{#if data.loggedIn}
						<a class="button primary" href="/dashboard">Go to dashboard</a>
						<a class="button" href="/polls/new">Create a poll</a>
					{:else}
						<a class="button primary" href="/login">Log in to create polls</a>
					{/if}
				</div>
				{#if !data.loggedIn}
					<p class="note">Joining a poll works without an account.</p>
				{/if}
			</div>

			<!-- the most important action for participants: join with the code from the screen -->
			<form
				class="join"
				method="POST"
				action="?/join"
				use:enhance={() => {
					joining = true;
					return async ({ update }) => {
						await update();
						joining = false;
					};
				}}
			>
				<h2 class="join-title">Join a poll</h2>
				<p class="join-text">Enter the code shown on the presenter screen.</p>
				<label for="join-code" class="sr-only">Join code</label>
				<input
					id="join-code"
					name="code"
					value={form?.code ?? ''}
					maxlength="6"
					autocomplete="off"
					autocapitalize="characters"
					spellcheck="false"
					placeholder="ABC123"
					aria-invalid={form?.message ? 'true' : undefined}
					aria-describedby={form?.message ? 'join-error' : undefined}
					required
				/>
				{#if form?.message}
					<p class="join-error" id="join-error" role="alert">{form.message}</p>
				{/if}
				<button class="join-button" disabled={joining}>
					{joining ? 'Joining…' : 'Join'}
				</button>
			</form>
		</div>
	</header>

	<main class="inner features-wrap">
		<ul class="features">
			{#each FEATURES as feature (feature.title)}
				<li class="feature">
					<span class="number" aria-hidden="true">{feature.number}</span>
					<h3>{feature.title}</h3>
					<p>{feature.text}</p>
					<ul class="points">
						{#each feature.points as point (point)}
							<li>{point}</li>
						{/each}
					</ul>
				</li>
			{/each}
		</ul>
	</main>

	<section class="band">
		<div class="inner">
			<h2>Ready for your next lecture?</h2>
			<p>Create a poll in minutes and start a live session with one click.</p>
			<div class="actions">
				{#if data.loggedIn}
					<a class="button primary" href="/polls/new">Create a poll</a>
					<a class="button" href="/dashboard">Go to dashboard</a>
				{:else}
					<a class="button primary" href="/login">Log in</a>
					<a class="button" href="#join-code">Join a poll</a>
				{/if}
			</div>
		</div>
	</section>

	<footer>
		x-poll – A student project at HWR Berlin
		<a href="/impressum">Legal notice (Impressum)</a>
	</footer>
</LiveShell>

<style>
	.inner {
		box-sizing: border-box;
		width: 100%;
		max-width: 72rem;
		margin: 0 auto;
		padding: 5rem var(--space-5);
	}

	.bar-button {
		flex: none;
		padding: var(--space-1) var(--space-3);
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
		font-weight: 600;
		text-decoration: none;
		transition: background-color 0.15s;
	}

	.bar-button:hover {
		background: var(--color-state-accent-hover);
	}

	/* :global because the button lives in its own component (LogoutButton) */
	:global(.bar-logout) {
		flex: none;
		padding: var(--space-1) var(--space-2);
		border: none;
		background: none;
		color: var(--color-foreground-secondary);
		font: inherit;
		font-size: 0.875rem;
		text-decoration: underline;
		text-underline-offset: 0.2em;
		cursor: pointer;
	}

	:global(.bar-logout:hover) {
		color: var(--color-foreground-attention);
	}

	/* ---------- hero ---------- */
	.hero {
		background: var(--color-background-primary);
		border-bottom: 1px solid var(--color-stroke-subtle);
	}

	.hero-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(18rem, 24rem);
		align-items: center;
		gap: var(--space-8);
	}

	.eyebrow {
		margin: 0 0 var(--space-4);
		color: var(--color-foreground-accent);
		font-size: 0.875rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0 0 var(--space-5);
		font-size: clamp(2.5rem, 6vw, 4.25rem);
		font-weight: 800;
		line-height: 1.05;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}

	h1 span {
		color: var(--color-foreground-accent);
	}

	.lead {
		max-width: 40rem;
		margin: 0;
		color: var(--color-foreground-secondary);
		font-size: 1.15rem;
		line-height: 1.7;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
		margin-top: var(--space-6);
	}

	.note {
		margin: var(--space-3) 0 0;
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
	}

	.button {
		display: inline-block;
		padding: var(--space-3) var(--space-5);
		border: 1px solid var(--color-stroke-default);
		border-radius: var(--radius-md);
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
		font-weight: 600;
		text-decoration: none;
		transition: background-color 0.15s;
	}

	.button:hover {
		background: var(--color-state-secondary-hover);
		color: var(--color-foreground-primary);
	}

	.button.primary {
		border-color: transparent;
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
	}

	.button.primary:hover {
		background: var(--color-state-accent-hover);
		color: var(--color-foreground-on-accent);
	}

	/* ---------- join card ---------- */
	.join {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-6) var(--space-5);
		border: 1px solid var(--color-stroke-subtle);
		border-top: 4px solid var(--color-stroke-accent);
		border-radius: var(--radius-lg);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
	}

	.join-title {
		margin: 0;
		font-size: 1.5rem;
		font-weight: 700;
	}

	.join-text {
		margin: 0 0 var(--space-2);
		color: var(--color-foreground-secondary);
	}

	.join input {
		box-sizing: border-box;
		width: 100%;
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		background: var(--color-background-secondary);
		font-size: 1.75rem;
		font-weight: 700;
		letter-spacing: 0.3em;
		text-align: center;
		text-transform: uppercase;
	}

	.join input::placeholder {
		color: var(--color-foreground-disabled);
	}

	.join input[aria-invalid='true'] {
		border-color: var(--color-stroke-attention);
	}

	.join-error {
		margin: 0;
		color: var(--color-foreground-attention);
		font-size: 0.9375rem;
		font-weight: 600;
	}

	.join-button {
		width: 100%;
		margin-top: var(--space-1);
		padding: var(--space-4);
		border-radius: var(--radius-md);
		font-size: 1.0625rem;
		font-weight: 600;
	}

	/* ---------- features ---------- */
	.features-wrap {
		padding-block: var(--space-8) 4rem;
	}

	.features {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--space-5);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.feature {
		padding: var(--space-5);
		border: 1px solid var(--color-stroke-subtle);
		border-top: 4px solid var(--color-stroke-accent);
		border-radius: var(--radius-lg);
		background: var(--color-background-primary);
		box-shadow: var(--shadow-card);
	}

	.number {
		display: inline-grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		margin-bottom: var(--space-4);
		background: var(--color-background-accent-subtle);
		color: var(--color-foreground-accent);
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	h3 {
		margin: 0 0 var(--space-2);
		font-size: 1.375rem;
		font-weight: 700;
	}

	.feature > p {
		margin: 0;
		color: var(--color-foreground-secondary);
		line-height: 1.6;
	}

	.points {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin: var(--space-5) 0 0;
		padding: var(--space-5) 0 0;
		border-top: 1px solid var(--color-stroke-subtle);
		list-style: none;
	}

	.points li {
		position: relative;
		padding-left: var(--space-5);
		line-height: 1.5;
	}

	/* small accent squares as bullets */
	.points li::before {
		content: '';
		position: absolute;
		top: 0.5em;
		left: 0;
		width: 0.5rem;
		height: 0.5rem;
		background: var(--color-background-accent);
	}

	/* ---------- call to action ---------- */
	.band {
		background: var(--color-background-accent);
		color: var(--color-foreground-on-accent);
		text-align: center;
	}

	.band .inner {
		padding-block: 4rem;
	}

	.band h2 {
		margin: 0 0 var(--space-2);
		color: inherit;
		font-size: clamp(2rem, 5vw, 3rem);
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: -0.01em;
	}

	.band p {
		margin: 0;
		font-size: 1.1rem;
	}

	.band .actions {
		justify-content: center;
	}

	/* inverted buttons on the accent band */
	.band .button {
		border-color: currentColor;
		background: transparent;
		color: inherit;
	}

	.band .button:hover,
	.band .button.primary {
		border-color: var(--color-background-primary);
		background: var(--color-background-primary);
		color: var(--color-foreground-primary);
	}

	.band .button.primary:hover {
		background: var(--color-background-secondary);
	}

	/* ---------- footer ---------- */
	footer {
		padding: var(--space-5);
		color: var(--color-foreground-secondary);
		font-size: 0.875rem;
		text-align: center;
	}

	footer a {
		margin-left: var(--space-4);
		color: inherit;
	}

	footer a:hover {
		color: var(--color-foreground-accent);
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	@media (width <= 52rem) {
		.features,
		.hero-grid {
			grid-template-columns: 1fr;
		}

		.hero-grid {
			gap: var(--space-6);
		}

		.inner,
		.band .inner {
			padding-block: var(--space-8);
		}
	}
</style>
