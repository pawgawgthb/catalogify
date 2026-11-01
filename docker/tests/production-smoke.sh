#!/bin/sh
# Run after the production Compose stack is healthy and migrations are applied.
set -eu
base_url="http://127.0.0.1:${PROD_HTTP_PORT:-8081}"
tmp_dir=$(mktemp -d)
trap 'rm -rf "$tmp_dir"' EXIT
request() {
    expected=$1
    path=$2
    actual=$(curl -sS -o "$tmp_dir/body" -w '%{http_code}' "$base_url$path")
    if [ "$actual" != "$expected" ]; then
        echo "$path: expected $expected, got $actual" >&2
        cat "$tmp_dir/body" >&2
        exit 1
    fi
}
request 200 /healthz
grep -qx ok "$tmp_dir/body"
# A 401 JSON response exercises Symfony and JWT security through FPM.
request 401 /api/attribute-types
grep -q 'JWT Token not found' "$tmp_dir/body"
for path in /.env /config/jwt/private.pem /uploads/example.php /index.php; do
    request 404 "$path"
done
# Exercise validation through an actual public controller without database writes.
actual=$(curl -sS -o "$tmp_dir/body" -w '%{http_code}' \
    -H 'Content-Type: application/json' -d '{}' "$base_url/api/register")
[ "$actual" = 422 ]
# Use a unique disposable account to verify MySQL persistence and JWT signing.
email="docker-smoke-$(date +%s)-$$@example.com"
payload=$(python3 - "$email" <<'PYTHON'
import json, secrets, sys
print(json.dumps({'email': sys.argv[1], 'password': 'Aa1!' + secrets.token_hex(16)}))
PYTHON
)
actual=$(curl -sS -o "$tmp_dir/body" -w '%{http_code}' \
    -H 'Content-Type: application/json' -d "$payload" "$base_url/api/register")
[ "$actual" = 201 ]
actual=$(curl -sS -o "$tmp_dir/body" -w '%{http_code}' \
    -H 'Content-Type: application/json' -d "$payload" "$base_url/api/login")
[ "$actual" = 200 ]
token=$(python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])' < "$tmp_dir/body")
actual=$(curl -sS -o "$tmp_dir/body" -w '%{http_code}' \
    -H "Authorization: Bearer $token" "$base_url/api/attribute-types")
[ "$actual" = 200 ]
python3 -c 'import json,sys; assert isinstance(json.load(sys.stdin)["items"], list)' < "$tmp_dir/body"
echo 'Production HTTP, database and JWT smoke checks passed.'
