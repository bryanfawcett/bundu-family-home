import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IStock extends Document {
  ticker: string;
  name: string;
  sector?: string;
  industry?: string;
  exchange?: string;
  currency?: string;
  marketCap?: number;
  description?: string;
  isActive: boolean;
  lastUpdated: Date;
  // Metadata
  dataSource?: 'polygon' | 'yahoo' | 'manual';
  fetchEnabled: boolean; // Whether to fetch prices for this stock
}

const StockSchema = new Schema<IStock>({
  ticker: {
    type: String,
    required: true,
    unique: true,
    index: true,
    uppercase: true,
  },
  name: {
    type: String,
    required: true,
  },
  sector: {
    type: String,
  },
  industry: {
    type: String,
  },
  exchange: {
    type: String,
  },
  currency: {
    type: String,
    default: 'USD',
  },
  marketCap: {
    type: Number,
  },
  description: {
    type: String,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  lastUpdated: {
    type: Date,
    default: Date.now,
  },
  dataSource: {
    type: String,
    enum: ['polygon', 'yahoo', 'manual'],
    default: 'yahoo',
  },
  fetchEnabled: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

const Stock: Model<IStock> =
  mongoose.models.Stock || mongoose.model<IStock>('Stock', StockSchema);

export default Stock;
