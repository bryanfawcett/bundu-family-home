#!/bin/bash
##############################################################################
# Install Jenkins on Proxmox Container
# This script installs Jenkins and configures it to poll GitHub for changes
##############################################################################

set -e

echo "=================================="
echo "Installing Jenkins on Proxmox"
echo "=================================="

# Check if running as root
if [ "$EUID" -ne 0 ]; then
   echo "Please run as root"
   exit 1
fi

# Install Java 17 (required for Jenkins)
echo ""
echo "📦 Installing Java 17..."
apt update
apt install -y openjdk-17-jdk

# Verify Java installation
java -version

# Add Jenkins repository
echo ""
echo "📦 Adding Jenkins repository..."
curl -fsSL https://pkg.jenkins.io/debian-stable/jenkins.io-2023.key | tee \
  /usr/share/keyrings/jenkins-keyring.asc > /dev/null

echo deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] \
  https://pkg.jenkins.io/debian-stable binary/ | tee \
  /etc/apt/sources.list.d/jenkins.list > /dev/null

# Install Jenkins
echo ""
echo "📦 Installing Jenkins..."
apt update
apt install -y jenkins

# Start Jenkins
echo ""
echo "🚀 Starting Jenkins..."
systemctl start jenkins
systemctl enable jenkins

# Wait for Jenkins to start
echo ""
echo "⏳ Waiting for Jenkins to initialize..."
sleep 30

# Get initial admin password
echo ""
echo "=================================="
echo "✅ Jenkins Installation Complete!"
echo "=================================="
echo ""
echo "🌐 Jenkins URL: http://192.168.3.206:8080"
echo ""
echo "🔑 Initial Admin Password:"
cat /var/lib/jenkins/secrets/initialAdminPassword
echo ""
echo "=================================="
echo ""
echo "Next steps:"
echo "1. Open http://192.168.3.206:8080 in your browser"
echo "2. Enter the password above"
echo "3. Install suggested plugins"
echo "4. Create your admin user"
echo ""
echo "Then run: bash /opt/bundu-family/scripts/configure-jenkins-job.sh"
echo "=================================="
