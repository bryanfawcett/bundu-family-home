#!/bin/bash
##############################################################################
# Bundu Family Portfolio Manager - Deployment Script
#
# This script deploys the application to a Proxmox server/container
#
# Usage:
#   ./deployment/deploy.sh [OPTIONS]
#
# Options:
#   --host HOST        Proxmox server IP or hostname (default: 192.168.3.206)
#   --user USER        SSH user (default: root)
#   --method METHOD    Deployment method: systemd or pm2 (default: pm2)
#   --skip-build       Skip npm install and build steps
#   --help             Show this help message
##############################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Default configuration
PROXMOX_HOST="192.168.3.206"
SSH_USER="root"
DEPLOY_METHOD="pm2"
APP_DIR="/opt/bundu-family"
SKIP_BUILD=false

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --host)
            PROXMOX_HOST="$2"
            shift 2
            ;;
        --user)
            SSH_USER="$2"
            shift 2
            ;;
        --method)
            DEPLOY_METHOD="$2"
            shift 2
            ;;
        --dir)
            APP_DIR="$2"
            shift 2
            ;;
        --skip-build)
            SKIP_BUILD=true
            shift
            ;;
        --help)
            head -n 15 "$0" | tail -n 13
            exit 0
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            exit 1
            ;;
    esac
done

echo -e "${BLUE}╔════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║   Bundu Family Portfolio Manager Deployment Script    ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${YELLOW}Configuration:${NC}"
echo -e "  Host:   ${GREEN}${SSH_USER}@${PROXMOX_HOST}${NC}"
echo -e "  Method: ${GREEN}${DEPLOY_METHOD}${NC}"
echo -e "  Target: ${GREEN}${APP_DIR}${NC}"
echo ""

# Confirmation
read -p "$(echo -e ${YELLOW}Continue with deployment? [y/N]:${NC} )" -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${RED}Deployment cancelled.${NC}"
    exit 1
fi

# Step 1: Build the application locally
if [ "$SKIP_BUILD" = false ]; then
    echo ""
    echo -e "${BLUE}[1/7]${NC} Building application locally..."
    npm install
    npm run build
    echo -e "${GREEN}✓ Build complete${NC}"
else
    echo -e "${YELLOW}[1/7] Skipping build step${NC}"
fi

# Step 2: Create deployment package
echo ""
echo -e "${BLUE}[2/7]${NC} Creating deployment package..."
TEMP_DIR=$(mktemp -d)
PACKAGE_NAME="bundu-portfolio-$(date +%Y%m%d-%H%M%S).tar.gz"

# Copy necessary files (excluding node_modules - will install on server)
mkdir -p "$TEMP_DIR/bundu-family"
cp -r .next "$TEMP_DIR/bundu-family/" 2>/dev/null || echo "No .next directory"
cp -r public "$TEMP_DIR/bundu-family/"
# Skip node_modules - will install on server
cp package*.json "$TEMP_DIR/bundu-family/"
cp -r lib "$TEMP_DIR/bundu-family/"
cp -r components "$TEMP_DIR/bundu-family/"
cp -r app "$TEMP_DIR/bundu-family/"
cp -r data "$TEMP_DIR/bundu-family/"
cp -r scripts "$TEMP_DIR/bundu-family/"
cp next.config.ts "$TEMP_DIR/bundu-family/" 2>/dev/null || true
cp tsconfig.json "$TEMP_DIR/bundu-family/"
cp .env.production "$TEMP_DIR/bundu-family/"
cp -r deployment "$TEMP_DIR/bundu-family/"

# Create tarball
cd "$TEMP_DIR"
tar -czf "$PACKAGE_NAME" bundu-family/
mv "$PACKAGE_NAME" /tmp/
cd - > /dev/null

echo -e "${GREEN}✓ Package created: /tmp/$PACKAGE_NAME${NC}"

# Step 3: Upload to Proxmox
echo ""
echo -e "${BLUE}[3/7]${NC} Uploading to Proxmox server..."
scp "/tmp/$PACKAGE_NAME" "${SSH_USER}@${PROXMOX_HOST}:/tmp/"
echo -e "${GREEN}✓ Upload complete${NC}"

# Step 4: Extract and setup on server
echo ""
echo -e "${BLUE}[4/7]${NC} Setting up application on server..."
ssh "${SSH_USER}@${PROXMOX_HOST}" bash << ENDSSH
    set -e

    # Create directories
    mkdir -p ${APP_DIR}
    mkdir -p ${APP_DIR}/logs

    # Extract package
    cd /tmp
    tar -xzf ${PACKAGE_NAME}

    # Backup existing deployment
    if [ -d "${APP_DIR}/.next" ]; then
        echo "Backing up existing deployment..."
        mv ${APP_DIR} ${APP_DIR}.backup.\$(date +%Y%m%d-%H%M%S)
        mkdir -p ${APP_DIR}
    fi

    # Move new version
    mv bundu-family/* ${APP_DIR}/
    rm -rf bundu-family ${PACKAGE_NAME}

    # Set permissions (only if running as root)
    if [ "\$(id -u)" -eq 0 ]; then
        chown -R www-data:www-data ${APP_DIR}
        echo "✓ Set ownership to www-data"
    else
        echo "✓ Running as user \$(whoami)"
    fi

    echo "✓ Application extracted and configured"
ENDSSH
echo -e "${GREEN}✓ Setup complete${NC}"

# Step 5: Install dependencies on server (if needed)
echo ""
echo -e "${BLUE}[5/7]${NC} Installing dependencies on server..."
ssh "${SSH_USER}@${PROXMOX_HOST}" bash << ENDSSH
    set -e
    cd ${APP_DIR}

    # Install production dependencies only
    npm ci --production --ignore-scripts

    echo "✓ Dependencies installed"
ENDSSH
echo -e "${GREEN}✓ Dependencies installed${NC}"

# Step 6: Deploy using chosen method
echo ""
echo -e "${BLUE}[6/7]${NC} Deploying with ${DEPLOY_METHOD}..."

if [ "$DEPLOY_METHOD" = "systemd" ]; then
    ssh "${SSH_USER}@${PROXMOX_HOST}" bash << 'ENDSSH'
        set -e

        # Copy systemd service file
        cp /opt/bundu-family/deployment/bundu-portfolio.service /etc/systemd/system/

        # Reload systemd
        systemctl daemon-reload

        # Stop if running
        systemctl stop bundu-portfolio 2>/dev/null || true

        # Enable and start
        systemctl enable bundu-portfolio
        systemctl start bundu-portfolio

        # Check status
        sleep 2
        systemctl status bundu-portfolio --no-pager

        echo "✓ Systemd service deployed and started"
ENDSSH

elif [ "$DEPLOY_METHOD" = "pm2" ]; then
    ssh "${SSH_USER}@${PROXMOX_HOST}" bash << 'ENDSSH'
        set -e

        # Install PM2 globally if not present
        if ! command -v pm2 &> /dev/null; then
            echo "Installing PM2..."
            npm install -g pm2
        fi

        cd /opt/bundu-family

        # Stop existing instances
        pm2 delete ecosystem.config.js 2>/dev/null || true

        # Start with PM2
        pm2 start deployment/ecosystem.config.js

        # Save PM2 configuration
        pm2 save

        # Setup PM2 to start on boot
        pm2 startup systemd -u root --hp /root

        # Show status
        pm2 status

        echo "✓ PM2 deployment complete"
ENDSSH
fi

echo -e "${GREEN}✓ Deployment method: ${DEPLOY_METHOD}${NC}"

# Step 7: Setup nginx (optional)
echo ""
echo -e "${BLUE}[7/7]${NC} Would you like to configure nginx? [y/N]"
read -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    ssh "${SSH_USER}@${PROXMOX_HOST}" bash << 'ENDSSH'
        set -e

        # Install nginx if not present
        if ! command -v nginx &> /dev/null; then
            echo "Installing nginx..."
            apt update && apt install -y nginx
        fi

        # Copy nginx configuration
        cp /opt/bundu-family/deployment/nginx-bundu-portfolio.conf /etc/nginx/sites-available/bundu-portfolio

        # Create symlink
        ln -sf /etc/nginx/sites-available/bundu-portfolio /etc/nginx/sites-enabled/bundu-portfolio

        # Remove default site
        rm -f /etc/nginx/sites-enabled/default

        # Test configuration
        nginx -t

        # Reload nginx
        systemctl reload nginx

        echo "✓ Nginx configured"
ENDSSH
    echo -e "${GREEN}✓ Nginx configured${NC}"
else
    echo -e "${YELLOW}Skipping nginx configuration${NC}"
fi

# Cleanup
rm -rf "$TEMP_DIR"
rm "/tmp/$PACKAGE_NAME"

echo ""
echo -e "${GREEN}╔════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║          🎉 Deployment Complete! 🎉                    ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${YELLOW}Application URL:${NC}"
echo -e "  ${BLUE}http://${PROXMOX_HOST}:3000${NC} (direct)"
echo -e "  ${BLUE}http://${PROXMOX_HOST}${NC} (via nginx)"
echo ""
echo -e "${YELLOW}Useful commands:${NC}"

if [ "$DEPLOY_METHOD" = "pm2" ]; then
    echo -e "  ${GREEN}pm2 status${NC}              - Check status"
    echo -e "  ${GREEN}pm2 logs bundu-portfolio${NC} - View logs"
    echo -e "  ${GREEN}pm2 restart bundu-portfolio${NC} - Restart app"
    echo -e "  ${GREEN}pm2 monit${NC}               - Monitor resources"
else
    echo -e "  ${GREEN}systemctl status bundu-portfolio${NC}  - Check status"
    echo -e "  ${GREEN}journalctl -u bundu-portfolio -f${NC}  - View logs"
    echo -e "  ${GREEN}systemctl restart bundu-portfolio${NC} - Restart app"
fi
echo ""
