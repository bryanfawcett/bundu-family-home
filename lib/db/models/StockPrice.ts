import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IStockPrice extends Document {
  ticker: string;
  date: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap?: number;
  transactions?: number; // Number of transactions
  timestamp: Date;
}

const StockPriceSchema = new Schema<IStockPrice>({
  ticker: {
    type: String,
    required: true,
    index: true,
    uppercase: true,
  },
  date: {
    type: Date,
    required: true,
    index: true,
  },
  open: {
    type: Number,
    required: true,
  },
  high: {
    type: Number,
    required: true,
  },
  low: {
    type: Number,
    required: true,
  },
  close: {
    type: Number,
    required: true,
  },
  volume: {
    type: Number,
    required: true,
  },
  vwap: {
    type: Number,
  },
  transactions: {
    type: Number,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
}, {
  timestamps: true,
});

// Compound index for efficient queries
StockPriceSchema.index({ ticker: 1, date: -1 });

// Ensure one price per ticker per day
StockPriceSchema.index({ ticker: 1, date: 1 }, { unique: true });

const StockPrice: Model<IStockPrice> =
  mongoose.models.StockPrice || mongoose.model<IStockPrice>('StockPrice', StockPriceSchema);

export default StockPrice;
