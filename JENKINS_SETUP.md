# Jenkins CI/CD Setup for Bundu Family Portfolio

This guide will help you set up Jenkins for automated deployments when you push to the `main` branch.

---

## Quick Setup

### Option 1: Install Jenkins on Proxmox Container (Recommended)

```bash
# SSH into your Proxmox container
ssh root@192.168.3.206

# Install Java (required for Jenkins)
apt update
apt install -y openjdk-17-jdk

# Verify Java installation
java -version

# Add Jenkins repository
curl -fsSL https://pkg.jenkins.io/debian-stable/jenkins.io-2023.key | tee \
  /usr/share/keyrings/jenkins-keyring.asc > /dev/null

echo deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] \
  https://pkg.jenkins.io/debian-stable binary/ | tee \
  /etc/apt/sources.list.d/jenkins.list > /dev/null

# Install Jenkins
apt update
apt install -y jenkins

# Start Jenkins
systemctl start jenkins
systemctl enable jenkins

# Check status
systemctl status jenkins

# Get initial admin password
cat /var/lib/jenkins/secrets/initialAdminPassword
```

Jenkins will be available at: **<http://192.168.3.206:8080>**

---

## Jenkins Configuration

### 1. Initial Setup

1. Open <http://192.168.3.206:8080>
2. Enter the initial admin password from above
3. Select **Install suggested plugins**
4. Create your admin user
5. Set Jenkins URL to: `http://192.168.3.206:8080`

### 2. Install Required Plugins

Go to **Manage Jenkins** → **Plugins** → **Available plugins**

Install:

- **GitHub Plugin** (for GitHub integration)
- **NodeJS Plugin** (for Node.js builds)
- **Pipeline** (should be pre-installed)

### 3. Configure Node.js

1. Go to **Manage Jenkins** → **Tools**
2. Find **NodeJS installations**
3. Click **Add NodeJS**
   - Name: `Node 20`
   - Version: `NodeJS 20.x.x`
   - Check **Install automatically**
4. Click **Save**

### 4. Create Jenkins Pipeline Job

1. Click **New Item**
2. Enter name: `bundu-family-deploy`
3. Select **Pipeline**
4. Click **OK**

#### Pipeline Configuration

**General:**

- ✅ GitHub project: `https://github.com/YOUR_USERNAME/bundu-family`

**Build Triggers:**

- ✅ GitHub hook trigger for GITScm polling

**Pipeline:**

- Definition: `Pipeline script from SCM`
- SCM: `Git`
- Repository URL: `https://github.com/YOUR_USERNAME/bundu-family.git`
- Credentials: (Add GitHub credentials - see below)
- Branch: `*/main`
- Script Path: `Jenkinsfile`

Click **Save**

---

## GitHub Configuration

### 1. Generate SSH Key for Jenkins

```bash
# On Proxmox container
sudo -u jenkins ssh-keygen -t ed25519 -C "jenkins@bundu-family"

# Copy the public key
sudo cat /var/lib/jenkins/.ssh/id_ed25519.pub
```

### 2. Add SSH Key to GitHub

1. Go to your GitHub repository
2. **Settings** → **Deploy keys** → **Add deploy key**
3. Title: `Jenkins Deploy Key`
4. Paste the public key from above
5. ✅ Allow write access (if you want Jenkins to push tags)
6. Click **Add key**

### 3. Add SSH Credentials to Jenkins

1. In Jenkins: **Manage Jenkins** → **Credentials** → **System** → **Global credentials** → **Add Credentials**
2. Kind: `SSH Username with private key`
3. ID: `github-ssh`
4. Username: `git`
5. Private Key: **Enter directly**

   ```bash
   # On Proxmox, get the private key:
   sudo cat /var/lib/jenkins/.ssh/id_ed25519
   ```

6. Click **Create**

### 4. Configure GitHub Webhook

1. Go to your GitHub repository
2. **Settings** → **Webhooks** → **Add webhook**
3. Payload URL: `http://192.168.3.206:8080/github-webhook/`
4. Content type: `application/json`
5. Which events: **Just the push event**
6. ✅ Active
7. Click **Add webhook**

**Important:** If Jenkins is not publicly accessible, you have two options:

- Use ngrok or similar to expose Jenkins temporarily
- Use GitHub Actions instead (simpler for local deployments)

---

## Alternative: GitHub Actions (Simpler for Local)

If Jenkins seems too complex, use GitHub Actions instead:

### Create `.github/workflows/deploy.yml`

```yaml
name: Deploy to Proxmox

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'

      - name: Install dependencies
        run: npm ci

      - name: Build
        run: npm run build

      - name: Deploy to Proxmox
        env:
          SSH_PRIVATE_KEY: ${{ secrets.SSH_PRIVATE_KEY }}
          SSH_HOST: ${{ secrets.SSH_HOST }}
          SSH_USER: ${{ secrets.SSH_USER }}
        run: |
          # Setup SSH
          mkdir -p ~/.ssh
          echo "$SSH_PRIVATE_KEY" > ~/.ssh/id_ed25519
          chmod 600 ~/.ssh/id_ed25519
          ssh-keyscan -H $SSH_HOST >> ~/.ssh/known_hosts

          # Create deployment package
          tar -czf deploy.tar.gz .next app components lib public data scripts deployment package*.json next.config.ts tsconfig.json .env.production

          # Upload to server
          scp deploy.tar.gz $SSH_USER@$SSH_HOST:/tmp/

          # Deploy on server
          ssh $SSH_USER@$SSH_HOST << 'ENDSSH'
            # Backup current deployment
            if [ -d /opt/bundu-family/.next ]; then
              mv /opt/bundu-family /opt/bundu-family.backup.$(date +%Y%m%d-%H%M%S)
            fi

            # Extract new deployment
            mkdir -p /opt/bundu-family
            cd /opt/bundu-family
            tar -xzf /tmp/deploy.tar.gz
            rm /tmp/deploy.tar.gz

            # Install production dependencies
            npm ci --production

            # Restart PM2
            pm2 restart bundu-portfolio || pm2 start deployment/ecosystem.config.js
            pm2 save

            # Health check
            sleep 5
            pm2 describe bundu-portfolio | grep "status" | grep "online"
          ENDSSH
```

**Add GitHub Secrets:**

1. Go to GitHub → **Settings** → **Secrets and variables** → **Actions**
2. Add:
   - `SSH_PRIVATE_KEY`: Your SSH private key for root@192.168.3.206
   - `SSH_HOST`: `192.168.3.206`
   - `SSH_USER`: `root`

---

## Testing the Pipeline

### With Jenkins

```bash
# Push to main branch
git push origin main

# Or trigger manually in Jenkins UI
```

### With GitHub Actions

```bash
# Just push to main
git add .
git commit -m "feat: some changes"
git push origin main

# Check GitHub Actions tab for progress
```

---

## Monitoring

### Jenkins

- View builds: <http://192.168.3.206:8080/job/bundu-family-deploy/>
- View logs: Click on build number → **Console Output**

### PM2 on Server

```bash
ssh root@192.168.3.206

# Check app status
pm2 status

# View logs
pm2 logs bundu-portfolio

# Restart if needed
pm2 restart bundu-portfolio
```

---

## Rollback

If a deployment fails:

### Automatic (Jenkins does this automatically on failure)

### Manual

```bash
ssh root@192.168.3.206

# List backups
ls -ltd /opt/bundu-family.backup.*

# Rollback to latest backup
BACKUP=$(ls -td /opt/bundu-family.backup.* | head -1)
rm -rf /opt/bundu-family
mv $BACKUP /opt/bundu-family
pm2 restart bundu-portfolio
```

---

## Firewall Configuration

If using Jenkins, allow port 8080:

```bash
# On Proxmox container
ufw allow 8080/tcp
ufw status
```

---

## Summary

**Jenkins Approach:**

- ✅ Full-featured CI/CD
- ✅ Build logs and history
- ✅ Manual trigger option
- ❌ Requires public webhook or ngrok
- ❌ More complex setup

**GitHub Actions Approach:**

- ✅ Simpler setup
- ✅ No additional infrastructure
- ✅ Free for public repos
- ✅ Works with private networks
- ❌ Less control

**Recommendation:** Use **GitHub Actions** for simplicity, or **Jenkins** if you want full control and build history on your server.
