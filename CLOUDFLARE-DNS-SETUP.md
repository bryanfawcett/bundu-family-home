# Cloudflare DNS Setup for Bundu Family

This document explains how to configure DNS records in Cloudflare for all Bundu Family subdomains.

## Tunnel ID

Your Cloudflare Tunnel ID is: `5d30fc6f-a436-4469-b6e2-8a775adfc39c`

All subdomains should point to: `5d30fc6f-a436-4469-b6e2-8a775adfc39c.cfargotunnel.com`

## Required DNS Records

Go to your Cloudflare dashboard → Select `bundu.family` domain → DNS → Records

Add the following CNAME records:

### 1. app.bundu.family (Landing Page)

- **Type**: CNAME
- **Name**: `app`
- **Target**: `5d30fc6f-a436-4469-b6e2-8a775adfc39c.cfargotunnel.com`
- **Proxy status**: Proxied (orange cloud icon)
- **TTL**: Auto

**Purpose**: Public landing page with sales pitch, help center, and support

---

### 2. home.bundu.family (Signage Display)

- **Type**: CNAME
- **Name**: `home`
- **Target**: `5d30fc6f-a436-4469-b6e2-8a775adfc39c.cfargotunnel.com`
- **Proxy status**: Proxied (orange cloud icon)
- **TTL**: Auto

**Purpose**: TV/display signage dashboard (public, shows device pairing screen)

---

### 3. portfolio.bundu.family (Portfolio App)

- **Type**: CNAME
- **Name**: `portfolio`
- **Target**: `5d30fc6f-a436-4469-b6e2-8a775adfc39c.cfargotunnel.com`
- **Proxy status**: Proxied (orange cloud icon)
- **TTL**: Auto

**Purpose**: Main portfolio tracking application (requires authentication)

---

### 4. admin.bundu.family (Admin Dashboard)

- **Type**: CNAME
- **Name**: `admin`
- **Target**: `5d30fc6f-a436-4469-b6e2-8a775adfc39c.cfargotunnel.com`
- **Proxy status**: Proxied (orange cloud icon)
- **TTL**: Auto

**Purpose**: Admin dashboard with stats and system management (requires admin role)

---

## Verification

After adding the DNS records, verify they're working:

```bash
# Check DNS resolution
nslookup app.bundu.family
nslookup home.bundu.family
nslookup portfolio.bundu.family
nslookup admin.bundu.family

# Or use dig
dig app.bundu.family +short
dig home.bundu.family +short
dig portfolio.bundu.family +short
dig admin.bundu.family +short
```

## Expected Results

All subdomains should resolve to Cloudflare proxy IPs (e.g., `104.21.x.x` or `172.67.x.x`).

## DNS Propagation

DNS changes typically propagate within:

- **Cloudflare cache**: Immediate (proxied)
- **Global DNS**: 5-15 minutes
- **Local ISP cache**: Up to 24 hours (rare)

Force refresh by visiting with cache bypass: `https://app.bundu.family?nocache=1`

## Cloudflare Tunnel Configuration

Your tunnel ingress is already configured on the server at `/etc/cloudflared/config.yml`:

```yaml
tunnel: 5d30fc6f-a436-4469-b6e2-8a775adfc39c
credentials-file: /root/.cloudflared/5d30fc6f-a436-4469-b6e2-8a775adfc39c.json

ingress:
  - hostname: app.bundu.family
    service: http://localhost:3000
    originRequest:
      httpHostHeader: app.bundu.family
      noTLSVerify: true
  - hostname: home.bundu.family
    service: http://localhost:3000
    originRequest:
      httpHostHeader: home.bundu.family
      noTLSVerify: true
  - hostname: portfolio.bundu.family
    service: http://localhost:3000
    originRequest:
      httpHostHeader: portfolio.bundu.family
      noTLSVerify: true
  - hostname: admin.bundu.family
    service: http://localhost:3000
    originRequest:
      httpHostHeader: admin.bundu.family
      noTLSVerify: true
  - service: http_status:404
```

## Subdomain Architecture

| Subdomain              | Purpose                     | Auth Required         | Role Required |
| ---------------------- | --------------------------- | --------------------- | ------------- |
| app.bundu.family       | Landing page, help, support | No                    | None          |
| home.bundu.family      | TV signage display          | No (pairing required) | None          |
| portfolio.bundu.family | Portfolio dashboard         | Yes                   | stytch_member |
| admin.bundu.family     | Admin dashboard             | Yes                   | stytch_admin  |

## Troubleshooting

### Subdomain not resolving

1. Check DNS record is saved in Cloudflare
2. Verify CNAME target is exactly: `5d30fc6f-a436-4469-b6e2-8a775adfc39c.cfargotunnel.com`
3. Ensure proxy status is enabled (orange cloud)
4. Wait 5-10 minutes for propagation

### "This site can't be reached"

1. Verify cloudflared service is running on server: `ssh root@192.168.3.206 'systemctl status cloudflared'`
2. Check tunnel ingress configuration: `ssh root@192.168.3.206 'cat /etc/cloudflared/config.yml'`
3. Verify Next.js app is running: `ssh root@192.168.3.206 'pm2 list'`

### Wrong content showing

1. Clear browser cache
2. Check middleware routing in `middleware.ts`
3. Verify httpHostHeader matches subdomain in cloudflared config

## SSL/TLS Settings

Recommended Cloudflare settings:

- **SSL/TLS encryption mode**: Full (strict)
- **Always Use HTTPS**: On
- **Minimum TLS Version**: TLS 1.2
- **Automatic HTTPS Rewrites**: On

## Support

For issues:

- Check Cloudflare Dashboard → Analytics → Logs
- Check server logs: `ssh root@192.168.3.206 'journalctl -u cloudflared -f'`
- Check Next.js logs: `ssh root@192.168.3.206 'pm2 logs bundu-family'`
