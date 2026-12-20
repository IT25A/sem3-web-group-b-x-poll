import assert from 'node:assert/strict';
import { test } from 'node:test';
import { THEME_KEY, applyTheme, parseTheme, readTheme } from './theme.ts';

/** A storage and an `<html>` element in memory. */
function setup() {
	const data = new Map<string, string>();
	const attributes = new Map<string, string>();
	return {
		data,
		attributes,
		storage: {
			getItem: (key: string) => data.get(key) ?? null,
			setItem: (key: string, value: string) => void data.set(key, value),
			removeItem: (key: string) => void data.delete(key)
		},
		root: {
			setAttribute: (name: string, value: string) => void attributes.set(name, value),
			removeAttribute: (name: string) => void attributes.delete(name)
		}
	};
}

test('unknown values mean system', () => {
	assert.equal(parseTheme(null), 'system');
	assert.equal(parseTheme('blue'), 'system');
	assert.equal(parseTheme('dark'), 'dark');
	assert.equal(parseTheme('light'), 'light');
});

test('a chosen theme is stored and set on the page', () => {
	const { data, attributes, storage, root } = setup();
	applyTheme('dark', storage, root);
	assert.equal(data.get(THEME_KEY), 'dark');
	assert.equal(attributes.get('data-theme'), 'dark');
	assert.equal(readTheme(storage), 'dark');
});

test('system removes the stored value and the attribute', () => {
	const { data, attributes, storage, root } = setup();
	applyTheme('light', storage, root);
	applyTheme('system', storage, root);
	assert.equal(data.has(THEME_KEY), false);
	assert.equal(attributes.has('data-theme'), false);
});
