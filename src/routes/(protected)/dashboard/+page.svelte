<script>
	const { data } = $props();
</script>

<div class="dashboard">
	{#if data.polls.length > 0}
		<h1>Meine Umfragen</h1>
		<a href="/polls/new" class="create-btn">Neue Umfrage</a>
		<ul class="poll-list">
			{#each data.polls as poll}
				<li class="poll-item">
					<div class="item-content">
						<a class="poll-link" href={`/polls/${poll.id}/edit`}>{poll.title}</a>
						<p class="poll-description">{poll.description}</p>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<div>
			<p>Du hast noch keine Umfragen</p>
			<a href="/polls/new" class="create-btn">Umfrage erstellen</a>
		</div>
	{/if}
</div>

<style>
	.dashboard {
		padding: 2rem;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
	}
	.create-btn {
		text-decoration: none;
		color: white;
		background-color: var(--color-background-);
	}
	.poll-list {
		list-style: none;
		padding: 0;
		width: 100%;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 16rem), 1fr));
		grid-auto-rows: 8em;
		gap: 16px;
	}
	.poll-item {
		background-color: var(--color-background-secondary);
		padding: 0.5rem;
		border-radius: 0.5rem;
		position: relative;
		cursor: pointer;
		transition: transform 0.1s ease-out;
	}
	.item-content {
		overflow: hidden;
		width: 100%;
		height: 100%;
		mask-image: linear-gradient(to bottom, black 70%, transparent 100%);
	}
	.poll-item:hover {
		transform: scale(102%);
	}
	.poll-link {
		text-decoration: none;
		font-size: 1.2em;
		font-weight: bold;
		color: var(--color-foreground-primary);
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		max-height: 3lh;
		overflow: hidden;
	}
	.poll-link:hover {
		text-decoration: underline;
	}
	.poll-description {
		color: var(--color-foreground-secondary);
		margin: 0;
	}
	.poll-link::after {
		content: '';
		position: absolute;
		inset: 0;
	}
</style>
