import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateConfirmPassword,
  validateEmail,
  validateName,
  validatePassword,
} from '../src/utils/validators.js';
import { getSafeRedirectPath } from '../src/utils/navigation.js';

test('validateEmail checks empty and invalid email formats', () => {
  assert.equal(validateEmail('   '), 'Email is required');
  assert.equal(validateEmail('not-an-email'), 'Please enter a valid email address');
  assert.equal(validateEmail('student@prepmate.dev'), '');
});

test('validateName enforces presence and 80-character limit', () => {
  assert.equal(validateName('  '), 'Name is required');
  assert.equal(validateName('a'.repeat(81)), 'Name must be at most 80 characters');
  assert.equal(validateName('Aarav Sharma'), '');
});

test('validatePassword enforces length 8..128 and complexity rules', () => {
  assert.equal(validatePassword(''), 'Password is required');
  assert.equal(validatePassword('Short1A'), 'Password must be at least 8 characters long');
  assert.equal(validatePassword(`${'A1a'.repeat(43)}`), 'Password must be at most 128 characters long');
  assert.equal(validatePassword('alllowercase1'), 'Password must include uppercase, lowercase, and a number');
  assert.equal(validatePassword('StrongPass1'), '');
});

test('validateConfirmPassword checks presence and equality', () => {
  assert.equal(validateConfirmPassword('StrongPass1', ''), 'Please confirm your password');
  assert.equal(validateConfirmPassword('StrongPass1', 'Different1'), 'Passwords do not match');
  assert.equal(validateConfirmPassword('StrongPass1', 'StrongPass1'), '');
});

test('getSafeRedirectPath permits internal paths and blocks open redirects', () => {
  assert.equal(getSafeRedirectPath('/dsa/two-sum?tab=editorial'), '/dsa/two-sum?tab=editorial');
  assert.equal(getSafeRedirectPath('//evil.example.com'), '/dashboard');
  assert.equal(getSafeRedirectPath('https://evil.example.com'), '/dashboard');
  assert.equal(getSafeRedirectPath(undefined), '/dashboard');
});
