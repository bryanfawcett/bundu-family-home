#!/usr/bin/env tsx
/**
 * MongoDB Connection Test Script
 *
 * Tests connection to the MongoDB instance and displays database information.
 * Usage: npm run db:test
 */

import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import { resolve } from 'path';

// Load environment variables
dotenv.config({ path: resolve(__dirname, '../.env.local') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/bundu-portfolio';

async function testConnection() {
  console.log('\n🔍 Testing MongoDB Connection...\n');
  console.log(`Connection URI: ${MONGODB_URI.replace(/:[^:]*@/, ':****@')}`);
  console.log(`Configured: ${process.env.MONGODB_URI ? '✅' : '❌'}\n`);

  try {
    // Set connection timeout
    const options = {
      serverSelectionTimeoutMS: 5000, // 5 second timeout
      socketTimeoutMS: 45000,
    };

    console.log('⏳ Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI, options);
    console.log('✅ Successfully connected to MongoDB!\n');

    // Get database info
    const db = mongoose.connection.db!;
    const admin = db.admin();

    // Server info
    const serverInfo = await admin.serverInfo();
    console.log('📊 Server Information:');
    console.log(`   Version: ${serverInfo.version}`);
    console.log(`   Git Version: ${serverInfo.gitVersion}`);
    if (serverInfo.os) {
      console.log(`   OS: ${serverInfo.os.type} ${serverInfo.os.version}`);
    }
    console.log('');

    // Database stats
    const stats = await db.stats();
    console.log('💾 Database Statistics:');
    console.log(`   Database: ${stats.db}`);
    console.log(`   Collections: ${stats.collections}`);
    console.log(`   Data Size: ${(stats.dataSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   Storage Size: ${(stats.storageSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   Indexes: ${stats.indexes}`);
    console.log(`   Index Size: ${(stats.indexSize / 1024 / 1024).toFixed(2)} MB\n`);

    // List collections
    const collections = await db.listCollections().toArray();
    if (collections.length > 0) {
      console.log('📁 Collections:');
      for (const collection of collections) {
        const count = await db.collection(collection.name).countDocuments();
        console.log(`   - ${collection.name} (${count} documents)`);
      }
    } else {
      console.log('📁 No collections found (database is empty)');
    }

    console.log('\n✅ Connection test successful!\n');

  } catch (error) {
    console.error('\n❌ Connection failed!\n');

    if (error instanceof Error) {
      console.error('Error:', error.message);

      // Provide helpful troubleshooting tips
      console.log('\n🔧 Troubleshooting:');

      if (error.message.includes('ECONNREFUSED')) {
        console.log('   • MongoDB server is not running or not accessible');
        console.log('   • Check that MongoDB is running: systemctl status mongod (on server)');
        console.log('   • Verify the IP address and port are correct');
      }

      if (error.message.includes('Authentication failed')) {
        console.log('   • Username or password is incorrect');
        console.log('   • Check credentials in MONGODB_URI');
      }

      if (error.message.includes('ETIMEDOUT') || error.message.includes('timed out')) {
        console.log('   • Network connectivity issue');
        console.log('   • Check firewall rules on Proxmox server');
        console.log('   • Verify MongoDB is bound to 0.0.0.0, not just localhost');
        console.log('   • Test connectivity: ping 192.168.3.206');
      }

      console.log('\n   • Current URI:', MONGODB_URI.replace(/:[^:]*@/, ':****@'));
      console.log('   • Update .env.local with correct connection string\n');
    }

    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Connection closed.\n');
  }
}

// Run the test
testConnection().catch((error) => {
  console.error('Unexpected error:', error);
  process.exit(1);
});
