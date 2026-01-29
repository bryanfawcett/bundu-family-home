import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  stytchUserId: string;
  email: string;
  name?: string;
  phone?: string;
  avatarUrl?: string;
  subscriptionTier: 'free' | 'pro' | 'family';
  subscriptionExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    stytchUserId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    avatarUrl: {
      type: String,
    },
    subscriptionTier: {
      type: String,
      enum: ['free', 'pro', 'family'],
      default: 'free',
    },
    subscriptionExpiresAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for common queries
UserSchema.index({ email: 1 });
UserSchema.index({ createdAt: -1 });

export default mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
