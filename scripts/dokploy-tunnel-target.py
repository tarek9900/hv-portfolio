#!/usr/bin/env python3
"""Resolve the local Dokploy task's private gateway address for an SSH tunnel."""
import ipaddress
import json
import subprocess
import sys


def docker(*args):
    return subprocess.check_output(['docker', *args], text=True, timeout=15)


def resolve():
    ids = docker('ps', '--no-trunc', '-q', '--filter', 'label=com.docker.swarm.service.name=dokploy').split()
    if len(ids) != 1:
        raise ValueError('Expected exactly one running local Dokploy task')
    network = json.loads(docker('network', 'inspect', 'docker_gwbridge'))[0]
    endpoint = network.get('Containers', {}).get(ids[0])
    if not endpoint or not endpoint.get('IPv4Address'):
        raise ValueError('Dokploy task has no docker_gwbridge IPv4 endpoint')
    address = ipaddress.ip_interface(endpoint['IPv4Address']).ip
    private_ranges = [ipaddress.ip_network(cidr) for cidr in ('10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16')]
    if not any(address in network for network in private_ranges):
        raise ValueError('Refusing a non-private Dokploy tunnel destination')
    return str(address)


if __name__ == '__main__':
    try:
        print(resolve())
    except (ValueError, KeyError, subprocess.SubprocessError) as error:
        print(f'Cannot resolve Dokploy tunnel target: {error}', file=sys.stderr)
        sys.exit(1)
