import { createClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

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
  console.log("Starting transaction seed...\n");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });

  try {
    // Read transactions from JSON file
    const dataPath = path.join(process.cwd(), "data", "transactions.json");
    const fileContent = fs.readFileSync(dataPath, "utf-8");
    const transactions: TransactionData[] = JSON.parse(fileContent);

    console.log(`Found ${transactions.length} transactions to import\n`);

    // Get unique tickers
    const tickers = [...new Set(transactions.map((t) => t.ticker))];
    console.log(
      `Found ${tickers.length} unique stocks: ${tickers.join(", ")}\n`,
    );

    // Insert transactions in batches
    console.log("Inserting transactions...");
    const batchSize = 100;
    let inserted = 0;

    for (let i = 0; i < transactions.length; i += batchSize) {
      const batch = transactions.slice(i, i + batchSize);

      const formattedBatch = batch.map((t) => ({
        ticker: t.ticker.toUpperCase(),
        date: t.date,
        type: t.type,
        quantity: t.quantity,
        price: t.price,
        amount: t.amount,
        fees: t.fees || 0,
      }));

      const { error } = await supabase
        .from("transactions")
        .insert(formattedBatch);
      if (error) {
        console.error(`Batch error:`, error.message);
      } else {
        inserted += batch.length;
      }

      const progress = ((inserted / transactions.length) * 100).toFixed(1);
      console.log(
        `  Progress: ${inserted}/${transactions.length} (${progress}%)`,
      );
    }

    console.log(`\nSeed completed! Inserted ${inserted} transactions.`);
    process.exit(0);
  } catch (error) {
    console.error("Error seeding transactions:", error);
    process.exit(1);
  }
}

seedTransactions();
