import connectDB from '../lib/db/mongodb';
import Transaction from '../lib/db/models/Transaction';
import Stock from '../lib/db/models/Stock';
import fs from 'fs';
import path from 'path';

interface TransactionData {
  date: string;
  type: string;
  ticker: string;
  quantity: number;
  price: number;
  amount: number;
  fees: number;
}

async function seedTransactions() {
  console.log('🌱 Starting transaction seed...\n');

  try {
    // Connect to MongoDB
    await connectDB();
    console.log('✅ Connected to MongoDB\n');

    // Read transactions from JSON file
    const dataPath = path.join(process.cwd(), 'data', 'transactions.json');
    const fileContent = fs.readFileSync(dataPath, 'utf-8');
    const transactions: TransactionData[] = JSON.parse(fileContent);

    console.log(`📊 Found ${transactions.length} transactions to import\n`);

    // Get unique tickers
    const tickers = [...new Set(transactions.map(t => t.ticker))];
    console.log(`🎯 Found ${tickers.length} unique stocks: ${tickers.join(', ')}\n`);

    // 1. Ensure all stocks exist in the database
    console.log('📝 Ensuring stocks exist in database...');
    for (const ticker of tickers) {
      const existing = await Stock.findOne({ ticker });
      if (!existing) {
        await Stock.create({
          ticker,
          name: ticker, // Will be updated by price fetcher
          sector: 'Unknown', // Will be updated by price fetcher
          exchange: 'Unknown',
          fetchEnabled: true,
          isActive: true,
        });
        console.log(`  ✅ Created stock: ${ticker}`);
      }
    }
    console.log('');

    // 2. Clear existing transactions (optional - comment out to keep existing)
    const existingCount = await Transaction.countDocuments();
    if (existingCount > 0) {
      console.log(`⚠️  Found ${existingCount} existing transactions`);
      console.log('🗑️  Deleting existing transactions to avoid duplicates...');
      await Transaction.deleteMany({});
      console.log('✅ Cleared existing transactions\n');
    }

    // 3. Insert transactions in batches
    console.log('💾 Inserting transactions...');
    const batchSize = 100;
    let inserted = 0;

    for (let i = 0; i < transactions.length; i += batchSize) {
      const batch = transactions.slice(i, i + batchSize);

      const formattedBatch = batch.map(t => ({
        ticker: t.ticker,
        date: new Date(t.date),
        type: t.type,
        quantity: t.quantity,
        price: t.price,
        amount: t.amount,
        fees: t.fees || 0,
      }));

      await Transaction.insertMany(formattedBatch, { ordered: false });
      inserted += batch.length;

      const progress = ((inserted / transactions.length) * 100).toFixed(1);
      console.log(`  📈 Progress: ${inserted}/${transactions.length} (${progress}%)`);
    }

    console.log('');
    console.log('✅ Transaction import complete!\n');

    // 4. Show summary statistics
    console.log('📊 Summary:');
    console.log('─'.repeat(50));

    const summary = await Transaction.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' },
        }
      },
      { $sort: { _id: 1 } }
    ]);

    summary.forEach(s => {
      console.log(`  ${s._id.padEnd(6)} | Count: ${String(s.count).padStart(4)} | Total: $${s.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    });

    console.log('─'.repeat(50));
    console.log('');

    // 5. Show holdings summary
    console.log('💼 Holdings by Ticker:');
    console.log('─'.repeat(50));

    const holdings = await Transaction.aggregate([
      {
        $match: {
          type: { $in: ['BUY', 'SELL'] }
        }
      },
      {
        $group: {
          _id: '$ticker',
          totalQuantity: {
            $sum: {
              $cond: [
                { $eq: ['$type', 'BUY'] },
                '$quantity',
                { $multiply: ['$quantity', -1] }
              ]
            }
          },
          totalInvested: {
            $sum: {
              $cond: [
                { $eq: ['$type', 'BUY'] },
                '$amount',
                0
              ]
            }
          },
          transactionCount: { $sum: 1 }
        }
      },
      { $sort: { totalInvested: -1 } }
    ]);

    holdings.forEach(h => {
      const avgCost = h.totalQuantity > 0 ? h.totalInvested / h.totalQuantity : 0;
      console.log(`  ${h._id.padEnd(6)} | Qty: ${String(h.totalQuantity).padStart(6)} | Invested: $${h.totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2 }).padStart(10)} | Avg Cost: $${avgCost.toFixed(2).padStart(8)}`);
    });

    console.log('─'.repeat(50));
    console.log('');

    const totalInvested = holdings.reduce((sum, h) => sum + h.totalInvested, 0);
    console.log(`💰 Total Amount Invested: $${totalInvested.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
    console.log('');
    console.log('🎉 Seed completed successfully!');
    console.log('');
    console.log('Next steps:');
    console.log('  1. Start price fetcher: npm run price-fetcher');
    console.log('  2. Or install service: npm run service:install');
    console.log('  3. View portfolio: npm run dev');
    console.log('');

    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding transactions:', error);
    process.exit(1);
  }
}

seedTransactions();
