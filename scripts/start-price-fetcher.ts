#!/usr/bin/env tsx

import { startCronJobs } from '../lib/services/cron-jobs';
import { initializeStocksFromPortfolio, backfillHistoricalData } from '../lib/services/price-fetcher';
import connectDB from '../lib/db/mongodb';

// List of all tickers in your portfolio
const PORTFOLIO_TICKERS = [
  'SPY', 'VOO', 'VTI', 'VEA', 'VWO', 'AGG', 'BND', 'VNQ', 'GLD', 'IAU',
  'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'BRK.B', 'V', 'JNJ',
  'WMT', 'JPM', 'MA', 'PG', 'UNH', 'DIS', 'HD', 'PYPL', 'VZ', 'ADBE',
  'NFLX', 'INTC', 'CSCO', 'PFE', 'KO', 'PEP', 'ABT', 'NKE', 'MRK', 'TMO',
  'COST', 'AVGO', 'TXN', 'QCOM', 'DHR', 'MDT', 'UNP', 'NEE', 'LIN', 'HON',
  // Add all your tickers here
];

async function main() {
  console.log('🚀 Bundu Family Portfolio - Price Fetcher Service\n');

  try {
    // Connect to MongoDB
    await connectDB();
    console.log('✅ Connected to MongoDB\n');

    // Initialize stocks
    console.log('📋 Initializing stocks from portfolio...');
    const initialized = await initializeStocksFromPortfolio(PORTFOLIO_TICKERS);
    console.log(`✅ Initialized ${initialized} new stocks\n`);

    // Ask user if they want to backfill data
    console.log('🔄 Backfilling historical data (1 year)...');
    console.log('⚠️  This may take a while depending on API rate limits...\n');

    await backfillHistoricalData('1y');

    // Start cron jobs
    console.log('\n🎯 Starting automated price fetching...');
    startCronJobs();

    console.log('\n✅ Price Fetcher Service is now running!');
    console.log('📊 Prices will be updated automatically during market hours');
    console.log('🛑 Press Ctrl+C to stop\n');

    // Keep the process running
    process.on('SIGINT', () => {
      console.log('\n\n🛑 Shutting down price fetcher...');
      process.exit(0);
    });
  } catch (error) {
    console.error('❌ Error starting price fetcher:', error);
    process.exit(1);
  }
}

main();
