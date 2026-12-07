# Hostkey Dokploy deployment

This repository is tarek9900/hv-portfolio, nested under the legacy Heidi website checkout.
The workflow replaces MicroK8s deployment and keeps the existing image repository:
`api.repoflow.io/benguizat-5295/hv/heidi-next-site` (username `hv-docker-image`).
Push main or run Deploy website to Dokploy manually. Images keep SHA and latest tags;
Dokploy deploys the immutable digest from that build.

Repository secrets: DOKPLOY_API_KEY, REPOFLOW_TOKEN, NEXT_ADMIN_PASSWORD (16+ characters),
and SERVER_SSH_PRIVATE_KEY (Hostkey CI key). The workflow opens an authenticated SSH
tunnel to the private Dokploy API and verifies the pinned server host key.
The public admin UI and API retain their IP restrictions.

Target application: website / XmDajHNsQfAX1hIe55f7B, service heidivestin-website-hoee4x.
HTTPS routes: heidivestin.com and www.heidivestin.com, internal port 3000.
Both DNS names must resolve to Hostkey 82.40.56.241 for Let's Encrypt issuance.

The `heidi-website-data` named volume mounts at `/data` and persists portfolio JSON
and uploads. Docker initializes new volumes with bundled portfolio data and images;
existing volume contents are retained. The pipeline refuses to replace a different
/data mount. Include this volume in encrypted off-site backups.
If the old MicroK8s site has newer edits/uploads, migrate its data before switching DNS.

The previous fixed-value admin cookie is replaced by a signed eight-hour session.
Existing admin sessions are invalidated; changing NEXT_ADMIN_PASSWORD revokes sessions.
Missing passwords disable login. Runtime secrets are never baked into the image.
