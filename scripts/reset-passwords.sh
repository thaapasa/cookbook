#!/usr/bin/env bash
# Sets every user's password in the local dev database to "password".
# scripts/copy-prod-db.sh runs this after the copy.
set -euo pipefail

cd "$(dirname "$0")/.."

dev_url="$(sed -n 's/^DATABASE_URL=//p' .env | tail -n 1 | sed -e 's/^["'\'']//' -e 's/["'\'']$//')"
if [[ -z "$dev_url" ]]; then
  echo "DATABASE_URL must be set in .env" >&2
  exit 1
fi
if [[ "$dev_url" != *@localhost:* && "$dev_url" != *@127.0.0.1:* ]]; then
  echo "DATABASE_URL does not point to localhost, refusing to change it" >&2
  exit 1
fi

# Argon2id hash of "password", made with src/server/auth/password.ts.
password_hash='$argon2id$v=19$m=65536,t=3,p=4$7iEX1fQFXrE_zAOvG9vHmQ$DftslMFhpBfFMQKQ8iVpYfyonyNoVmnm9bC0GFUrGa4'
psql --quiet --set=ON_ERROR_STOP=1 --set=hash="$password_hash" "$dev_url" <<'SQL'
UPDATE users SET password_hash = :'hash';
SQL

echo "Every user's password is now \"password\"."
