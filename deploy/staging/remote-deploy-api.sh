#!/usr/bin/env bash
# Runs on the VPS as the admin user, started by deploy-api.ps1 over SSH.
# Builds the API image as the staging Linux user (rootless Podman), installs the Quadlet unit,
# restarts the service, checks /health, and rolls back to the previous image on failure.
# Usage: bash remote-deploy-api.sh <archive> <revision> <staging-linux-user> <host-port>
set -euo pipefail

ARCHIVE=${1:?archive path required}
REVISION=${2:?revision required}
APP_USER=${3:?staging Linux user required}
APP_PORT=${4:?host port required}

log() { printf '\n==> %s\n' "$*"; }
fail() { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

[[ $APP_USER =~ ^[a-z_][a-z0-9_-]*$ ]] || fail "Invalid Linux user name."
[[ $APP_PORT =~ ^[0-9]+$ ]] && [ "$APP_PORT" -ge 1024 ] && [ "$APP_PORT" -le 65535 ] || fail "Invalid port."
[[ $REVISION =~ ^[0-9a-f]+$ ]] || fail "Invalid revision."

APP_HOME=$(getent passwd "$APP_USER" | cut -d: -f6)
[ -n "$APP_HOME" ] || fail "Linux user $APP_USER not found."
SERVICE=jagabox-api.service
IMAGE=localhost/jagabox-api
QUADLET_DIR=$APP_HOME/.config/containers/systemd
QUADLET_FILE=$QUADLET_DIR/jagabox-api.container
ENV_FILE=$APP_HOME/.config/jagabox/api-staging.env
HEALTH_URL=http://127.0.0.1:$APP_PORT/health

# sudo keeps the working directory, which the staging user may not be allowed to enter.
cd /tmp

# Verify the snapshot values on the server instead of trusting them.
APP_UID=$(id -u "$APP_USER")
[ "$(loginctl show-user "$APP_USER" -p Linger --value 2>/dev/null)" = yes ] \
  || fail "Lingering is off for $APP_USER, so its services stop at logout. See deploy/staging/README.md."
[ -S "/run/user/$APP_UID/bus" ] || fail "User bus /run/user/$APP_UID/bus is missing."

as_app() {
  sudo -u "$APP_USER" env \
    HOME="$APP_HOME" \
    XDG_RUNTIME_DIR="/run/user/$APP_UID" \
    DBUS_SESSION_BUS_ADDRESS="unix:path=/run/user/$APP_UID/bus" \
    "$@"
}

# Checked before building, so a missing secret file does not cost a build.
as_app test -f "$ENV_FILE" || fail "$ENV_FILE is missing. Create it first (deploy/staging/README.md, step 3)."
ENV_MODE=$(as_app stat -c %a "$ENV_FILE")
[ "$ENV_MODE" = 600 ] || fail "$ENV_FILE has mode $ENV_MODE; run chmod 600 on it as $APP_USER."

BUILD_DIR=$(as_app mktemp -d /tmp/jagabox-api-build.XXXXXX)
cleanup() {
  as_app rm -rf "$BUILD_DIR" || true
  rm -f "$ARCHIVE" || true
}
trap cleanup EXIT

log "Unpacking revision $REVISION"
chmod 0644 "$ARCHIVE"
as_app tar -xzf "$ARCHIVE" -C "$BUILD_DIR"

log "Building $IMAGE (CPU and memory capped so production keeps its share)"
as_app systemd-run --user --scope --quiet -p CPUQuota=100% -p MemoryMax=1536M \
  podman build \
    --file "$BUILD_DIR/apps/api/Containerfile" \
    --label "org.opencontainers.image.revision=$REVISION" \
    --tag "$IMAGE:candidate" \
    "$BUILD_DIR"

log "Installing the Quadlet unit"
# Fills in the port, and strips CR in case the archive came from a CRLF checkout.
as_app sh -c "tr -d '\r' < '$BUILD_DIR/deploy/staging/jagabox-api.container' \
  | sed 's/@APP_PORT@/$APP_PORT/g' > '$BUILD_DIR/jagabox-api.container'"
if as_app grep -q '@[A-Z_]*@' "$BUILD_DIR/jagabox-api.container"; then
  fail "The Quadlet template still has an unfilled @PLACEHOLDER@."
fi
as_app mkdir -p "$QUADLET_DIR"
if as_app cmp -s "$BUILD_DIR/jagabox-api.container" "$QUADLET_FILE"; then
  echo "Unchanged."
else
  if as_app test -f "$QUADLET_FILE"; then
    BACKUP="$QUADLET_FILE.bak-$(date +%Y%m%d%H%M%S)"
    as_app cp -p "$QUADLET_FILE" "$BACKUP"
    echo "Backed up the old unit to $BACKUP"
  fi
  as_app install -m 0644 "$BUILD_DIR/jagabox-api.container" "$QUADLET_FILE"
  as_app systemctl --user daemon-reload
  echo "Installed and reloaded."
fi

log "Switching images"
HAD_PREVIOUS=no
if as_app podman image exists "$IMAGE:staging"; then
  as_app podman tag "$IMAGE:staging" "$IMAGE:previous"
  HAD_PREVIOUS=yes
fi
as_app podman tag "$IMAGE:candidate" "$IMAGE:staging"
as_app podman untag "$IMAGE:candidate"

log "Restarting $SERVICE"
as_app systemctl --user restart "$SERVICE"

healthy() {
  for _ in $(seq 1 30); do
    if curl -fsS -o /dev/null --max-time 3 "$HEALTH_URL"; then return 0; fi
    sleep 2
  done
  return 1
}

if healthy; then
  log "Healthy: $HEALTH_URL"
  as_app systemctl --user show "$SERVICE" -p ActiveState -p CPUQuotaPerSecUSec -p MemoryHigh -p MemoryMax
  # The port must be on loopback only, never 0.0.0.0.
  ss -lnt "sport = :$APP_PORT" | tail -n +2
  # Old untagged layers stay three days as build cache, then go.
  as_app podman image prune -f --filter until=72h >/dev/null || true
  echo "Deployed revision $REVISION."
  exit 0
fi

echo "Health check failed. Recent service log:" >&2
as_app systemctl --user status "$SERVICE" --no-pager -n 0 >&2 || true
as_app journalctl --user -u "$SERVICE" -n 60 --no-pager >&2 || true

if [ "$HAD_PREVIOUS" = yes ]; then
  log "Rolling back to the previous image"
  as_app podman tag "$IMAGE:previous" "$IMAGE:staging"
  as_app systemctl --user restart "$SERVICE"
  if healthy; then
    fail "Revision $REVISION failed; the previous image is running again."
  fi
  fail "Revision $REVISION failed, and the previous image is not healthy either."
fi
fail "Revision $REVISION failed, and there is no previous image to roll back to."
