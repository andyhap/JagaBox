# Copy to staging.local.psd1 (ignored by Git) and fill in the real values.
# They describe the real server, so they stay on the owner's machine only.
@{
  # Admin account on the VPS, reached through Tailscale.
  SshTarget  = 'admin-user@vps-tailscale-address'
  # Linux user that owns the staging containers (rootless Podman).
  AppUser    = 'staging-linux-user'
  # Host loopback port the container is published on; Traefik forwards to it.
  AppPort    = 18000
  # Address the clients use, printed after a deploy. No trailing slash.
  StagingUrl = 'http://vps-tailscale-address:port/jagabox'
}
