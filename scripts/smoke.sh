#!/bin/sh

set -u

API_ORIGIN="${API_ORIGIN:-http://localhost:4000}"
ADMIN_USERNAME="${SMOKE_ADMIN_USERNAME:-admin}"
ADMIN_PASSWORD="${SMOKE_ADMIN_PASSWORD:-Admin@123}"
MAX_ATTEMPTS="${SMOKE_MAX_ATTEMPTS:-30}"
RESPONSE_FILE="$(mktemp)"

cleanup() {
  rm -f "$RESPONSE_FILE"
}

fail() {
  printf 'FAIL: %s\n' "$1" >&2
  exit 1
}

json_escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

trap cleanup EXIT INT TERM

attempt=1
while [ "$attempt" -le "$MAX_ATTEMPTS" ]; do
  if curl --fail --silent --show-error "$API_ORIGIN/health" >/dev/null 2>&1; then
    printf 'PASS: API health check\n'
    break
  fi

  if [ "$attempt" -eq "$MAX_ATTEMPTS" ]; then
    fail "API did not become healthy at $API_ORIGIN/health"
  fi

  sleep 2
  attempt=$((attempt + 1))
done

escaped_username="$(json_escape "$ADMIN_USERNAME")"
escaped_password="$(json_escape "$ADMIN_PASSWORD")"

login_status="$(curl --silent --show-error --output "$RESPONSE_FILE" --write-out '%{http_code}' \
  --header 'Content-Type: application/json' \
  --data "{\"username\":\"$escaped_username\",\"password\":\"$escaped_password\"}" \
  "$API_ORIGIN/api/auth/login")" || fail "Admin login request failed"

[ "$login_status" = "200" ] || fail "Admin login returned HTTP $login_status"

token="$(sed -n 's/.*"token":"\([^"]*\)".*/\1/p' "$RESPONSE_FILE")"
[ -n "$token" ] || fail "Admin login response did not contain a token"
printf 'PASS: admin login\n'

check_authenticated_endpoint() {
  label="$1"
  path="$2"
  status="$(curl --silent --show-error --output "$RESPONSE_FILE" --write-out '%{http_code}' \
    --header "Authorization: Bearer $token" \
    "$API_ORIGIN$path")" || fail "$label request failed"
  [ "$status" = "200" ] || fail "$label returned HTTP $status"
  printf 'PASS: %s\n' "$label"
}

check_authenticated_endpoint "products endpoint" "/api/products?page=1&limit=1"
check_authenticated_endpoint "insights dashboard endpoint" "/api/insights/dashboard"

printf 'PASS: Shop POS smoke test completed\n'
