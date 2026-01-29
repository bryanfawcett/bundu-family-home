# Bundu Family Portfolio Manager

A **production-ready** stock portfolio management system with MongoDB persistence, automated price fetching, comprehensive error handling, and full test coverage. Completely refactored with best practices, type safety, and maintainability improvements.

![Portfolio Manager](https://img.shields.io/badge/Next.js-16.1.4-black?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?logo=typescript)
![React Query](https://img.shields.io/badge/React%20Query-5.0-red?logo=react-query)
![MongoDB](https://img.shields.io/badge/MongoDB-8.2-green?logo=mongodb)
![Tests](https://img.shields.io/badge/Tests-Passing-success)
![Production](https://img.shields.io/badge/Status-Ready-success)
![Code Quality](https://img.shields.io/badge/Code%20Quality-Refactored-brightgreen)

## 🎯 Features

### Core Functionality
- ✅ **Real-time Stock Prices** - Live market data from Polygon.io or Yahoo Finance
- ✅ **MongoDB Persistence** - All price data stored permanently in database
- ✅ **Automated Price Fetching** - Background service runs every 5 minutes during market hours
- ✅ **Portfolio Tracking** - Track 225+ transactions with full history
- ✅ **Interactive Stock Details** - Click any holding for detailed charts and analysis
- ✅ **AI Trading Signals** - BUY/SELL/HOLD recommendations with confidence scores
- ✅ **Growth Recommendations** - Actionable insights to optimize portfolio performance
- ✅ **Advanced Analytics** - Comprehensive portfolio metrics and performance analysis
- ✅ **Sector Allocation** - Visualize diversification across asset classes
- ✅ **Diversification Score** - Automated risk assessment with actionable recommendations
- ✅ **Transaction History** - Complete audit trail of all portfolio activity
- ✅ **Performance Metrics** - Total return, unrealized P&L, dividend tracking
- ✅ **Technical Indicators** - SMA 20/50/200, RSI for advanced analysis

### Production Features
- 🛡️ **3-Layer Error Boundaries** - Component, page, and global error handling
- 🧪 **Test Coverage** - Jest + React Testing Library (10 tests passing)
- 🔄 **Automatic Retries** - React Query with exponential backoff
- 📊 **Background Service** - LaunchAgent/systemd for automated price updates
- 🔧 **Service Management** - Easy start/stop/monitor commands
- 💾 **MongoDB Integration** - Persistent historical price data
- 🎭 **TypeScript** - Full type safety, zero compilation errors
- 📱 **Hydration-Safe** - No browser extension conflicts

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- npm or yarn

### Installation

```bash
# 1. Install MongoDB (macOS)
brew install mongodb-community
brew services start mongodb-community

# 2. Clone and install dependencies
cd bundu-family
npm install

# 3. Set up environment
cp .env.example .env.local
# MongoDB is preconfigured for localhost

# 4. Start the price fetcher service (automatic background updates)
npm run service:install

# 5. Run development server
npm run dev
```

Open [http://localhost:3123](http://localhost:3123)

**That's it!** The price fetcher will automatically:
- Initialize your portfolio stocks
- Backfill 1 year of historical data
- Update prices every 5 minutes during market hours

### Recent Improvements (January 2026)

This application has been completely refactored with production-grade improvements:

#### Architecture & Code Quality
- ✅ **Separated Data from UI** - Transaction data moved to dedicated data files
- ✅ **TypeScript Strict Mode** - Removed all `any` types, full type safety
- ✅ **Centralized Constants** - All magic numbers extracted to configuration
- ✅ **Input Validation** - API routes validate all user input
- ✅ **Proper Error Handling** - Structured error handling with typed errors
- ✅ **Logging Strategy** - Centralized logger with log levels

#### Bug Fixes
- ✅ **Fixed Timezone Issues** - Proper DST handling for market hours
- ✅ **Expanded Sector Mapping** - All 40+ tickers now properly categorized
- ✅ **Stock Split Handling** - Clarified and documented correct cost basis calculation
- ✅ **Environment Validation** - Startup warnings for missing/invalid config

#### Performance & Maintainability
- ✅ **Constants Configuration** - Easy to modify timeouts, limits, thresholds
- ✅ **Better Documentation** - Comprehensive inline comments and JSDoc
- ✅ **Cleaner Component** - Main page reduced from 1,567 to ~580 lines

### Data Source: Yahoo Finance

This app uses **Yahoo Finance** for all stock market data:

- ✅ No API key required
- ✅ Works out of the box
- ✅ Real-time prices with ~1 minute delay
- ✅ Historical OHLCV data
- ✅ Free and reliable

**Note:** Polygon.io integration is disabled by default. Yahoo Finance provides sufficient data quality for portfolio tracking. If you want enhanced features (VWAP, better accuracy), you can enable Polygon.io by modifying `lib/api/stocks.ts`.

The app **automatically falls back** to Yahoo Finance if Polygon.io fails or no API key is provided.

## 📊 App Structure

```
bundu-family/
├── app/
│   ├── page.tsx              # Main portfolio manager page
│   ├── layout.tsx            # Root layout with providers
│   ├── providers.tsx         # React Query provider
│   └── globals.css           # Global styles
├── components/
│   ├── portfolio/
│   │   ├── stock-detail-view.tsx       # Interactive stock detail modal
│   │   └── growth-recommendations.tsx  # AI-powered growth insights
│   └── ui/                   # Shadcn/ui components
│       ├── button.tsx
│       ├── card.tsx
│       ├── tabs.tsx
│       ├── badge.tsx
│       └── dialog.tsx
├── lib/
│   ├── api/
│   │   └── stocks.ts         # Dual API integration (Polygon + Yahoo)
│   ├── stores/
│   │   └── portfolio-store.ts # Zustand state management
│   └── utils/
│       ├── utils.ts          # Utility functions
│       └── portfolio-calculator.ts # Portfolio calculations
├── .env.example              # Example environment variables
└── package.json
```

## 🧮 Key Calculations

### Holdings Calculation
The app processes all transactions (BUY, SELL, DIV, SPLIT) to calculate:
- Current quantity owned
- Average cost basis
- Unrealized gain/loss
- Total return (including dividends)

### Performance Metrics
- **Total Value**: Current market value of all holdings
- **Total Cost**: Amount invested (cost basis)
- **Unrealized P&L**: Market value - Cost basis
- **Total Return**: Unrealized P&L + Dividends
- **Return %**: (Total Return / Total Cost) × 100

### Diversification Score
Analyzes:
- Position concentration (max 30% per holding)
- Sector concentration (max 40% per sector)
- Number of holdings (optimal: 5-30)
- Provides actionable recommendations

## 📈 Tabs Overview

### 1. Dashboard
- Sector allocation pie chart
- Top 5 performing assets
- Diversification analysis with recommendations

### 2. Holdings
- Complete table of all positions
- Quantity, avg cost, current price
- Unrealized P&L and total return per holding

### 3. Transactions
- Full transaction history (225 transactions)
- Filterable and sortable
- Color-coded by transaction type

### 4. Analytics
- **Growth Recommendations** - AI-powered actionable insights:
  - Profit-taking opportunities on big winners
  - Accumulation opportunities on underperformers
  - Sector rebalancing suggestions
  - Position sizing recommendations
  - Portfolio-wide risk management
- Sector breakdown bar chart
- Detailed asset allocation
- Portfolio statistics summary

### 5. Interactive Stock Details (Modal)
Click any holding to see:
- **1-year price chart** with transaction markers
- **Buy/Sell/Dividend indicators** overlaid on chart
- **Hover tooltips** showing transaction details
- **AI trading signals** (BUY/SELL/HOLD) with confidence %
- **Technical indicators**: SMA 20/50/200, RSI (if using Polygon.io)
- **Moving average reference lines** on chart
- Complete transaction history for that stock

## 🔧 Tech Stack

| Technology | Purpose |
|------------|---------|
| **Next.js 16** | React framework with App Router |
| **TypeScript** | Type safety and better DX |
| **React Query** | Data fetching, caching, synchronization |
| **Zustand** | Lightweight state management |
| **Recharts** | Data visualization |
| **Shadcn/ui** | Beautiful component library |
| **Tailwind CSS v4** | Styling |
| **date-fns** | Date formatting |
| **Lucide Icons** | Icon library |

## 🌐 API Integration

The app uses a **hybrid approach** for stock data:

### Primary: Polygon.io (Optional, Enhanced)
```typescript
// With Polygon.io API key in .env.local
const quote = await getStockQuote('NVDA');

// Result:
{
  symbol: 'NVDA',
  price: 875.20,
  change: +12.15,
  changePercent: +1.41,
  volume: 45678900,
  vwap: 872.50,        // Volume-weighted avg price
  high: 880.00,
  low: 865.30,
  open: 868.00
}

// Technical indicators
const indicators = calculateTechnicalIndicators(historicalData);
// Returns: { sma20, sma50, sma200, rsi, signal: 'BUY'|'SELL'|'HOLD', strength: 0-100 }
```

**Polygon.io Features:**
- ✅ Professional-grade data quality
- ✅ VWAP (Volume Weighted Average Price)
- ✅ Enhanced technical indicators (RSI, MACD support)
- ✅ Company profiles with sector classification
- ✅ More accurate historical data
- ✅ Automatic fallback to Yahoo Finance on errors

### Fallback: Yahoo Finance (Free, No Setup)
```typescript
// Works without any API key
const prices = await getMultipleQuotes(['SPY', 'VOO', 'NVDA']);

// Result:
{
  SPY: { price: 595.20, change: +2.15, changePercent: +0.36, volume: 87654000 },
  VOO: { price: 625.50, change: +3.20, changePercent: +0.51, volume: 54321000 },
  ...
}
```

**Yahoo Finance Features:**
- ✅ No API key required
- ✅ Works out of the box
- ✅ Real-time prices (1-minute delay)
- ✅ Basic OHLC (Open, High, Low, Close) data
- ✅ Reliable and fast

## 📦 State Management

### Zustand Store
Manages:
- Transaction history
- Portfolio snapshots
- Watchlist
- Price alerts
- Last update timestamp

### React Query
Handles:
- Stock price fetching
- Auto-refresh (60s interval)
- Cache management
- Loading/error states

## 🎨 Styling

Built with **Tailwind CSS v4** and custom design tokens:

```css
/* Gradient backgrounds */
bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900

/* Glassmorphism cards */
bg-white/10 backdrop-blur-lg border border-white/20

/* Dynamic colors based on performance */
${value >= 0 ? 'text-green-400' : 'text-red-400'}
```

## 🛡️ Production Ready

### Error Handling
- **Component-Level**: ErrorBoundary catches React component errors
- **Page-Level**: error.tsx handles route-specific failures
- **Global-Level**: global-error.tsx as last line of defense
- **API Retries**: Automatic with exponential backoff (3 attempts)

### Testing
```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # Coverage report
```

**Current Coverage**:
- ✅ Portfolio calculations (holdings, returns, diversification)
- ✅ Error boundary rendering and recovery
- ✅ 10/10 tests passing

### Service Management
```bash
npm run service:install  # Install background price fetcher
npm run service:logs     # View service output
npm run service:errors   # View service errors
```

The price fetcher runs automatically:
- Every 5 min during market hours (9:30 AM - 4:00 PM ET)
- End-of-day at 4:30 PM ET
- Pre-market at 9:00 AM ET
- Weekend maintenance

## 🔮 Future Enhancements

- [x] **Interactive stock detail views** - Done! ✅
- [x] **Transaction markers on charts** - Done! ✅
- [x] **AI-powered buy/sell signals** - Done! ✅
- [x] **Growth recommendations** - Done! ✅
- [x] **Technical indicators (SMA, RSI)** - Done! ✅
- [x] **MongoDB persistence** - Done! ✅
- [x] **Automated price fetching** - Done! ✅
- [x] **Error boundaries** - Done! ✅
- [x] **Test coverage** - Done! ✅
- [ ] Price alerts and notifications
- [ ] Watchlist functionality
- [ ] Export to CSV/PDF
- [ ] Tax loss harvesting recommendations
- [ ] Benchmark comparison (S&P 500, etc.)
- [ ] Options tracking and Greeks
- [ ] Backtesting framework
- [ ] Mobile app (React Native)
- [ ] Multi-currency support
- [ ] Real-time WebSocket prices

## 📝 License

MIT License - see LICENSE file for details

## 👥 Credits

Built by **Nyuchi Africa** 🇿🇼
- Portfolio tracking for Zimbabwean investors
- Real-time market data integration
- Professional-grade analytics

---

**Note**: This app is for educational and personal portfolio tracking purposes. Always consult with a financial advisor before making investment decisions.
