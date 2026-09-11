# Jenkins + GitHub Setup Guide

This guide sets up Jenkins on your Proxmox container to automatically deploy when you push to GitHub from anywhere.

---

## How It Works

```
1. You push code to GitHub (from anywhere in the world)
2. Jenkins (on container) polls GitHub every 2 minutes
3. When changes detected, Jenkins pulls code and deploys
4. No webhook needed - Jenkins initiates all connections
```

**Benefits:**

- ✅ Works on private network (no port forwarding needed)
- ✅ Push to GitHub from anywhere
- ✅ Automatic deployments
- ✅ Build history and logs
- ✅ Free (no GitHub Actions costs)
- ✅ Secure (Jenkins pulls from GitHub, not vice versa)

---

## Step 1: Install Jenkins on Container

SSH into your container and run the installation script:

```bash
# SSH into container
ssh root@192.168.3.206

# Make sure you have the latest code
cd /opt/bundu-family
git pull origin main

# Run Jenkins installer
bash /opt/bundu-family/scripts/install-jenkins.sh
```

This will:

1. Install Java 17
2. Install Jenkins
3. Start Jenkins service
4. Display the initial admin password

**Save the initial admin password** - you'll need it in the next step!

---

## Step 2: Initial Jenkins Setup

1. Open your browser and go to: **<http://192.168.3.206:8080>**

2. **Unlock Jenkins:**
   - Paste the initial admin password from Step 1
   - Click "Continue"

3. **Install Plugins:**
   - Select "Install suggested plugins"
   - Wait for installation (2-3 minutes)

4. **Create Admin User:**
   - Username: `admin` (or your choice)
   - Password: Choose a strong password
   - Full name: Your name
   - Email: Your email
   - Click "Save and Continue"

5. **Jenkins URL:**
   - Keep as: `http://192.168.3.206:8080/`
   - Click "Save and Finish"
   - Click "Start using Jenkins"

---

## Step 3: Install Required Plugins

1. Go to **Manage Jenkins** → **Plugins** → **Available plugins**

2. Search and install:
   - ✅ **Git Plugin** (should already be installed)
   - ✅ **Pipeline** (should already be installed)
   - ✅ **NodeJS Plugin**

3. Click "Install" and wait for completion

---

## Step 4: Configure Node.js

1. Go to **Manage Jenkins** → **Tools**

2. Scroll to **NodeJS installations**

3. Click **Add NodeJS**
   - Name: `Node 20`
   - ✅ Install automatically
   - Version: Select `NodeJS 20.x.x` (latest 20.x)

4. Click **Save**

---

## Step 5: Create the Deployment Pipeline

1. From Jenkins dashboard, click **New Item**

2. Enter item name: `bundu-family-deploy`

3. Select: **Pipeline**

4. Click **OK**

5. **Configure the job:**

   **General section:**
   - Description: `Auto-deploy Bundu Family Portfolio from GitHub`

   **Build Triggers section:**
   - ✅ Check "Poll SCM"
   - Schedule: `H/2 * * * *`
     - This polls GitHub every 2 minutes
     - Uses H/2 for hash-based distribution to avoid spikes

   **Pipeline section:**
   - Definition: `Pipeline script from SCM`
   - SCM: `Git`
   - Repository URL: `https://github.com/bryanfawcett/bundu-family.git`
   - Credentials: (leave as "none" for public repos)
   - Branch Specifier: `*/main`
   - Script Path: `Jenkinsfile`
   - ✅ Lightweight checkout

6. Click **Save**

---

## Step 6: Configure Jenkins to Use Node.js

Edit your `Jenkinsfile` to use the Node.js installation:

The Jenkinsfile is already configured, but make sure it has this at the top:

```groovy
pipeline {
    agent any

    tools {
        nodejs 'Node 20'  // This matches the name from Step 4
    }

    // ... rest of pipeline
}
```

---

## Step 7: Test the Setup

1. In Jenkins, go to your `bundu-family-deploy` job

2. Click **Build Now** to trigger a manual build

3. Watch the build progress:
   - Click on the build number (e.g., #1)
   - Click "Console Output"
   - Watch the deployment happen live!

4. If successful, you should see:

   ```
   ✅ Deployment completed successfully!
   ```

---

## Step 8: Configure Firewall (Optional but Recommended)

Allow Jenkins port but restrict access to your local network:

```bash
# On container
ssh root@192.168.3.206

# Allow Jenkins only from local network
ufw allow from 192.168.3.0/24 to any port 8080 proto tcp

# Check firewall status
ufw status
```

---

## How to Use

### From Now On, Just Push to GitHub

```bash
# On your Mac (or anywhere)
cd /Users/bryanfawcett/GitHub/bundu-family

# Make changes to your code
# ... edit files ...

# Commit and push
git add .
git commit -m "feat: add new feature"
git push origin main

# Within 2 minutes, Jenkins will:
# 1. Detect the change
# 2. Pull the code
# 3. Build the app
# 4. Deploy to /opt/bundu-family
# 5. Restart PM2
```

**No manual deployment needed!**

---

## Monitoring

### View Deployment Status

1. Go to: <http://192.168.3.206:8080>
2. Click on `bundu-family-deploy`
3. See build history and status

### View Build Logs

1. Click on any build number
2. Click "Console Output"
3. See full deployment logs

### View Application Logs

```bash
ssh root@192.168.3.206
pm2 logs bundu-portfolio
```

---

## Troubleshooting

### Jenkins Can't Clone Repository

**Problem:** "Failed to connect to repository"

**Solution:** Make sure the repository URL is correct and accessible:

```bash
# On container, test git clone
git clone https://github.com/bryanfawcett/bundu-family.git /tmp/test-clone
```

### Build Fails on npm install

**Problem:** "npm: command not found"

**Solution:** Make sure Node.js plugin is configured correctly in Step 4

### PM2 Command Not Found

**Problem:** "pm2: command not found"

**Solution:**

```bash
ssh root@192.168.3.206
npm install -g pm2
which pm2  # Should show /usr/bin/pm2 or /usr/local/bin/pm2

# Update Jenkinsfile to use full path if needed
```

### Polling Not Working

**Problem:** Jenkins doesn't detect changes

**Solution:**

1. Check "Git Polling Log" in job page
2. Make sure schedule is correct: `H/2 * * * *`
3. Verify GitHub repository URL is correct

---

## Customization

### Change Polling Frequency

Edit the job → Build Triggers → Poll SCM schedule:

- Every 1 minute: `* * * * *` (⚠️ may be too frequent)
- Every 2 minutes: `H/2 * * * *` (recommended)
- Every 5 minutes: `H/5 * * * *`
- Every 15 minutes: `H/15 * * * *`

### Deploy to Different Environment

Edit `Jenkinsfile` and change:

```groovy
environment {
    APP_DIR = '/opt/bundu-family'  // Change this path
    NODE_ENV = 'production'
}
```

---

## Security Best Practices

1. **Restrict Jenkins Access:**

   ```bash
   # Only allow local network
   ufw allow from 192.168.3.0/24 to any port 8080
   ```

2. **Use Strong Admin Password:**
   - Change in: Manage Jenkins → Security → Users

3. **Enable CSRF Protection:**
   - Enabled by default in Jenkins

4. **Keep Jenkins Updated:**

   ```bash
   # Jenkins will notify you of updates in the UI
   # Or check: Manage Jenkins → System Information
   ```

---

## Rollback

If a deployment breaks something:

### Automatic Rollback

- Jenkins automatically rolls back on build failure
- Previous version is in `/opt/bundu-family.backup.TIMESTAMP`

### Manual Rollback

```bash
ssh root@192.168.3.206

# List backups
ls -ltd /opt/bundu-family.backup.*

# Rollback to specific backup
rm -rf /opt/bundu-family
mv /opt/bundu-family.backup.20260125-143000 /opt/bundu-family
pm2 restart bundu-portfolio
```

---

## Summary

**Your New Workflow:**

1. **Develop:** Code on your Mac (or anywhere)
2. **Commit:** `git commit -m "changes"`
3. **Push:** `git push origin main`
4. **Relax:** Jenkins auto-deploys within 2 minutes

**URLs to Bookmark:**

- Production App: <http://192.168.3.206:3000>
- Jenkins: <http://192.168.3.206:8080>
- GitHub Repo: <https://github.com/bryanfawcett/bundu-family>

<!-- markdownlint-disable MD036 -->
<!-- Closing sign-off line, not a section heading. -->

**No more manual deployments! 🎉**

<!-- markdownlint-enable MD036 -->
