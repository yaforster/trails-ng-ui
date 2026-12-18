#!/bin/sh
set -eu

configuration_file=/usr/share/nginx/html/trails.conf

fail_startup() {
  printf '%s\n' "Frontend startup blocked: $1" >&2
  exit 1
}

[ -r "$configuration_file" ] || fail_startup "trails.conf is missing or unreadable."

service_location=$(sed -n 's/^TRAILS_SERVICE_LOCATION=//p' "$configuration_file" | head -n 1)
[ -n "$service_location" ] || fail_startup "TRAILS_SERVICE_LOCATION must be set."

case "$service_location" in
  http://*|https://*)
    authority=${service_location#*://}
    authority=${authority%%/*}
    case "$authority" in
      ""|*@*) fail_startup "TRAILS_SERVICE_LOCATION must contain a host and no credentials." ;;
      \[*\]*)
        ipv6_host=${authority#\[}
        ipv6_host=${ipv6_host%%\]*}
        authority_suffix=${authority#*\]}
        case "$ipv6_host" in
          *:*) ;;
          *) fail_startup "TRAILS_SERVICE_LOCATION contains an invalid IPv6 host." ;;
        esac
        case "$ipv6_host" in
          *[!A-Fa-f0-9:.]*) fail_startup "TRAILS_SERVICE_LOCATION contains an invalid IPv6 host." ;;
        esac
        case "$authority_suffix" in
          "") ;;
          :*) service_port=${authority_suffix#*:} ;;
          *) fail_startup "TRAILS_SERVICE_LOCATION contains an invalid URL authority." ;;
        esac
        ;;
      *)
        service_host=${authority%%:*}
        authority_suffix=${authority#"$service_host"}
        [ -n "$service_host" ] || fail_startup "TRAILS_SERVICE_LOCATION must contain a host."
        printf '%s\n' "$service_host" | awk 'length($0) > 253 || $0 !~ /^[A-Za-z0-9]+([.-][A-Za-z0-9]+)*$/ { exit 1 }' \
          || fail_startup "TRAILS_SERVICE_LOCATION contains an invalid host."
        case "$authority_suffix" in
          "") ;;
          :*) service_port=${authority_suffix#*:} ;;
          *) fail_startup "TRAILS_SERVICE_LOCATION contains an invalid URL authority." ;;
        esac
        ;;
    esac
    if [ "${service_port-}" ]; then
      printf '%s\n' "$service_port" | awk '$0 !~ /^[0-9]+$/ || $0 < 1 || $0 > 65535 { exit 1 }' \
        || fail_startup "TRAILS_SERVICE_LOCATION contains an invalid port."
    fi
    ;;
  /*)
    case "$service_location" in
      //* ) fail_startup "TRAILS_SERVICE_LOCATION must be a path on this origin, not a network path." ;;
    esac
    ;;
  *) fail_startup "TRAILS_SERVICE_LOCATION must be an HTTP(S) URL or an origin-relative path." ;;
esac

case "$service_location" in
  *'?'*|*'#'*|*'\'*|*' '*|*'	'*)
    fail_startup "TRAILS_SERVICE_LOCATION must not contain a query, fragment, backslash, or whitespace."
    ;;
esac
