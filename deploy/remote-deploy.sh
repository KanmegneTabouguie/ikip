#!/usr/bin/env bash
# =============================================================================
# remote-deploy.sh - runs ON THE BOX, piped in over Cloudflare Access SSH by
# .github/workflows/deploy.yml:  ssh … "bash -s -- <image-tag>" < deploy/remote-deploy.sh
#
# Rolls ikip-api to the given image tag, health-gates on /api/v1/health, and AUTO-ROLLS-BACK
# to the previously-running image if the new one never goes healthy. Always exits non-zero
# when the intended deploy failed - even if rollback restored service - so a bad deploy can
# never report green.
# =============================================================================
set -euo pipefail

TAG="${1:?usage: remote-deploy.sh <image-tag>}"
APP_DIR="${HOME}/ikip"
COMPOSE=(docker compose -f docker-compose.prod.yml --env-file .env.prod)
CONTAINER="ikip-api"

cd "$APP_DIR"
test -f .env.prod || { echo "❌ .env.prod missing in $APP_DIR"; exit 1; }

# Capture the currently-running image tag BEFORE we change anything - the rollback target.
# (The compose always pins a concrete tag, so splitting on the last ':' yields it.)
PREV_IMAGE="$(docker inspect --format '{{.Config.Image}}' "$CONTAINER" 2>/dev/null || true)"
PREV_TAG=""; [ -n "$PREV_IMAGE" ] && PREV_TAG="${PREV_IMAGE##*:}"
echo "ℹ current image: ${PREV_IMAGE:-<none>}  (rollback tag: ${PREV_TAG:-<none>})"

roll() {  # $1 = image tag to run
  export IKIP_API_TAG="$1"
  if [ "${2:-}" != preloaded ]; then
    "${COMPOSE[@]}" pull || return 1
  fi
  "${COMPOSE[@]}" up -d --pull never || return 1
  "${COMPOSE[@]}" ps
}

# /api/v1/health returns {"status":"ok",...} + HTTP 200 only when the app is up AND every
# configured dependency check passes (503 + "degraded" otherwise). Poll ~90s (boot + settings
# load). The runtime image has python but no curl/wget, so probe with urllib. Returns 0 if
# healthy, 1 otherwise.
check_health() {
  local out
  for i in $(seq 1 30); do
    if out=$(docker exec "$CONTAINER" python -c \
         "import urllib.request; r=urllib.request.urlopen('http://localhost:8000/api/v1/health',timeout=4); print(r.status, r.read().decode())" 2>/dev/null) \
       && echo "$out" | grep -q '^200 ' \
       && echo "$out" | grep -q '"status":"ok"'; then
      echo "✅ healthy after ~$(( i * 3 ))s: $out"; return 0
    fi
    sleep 3
  done
  return 1
}

echo "▶ deploying ikip-api:${TAG}"
roll "$TAG" "${2:-}"
if check_health; then
  echo "🎉 deploy ${TAG} is healthy"
  exit 0
fi

echo "❌ health gate FAILED for ${TAG}. Diagnostics:"
"${COMPOSE[@]}" ps || true
docker logs "$CONTAINER" --tail 100 || true

if [ -z "$PREV_TAG" ] || [ "$PREV_TAG" = "$TAG" ]; then
  echo "⚠ no distinct previous image to roll back to (prev='${PREV_TAG:-none}') - left as-is."
  exit 1
fi

echo "↩ rolling back to the previous image tag: ${PREV_TAG}"
if roll "$PREV_TAG" preloaded && check_health; then
  echo "✅ rolled back to ${PREV_TAG} - prod restored. The ${TAG} roll FAILED (see above)."
else
  echo "🔥 ROLLBACK to ${PREV_TAG} is ALSO unhealthy - manual intervention needed."
  docker logs "$CONTAINER" --tail 100 || true
fi
exit 1   # the intended deploy failed → always red, even when rollback restored service
