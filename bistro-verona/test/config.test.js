import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig, configProblem } from '../src/config.js';

const prod = (env) => loadConfig({ NODE_ENV: 'production', ...env });

test('production refuses the example password or weak secrets', () => {
  assert.match(configProblem(prod({ ADMIN_PASSWORD: 'promijeni-me', SESSION_SECRET: 'a'.repeat(40) })), /ADMIN_PASSWORD/);
  assert.match(configProblem(prod({ ADMIN_PASSWORD: 'kratka', SESSION_SECRET: 'a'.repeat(40) })), /ADMIN_PASSWORD/);
  assert.match(configProblem(prod({ ADMIN_PASSWORD: 'dobra-duga-lozinka', SESSION_SECRET: 'promijeni-me-dugi-nasumicni-niz' })), /SESSION_SECRET/);
  assert.equal(configProblem(prod({ ADMIN_PASSWORD: 'dobra-duga-lozinka', SESSION_SECRET: 'a'.repeat(40) })), null);
});

test('development only needs both values set', () => {
  assert.match(configProblem(loadConfig({})), /ADMIN_PASSWORD/);
  assert.equal(configProblem(loadConfig({ ADMIN_PASSWORD: 'x', SESSION_SECRET: 'y' })), null);
});
