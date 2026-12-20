import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Cookies } from '@sveltejs/kit';
import { getVoterId } from './voter.ts';

/** Cookies in memory, recording the options of `set`. */
function fakeCookies(initial: Record<string, string> = {}) {
	const values = new Map(Object.entries(initial));
	const sets: { name: string; value: string; options: Record<string, unknown> }[] = [];
	const cookies = {
		get: (name: string) => values.get(name),
		set: (name: string, value: string, options: Record<string, unknown>) => {
			values.set(name, value);
			sets.push({ name, value, options });
		}
	} as unknown as Cookies;
	return { cookies, sets };
}

test('a new voter gets a random id in an http-only cookie', () => {
	const { cookies, sets } = fakeCookies();
	const id = getVoterId(cookies, new URL('https://x-poll.example/s/ABC'));
	assert.match(id, /^[0-9a-f-]{36}$/);
	assert.equal(sets.length, 1);
	assert.equal(sets[0].value, id);
	assert.equal(sets[0].options.httpOnly, true);
	assert.equal(sets[0].options.secure, true);
	assert.equal(sets[0].options.path, '/');
});

test('the cookie is not secure on http (local development)', () => {
	const { cookies, sets } = fakeCookies();
	getVoterId(cookies, new URL('http://localhost:5173/s/ABC'));
	assert.equal(sets[0].options.secure, false);
});

test('a known voter keeps the id', () => {
	const { cookies, sets } = fakeCookies({ xpoll_voter: 'known-id' });
	assert.equal(getVoterId(cookies, new URL('http://localhost/')), 'known-id');
	assert.equal(sets.length, 0);
});

test('two new voters get different ids', () => {
	const url = new URL('http://localhost/');
	assert.notEqual(getVoterId(fakeCookies().cookies, url), getVoterId(fakeCookies().cookies, url));
});
