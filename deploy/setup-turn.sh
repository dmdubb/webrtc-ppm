#!/bin/bash
# deploy/setup-turn.sh
# Provisions a fresh Ubuntu 22.04/24.04 VPS as a coturn TURN server.
# Run as root on the target server:
#   curl -sSL https://yoursite.com/setup-turn.sh | bash
# Or copy and run:
#   scp deploy/setup-turn.sh root@YOUR_VPS_IP:/tmp/
#   ssh root@YOUR_VPS_IP bash /tmp/setup-turn.sh

set -euo pipefail

# ── Configuration — edit these before running ──────────────────────────────────
TURN_DOMAIN="${TURN_DOMAIN:-turn.yourdomain.com}"
TURN_SECRET="${TURN_SECRET:-REPLACE_WITH_STRONG_RANDOM_SECRET}"
TURN_REALM="${TURN_REALM:-$TURN_DOMAIN}"
ADMIN_EMAIL="${ADMIN_EMAIL:-admin@yourdomain.com}"
# ──────────────────────────────────────────────────────────────────────────────

echo "==> Installing coturn..."
apt-get update -qq
apt-get install -y coturn certbot

echo "==> Detecting public IP..."
PUBLIC_IP=$(curl -s https://api.ipify.org)
echo "    Public IP: $PUBLIC_IP"

echo "==> Obtaining TLS certificate via Let's Encrypt..."
certbot certonly --standalone \
  --non-interactive \
  --agree-tos \
  --email "$ADMIN_EMAIL" \
  -d "$TURN_DOMAIN" || echo "WARNING: certbot failed — TLS disabled, using plain TURN"

echo "==> Writing coturn config..."
cat > /etc/turnserver.conf <<EOF
# PeerCall coturn configuration — generated $(date)
external-ip=$PUBLIC_IP
listening-port=3478
tls-listening-port=5349
min-port=49152
max-port=65535

# TLS
cert=/etc/letsencrypt/live/$TURN_DOMAIN/fullchain.pem
pkey=/etc/letsencrypt/live/$TURN_DOMAIN/privkey.pem

# HMAC auth
use-auth-secret
static-auth-secret=$TURN_SECRET
credential-lifetime=3600
realm=$TURN_REALM

# Security
no-stun
no-loopback-peers
no-multicast-peers
denied-peer-ip=0.0.0.0-0.255.255.255
denied-peer-ip=10.0.0.0-10.255.255.255
denied-peer-ip=100.64.0.0-100.127.255.255
denied-peer-ip=127.0.0.0-127.255.255.255
denied-peer-ip=169.254.0.0-169.254.255.255
denied-peer-ip=172.16.0.0-172.31.255.255
denied-peer-ip=192.0.0.0-192.0.0.255
denied-peer-ip=192.168.0.0-192.168.255.255
denied-peer-ip=240.0.0.0-255.255.255.255

# Logging
no-stdout-log
syslog
log-file=/var/log/coturn/turnserver.log
EOF

echo "==> Enabling coturn service..."
sed -i 's/#TURNSERVER_ENABLED=1/TURNSERVER_ENABLED=1/' /etc/default/coturn
mkdir -p /var/log/coturn
chown turnserver:turnserver /var/log/coturn 2>/dev/null || true
systemctl enable coturn
systemctl restart coturn

echo "==> Setting up firewall rules (ufw)..."
ufw allow 3478/tcp comment "TURN TCP"
ufw allow 3478/udp comment "TURN UDP"
ufw allow 5349/tcp comment "TURN TLS TCP"
ufw allow 5349/udp comment "TURN TLS UDP"
ufw allow 49152:65535/udp comment "TURN relay media"

echo "==> Setting up Let's Encrypt auto-renewal for coturn..."
cat > /etc/letsencrypt/renewal-hooks/deploy/coturn.sh <<'HOOK'
#!/bin/bash
systemctl restart coturn
HOOK
chmod +x /etc/letsencrypt/renewal-hooks/deploy/coturn.sh

echo ""
echo "✅ coturn installed and running!"
echo ""
echo "Add to your .env:"
echo "  NUXT_PUBLIC_TURN_URL=turns:$TURN_DOMAIN:5349"
echo "  NUXT_PUBLIC_TURN_USERNAME=peercall"
echo "  NUXT_TURN_SECRET=$TURN_SECRET"
echo ""
echo "Check status:  systemctl status coturn"
echo "Check logs:    journalctl -u coturn -f"
