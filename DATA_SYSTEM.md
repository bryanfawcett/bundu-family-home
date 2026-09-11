# Data-Driven Portfolio Management System

## 🎯 What Changed

You're right - the previous version was focused on looking pretty instead of managing data. This is now a **real portfolio management system** with:

## ✅ Core Infrastructure

### 1. MongoDB Database (Persistent Storage)

- **stocks** collection - All your portfolio tickers
- **stockprices** collection - Historical OHLCV data
- **transactions** collection - Your buy/sell/dividend transactions

### 2. Automated Price Fetching (Cron Jobs)

- Fetches prices every 5 minutes during market hours
- End-of-day updates at market close
- Pre-market updates before trading begins
- Weekend maintenance runs

### 3. REST API for Data Management

- `GET /api/prices` - Query historical prices
- `POST /api/prices/fetch` - Manually trigger fetches
- `GET /api/transactions` - Get transactions
- `POST /api/transactions` - Add transactions
- `DELETE /api/transactions` - Remove transactions

### 4. Three Chart Types (What You Asked For)

#### Bar Chart

![Bar Chart](https://via.placeholder.com/800x400/1e293b/22c55e?text=Bar+Chart+-+Daily+Price+Changes)

- Green bars = bullish days (close > open)
- Red bars = bearish days (close < open)
- Shows daily sentiment at a glance
- Win rate and average change metrics

#### Line Chart

![Line Chart](https://via.placeholder.com/800x400/1e293b/3b82f6?text=Line+Chart+-+Price+Trend)

- Smooth closing price visualization
- Average price reference line
- Period high/low markers
- Best for trend analysis

#### Candlestick Chart

![Candlestick](https://via.placeholder.com/800x400/1e293b/ffffff?text=Candlestick+Chart+-+OHLC+Data)

- Full OHLC (Open, High, Low, Close) data
- Traditional Japanese candlesticks
- Pattern recognition
- Technical analysis ready

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Your Local Server                        │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐     ┌──────────────┐    ┌──────────────┐ │
│  │   Next.js    │────▶│   REST API   │───▶│   MongoDB    │ │
│  │   Web App    │     │  /api/prices │    │   Database   │ │
│  │  (Port 3000) │     │  /api/txns   │    │ (Port 27017) │ │
│  └──────────────┘     └──────────────┘    └──────────────┘ │
│         │                      ▲                             │
│         │                      │                             │
│         ▼                      │                             │
│  ┌──────────────┐     ┌──────────────┐                      │
│  │  Chart Views │     │  Cron Jobs   │                      │
│  │ • Bar        │     │  Price       │                      │
│  │ • Line       │     │  Fetcher     │                      │
│  │ • Candlestick│     │ (Background) │                      │
│  └──────────────┘     └──────────────┘                      │
│                              │                               │
└──────────────────────────────┼───────────────────────────────┘
                               │
                               ▼
                    ┌──────────────────┐
                    │  Stock Data APIs │
                    │ • Polygon.io     │
                    │ • Yahoo Finance  │
                    └──────────────────┘
```

## 📊 Data Flow

### 1. Initial Setup

```
User runs: npm run price-fetcher
  └─▶ Connects to MongoDB
  └─▶ Creates stock records for portfolio
  └─▶ Backfills 1 year of historical data
  └─▶ Starts cron jobs for automated updates
```

### 2. Automated Updates (Cron)

```
Every 5 minutes (during market hours):
  └─▶ Fetch current price for all stocks
  └─▶ Store in MongoDB (upsert to avoid duplicates)
  └─▶ Log success/failure

End of day (4:30 PM ET):
  └─▶ Final price update
  └─▶ Ensure all stocks have today's close
```

### 3. User Views Charts

```
User opens stock detail view
  └─▶ Frontend calls: GET /api/prices?ticker=AAPL&from=2024-01-01
  └─▶ MongoDB returns historical prices
  └─▶ Charts render with real data from database
  └─▶ User switches between Bar / Line / Candlestick
```

### 4. User Adds Transaction

```
User creates transaction via UI
  └─▶ POST /api/transactions
  └─▶ Stored in MongoDB transactions collection
  └─▶ Portfolio calculations update
  └─▶ Charts show transaction markers
```

## 💾 Database Structure

### Stock Collection

```json
{
  "_id": "60f7b3b3b3b3b3b3b3b3b3b3",
  "ticker": "AAPL",
  "name": "Apple Inc.",
  "sector": "Technology",
  "exchange": "NASDAQ",
  "currency": "USD",
  "isActive": true,
  "fetchEnabled": true,
  "dataSource": "polygon",
  "lastUpdated": "2024-01-15T16:30:00Z",
  "createdAt": "2024-01-01T00:00:00Z",
  "updatedAt": "2024-01-15T16:30:00Z"
}
```

### StockPrice Collection

```json
{
  "_id": "60f7b3b3b3b3b3b3b3b3b3b4",
  "ticker": "AAPL",
  "date": "2024-01-15T00:00:00Z",
  "open": 185.50,
  "high": 187.20,
  "low": 184.90,
  "close": 186.75,
  "volume": 58234500,
  "vwap": 186.30,
  "timestamp": "2024-01-15T16:00:00Z",
  "createdAt": "2024-01-15T16:00:05Z",
  "updatedAt": "2024-01-15T16:00:05Z"
}
```

### Transaction Collection

```json
{
  "_id": "60f7b3b3b3b3b3b3b3b3b3b5",
  "ticker": "AAPL",
  "date": "2024-01-10T00:00:00Z",
  "type": "BUY",
  "quantity": 10,
  "price": 185.00,
  "amount": 1850.00,
  "fees": 0,
  "notes": "Opening position",
  "createdAt": "2024-01-10T12:00:00Z",
  "updatedAt": "2024-01-10T12:00:00Z"
}
```

## 🚀 Quick Start

```bash
# 1. Make sure MongoDB is running
brew services start mongodb-community  # macOS
sudo systemctl start mongodb          # Linux

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env.local
# Edit .env.local with your MongoDB URI

# 4. Start price fetcher (in one terminal)
npm run price-fetcher

# 5. Start web app (in another terminal)
npm run dev
```

## 📈 Chart Types Usage

### Bar Chart

**Best for**: Daily sentiment analysis

```typescript
import { BarChartView } from '@/components/charts/BarChartView';

<BarChartView data={prices} ticker="AAPL" />
```

**Shows**:

- Daily price change (close - open)
- Bullish vs bearish day count
- Average daily change
- Win rate percentage

### Line Chart

**Best for**: Trend identification

```typescript
import { LineChartView } from '@/components/charts/LineChartView';

<LineChartView data={prices} ticker="AAPL" />
```

**Shows**:

- Closing price over time
- Average price reference line
- Period high and low
- Price range percentage

### Candlestick Chart

**Best for**: Technical analysis

```typescript
import { CandlestickChartView } from '@/components/charts/CandlestickChartView';

<CandlestickChartView data={prices} ticker="AAPL" />
```

**Shows**:

- Open, High, Low, Close (OHLC)
- Candlestick patterns
- Intraday price movement
- Volume analysis

## 🔧 Running on Local Server

### Option 1: Systemd Service (Linux)

Create `/etc/systemd/system/bundu-portfolio.service`:

```ini
[Unit]
Description=Bundu Portfolio Price Fetcher
After=network.target mongod.service

[Service]
Type=simple
User=youruser
WorkingDirectory=/path/to/bundu-family
ExecStart=/usr/bin/npm run price-fetcher
Restart=always

[Install]
WantedBy=multi-user.target
```

Start:

```bash
sudo systemctl enable bundu-portfolio
sudo systemctl start bundu-portfolio
```

### Option 2: PM2 (Cross-platform)

```bash
# Install PM2
npm install -g pm2

# Start price fetcher
pm2 start npm --name "bundu-fetcher" -- run price-fetcher

# Start web app
pm2 start npm --name "bundu-web" -- start

# Save and auto-restart on reboot
pm2 save
pm2 startup
```

### Option 3: Docker

```dockerfile
# Dockerfile
FROM node:18
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Start both services
CMD npm run price-fetcher & npm start
```

## 📊 Data Management Commands

### Query Database

```bash
# Connect to MongoDB
mongosh bundu-portfolio

# Count total price records
db.stockprices.countDocuments()

# Find latest prices for AAPL
db.stockprices.find({ ticker: "AAPL" }).sort({ date: -1 }).limit(5)

# Get all transactions
db.transactions.find().pretty()

# Check stock metadata
db.stocks.find({ ticker: "AAPL" })
```

### Backup & Restore

```bash
# Backup
npm run db:backup

# Restore
npm run db:restore ./backups/20240115/bundu-portfolio
```

### Manual Price Fetch

```bash
# Via API
curl -X POST http://localhost:3000/api/prices/fetch \
  -H "Content-Type: application/json" \
  -d '{"all": true}'

# Or via script
npm run price-fetcher
```

## 🎯 Key Differences from Before

| Before                    | Now                                         |
| ------------------------- | ------------------------------------------- |
| ❌ In-memory only         | ✅ MongoDB persistence                      |
| ❌ Hardcoded prices       | ✅ Real-time automated fetching             |
| ❌ Manual updates         | ✅ Cron jobs (every 5 min)                  |
| ❌ One chart type         | ✅ Three chart types (Bar/Line/Candlestick) |
| ❌ No API                 | ✅ Full REST API                            |
| ❌ No transaction storage | ✅ Transaction CRUD operations              |
| ❌ Pretty UI focus        | ✅ Data infrastructure focus                |

## 📚 File Structure

```
bundu-family/
├── lib/
│   ├── db/
│   │   ├── mongodb.ts                    # MongoDB connection
│   │   └── models/
│   │       ├── Stock.ts                  # Stock schema
│   │       ├── StockPrice.ts             # Price schema
│   │       └── Transaction.ts            # Transaction schema
│   ├── services/
│   │   ├── price-fetcher.ts              # Price fetching logic
│   │   └── cron-jobs.ts                  # Cron job configuration
│   └── api/
│       └── stocks.ts                     # API client (Polygon/Yahoo)
├── app/
│   └── api/
│       ├── prices/
│       │   ├── route.ts                  # GET prices
│       │   └── fetch/route.ts            # POST fetch
│       └── transactions/route.ts         # CRUD transactions
├── components/
│   └── charts/
│       ├── BarChartView.tsx              # Bar chart component
│       ├── LineChartView.tsx             # Line chart component
│       └── CandlestickChartView.tsx      # Candlestick component
└── scripts/
    └── start-price-fetcher.ts            # Initialization script
```

---

**This is now a data-first system. Focus on REAL portfolio management, not just visuals.** 📊💾
