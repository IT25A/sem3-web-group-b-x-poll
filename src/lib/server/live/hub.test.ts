import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eventStream, publish } from './hub.ts';

const decoder = new TextDecoder();

async function nextChunk(reader: ReadableStreamDefaultReader<Uint8Array>) {
	const { value } = await reader.read();
	return decoder.decode(value);
}

test('the stream has the headers of Server-Sent Events', async () => {
	const response = eventStream(1);
	assert.equal(response.headers.get('content-type'), 'text/event-stream');
	assert.equal(response.headers.get('cache-control'), 'no-cache, no-transform');
	await response.body!.cancel();
});

test('events of the own session arrive, others do not', async () => {
	const reader = eventStream(2).body!.getReader();
	assert.equal(await nextChunk(reader), 'retry: 3000\n\n');

	publish(3, 'votes'); // other session
	publish(2, 'question');
	assert.equal(await nextChunk(reader), 'event: question\ndata: 1\n\n');

	publish(2, 'results');
	assert.equal(await nextChunk(reader), 'event: results\ndata: 1\n\n');
	await reader.cancel();
});

test('every open page of the session gets the event', async () => {
	const first = eventStream(4).body!.getReader();
	const second = eventStream(4).body!.getReader();
	await nextChunk(first);
	await nextChunk(second);

	publish(4, 'votes');
	assert.equal(await nextChunk(first), 'event: votes\ndata: 1\n\n');
	assert.equal(await nextChunk(second), 'event: votes\ndata: 1\n\n');
	await first.cancel();
	await second.cancel();
});

test('publishing after the page closed does nothing', async () => {
	const reader = eventStream(5).body!.getReader();
	await nextChunk(reader);
	await reader.cancel();
	assert.doesNotThrow(() => publish(5, 'votes'));
});
