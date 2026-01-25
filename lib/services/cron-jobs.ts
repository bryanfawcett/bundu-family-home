import cron from 'node-cron';
import { fetchAllStockPrices } from './price-fetcher';

let isRunning = false;

/**
 * Start all cron jobs
 */
export function startCronJobs() {
  if (isRunning) {
    console.log('⚠️  Cron jobs are already running');
    return;
  }

  console.log('🚀 Starting cron jobs...\n');

  // Job 1: Fetch prices every 5 minutes during market hours (9:30 AM - 4:00 PM ET, Mon-Fri)
  cron.schedule('*/5 9-16 * * 1-5', async () => {
    const now = new Date();
    const hour = now.getUTCHours() - 5; // Convert to ET (rough approximation)
    const minutes = now.getMinutes();

    // Only run between 9:30 AM and 4:00 PM ET
    if ((hour === 9 && minutes >= 30) || (hour >= 10 && hour < 16) || (hour === 16 && minutes === 0)) {
      console.log(`\n⏰ [${new Date().toLocaleString()}] Running price fetch (market hours)...`);
      await fetchAllStockPrices();
    }
  }, {
    scheduled: true,
    timezone: 'America/New_York',
  });

  // Job 2: End-of-day price fetch at 4:30 PM ET (Mon-Fri)
  cron.schedule('30 16 * * 1-5', async () => {
    console.log(`\n📊 [${new Date().toLocaleString()}] Running end-of-day price fetch...`);
    await fetchAllStockPrices();
  }, {
    scheduled: true,
    timezone: 'America/New_York',
  });

  // Job 3: Morning pre-market check at 9:00 AM ET (Mon-Fri)
  cron.schedule('0 9 * * 1-5', async () => {
    console.log(`\n🌅 [${new Date().toLocaleString()}] Running pre-market price fetch...`);
    await fetchAllStockPrices();
  }, {
    scheduled: true,
    timezone: 'America/New_York',
  });

  // Job 4: Weekend maintenance fetch at 10:00 AM ET (Sat-Sun)
  cron.schedule('0 10 * * 0,6', async () => {
    console.log(`\n🔧 [${new Date().toLocaleString()}] Running weekend price fetch...`);
    await fetchAllStockPrices();
  }, {
    scheduled: true,
    timezone: 'America/New_York',
  });

  isRunning = true;
  console.log('✅ Cron jobs started successfully!\n');
  console.log('Schedule:');
  console.log('  📊 Every 5 minutes during market hours (9:30 AM - 4:00 PM ET, Mon-Fri)');
  console.log('  📊 End-of-day at 4:30 PM ET (Mon-Fri)');
  console.log('  🌅 Pre-market at 9:00 AM ET (Mon-Fri)');
  console.log('  🔧 Weekend maintenance at 10:00 AM ET (Sat-Sun)\n');
}

/**
 * Stop all cron jobs
 */
export function stopCronJobs() {
  cron.getTasks().forEach((task: cron.ScheduledTask) => task.stop());
  isRunning = false;
  console.log('🛑 Cron jobs stopped');
}

/**
 * Check if cron jobs are running
 */
export function isCronRunning(): boolean {
  return isRunning;
}
