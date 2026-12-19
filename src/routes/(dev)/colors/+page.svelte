<script lang="ts">
	import type { PageProps } from './$types';

	// the component is only loaded in dev, see +page.ts
	const { data }: PageProps = $props();
</script>

<data.Colors />
