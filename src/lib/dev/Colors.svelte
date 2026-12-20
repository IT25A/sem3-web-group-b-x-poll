<script lang="ts">
	// ?raw imports the file as text, so this list always matches variables.css
	import css from '../styles/variables.css?raw';

	// name prefix -> category, first match wins
	const categories = [
		{ title: 'Base colors', prefix: '--' },
		{ title: 'Background', prefix: '--color-background-' },
		{ title: 'Foreground', prefix: '--color-foreground-' },
		{ title: 'Stroke', prefix: '--color-stroke-' },
		{ title: 'State', prefix: '--color-state-' }
	];

	const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
	const variables = [...withoutComments.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(
		([, name, value]) => ({ name, value: value.replace(/\s+/g, ' ').trim() })
	);

	// check the specific prefixes before the catch-all '--'
	const bySpecificity = [...categories].sort((a, b) => b.prefix.length - a.prefix.length);
	const groups = categories.map((category) => ({
		title: category.title,
		variables: variables.filter(
			(v) => bySpecificity.find((c) => v.name.startsWith(c.prefix)) === category
		)
	}));
</script>

<svelte:head>
	<title>Colours - Dev - x-poll</title>
</svelte:head>

<main>
	<h1>CSS variables</h1>
	{#each groups as group (group.title)}
		<details>
			<summary>{group.title} ({group.variables.length})</summary>
			<ul>
				{#each group.variables as variable (variable.name)}
					<li>
						<span class="swatch" style:background="var({variable.name})"></span>
						<div class="info">
							<code>{variable.name}</code>
							<small>{variable.value}</small>
						</div>
					</li>
				{/each}
			</ul>
		</details>
	{/each}
</main>

<style>
	main {
		max-width: 50rem;
		margin: 2rem auto;
		padding: 0 1rem;
	}

	details {
		border: 1px solid var(--color-stroke-subtle);
		border-radius: 0.5rem;
		margin-bottom: 0.75rem;
	}

	summary {
		padding: 0.75rem 1rem;
		cursor: pointer;
		font-weight: 600;
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0 1rem 0.5rem;
	}

	li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 0;
		border-top: 1px solid var(--color-stroke-subtle);
	}

	.swatch {
		flex: none;
		width: 2.5rem;
		height: 2.5rem;
		border: 1px solid var(--color-stroke-default);
		border-radius: 0.25rem;
	}

	.info {
		display: flex;
		flex-direction: column;
		min-width: 0;
		overflow-wrap: anywhere;
	}
</style>
