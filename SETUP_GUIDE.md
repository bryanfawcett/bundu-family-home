# Bundu Family Portfolio - Complete Setup Guide

## 🎯 System Architecture

This is a **data-driven portfolio management system** with:

- ✅ **MongoDB** for persistent data storage
- ✅ **Automated cron jobs** for price fetching
- ✅ **3 chart types** (Bar, Line, Candlestick)
- ✅ **REST API** for data management
- ✅ **Real-time updates** during market hours

## 📋 Prerequisites

1. **Node.js** 18+ installed
2. **MongoDB** installed locally OR MongoDB Atlas account
3. **npm** or **yarn**

## 🚀 Installation Steps

### Step 1: Install MongoDB (Choose One)

#### Option A: Local MongoDB (Recommended for local server)

**macOS (Homebrew)**:

```bash
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

**Ubuntu/Debian**:

```bash
sudo apt-get install mongodb
sudo systemctl start mongodb
sudo systemctl enable mongodb
```

**Windows**:

- Download from <https://www.mongodb.com/try/download/community>
- Run installer and start MongoDB service

#### Option B: MongoDB Atlas (Cloud)

1. Go to <https://www.mongodb.com/cloud/atlas>
2. Create free account
3. Create cluster
4. Get connection string

### Step 2: Clone and Install

```bash
cd bundu-family
npm install
```

### Step 3: Configure Environment

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```bash
# Required: MongoDB connection
MONGODB_URI=mongodb://localhost:27017/bundu-portfolio

# Optional: Enhanced stock data
NEXT_PUBLIC_POLYGON_API_KEY=your_key_here
```

### Step 4: Initialize Database

This script will:

1. Connect to MongoDB
2. Create collections
3. Initialize your portfolio stocks
4. Backfill 1 year of historical data
5. Start automated price fetching

```bash
# Install ts-node for running TypeScript scripts
npm install -D tsx

# Run the initialization script
npx tsx scripts/start-price-fetcher.ts
```

**What happens**:

```
🚀 Bundu Family Portfolio - Price Fetcher Service

✅ Connected to MongoDB

📋 Initializing stocks from portfolio...
✅ Initialized 225 new stocks

🔄 Backfilling historical data (1 year)...
📊 Fetching historical prices for SPY (1y)...
✅ Saved 252 price records for SPY
📊 Fetching historical prices for VOO (1y)...
✅ Saved 252 price records for VOO
... (continues for all stocks)

✅ Backfill complete!

🎯 Starting automated price fetching...
✅ Cron jobs started successfully!

Schedule:
  📊 Every 5 minutes during market hours (9:30 AM - 4:00 PM ET, Mon-Fri)
  📊 End-of-day at 4:30 PM ET (Mon-Fri)
  🌅 Pre-market at 9:00 AM ET (Mon-Fri)
  🔧 Weekend maintenance at 10:00 AM ET (Sat-Sun)

✅ Price Fetcher Service is now running!
📊 Prices will be updated automatically during market hours
🛑 Press Ctrl+C to stop
```

### Step 5: Run the Web App (Separate Terminal)

```bash
npm run dev
```

Open <http://localhost:3000>

## 📊 Database Schema

### Collections

**1. stocks** - Stock metadata

```javascript
{
  ticker: "AAPL",
  name: "Apple Inc.",
  sector: "Technology",
  exchange: "NASDAQ",
  fetchEnabled: true,
  isActive: true
}
```

**2. stockprices** - Historical OHLCV data

```javascript
{
  ticker: "AAPL",
  date: "2024-01-15",
  open: 185.50,
  high: 187.20,
  low: 184.90,
  close: 186.75,
  volume: 58234500,
  vwap: 186.30
}
```

**3. transactions** - Your buy/sell/dividend transactions

```javascript
{
  ticker: "AAPL",
  date: "2024-01-10",
  type: "BUY",
  quantity: 10,
  price: 185.00,
  amount: 1850.00,
  fees: 0
}
```

## 🔄 Cron Job Schedule

The price fetcher runs automatically:

| Time                     | Frequency             | Purpose             |
| ------------------------ | --------------------- | ------------------- |
| **9:00 AM ET**           | Mon-Fri               | Pre-market prices   |
| **9:30 AM - 4:00 PM ET** | Every 5 min (Mon-Fri) | Intraday updates    |
| **4:30 PM ET**           | Mon-Fri               | End-of-day prices   |
| **10:00 AM ET**          | Sat-Sun               | Weekend maintenance |

## 🌐 API Endpoints

### Prices

**Get historical prices**:

```bash
GET /api/prices?ticker=AAPL&from=2024-01-01&to=2024-12-31&limit=365
```

**Manually fetch prices**:

```bash
# Fetch current price for one stock
POST /api/prices/fetch
{
  "ticker": "AAPL"
}

# Fetch historical prices
POST /api/prices/fetch
{
  "ticker": "AAPL",
  "historical": true,
  "period": "1y"
}

# Fetch all stocks
POST /api/prices/fetch
{
  "all": true
}
```

### Transactions

**Get all transactions**:

```bash
GET /api/transactions

# Filter by ticker
GET /api/transactions?ticker=AAPL
```

**Create transaction**:

```bash
POST /api/transactions
{
  "ticker": "AAPL",
  "date": "2024-01-15",
  "type": "BUY",
  "quantity": 10,
  "price": 185.50,
  "amount": 1855.00
}
```

**Delete transaction**:

```bash
DELETE /api/transactions?id=60f7b3b3b3b3b3b3b3b3b3b3
```

## 📈 Chart Types

### 1. Bar Chart

- Shows daily price change (close - open)
- Green bars = bullish days (close > open)
- Red bars = bearish days (close < open)
- **Use case**: Quick visual of daily sentiment

### 2. Line Chart

- Smooth closing price over time
- Average price reference line
- **Use case**: Trend analysis, support/resistance

### 3. Candlestick Chart

- Full OHLC (Open, High, Low, Close) data
- Traditional Japanese candlestick visualization
- Green candles = bullish, Red candles = bearish
- **Use case**: Technical analysis, pattern recognition

## 🔧 Running as a Service (Linux)

To run the price fetcher as a background service:

### Using systemd

Create `/etc/systemd/system/bundu-portfolio.service`:

```ini
[Unit]
Description=Bundu Portfolio Price Fetcher
After=network.target mongod.service

[Service]
Type=simple
User=youruser
WorkingDirectory=/path/to/bundu-family
ExecStart=/usr/bin/npx tsx scripts/start-price-fetcher.ts
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Enable and start:

```bash
sudo systemctl daemon-reload
sudo systemctl enable bundu-portfolio
sudo systemctl start bundu-portfolio

# Check status
sudo systemctl status bundu-portfolio

# View logs
sudo journalctl -u bundu-portfolio -f
```

## 📊 Data Management

### Manually trigger price fetch

```bash
# In browser console or via API client
fetch('/api/prices/fetch', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ all: true })
})
```

### Query MongoDB directly

```bash
# Connect to MongoDB
mongosh bundu-portfolio

# View all stocks
db.stocks.find()

# View recent prices for AAPL
db.stockprices.find({ ticker: "AAPL" }).sort({ date: -1 }).limit(10)

# View all transactions
db.transactions.find().sort({ date: -1 })

# Count total price records
db.stockprices.countDocuments()
```

### Backup database

```bash
# Backup
mongodump --db bundu-portfolio --out /backup/$(date +%Y%m%d)

# Restore
mongorestore --db bundu-portfolio /backup/20240115/bundu-portfolio
```

## 🎯 Customization

### Add/Remove Stocks

Edit `scripts/start-price-fetcher.ts`:

```typescript
const PORTFOLIO_TICKERS = [
  'AAPL', 'MSFT', 'GOOGL', // Add your tickers here
];
```

### Change Cron Schedule

Edit `lib/services/cron-jobs.ts`:

```typescript
// Every 10 minutes instead of 5
cron.schedule('*/10 9-16 * * 1-5', async () => {
  ...
});
```

### Change Data Retention

Add to `lib/services/price-fetcher.ts`:

```typescript
// Delete prices older than 2 years
await StockPrice.deleteMany({
  date: { $lt: new Date(Date.now() - 2 * 365 * 24 * 60 * 60 * 1000) }
});
```

## 🐛 Troubleshooting

### MongoDB connection error

```
Error: connect ECONNREFUSED 127.0.0.1:27017
```

**Solution**: Make sure MongoDB is running

```bash
# macOS
brew services start mongodb-community

# Linux
sudo systemctl start mongodb
```

### Prices not updating

**Check**:

1. Is price fetcher running? (`ps aux | grep tsx`)
2. Check logs for errors
3. Verify cron schedule matches current time
4. Test manual fetch: `POST /api/prices/fetch` with `{ "all": true }`

### "Too many requests" error

**Solution**: You hit API rate limits

- Free Polygon.io: 5 requests/minute
- Yahoo Finance: ~2000 requests/hour
- Add delays between requests in `price-fetcher.ts`

## 📚 Next Steps

1. ✅ Verify MongoDB is running
2. ✅ Run initial data backfill
3. ✅ Start price fetcher service
4. ✅ Open web app and view charts
5. ✅ Set up as systemd service (optional)
6. ✅ Configure backups

---

**You now have a REAL portfolio management system with persistent data!** 🚀
