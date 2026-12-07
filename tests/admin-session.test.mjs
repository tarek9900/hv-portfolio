import test from 'node:test';
import assert from 'node:assert/strict';
import {signSession, verifySession} from '../src/lib/admin-session.ts';
test('admin sessions reject forged, expired and revoked cookies', () => {
 const key = 'test-secret-with-sufficient-length'; const now = 100000;
 const token = signSession(key, now);
 assert.equal(verifySession(token,key,now),true);
 for (const bad of ['1', token+'x', '99999999999999.'+'a'.repeat(64), undefined]) assert.equal(verifySession(bad,key,now),false);
 assert.equal(verifySession(token,'different-key',now),false);
 assert.equal(verifySession(token,key,now+8*60*60*1000),false);
 assert.equal(verifySession(token,'',now),false);
});
