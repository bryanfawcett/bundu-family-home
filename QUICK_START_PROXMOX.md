# Quick Start: Proxmox MongoDB Setup

## 🚀 Fast Track Setup

### On Proxmox MongoDB Container (192.168.3.206)

```bash
# 1. Edit MongoDB config
nano /etc/mongod.conf

# Change bindIp to:
net:
  bindIp: 0.0.0.0

# 2. Restart MongoDB
systemctl restart mongod
systemctl status mongod

# 3. Test locally on container
mongosh
# Should connect successfully
```

### On Development Machine

```bash
# 1. Test connectivity
ping 192.168.3.206
nc -zv 192.168.3.206 27017

# 2. Test MongoDB connection
npm run db:test

# Expected output:
# ✅ Successfully connected to MongoDB!
# 📊 Server Information: Version 8.0.x
```

## ✅ If Connection Test Passes

```bash
# Option 1: Start fresh with seed data
npm run db:seed
npm run price-fetcher

# Option 2: Migrate existing data
npm run db:migrate

# Then start the app
npm run dev
```

## ❌ If Connection Fails

### Check 1: MongoDB Running?

```bash
# On Proxmox container:
systemctl status mongod
# Should show "active (running)"
```

### Check 2: Listening on 0.0.0.0?

```bash
# On Proxmox container:
netstat -tulpn | grep 27017
# Should show: 0.0.0.0:27017 (not 127.0.0.1:27017)
```

### Check 3: Firewall?

```bash
# On Proxmox container:
ufw status
# If active, allow MongoDB:
ufw allow 27017

# On Proxmox host:
# Add firewall rule via web UI or CLI
```

### Check 4: Network?

```bash
# From dev machine:
ping 192.168.3.206
# Should get replies

telnet 192.168.3.206 27017
# Should connect
```

## 📚 Full Documentation

See `MONGODB_MIGRATION.md` for complete setup guide, troubleshooting, and production recommendations.

## 🔧 Common Commands

```bash
# Test connection
npm run db:test

# Migrate data from local to Proxmox
npm run db:migrate

# Seed initial data
npm run db:seed

# Start price fetcher
npm run price-fetcher

# Create backup
npm run db:backup

# Restore backup
npm run db:restore
```

## 📞 Quick Troubleshooting

| Error                 | Solution                                  |
| --------------------- | ----------------------------------------- |
| ECONNREFUSED          | MongoDB not running or bindIp = 127.0.0.1 |
| ETIMEDOUT             | Firewall blocking port 27017              |
| Authentication failed | Check username/password in MONGODB_URI    |
| Network unreachable   | Check IP address, network connectivity    |

## 🎯 Success Checklist

- [ ] MongoDB running on Proxmox (192.168.3.206)
- [ ] bindIp set to 0.0.0.0 in /etc/mongod.conf
- [ ] Port 27017 accessible (firewall rules)
- [ ] `npm run db:test` shows ✅ Connected
- [ ] Data seeded or migrated
- [ ] `npm run dev` works without errors
- [ ] Portfolio loads at <http://localhost:3000>
