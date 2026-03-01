#!/usr/bin/env tsx
/**
 * Data Migration Script
 *
 * Migrates data from local MongoDB to remote MongoDB instance.
 * Usage: npm run db:migrate
 *
 * This script will:
 * 1. Connect to both local and remote MongoDB
 * 2. Export all collections from local
 * 3. Import them into remote
 * 4. Verify data integrity
 */

import mongoose from 'mongoose';
import StockPrice from '../lib/db/models/StockPrice';
import Stock from '../lib/db/models/Stock';
import readline from 'readline';

const LOCAL_URI = 'mongodb://localhost:27017/bundu-portfolio';
const REMOTE_URI = process.env.MONGODB_URI || 'mongodb://192.168.3.206:27017/bundu-portfolio';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(query, resolve);
  });
}

async function migrateData() {
  console.log('\n🔄 MongoDB Data Migration Tool\n');
  console.log(`Source:      ${LOCAL_URI}`);
  console.log(`Destination: ${REMOTE_URI.replace(/:[^:]*@/, ':****@')}\n`);

  // Confirm migration
  const confirm = await question('⚠️  This will copy all data from local to remote. Continue? (yes/no): ');
  if (confirm.toLowerCase() !== 'yes') {
    console.log('\n❌ Migration cancelled.\n');
    rl.close();
    process.exit(0);
  }

  let localConnection: typeof mongoose | null = null;
  let remoteConnection: mongoose.Connection | null = null;

  try {
    // Connect to local MongoDB
    console.log('\n📡 Connecting to local MongoDB...');
    localConnection = await mongoose.connect(LOCAL_URI);
    console.log('✅ Connected to local MongoDB');

    // Connect to remote MongoDB (create new connection)
    console.log('📡 Connecting to remote MongoDB...');
    remoteConnection = await mongoose.createConnection(REMOTE_URI).asPromise();
    console.log('✅ Connected to remote MongoDB\n');

    // Get collections from local
    const localDb = localConnection.connection.db!;
    const collections = await localDb.listCollections().toArray();

    console.log(`📦 Found ${collections.length} collections to migrate:\n`);

    let totalDocsMigrated = 0;

    for (const collectionInfo of collections) {
      const collectionName = collectionInfo.name;
      console.log(`\n🔄 Migrating collection: ${collectionName}`);

      // Get documents from local
      const localCollection = localDb.collection(collectionName);
      const documents = await localCollection.find({}).toArray();

      console.log(`   Found ${documents.length} documents`);

      if (documents.length === 0) {
        console.log('   ⏭️  Skipping (empty collection)');
        continue;
      }

      // Insert into remote
      const remoteDb = remoteConnection!.db!;
      const remoteCollection = remoteDb.collection(collectionName);

      // Clear existing data in remote (optional - comment out to keep existing)
      const existingCount = await remoteCollection.countDocuments();
      if (existingCount > 0) {
        const overwrite = await question(`   ⚠️  ${collectionName} has ${existingCount} documents. Overwrite? (yes/no): `);
        if (overwrite.toLowerCase() === 'yes') {
          await remoteCollection.deleteMany({});
          console.log(`   🗑️  Cleared ${existingCount} existing documents`);
        }
      }

      // Insert documents
      try {
        const result = await remoteCollection.insertMany(documents, { ordered: false });
        console.log(`   ✅ Inserted ${result.insertedCount} documents`);
        totalDocsMigrated += result.insertedCount;
      } catch (error) {
        if (error instanceof Error && 'writeErrors' in error) {
          const writeErrors = (error as Record<string, unknown>).writeErrors as Array<{ code: number }> || [];
          const duplicates = writeErrors.filter((e) => e.code === 11000).length;
          console.log(`   ⚠️  Skipped ${duplicates} duplicate documents`);
          console.log(`   ✅ Inserted ${documents.length - duplicates} documents`);
          totalDocsMigrated += documents.length - duplicates;
        } else {
          throw error;
        }
      }
    }

    console.log(`\n\n✅ Migration Complete!`);
    console.log(`   Total documents migrated: ${totalDocsMigrated}`);
    console.log(`   Collections migrated: ${collections.length}\n`);

    // Verify
    console.log('🔍 Verifying remote database...');
    const remoteDb = remoteConnection!.db!;
    const remoteCollections = await remoteDb.listCollections().toArray();

    console.log('\n📊 Remote Database Status:');
    for (const collection of remoteCollections) {
      const count = await remoteDb.collection(collection.name).countDocuments();
      console.log(`   ${collection.name}: ${count} documents`);
    }

    console.log('\n✅ Migration successful!\n');

  } catch (error) {
    console.error('\n❌ Migration failed!\n');
    if (error instanceof Error) {
      console.error('Error:', error.message);
    }
    process.exit(1);
  } finally {
    if (localConnection) {
      await localConnection.connection.close();
      console.log('🔌 Closed local connection');
    }
    if (remoteConnection) {
      await remoteConnection.close();
      console.log('🔌 Closed remote connection');
    }
    rl.close();
  }
}

// Run migration
migrateData().catch((error) => {
  console.error('Unexpected error:', error);
  rl.close();
  process.exit(1);
});
