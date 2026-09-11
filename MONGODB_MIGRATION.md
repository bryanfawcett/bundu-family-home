# MongoDB Migration Guide

## Migrating to Proxmox MongoDB Container (192.168.3.206)

This guide will help you migrate your Bundu Family Portfolio Manager to use the MongoDB 8.0 container running on Proxmox.

---

## Prerequisites

- ✅ MongoDB 8.0 container running on Proxmox at `192.168.3.206`
- ✅ Network connectivity from your machine to `192.168.3.206:27017`
- ✅ MongoDB port `27017` is accessible (firewall rules configured)

---

## Step 1: Configure MongoDB Container (On Proxmox)

SSH into your Proxmox MongoDB container and ensure it's configured to accept external connections:

```bash
# SSH to Proxmox server, then access the container
lxc-attach <container-id>

# Or from Proxmox console
# Edit MongoDB configuration
nano /etc/mongod.conf
```

Make sure the bind IP is set to accept external connections:

```yaml
# /etc/mongod.conf
net:
  port: 27017
  bindIp: 0.0.0.0  # Listen on all interfaces (not just localhost)
```

Restart MongoDB after changes:

```bash
systemctl restart mongod
systemctl status mongod
```

**Optional: Create Authentication User** (Recommended for production)

```bash
mongosh

use admin
db.createUser({
  user: "bundu_admin",
  pwd: "your_secure_password",  # Change this!
  roles: [
    { role: "readWrite", db: "bundu-portfolio" },
    { role: "dbAdmin", db: "bundu-portfolio" }
  ]
})
```

If using authentication, update your `.env.local`:

```bash
MONGODB_URI=mongodb://bundu_admin:your_secure_password@192.168.3.206:27017/bundu-portfolio?authSource=admin
```

---

## Step 2: Test Network Connectivity

From your development machine, test connectivity:

```bash
# Test ping
ping 192.168.3.206

# Test MongoDB port (requires telnet or nc)
nc -zv 192.168.3.206 27017
# Or
telnet 192.168.3.206 27017

# Test with MongoDB shell (if you have mongosh installed locally)
mongosh mongodb://192.168.3.206:27017/bundu-portfolio
```

**Expected result:** Connection successful

**If connection fails:**

- Check Proxmox firewall rules
- Check container firewall (ufw/iptables)
- Verify MongoDB is running: `systemctl status mongod`
- Verify MongoDB is bound to 0.0.0.0

---

## Step 3: Update Environment Configuration

The `.env.local` file has already been updated with the Proxmox MongoDB connection:

```bash
MONGODB_URI=mongodb://192.168.3.206:27017/bundu-portfolio
```

**Verify the configuration:**

```bash
npm run db:test
```

This will:

- ✅ Test connection to MongoDB
- ✅ Display server version and info
- ✅ Show database statistics
- ✅ List all collections

**Expected Output:**

```
✅ Successfully connected to MongoDB!

📊 Server Information:
   Version: 8.0.x
   ...

💾 Database Statistics:
   Database: bundu-portfolio
   Collections: 0 (or existing collections)
   ...
```

---

## Step 4: Migrate Existing Data (Optional)

If you have data in a local MongoDB that you want to migrate to Proxmox:

### Option A: Automatic Migration Script (Recommended)

```bash
npm run db:migrate
```

This interactive script will:

1. Connect to both local and remote MongoDB
2. List all collections and document counts
3. Ask for confirmation before copying
4. Copy all data from local → Proxmox
5. Verify the migration

### Option B: Manual MongoDB Tools

**Export from local:**

```bash
mongodump --uri mongodb://localhost:27017/bundu-portfolio --out ./backups/local-export
```

**Import to Proxmox:**

```bash
mongorestore --uri mongodb://192.168.3.206:27017/bundu-portfolio ./backups/local-export/bundu-portfolio
```

### Option C: Start Fresh

If you want to start with a clean database, just run the seed script:

```bash
npm run db:seed
```

This will initialize the database with sample transaction data.

---

## Step 5: Initialize the Database

If starting fresh or after migration, initialize stock data:

```bash
# This will:
# 1. Create stocks from transactions
# 2. Fetch 1 year of historical prices
# 3. Set up cron jobs for price updates
npm run price-fetcher
```

**Note:** This may take several minutes as it fetches historical data for all stocks.

---

## Step 6: Verify Application

Start the development server:

```bash
npm run dev
```

Open <http://localhost:3000> and verify:

- ✅ Portfolio data loads correctly
- ✅ Stock prices are fetching
- ✅ Charts display properly
- ✅ No connection errors in console

---

## Step 7: Update Backup/Restore Scripts

The backup and restore scripts have been updated to use the Proxmox MongoDB:

**Create Backup:**

```bash
npm run db:backup
```

This creates a backup in `./backups/YYYYMMDD/`

**Restore from Backup:**

```bash
npm run db:restore
```

**Manual backups:**

```bash
# Backup
mongodump --uri mongodb://192.168.3.206:27017/bundu-portfolio --out ./backups/manual-backup

# Restore
mongorestore --uri mongodb://192.168.3.206:27017/bundu-portfolio ./backups/manual-backup/bundu-portfolio
```

---

## Troubleshooting

### Connection Refused

```
Error: connect ECONNREFUSED 192.168.3.206:27017
```

**Solutions:**

1. Verify MongoDB is running: `systemctl status mongod`
2. Check MongoDB is bound to 0.0.0.0 in `/etc/mongod.conf`
3. Restart MongoDB: `systemctl restart mongod`
4. Check Proxmox firewall rules
5. Ping test: `ping 192.168.3.206`

### Connection Timeout

```
Error: Server selection timed out
```

**Solutions:**

1. Check network connectivity
2. Verify port 27017 is open in firewall
3. Test with: `nc -zv 192.168.3.206 27017`
4. Check container firewall (ufw/iptables)

### Authentication Failed

```
Error: Authentication failed
```

**Solutions:**

1. Verify username/password in MONGODB_URI
2. Check user exists: `db.getUsers()` in mongosh
3. Verify authSource is correct (usually `admin`)

### Slow Performance

**Solutions:**

1. Add indexes (already configured in models)
2. Monitor with: `db.currentOp()`
3. Check network latency: `ping 192.168.3.206`
4. Consider enabling connection pooling

---

## Production Deployment Checklist

When deploying to production:

- [ ] Enable MongoDB authentication
- [ ] Use strong passwords
- [ ] Configure firewall rules (only allow specific IPs)
- [ ] Enable MongoDB access control
- [ ] Set up automated backups
- [ ] Monitor disk space on Proxmox
- [ ] Configure MongoDB replica set (for high availability)
- [ ] Set up monitoring (Prometheus/Grafana)
- [ ] Enable MongoDB audit logging
- [ ] Configure connection pooling
- [ ] Set up SSL/TLS for MongoDB connections

---

## Performance Optimization

### MongoDB Configuration (on Proxmox)

```yaml
# /etc/mongod.conf

# Set appropriate cache size (default: 50% of RAM)
storage:
  wiredTiger:
    engineConfig:
      cacheSizeGB: 2  # Adjust based on container RAM

# Enable compression
storage:
  wiredTiger:
    collectionConfig:
      blockCompressor: snappy

# Optimize for your workload
operationProfiling:
  mode: slowOp
  slowOpThresholdMs: 100
```

### Application-Side Optimizations

The application already includes:

- ✅ Connection pooling (mongoose default)
- ✅ Query caching (React Query)
- ✅ Indexed queries (defined in models)
- ✅ Rate limiting for API calls

---

## Monitoring

### Check Database Size

```bash
# From application
npm run db:test

# Or directly with mongosh
mongosh mongodb://192.168.3.206:27017/bundu-portfolio
> db.stats()
```

### Monitor Logs

**MongoDB logs (on Proxmox):**

```bash
tail -f /var/log/mongodb/mongod.log
```

**Application logs:**

```bash
# Check browser console for connection errors
# Check terminal for price fetcher logs
```

---

## Rollback Plan

If you need to roll back to local MongoDB:

1. Update `.env.local`:

   ```bash
   MONGODB_URI=mongodb://localhost:27017/bundu-portfolio
   ```

2. Restart application:

   ```bash
   npm run dev
   ```

3. Restore local data if needed:

   ```bash
   mongorestore --db bundu-portfolio ./backups/YYYYMMDD/bundu-portfolio
   ```

---

## Next Steps

After successful migration:

1. ✅ Set up automated backups (daily/weekly)
2. ✅ Configure monitoring alerts
3. ✅ Document your MongoDB credentials securely
4. ✅ Test disaster recovery procedures
5. ✅ Consider setting up a replica set for high availability

---

## Support

If you encounter issues:

1. Check this guide's troubleshooting section
2. Run `npm run db:test` for diagnostics
3. Check MongoDB logs on Proxmox
4. Verify network connectivity
5. Review application logs

---

## Summary

Your MongoDB is now running on:

- **Host:** 192.168.3.206
- **Port:** 27017
- **Database:** bundu-portfolio
- **Version:** MongoDB 8.0

The application has been configured to use this remote instance for all data storage.
