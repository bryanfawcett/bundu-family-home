#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🚀 Bundu Portfolio - Price Fetcher Service Installer${NC}\n"

# Check if running on macOS or Linux
if [[ "$OSTYPE" == "darwin"* ]]; then
    echo -e "${YELLOW}📱 Detected macOS - Setting up LaunchAgent${NC}\n"

    # Get current directory
    WORKING_DIR=$(pwd)
    USER=$(whoami)

    # Create LaunchAgent plist
    PLIST_FILE="$HOME/Library/LaunchAgents/com.bundu.price-fetcher.plist"

    cat > "$PLIST_FILE" << EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.bundu.price-fetcher</string>
    <key>ProgramArguments</key>
    <array>
        <string>/opt/homebrew/bin/npx</string>
        <string>tsx</string>
        <string>$WORKING_DIR/scripts/start-price-fetcher.ts</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$WORKING_DIR</string>
    <key>EnvironmentVariables</key>
    <dict>
        <key>MONGODB_URI</key>
        <string>mongodb://localhost:27017/bundu-portfolio</string>
        <key>NODE_ENV</key>
        <string>production</string>
    </dict>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>$HOME/Library/Logs/bundu-price-fetcher.log</string>
    <key>StandardErrorPath</key>
    <string>$HOME/Library/Logs/bundu-price-fetcher-error.log</string>
</dict>
</plist>
EOF

    echo -e "${GREEN}✅ Created LaunchAgent at: $PLIST_FILE${NC}"

    # Load the service
    launchctl unload "$PLIST_FILE" 2>/dev/null
    launchctl load "$PLIST_FILE"

    echo -e "${GREEN}✅ Price Fetcher Service installed and started!${NC}\n"
    echo -e "Useful commands:"
    echo -e "  ${YELLOW}Stop service:${NC}  launchctl unload $PLIST_FILE"
    echo -e "  ${YELLOW}Start service:${NC} launchctl load $PLIST_FILE"
    echo -e "  ${YELLOW}View logs:${NC}     tail -f $HOME/Library/Logs/bundu-price-fetcher.log"
    echo -e "  ${YELLOW}View errors:${NC}   tail -f $HOME/Library/Logs/bundu-price-fetcher-error.log\n"

elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
    echo -e "${YELLOW}🐧 Detected Linux - Setting up systemd service${NC}\n"

    # Check if running as root
    if [ "$EUID" -ne 0 ]; then
        echo -e "${RED}❌ Please run as root (sudo ./install-service.sh)${NC}"
        exit 1
    fi

    # Get current directory and user
    WORKING_DIR=$(pwd)
    SUDO_USER_NAME=${SUDO_USER:-$USER}

    # Create systemd service file
    SERVICE_FILE="/etc/systemd/system/bundu-price-fetcher.service"

    cat > "$SERVICE_FILE" << EOF
[Unit]
Description=Bundu Portfolio Price Fetcher Service
After=network.target mongod.service

[Service]
Type=simple
User=$SUDO_USER_NAME
WorkingDirectory=$WORKING_DIR
Environment="NODE_ENV=production"
Environment="MONGODB_URI=mongodb://localhost:27017/bundu-portfolio"
ExecStart=/usr/bin/npx tsx $WORKING_DIR/scripts/start-price-fetcher.ts
Restart=always
RestartSec=10
StandardOutput=append:/var/log/bundu-price-fetcher.log
StandardError=append:/var/log/bundu-price-fetcher-error.log

[Install]
WantedBy=multi-user.target
EOF

    echo -e "${GREEN}✅ Created systemd service at: $SERVICE_FILE${NC}"

    # Reload systemd, enable and start service
    systemctl daemon-reload
    systemctl enable bundu-price-fetcher.service
    systemctl start bundu-price-fetcher.service

    echo -e "${GREEN}✅ Price Fetcher Service installed and started!${NC}\n"
    echo -e "Useful commands:"
    echo -e "  ${YELLOW}Status:${NC}        sudo systemctl status bundu-price-fetcher"
    echo -e "  ${YELLOW}Stop service:${NC}  sudo systemctl stop bundu-price-fetcher"
    echo -e "  ${YELLOW}Start service:${NC} sudo systemctl start bundu-price-fetcher"
    echo -e "  ${YELLOW}Restart:${NC}       sudo systemctl restart bundu-price-fetcher"
    echo -e "  ${YELLOW}View logs:${NC}     sudo journalctl -u bundu-price-fetcher -f\n"

else
    echo -e "${RED}❌ Unsupported operating system${NC}"
    exit 1
fi

echo -e "${GREEN}🎉 Installation complete!${NC}"
echo -e "${GREEN}📊 Price fetcher is now running automatically in the background${NC}\n"
