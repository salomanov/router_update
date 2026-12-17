#!/bin/sh
# Preventive maintenance & self-heal for usque (:8480) + sing-box (:10080)
export PATH=/opt/sbin:/opt/bin:/usr/sbin:/usr/bin:/sbin:/bin
export LC_ALL=C

LOG="/tmp/usque_monitor.log"
MODE="${1:-check}"

BIND_IP=$(netstat -ltn 2>/dev/null | awk '/:8480 /{print $4}' | cut -d: -f1 | head -n1)
[ -z "$BIND_IP" ] || [ "$BIND_IP" = "0.0.0.0" ] || [ "$BIND_IP" = "::" ] && BIND_IP="192.168.1.1"

if [ "$MODE" = "nightly" ]; then
    echo "$(date '+%Y-%m-%d %H:%M:%S') [Cron] Nightly preventive refresh of usque + sing-box" >> "$LOG"
    /opt/etc/init.d/S99usque restart </dev/null >/dev/null 2>&1
    sleep 3
    /opt/etc/init.d/S99sing-box restart </dev/null >/dev/null 2>&1
    exit 0
fi

CW=$(netstat -tnp 2>/dev/null | awk '/:8480 / && /CLOSE_WAIT/{c++} END{print c+0}')
if [ "$CW" -gt 6 ]; then
    echo "$(date '+%Y-%m-%d %H:%M:%S') [Cron] Detected CLOSE_WAIT=$CW on usque:8480 (>6). Refreshing usque + sing-box..." >> "$LOG"
    /opt/etc/init.d/S99usque restart </dev/null >/dev/null 2>&1
    sleep 3
    /opt/etc/init.d/S99sing-box restart </dev/null >/dev/null 2>&1
    exit 0
fi

C1=$(curl -4 -s -o /dev/null -w "%{http_code}" --max-time 6 -x "socks5h://$BIND_IP:8480" https://cp.cloudflare.com/generate_204 2>/dev/null)
if [ "$C1" != "204" ]; then
    G1=$(curl -4 -s -o /dev/null -w "%{http_code}" --max-time 6 -x "socks5h://$BIND_IP:8480" https://www.google.com/generate_204 2>/dev/null)
    if [ "$G1" != "204" ]; then
        sleep 2
        C2=$(curl -4 -s -o /dev/null -w "%{http_code}" --max-time 6 -x "socks5h://$BIND_IP:8480" https://cp.cloudflare.com/generate_204 2>/dev/null)
        if [ "$C2" != "204" ]; then
            echo "$(date '+%Y-%m-%d %H:%M:%S') [Cron] Detected usque stall (CF=$C1/$C2 Google=$G1). Refreshing usque + sing-box..." >> "$LOG"
            /opt/etc/init.d/S99usque restart </dev/null >/dev/null 2>&1
            sleep 3
            /opt/etc/init.d/S99sing-box restart </dev/null >/dev/null 2>&1
        fi
    fi
fi
exit 0
