#!/usr/bin/env python3
"""Verify the exact deployed frontend image and its private backend connection."""
import json
import subprocess
import sys
import time

SERVICE = 'heidivestin-website-hoee4x'
expected = sys.argv[1]

def docker(*args, timeout=30):
    return subprocess.check_output(['docker', *args], text=True, timeout=timeout)

probe = """
(async () => {
  const response = await fetch('http://127.0.0.1:3000/');
  if (!response.ok) throw new Error('Homepage unhealthy');
  const denied = await fetch('http://127.0.0.1:3000/api/admin/items', {headers: {cookie: 'heidi_admin_session=1'}});
  if (denied.status !== 401) throw new Error('Forged admin cookie accepted');
  const fs = require('node:fs');
  fs.accessSync('/data/uploads', fs.constants.W_OK);
  console.log('Website healthy, uploads writable, forged admin cookie rejected');
})().catch(error => { console.error(error.message); process.exit(1); });
"""

for _ in range(60):
    service = json.loads(docker('service', 'inspect', SERVICE))[0]
    if service['Spec']['TaskTemplate']['ContainerSpec']['Image'] != expected:
        raise SystemExit('Swarm service image differs from this CI image')
    for cid in docker('ps', '-q', '--filter', 'label=com.docker.swarm.service.name=' + SERVICE).split():
        container = json.loads(docker('inspect', cid))[0]
        if container['Config']['Image'] != expected or container['State'].get('Health', {}).get('Status') != 'healthy':
            continue
        mounts = container.get('Mounts', [])
        if not any(m.get('Destination') == '/data' and m.get('Type') == 'volume' and m.get('Name') == 'heidi-website-data' for m in mounts):
            raise SystemExit('Persistent /data volume missing')
        print(docker('exec', cid, 'node', 'scripts/garage-maintenance.mjs', 'check', timeout=60).strip())
        print(docker('exec', cid, 'node', 'scripts/garage-maintenance.mjs', 'migrate', timeout=600).strip())
        try:
            print(docker('exec', cid, 'node', '-e', probe).strip())
            sys.exit(0)
        except subprocess.SubprocessError:
            pass
    time.sleep(5)
raise SystemExit('Frontend or private backend did not become healthy within five minutes')
