#!/bin/sh
# Patch WSO2 public URL/port before start (Docker publishes HOST_PORT → 9443).
set -eu

IS_HOME="${WSO2_SERVER_HOME:-/home/wso2carbon/wso2is-7.3.0}"
TOML="${IS_HOME}/repository/conf/deployment.toml"
HOST_PORT="${WSO2_HOST_PORT:-9054}"
PUBLIC_HOST="${WSO2_PUBLIC_HOST:-localhost}"
BASE_PATH="https://${PUBLIC_HOST}:${HOST_PORT}"

if [ -f "$TOML" ]; then
  # Public base URL (console / myaccount / redirects)
  if grep -q '^base_path\s*=' "$TOML"; then
    sed -i.bak -E "s|^base_path\s*=.*|base_path = \"${BASE_PATH}\"|" "$TOML"
  else
    printf '\nbase_path = "%s"\n' "$BASE_PATH" >>"$TOML"
  fi

  if grep -q '^hostname\s*=' "$TOML"; then
    sed -i.bak -E "s|^hostname\s*=.*|hostname = \"${PUBLIC_HOST}\"|" "$TOML"
  fi

  # External HTTPS port seen by browsers
  if grep -q '\[transport.https.properties\]' "$TOML"; then
    if grep -q '^proxyPort\s*=' "$TOML"; then
      sed -i.bak -E "s|^proxyPort\s*=.*|proxyPort = ${HOST_PORT}|" "$TOML"
    else
      sed -i.bak -E "/\[transport.https.properties\]/a\\
proxyPort = ${HOST_PORT}\\
proxyHost = \"${PUBLIC_HOST}\"
" "$TOML"
    fi
    if grep -q '^proxyHost\s*=' "$TOML"; then
      sed -i.bak -E "s|^proxyHost\s*=.*|proxyHost = \"${PUBLIC_HOST}\"|" "$TOML"
    fi
  else
    printf '\n[transport.https.properties]\nproxyPort = %s\nproxyHost = "%s"\n' \
      "$HOST_PORT" "$PUBLIC_HOST" >>"$TOML"
  fi

  rm -f "${TOML}.bak"
  echo "WSO2 public URL patched → ${BASE_PATH}"
else
  echo "WARN: ${TOML} missing; skipping public URL patch" >&2
fi

exec /home/wso2carbon/docker-entrypoint.sh "$@"
