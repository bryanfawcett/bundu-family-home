import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ITransaction extends Document {
  ticker: string;
  date: Date;
  type: 'BUY' | 'SELL' | 'DIV' | 'SPLIT';
  quantity: number;
  price: number;
  amount: number;
  fees?: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TransactionSchema = new Schema<ITransaction>({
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
  type: {
    type: String,
    required: true,
    enum: ['BUY', 'SELL', 'DIV', 'SPLIT'],
  },
  quantity: {
    type: Number,
    required: true,
  },
  price: {
    type: Number,
    required: true,
  },
  amount: {
    type: Number,
    required: true,
  },
  fees: {
    type: Number,
    default: 0,
  },
  notes: {
    type: String,
  },
}, {
  timestamps: true,
});

// Index for efficient queries
TransactionSchema.index({ ticker: 1, date: -1 });
TransactionSchema.index({ type: 1, date: -1 });

const Transaction: Model<ITransaction> =
  mongoose.models.Transaction || mongoose.model<ITransaction>('Transaction', TransactionSchema);

export default Transaction;
