#!/usr/bin/env python3
"""Deploy a pinned image through Dokploy and wait for this deployment's result."""
from pathlib import Path
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request


def api(route, payload=None):
    base = os.environ.get('DOKPLOY_URL', 'http://127.0.0.1:13000').rstrip('/')
    parsed = urllib.parse.urlparse(base)
    if parsed.scheme != 'https' and not (parsed.scheme == 'http' and parsed.hostname == '127.0.0.1'):
        raise ValueError('Use HTTPS or a loopback SSH tunnel for Dokploy')
    request = urllib.request.Request(
        base + '/api/' + route,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={'x-api-key': os.environ['DOKPLOY_API_KEY'], 'Content-Type': 'application/json'},
    )
    endpoint = route.split("?")[0]
    print(f"Dokploy API: {endpoint}", flush=True)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as error:
        # API bodies can contain environment values; never print them to CI logs.
        raise RuntimeError(f'Dokploy {route.split("?")[0]} returned HTTP {error.code}') from None

    except (TimeoutError, urllib.error.URLError):
        raise RuntimeError(f'Dokploy {endpoint} connection failed or timed out; check the SSH tunnel and private container route') from None


def target():
    return {'application': 'XmDajHNsQfAX1hIe55f7B', 'environment': 'nBT3yeRfroUKAfvMbtCAq'}


def main():
    config = target()
    app_id = config['application']
    if os.environ.get('DOKPLOY_APPLICATION_ID', app_id) != app_id:
        raise ValueError('Application does not match selected environment')
    image = os.environ['DEPLOY_IMAGE']
    if not re.fullmatch(r'harbor\.kallioops\.fi/hv/heidi-next-site@sha256:[a-f0-9]{64}', image):
        raise ValueError('Expected an immutable website Harbor image digest')
    for name in ('HARBOR_USER', 'HARBOR_SECRET'):
        if not os.environ.get(name):
            raise ValueError(f'Missing {name}')
    query = urllib.parse.urlencode({'applicationId': app_id})
    app = api('application.one?' + query)
    if app.get('name') != 'website' or app.get('environmentId') != config['environment']:
        raise ValueError('Refusing to deploy outside the expected Kallio application/environment')
    runtime = app.get('env') or ''
    configured = dict(line.split('=', 1) for line in runtime.splitlines() if '=' in line and not line.lstrip().startswith('#'))
    password = os.environ.get('NEXT_ADMIN_PASSWORD', '')
    if len(password) < 16 or '\n' in password or '\r' in password:
        raise ValueError('NEXT_ADMIN_PASSWORD must be a single-line secret of at least 16 characters')
    defaults = {'NEXT_ADMIN_PASSWORD': password, 'PORTFOLIO_DATA_PATH': '/data/portfolio-items.json',
                'PORTFOLIO_UPLOADS_PATH': '/data/uploads', 'PORTFOLIO_STORAGE': 'garage',
                'GARAGE_CONFIG_FILE': '/data/.garage-storage.json'}
    retained = [line for line in runtime.splitlines() if line.split('=', 1)[0] not in defaults]
    api('application.saveEnvironment', {
        'applicationId': app_id, 'env': '\n'.join(retained + [key + '=' + value for key, value in defaults.items()]) + '\n',
        'buildArgs': app.get('buildArgs'), 'buildSecrets': app.get('buildSecrets'), 'createEnvFile': False,
    })
    mounts = [mount for mount in app.get('mounts', []) if mount.get('mountPath') == '/data']
    if mounts:
        if len(mounts) != 1 or mounts[0].get('type') != 'volume' or mounts[0].get('volumeName') != 'heidi-website-data':
            raise ValueError('Existing /data mount differs; refusing to replace persistent storage')
    else:
        api('mounts.create', {'type': 'volume', 'volumeName': 'heidi-website-data',
            'mountPath': '/data', 'serviceType': 'application', 'serviceId': app_id})
    deployments = api('deployment.all?' + query)
    if not isinstance(deployments, list):
        raise ValueError('Unexpected deployment API response')
    previous = {row['deploymentId'] for row in deployments}
    if any(row.get('status') in ('queued', 'running') for row in deployments):
        raise ValueError('A deployment is already active; wait before starting another')
    api('application.saveDockerProvider', {
        'applicationId': app_id, 'dockerImage': image, 'username': os.environ['HARBOR_USER'],
        'password': os.environ['HARBOR_SECRET'], 'registryUrl': 'harbor.kallioops.fi',
    })
    domains = api('domain.byApplicationId?' + query)
    for host in ('heidivestin.com', 'www.heidivestin.com'):
        matches = [domain for domain in domains if domain.get('host') == host]
        if matches:
            if any(d.get('port') != 3000 or not d.get('https') or d.get('certificateType') != 'letsencrypt' for d in matches):
                raise ValueError('Existing domain must use HTTPS and port 3000')
        else:
            api('domain.create', {'applicationId': app_id, 'host': host, 'path': '/',
                'port': 3000, 'https': True, 'certificateType': 'letsencrypt'})
    title = 'CI ' + image.rsplit('@', 1)[1]
    api('application.deploy', {'applicationId': app_id, 'title': title})
    deadline = time.monotonic() + 900
    while time.monotonic() < deadline:
        rows = api('deployment.all?' + query)
        current = [row for row in rows if row['deploymentId'] not in previous and row.get('title') == title]
        if current:
            status = current[0].get('status')
            if status == 'done':
                print('Dokploy deployment completed: ' + image)
                return
            if status in ('error', 'failed', 'cancelled', 'canceled'):
                raise RuntimeError('Dokploy deployment failed; inspect its protected deployment logs')
        time.sleep(10)
    raise TimeoutError('Dokploy did not finish this deployment within 15 minutes')


if __name__ == '__main__':
    try:
        main()
    except (KeyError, ValueError, RuntimeError, TimeoutError, urllib.error.URLError) as error:
        print(f'Deployment failed: {error}', file=sys.stderr)
        sys.exit(1)
