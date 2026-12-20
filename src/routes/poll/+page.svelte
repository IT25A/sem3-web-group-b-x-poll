<main class="overview">
	<h1>Live poll</h1>
	<p class="lead">
		Open each view in its own browser window to simulate a session. The moderator controls the poll,
		the presentation shows it on the big screen and participants vote.
	</p>

	<ul class="views">
		<li>
			<a href="/poll/present">
				<strong>Presentation</strong>
				<span>Big screen with the question, QR code and results</span>
			</a>
		</li>
		<li>
			<a href="/poll/moderate">
				<strong>Moderator</strong>
				<span>Move between questions and reveal results</span>
			</a>
		</li>
		<li>
			<a href="/poll/vote">
				<strong>Vote</strong>
				<span>What participants see on their phone</span>
			</a>
		</li>
	</ul>
</main>

<style>
	.overview {
		width: min(100% - 2 * var(--space-4), 48rem);
		margin: var(--space-8) auto;
	}

	h1 {
		margin: 0 0 var(--space-2);
		font-size: 2rem;
	}

	.lead {
		margin: 0 0 var(--space-6);
		color: var(--color-foreground-secondary);
	}

	.views {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
		gap: var(--space-4);
	}

	.views a {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		height: 100%;
		box-sizing: border-box;
		padding: var(--space-5);
		border-radius: var(--radius-lg);
		background: var(--color-background-primary);
		border: 1px solid var(--color-stroke-subtle);
		box-shadow: var(--shadow-card);
		color: var(--color-foreground-primary);
		text-decoration: none;
		transition:
			transform 0.2s var(--ease-out),
			border-color 0.2s;
	}

	.views a:hover {
		transform: translateY(-2px);
		border-color: var(--color-stroke-accent);
	}

	.views strong {
		font-size: 1.125rem;
	}

	.views span {
		color: var(--color-foreground-secondary);
		font-size: 0.9375rem;
	}
</style>
