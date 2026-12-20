import { onMount } from 'svelte';
import { invalidate } from '$app/navigation';
import { page } from '$app/state';

// Events that arrive within this time lead to one reload (e.g. many votes at once)
const RELOAD_DELAY_MS = 100;

/**
 * Reloads the data of the page (`depends('app:poll')`) when the server sends one of the events.
 * The event stream is `data.eventsUrl` of the page.
 */
export function useLiveUpdates(eventNames: string[]) {
	onMount(() => {
		const url: string | undefined = page.data.eventsUrl;
		if (!url) return;
		const source = new EventSource(url);
		let timer: ReturnType<typeof setTimeout> | undefined;

		function refresh() {
			if (timer) return; // reload already scheduled
			timer = setTimeout(() => {
				timer = undefined;
				invalidate('app:poll');
			}, RELOAD_DELAY_MS);
		}

		source.addEventListener('open', refresh); // refresh on every reconnect
		for (const name of eventNames) {
			source.addEventListener(name, refresh);
		}

		return () => {
			source.close();
			clearTimeout(timer);
		};
	});
}
