import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isInAnyGroup, parseAdminGroups } from './admin-groups.ts';

test('a single group stays as it is', () => {
	assert.deepEqual(parseAdminGroups('app:x-poll:admin'), ['app:x-poll:admin']);
});

test('a list is split at commas and trimmed', () => {
	assert.deepEqual(parseAdminGroups('a, b ,c'), ['a', 'b', 'c']);
});

test('empty values and empty entries give no groups', () => {
	assert.deepEqual(parseAdminGroups(undefined), []);
	assert.deepEqual(parseAdminGroups(''), []);
	assert.deepEqual(parseAdminGroups(' , ,'), []);
});

test('one matching group is enough', () => {
	assert.equal(isInAnyGroup(['x', 'b'], ['a', 'b']), true);
	assert.equal(isInAnyGroup(['x'], ['a', 'b']), false);
});

test('nobody is admin without admin groups or without user groups', () => {
	assert.equal(isInAnyGroup(['a'], []), false);
	assert.equal(isInAnyGroup(undefined, ['a']), false);
});
