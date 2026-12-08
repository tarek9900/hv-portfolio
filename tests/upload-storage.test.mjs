import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { saveUpload, readUpload, validUploadName } from '../src/lib/upload-storage.ts';

test('Garage uploads, legacy fallback, outage handling and private file protection', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'heidi-storage-'));
  const original = { ...process.env };
  const objects = new Map();
  let deny = false;
  const server = http.createServer(async (req, res) => {
    assert.match(req.headers.authorization, /^AWS4-HMAC-SHA256 /);
    const key = new URL(req.url, 'http://localhost').pathname;
    if (deny) { res.writeHead(403, { 'Content-Type': 'application/xml' }); res.end('<Error><Code>AccessDenied</Code></Error>'); return; }
    if (req.method === 'PUT') {
      const chunks = []; for await (const chunk of req) chunks.push(chunk);
      objects.set(key, Buffer.concat(chunks)); res.end(); return;
    }
    if (objects.has(key)) { res.end(objects.get(key)); return; }
    res.writeHead(404, { 'Content-Type': 'application/xml' }); res.end('<Error><Code>NoSuchKey</Code></Error>');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    process.env.PORTFOLIO_STORAGE = 'garage'; process.env.PORTFOLIO_UPLOADS_PATH = dir;
    process.env.GARAGE_CONFIG_FILE = path.join(dir, '.garage-storage.json');
    await fs.writeFile(process.env.GARAGE_CONFIG_FILE, JSON.stringify({ endpoint: `http://127.0.0.1:${server.address().port}`, region: 'garage', bucket: 'heidi-photos', accessKeyId: 'test', secretAccessKey: 'test' }));
    await saveUpload('new.png', Buffer.from('new-photo'), 'image/png');
    assert.equal(objects.get('/heidi-photos/uploads/new.png').toString(), 'new-photo');
    assert.equal((await readUpload('new.png')).toString(), 'new-photo');
    await assert.rejects(fs.stat(path.join(dir, 'new.png')), { code: 'ENOENT' });
    await fs.writeFile(path.join(dir, 'legacy.jpg'), 'legacy-photo');
    assert.equal((await readUpload('legacy.jpg')).toString(), 'legacy-photo');
    assert.equal(await readUpload('missing.jpg'), null);
    for (const name of ['../legacy.jpg', '.garage-storage.json', '.secret.png', 'dir\\photo.jpg']) {
      assert.equal(validUploadName(name), false); assert.equal(await readUpload(name), null);
    }
    deny = true;
    await assert.rejects(readUpload('legacy.jpg'), { name: 'AccessDenied' });
    await assert.rejects(saveUpload('failed.jpg', Buffer.from('x'), 'image/jpeg'));
    await assert.rejects(fs.stat(path.join(dir, 'failed.jpg')), { code: 'ENOENT' });
  } finally {
    process.env = original;
    await new Promise(resolve => server.close(resolve));
    await fs.rm(dir, { recursive: true, force: true });
  }
});
