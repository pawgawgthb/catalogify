#!/bin/sh
set -eu
umask 077

: "${APP_SECRET:?Inject APP_SECRET at runtime}"
: "${DATABASE_URL:?Inject DATABASE_URL at runtime}"
: "${DEFAULT_URI:?Set DEFAULT_URI at runtime}"
: "${JWT_PASSPHRASE?Inject JWT_PASSPHRASE (empty for an unencrypted key)}"

# ECS secrets contain base64 of the PEM bytes, shared by every task.
if [ -n "${JWT_PRIVATE_KEY_BASE64:-}" ] && [ -n "${JWT_PUBLIC_KEY_BASE64:-}" ]; then
    mkdir -p /tmp/catalogify-jwt
    printf '%s' "$JWT_PRIVATE_KEY_BASE64" | base64 -d > "$JWT_SECRET_KEY"
    printf '%s' "$JWT_PUBLIC_KEY_BASE64" | base64 -d > "$JWT_PUBLIC_KEY"
    unset JWT_PRIVATE_KEY_BASE64 JWT_PUBLIC_KEY_BASE64
fi
if [ ! -s "$JWT_SECRET_KEY" ] || [ ! -s "$JWT_PUBLIC_KEY" ]; then
    echo 'Provide both JWT base64 secrets or readable PEM files at JWT_SECRET_KEY/JWT_PUBLIC_KEY.' >&2
    exit 1
fi

if [ "${1:-}" = php-fpm ]; then
    php bin/console cache:clear --no-warmup --no-interaction
    php bin/console cache:warmup --no-interaction
fi
exec docker-php-entrypoint "$@"
