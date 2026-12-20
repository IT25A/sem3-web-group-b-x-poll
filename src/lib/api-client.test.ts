import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { callApi } from './api-client.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = realFetch;
});

/** Replaces `fetch`: records the call and answers with `response` (or throws). */
function fakeFetch(response: Response | Error) {
	const calls: { url: string; init: RequestInit }[] = [];
	globalThis.fetch = (async (url: string, init: RequestInit) => {
		calls.push({ url, init });
		if (response instanceof Error) throw response;
		return response;
	}) as typeof fetch;
	return calls;
}

test('a successful GET returns the parsed data', async () => {
	const calls = fakeFetch(Response.json({ items: [1, 2] }));
	const result = await callApi<{ items: number[] }>('GET', '/api/polls');
	assert.deepEqual(result, { ok: true, status: 200, data: { items: [1, 2] } });
	assert.equal(calls[0].url, '/api/polls');
	assert.equal(calls[0].init.method, 'GET');
	assert.equal(calls[0].init.body, undefined);
	assert.equal(calls[0].init.headers, undefined);
});

test('a body is sent as JSON', async () => {
	const calls = fakeFetch(Response.json({ id: 5 }, { status: 201 }));
	const result = await callApi('POST', '/api/polls', { title: 'Quiz' });
	assert.deepEqual(result, { ok: true, status: 201, data: { id: 5 } });
	assert.equal(calls[0].init.body, '{"title":"Quiz"}');
	assert.deepEqual(calls[0].init.headers, { 'content-type': 'application/json' });
});

test('an empty answer (204) gives null data', async () => {
	fakeFetch(new Response(null, { status: 204 }));
	assert.deepEqual(await callApi('DELETE', '/api/polls/1'), { ok: true, status: 204, data: null });
});

test('the error of the API is passed on', async () => {
	const error = { code: 'not_found', message: 'Poll not found' };
	fakeFetch(Response.json({ error }, { status: 404 }));
	assert.deepEqual(await callApi('GET', '/api/polls/9'), { ok: false, status: 404, error });
});

test('an answer that is not JSON gives a general error', async () => {
	fakeFetch(new Response('<h1>Bad gateway</h1>', { status: 502 }));
	assert.deepEqual(await callApi('GET', '/api/polls'), {
		ok: false,
		status: 502,
		error: { code: 'error', message: 'The request failed (502)' }
	});
});

test('a network error never throws', async () => {
	fakeFetch(new TypeError('Failed to fetch'));
	const result = await callApi('GET', '/api/polls');
	assert.equal(result.ok, false);
	assert.equal(result.status, 0);
	assert.equal(!result.ok && result.error.code, 'network');
});
