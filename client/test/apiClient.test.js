import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearAccessToken, getAccessToken, setAccessToken } from '../src/api/axios.js';
import { getApiErrorMessage, unwrap } from '../src/api/auth.js';

test('in-memory access token helpers store and clear tokens without localStorage', () => {
  clearAccessToken();
  assert.equal(getAccessToken(), null);

  setAccessToken('jwt-token-sample');
  assert.equal(getAccessToken(), 'jwt-token-sample');

  clearAccessToken();
  assert.equal(getAccessToken(), null);
});

test('unwrap extracts nested data envelope and falls back cleanly', () => {
  assert.deepEqual(unwrap({ data: { success: true, data: { user: { id: '1' } } } }), { user: { id: '1' } });
  assert.deepEqual(unwrap({ data: { ok: true } }), { ok: true });
});

test('getApiErrorMessage maps API errors, timeouts, and network errors', () => {
  assert.equal(
    getApiErrorMessage({ response: { data: { error: { message: 'Invalid email or password' } } } }),
    'Invalid email or password',
  );
  assert.equal(getApiErrorMessage({ code: 'ECONNABORTED' }), 'The request timed out. Please try again.');
  assert.equal(
    getApiErrorMessage({ code: 'ERR_NETWORK' }),
    'Cannot reach the server. Please make sure the backend is running.',
  );
  assert.equal(getApiErrorMessage({}, 'Fallback error'), 'Fallback error');
});
