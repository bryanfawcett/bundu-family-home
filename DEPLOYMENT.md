# Production Deployment Guide

## Deploying Bundu Family Portfolio Manager to Proxmox

This guide covers deploying the **entire application** (not just the database) to your Proxmox server at 192.168.3.206.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Quick Deployment (Automated)](#quick-deployment-automated)
3. [Manual Deployment](#manual-deployment)
4. [Server Configuration](#server-configuration)
5. [Deployment Methods](#deployment-methods)
6. [Post-Deployment](#post-deployment)
7. [Monitoring & Maintenance](#monitoring--maintenance)
8. [Cloudflare Tunnel Configuration](#cloudflare-tunnel-configuration)
9. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### On Proxmox Server (192.168.3.206)

The server needs to have:

```bash
# 1. Node.js 18+ and npm
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# Verify installation
node --version  # Should be v18+ or v20+
npm --version

# 2. MongoDB 8.0 (already installed in your case)
systemctl status mongod

# 3. Git (for version control)
apt install -y git

# 4. Essential build tools
apt install -y build-essential

# 5. Optional: nginx (for reverse proxy)
apt install -y nginx
```

### On Development Machine

You need SSH access to the Proxmox server:

```bash
# Test SSH connection
ssh root@192.168.3.206

# Optional: Set up SSH keys for passwordless login
ssh-copy-id root@192.168.3.206
```

---

## Quick Deployment (Automated)

### Option 1: One-Command Deployment

The automated deployment script handles everything for you:

```bash
# From your development machine
./deployment/deploy.sh

# Or with custom options:
./deployment/deploy.sh --host 192.168.3.206 --user root --method pm2
```

**What it does:**

1. ✅ Builds the application locally
2. ✅ Creates deployment package
3. ✅ Uploads to Proxmox
4. ✅ Installs dependencies
5. ✅ Configures PM2 or systemd
6. ✅ Sets up nginx (optional)
7. ✅ Starts the application

**Deployment options:**

- `--host HOST` - Proxmox server IP (default: 192.168.3.206)
- `--user USER` - SSH user (default: root)
- `--method METHOD` - Use `pm2` or `systemd` (default: pm2)
- `--skip-build` - Skip build step (use existing build)

**Expected time:** 3-5 minutes

---

## Manual Deployment

If you prefer manual control or the script doesn't work:

### Step 1: Build Locally

```bash
# On your development machine
npm install
npm run build

# Verify build succeeded
ls -la .next/
```

### Step 2: Create Deployment Package

```bash
# Create directory structure
mkdir -p /tmp/bundu-deploy

# Copy necessary files
cp -r .next /tmp/bundu-deploy/
cp -r public /tmp/bundu-deploy/
cp -r lib /tmp/bundu-deploy/
cp -r components /tmp/bundu-deploy/
cp -r app /tmp/bundu-deploy/
cp -r data /tmp/bundu-deploy/
cp -r scripts /tmp/bundu-deploy/
cp package*.json /tmp/bundu-deploy/
cp next.config.ts /tmp/bundu-deploy/
cp tsconfig.json /tmp/bundu-deploy/
cp .env.production /tmp/bundu-deploy/
cp -r deployment /tmp/bundu-deploy/

# Create tarball
cd /tmp
tar -czf bundu-portfolio.tar.gz bundu-deploy/
```

### Step 3: Upload to Proxmox

```bash
# Copy to server
scp /tmp/bundu-portfolio.tar.gz root@192.168.3.206:/tmp/

# SSH to server
ssh root@192.168.3.206
```

### Step 4: Extract and Setup (On Proxmox)

```bash
# Create application directory
mkdir -p /opt/bundu-family
mkdir -p /var/log/bundu-portfolio

# Extract
cd /tmp
tar -xzf bundu-portfolio.tar.gz
mv bundu-deploy/* /opt/bundu-family/
rm -rf bundu-deploy bundu-portfolio.tar.gz

# Set permissions
chown -R www-data:www-data /opt/bundu-family
chown -R www-data:www-data /var/log/bundu-portfolio

# Go to app directory
cd /opt/bundu-family
```

### Step 5: Install Dependencies (On Proxmox)

```bash
cd /opt/bundu-family

# Production dependencies only
npm ci --production

# Or if npm ci fails:
npm install --production
```

### Step 6: Configure Environment (On Proxmox)

```bash
cd /opt/bundu-family

# Edit production environment file
nano .env.production

# Make sure it has:
MONGODB_URI=mongodb://localhost:27017/bundu-portfolio
NODE_ENV=production
PORT=3000
```

### Step 7: Test the Application (On Proxmox)

```bash
cd /opt/bundu-family

# Test run
npm start

# Application should start at http://192.168.3.206:3000
# Press Ctrl+C to stop for now
```

If it works, proceed to set up a process manager (PM2 or systemd).

---

## Server Configuration

### MongoDB Configuration

Since both app and MongoDB are on the same server:

```bash
# Edit MongoDB config
nano /etc/mongod.conf

# For local-only access (more secure):
net:
  bindIp: 127.0.0.1
  port: 27017

# Restart MongoDB
systemctl restart mongod
systemctl status mongod
```

Update application `.env.production`:

```bash
MONGODB_URI=mongodb://localhost:27017/bundu-portfolio
```

### Firewall Configuration

```bash
# Allow HTTP (port 80)
ufw allow 80/tcp

# Allow HTTPS (port 443) if using SSL
ufw allow 443/tcp

# Optional: Allow direct Node.js access (not recommended in production)
ufw allow 3000/tcp

# Enable firewall if not already
ufw enable
ufw status
```

---

## Deployment Methods

Choose **ONE** of these methods:

### Method A: PM2 (Recommended for Node.js)

PM2 is a production process manager for Node.js with built-in load balancing.

**Installation:**

```bash
# Install PM2 globally
npm install -g pm2

# Verify
pm2 --version
```

**Deploy with PM2:**

```bash
cd /opt/bundu-family

# Start application
pm2 start deployment/ecosystem.config.js

# View status
pm2 status

# View logs
pm2 logs bundu-portfolio

# Monitor
pm2 monit
```

**Configure Auto-Start on Boot:**

```bash
# Generate startup script
pm2 startup systemd -u root --hp /root

# Save current process list
pm2 save

# Test reboot
pm2 list  # Should show processes after reboot
```

**PM2 Commands:**

```bash
pm2 start ecosystem.config.js    # Start
pm2 stop bundu-portfolio          # Stop
pm2 restart bundu-portfolio       # Restart
pm2 reload bundu-portfolio        # Zero-downtime reload
pm2 delete bundu-portfolio        # Remove
pm2 logs bundu-portfolio          # View logs
pm2 logs bundu-portfolio --lines 100  # Last 100 lines
pm2 flush                         # Clear logs
pm2 monit                         # Monitor CPU/Memory
```

---

### Method B: Systemd Service

systemd is the built-in Linux service manager.

**Installation:**

```bash
# Copy service file
cp /opt/bundu-family/deployment/bundu-portfolio.service /etc/systemd/system/

# Reload systemd
systemctl daemon-reload

# Enable service (start on boot)
systemctl enable bundu-portfolio

# Start service
systemctl start bundu-portfolio

# Check status
systemctl status bundu-portfolio
```

**Systemd Commands:**

```bash
systemctl start bundu-portfolio      # Start
systemctl stop bundu-portfolio       # Stop
systemctl restart bundu-portfolio    # Restart
systemctl status bundu-portfolio     # Status
journalctl -u bundu-portfolio -f     # Follow logs
journalctl -u bundu-portfolio --since "1 hour ago"  # Recent logs
```

---

### Method C: Docker (Alternative)

If you prefer Docker, here's a quick Dockerfile:

```dockerfile
# File: /opt/bundu-family/Dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --production

COPY . .

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["npm", "start"]
```

```bash
# Build
docker build -t bundu-portfolio .

# Run
docker run -d \
  --name bundu-portfolio \
  --restart unless-stopped \
  -p 3000:3000 \
  -e MONGODB_URI=mongodb://192.168.3.206:27017/bundu-portfolio \
  bundu-portfolio

# View logs
docker logs -f bundu-portfolio
```

---

## Nginx Reverse Proxy Setup

Nginx provides:

- SSL/TLS termination
- Load balancing
- Static file caching
- Better security

### Install and Configure

```bash
# Install nginx
apt install -y nginx

# Copy configuration
cp /opt/bundu-family/deployment/nginx-bundu-portfolio.conf /etc/nginx/sites-available/bundu-portfolio

# Create symlink
ln -s /etc/nginx/sites-available/bundu-portfolio /etc/nginx/sites-enabled/

# Remove default site
rm /etc/nginx/sites-enabled/default

# Test configuration
nginx -t

# Restart nginx
systemctl restart nginx
systemctl status nginx
```

**Access:**

- Without nginx: `http://192.168.3.206:3000`
- With nginx: `http://192.168.3.206`

### Optional: SSL/HTTPS with Let's Encrypt

```bash
# Install certbot
apt install -y certbot python3-certbot-nginx

# Get certificate (replace with your domain)
certbot --nginx -d yourdomain.com

# Auto-renewal test
certbot renew --dry-run

# Certificates auto-renew via cron
```

---

## Post-Deployment

### Initialize Database

```bash
cd /opt/bundu-family

# Seed initial transaction data
npm run db:seed

# Start price fetcher (runs cron jobs)
npm run price-fetcher

# Or if using PM2, it's already configured in ecosystem.config.js
# The price-fetcher runs automatically
```

### Verify Deployment

1. **Check application is running:**

   ```bash
   # PM2
   pm2 status

   # Or systemd
   systemctl status bundu-portfolio

   # Check process
   ps aux | grep node
   ```

2. **Test web interface:**

   ```bash
   # From server
   curl http://localhost:3000

   # From your machine
   curl http://192.168.3.206:3000
   ```

3. **Check logs:**

   ```bash
   # PM2
   pm2 logs bundu-portfolio

   # systemd
   journalctl -u bundu-portfolio -f

   # Application logs
   tail -f /var/log/bundu-portfolio/output.log
   ```

4. **Open in browser:**
   - Navigate to: `http://192.168.3.206` (or :3000 without nginx)
   - Verify portfolio data loads
   - Check stock prices update
   - Test all features

---

## Monitoring & Maintenance

### Log Management

**PM2 Logs:**

```bash
pm2 logs                      # All logs
pm2 logs bundu-portfolio      # App logs only
pm2 logs bundu-price-fetcher  # Fetcher logs
pm2 flush                     # Clear all logs
```

**systemd Logs:**

```bash
journalctl -u bundu-portfolio -f              # Follow logs
journalctl -u bundu-portfolio --since today   # Today's logs
journalctl -u bundu-portfolio --since "1 hour ago"
```

**Application Logs:**

```bash
tail -f /var/log/bundu-portfolio/output.log
tail -f /var/log/bundu-portfolio/error.log
```

### Log Rotation

```bash
# Create logrotate config
cat > /etc/logrotate.d/bundu-portfolio << 'EOF'
/var/log/bundu-portfolio/*.log {
    daily
    rotate 14
    compress
    delaycompress
    notifempty
    missingok
    create 0640 www-data www-data
}
EOF
```

### Database Backups

```bash
# Manual backup
npm run db:backup

# Or directly with mongodump
mongodump --db bundu-portfolio --out /backups/$(date +%Y%m%d)

# Automated daily backups (crontab)
crontab -e

# Add this line:
0 2 * * * cd /opt/bundu-family && npm run db:backup
```

### Health Monitoring

Create a health check endpoint or use PM2's monitoring:

```bash
# PM2 monitoring
pm2 monit

# Or install PM2 web interface
pm2 install pm2-server-monit
```

### Updates and Redeployment

```bash
# From your development machine
# Make code changes, then:
./deployment/deploy.sh

# Or manual update:
# 1. Build locally
# 2. Upload
# 3. On server:
cd /opt/bundu-family
pm2 stop all
# Extract new files
pm2 restart all
```

---

## Troubleshooting

### Application Won't Start

```bash
# Check Node.js version
node --version  # Should be 18+

# Check dependencies
cd /opt/bundu-family
npm list

# Try manual start
npm start

# Check port availability
netstat -tulpn | grep 3000
```

### MongoDB Connection Failed

```bash
# Check MongoDB status
systemctl status mongod

# Check connection
mongosh mongodb://localhost:27017/bundu-portfolio

# Verify .env.production
cat /opt/bundu-family/.env.production
```

### Port Already in Use

```bash
# Find what's using port 3000
lsof -i :3000
# Or
netstat -tulpn | grep 3000

# Kill the process
kill -9 <PID>
```

### Permission Denied

```bash
# Fix ownership
chown -R www-data:www-data /opt/bundu-family
chown -R www-data:www-data /var/log/bundu-portfolio

# Fix permissions
chmod -R 755 /opt/bundu-family
```

### High Memory Usage

```bash
# Check memory
free -h

# Check PM2 memory usage
pm2 monit

# Restart to clear memory
pm2 restart bundu-portfolio
```

### Nginx 502 Bad Gateway

```bash
# Check if app is running
pm2 status
# Or
systemctl status bundu-portfolio

# Check nginx logs
tail -f /var/log/nginx/error.log

# Restart services
systemctl restart bundu-portfolio
systemctl restart nginx
```

---

## Performance Optimization

### Node.js Optimization

In `.env.production`:

```bash
# Set production mode
NODE_ENV=production

# Optional: Increase memory limit if needed
NODE_OPTIONS=--max-old-space-size=2048
```

### PM2 Cluster Mode (for high traffic)

Edit `deployment/ecosystem.config.js`:

```javascript
{
  name: 'bundu-portfolio',
  instances: 2,  // Or 'max' for all CPU cores
  exec_mode: 'cluster',
  ...
}
```

### MongoDB Optimization

```bash
# Edit /etc/mongod.conf
nano /etc/mongod.conf

# Add:
storage:
  wiredTiger:
    engineConfig:
      cacheSizeGB: 1  # Adjust based on available RAM
```

### Nginx Caching

Already configured in the nginx config for static files.

---

## Security Hardening

### Enable MongoDB Authentication

```bash
mongosh

use admin
db.createUser({
  user: "bundu_admin",
  pwd: "STRONG_PASSWORD_HERE",
  roles: [
    { role: "readWrite", db: "bundu-portfolio" },
    { role: "dbAdmin", db: "bundu-portfolio" }
  ]
})
```

Update `.env.production`:

```bash
MONGODB_URI=mongodb://bundu_admin:STRONG_PASSWORD_HERE@localhost:27017/bundu-portfolio?authSource=admin
```

### Firewall Rules

```bash
# Only allow necessary ports
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

### Keep Software Updated

```bash
# System updates
apt update && apt upgrade -y

# Node.js/npm updates
npm update -g npm
nvm install --lts

# PM2 updates
pm2 update
```

---

## Rollback Procedure

If deployment fails:

```bash
# The deploy.sh script creates backups automatically
# They're located at: /opt/bundu-family.backup.TIMESTAMP

# To rollback:
cd /opt
rm -rf bundu-family
mv bundu-family.backup.YYYYMMDD-HHMMSS bundu-family
pm2 restart all

# Or with systemd:
systemctl restart bundu-portfolio
```

---

## Production Checklist

Before going live:

- [ ] Node.js 18+ installed
- [ ] MongoDB 8.0 running and accessible
- [ ] Application deployed to /opt/bundu-family
- [ ] PM2 or systemd configured and running
- [ ] Nginx reverse proxy configured
- [ ] Firewall rules configured
- [ ] MongoDB authentication enabled (optional but recommended)
- [ ] SSL certificate installed (if using HTTPS)
- [ ] Logs rotating properly
- [ ] Automated backups configured
- [ ] Health monitoring set up
- [ ] Application accessible from browser
- [ ] All features tested and working
- [ ] Price fetcher running and updating data

---

## Cloudflare Tunnel Configuration

### Subdomain Routing Setup

The application uses Cloudflare Tunnel for public access with subdomain-based routing:

**Subdomain Configuration:**

- `portfolio.bundu.family` → Main portfolio app (requires authentication)
- `home.bundu.family` → Digital signage dashboard (public access)

### Cloudflared Configuration

Create or update `/etc/cloudflared/config.yml` on the server:

```yaml
tunnel: YOUR_TUNNEL_ID
credentials-file: /root/.cloudflared/YOUR_TUNNEL_ID.json

ingress:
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

**Key Configuration:**

- `httpHostHeader`: Passes the correct hostname to the Next.js middleware for subdomain routing
- `noTLSVerify`: Allows connection to local HTTP backend (optional if using HTTPS locally)
- All three domains point to the same port (3000) - routing logic is handled by `middleware.ts`

### Install and Start Cloudflared

```bash
# Install cloudflared (if not already installed)
curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
dpkg -i cloudflared.deb

# Authenticate and create tunnel (first time only)
cloudflared tunnel login
cloudflared tunnel create bundu-family

# Copy the credentials file shown and update config.yml

# Install as system service
cloudflared service install

# Start the tunnel
systemctl start cloudflared
systemctl enable cloudflared

# Check status
systemctl status cloudflared
```

### DNS Configuration

In Cloudflare dashboard, add CNAME records:

- `portfolio.bundu.family` → `YOUR_TUNNEL_ID.cfargotunnel.com`
- `home.bundu.family` → `YOUR_TUNNEL_ID.cfargotunnel.com`
- `admin.bundu.family` → `YOUR_TUNNEL_ID.cfargotunnel.com`

### Middleware Routing

The application's `middleware.ts` handles subdomain routing:

- Checks the `host` header to determine which subdomain is being accessed
- `home.bundu.family` → rewrites to `/signage` route (public access)
- `portfolio.bundu.family` → requires Stytch authentication (stytch_member role)
- `admin.bundu.family` → requires Stytch authentication (stytch_admin role for full access)

**After any middleware changes, restart the application:**

```bash
pm2 restart bundu-portfolio
# Or with systemd
systemctl restart bundu-portfolio
```

### Troubleshooting Cloudflare Tunnel

```bash
# Check tunnel status
systemctl status cloudflared
cloudflared tunnel info

# View tunnel logs
journalctl -u cloudflared -f

# Test local connectivity
curl -H "Host: portfolio.bundu.family" http://localhost:3000/
curl -H "Host: home.bundu.family" http://localhost:3000/

# Restart tunnel
systemctl restart cloudflared
```

---

## Support

If you encounter issues not covered here:

1. Check logs: `pm2 logs` or `journalctl -u bundu-portfolio`
2. Verify MongoDB: `systemctl status mongod`
3. Test connectivity: `curl http://localhost:3000`
4. Review configuration files
5. Check system resources: `htop`, `df -h`

---

## Summary

**Your Production Setup:**

- **Application:** /opt/bundu-family
- **Process Manager:** PM2 or systemd
- **Web Server:** Nginx (reverse proxy)
- **Database:** MongoDB 8.0 (localhost)
- **Logs:** /var/log/bundu-portfolio/
- **Access:** <http://192.168.3.206>

**Quick Commands:**

```bash
# Check status
pm2 status

# View logs
pm2 logs bundu-portfolio

# Restart
pm2 restart bundu-portfolio

# Update deployment
./deployment/deploy.sh
```

**You're now running a production-grade portfolio management system!** 🚀
