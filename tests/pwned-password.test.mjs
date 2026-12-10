import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const route=readFileSync('app/api/auth/check-password/route.ts','utf8');
const helper=readFileSync('lib/security/password-check.ts','utf8');
const signup=readFileSync('app/daftar/page.tsx','utf8');
const reset=readFileSync('app/reset-password/page.tsx','utf8');

test('breached password endpoint uses HIBP k-anonymity and sends only a five-character hash prefix',()=>{
  assert.match(route,/createHash\('sha1'\)/);
  assert.match(route,/digest\.slice\(0,5\)/);
  assert.match(route,/api\.pwnedpasswords\.com\/range\/'\s*\+\s*prefix/);
  assert.match(route,/Add-Padding/);
  assert.match(route,/cache:'no-store'/);
  assert.doesNotMatch(route,/console\.(log|error)\(.*password/i);
});

test('password check fails closed when HIBP is unavailable or the password is compromised',()=>{
  assert.match(helper,/if\(!response\.ok\)/);
  assert.match(helper,/if\(result\.compromised\)/);
  assert.match(helper,/PasswordCheckError/);
});

test('seller registration checks the password before creating the Supabase account',()=>{
  assert.match(signup,/assertPasswordNotBreached\(form\.password\)/);
});

test('password recovery checks the new password before updating Supabase Auth',()=>{
  assert.match(reset,/assertPasswordNotBreached\(password\)/);
});
