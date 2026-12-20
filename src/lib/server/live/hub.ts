/**
 * Tells the open pages of one session that something changed ("reload your data").
 * The events carry no data, the pages load what they need themselves.
 */
export type LiveEvent = 'question' | 'votes' | 'results';
type Listener = (event: LiveEvent) => void;

const g = globalThis as unknown as { __xpollLiveListeners?: Map<number, Set<Listener>> };
const listeners = (g.__xpollLiveListeners ??= new Map<number, Set<Listener>>());

function subscribe(sessionId: number, listener: Listener): () => void {
	let set = listeners.get(sessionId);
	if (!set) listeners.set(sessionId, (set = new Set()));
	set.add(listener);
	return () => {
		set.delete(listener);
		if (set.size === 0) listeners.delete(sessionId);
	};
}

/** Sends an event to everybody who listens to the session. */
export function publish(sessionId: number, event: LiveEvent): void {
	for (const listener of listeners.get(sessionId) ?? []) {
		try {
			listener(event);
		} catch {} // one broken connection must not stop the others
	}
}

/** The response of the `events` route: a Server-Sent-Events stream for one session. */
export function eventStream(sessionId: number): Response {
	const encoder = new TextEncoder();
	let cleanup = () => {};

	const stream = new ReadableStream({
		start(controller) {
			function send(text: string) {
				try {
					controller.enqueue(encoder.encode(text));
				} catch {
					cleanup(); // stream already closed
				}
			}
			const unsubscribe = subscribe(sessionId, (event) => send(`event: ${event}\ndata: 1\n\n`));
			const heartbeat = setInterval(() => send(': ping\n\n'), 20_000);
			cleanup = () => {
				clearInterval(heartbeat);
				unsubscribe();
			};

			// flush headers and set reconnect delay
			send(`retry: 3000\n\n`);
		},
		cancel() {
			cleanup();
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache, no-transform',
			'X-Accel-Buffering': 'no' // disable buffering for nginx
		}
	});
}
