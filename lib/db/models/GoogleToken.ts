import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IGoogleToken extends Document {
  userId: Types.ObjectId;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scopes: string[];
  userName?: string;
  userEmail?: string;
  userPhoto?: string;
}

const GoogleTokenSchema = new Schema<IGoogleToken>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  accessToken: {
    type: String,
    required: true,
  },
  refreshToken: {
    type: String,
    required: true,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  scopes: {
    type: [String],
    required: true,
  },
  userName: String,
  userEmail: String,
  userPhoto: String,
}, {
  timestamps: true,
});

// Ensure one Google token per user
GoogleTokenSchema.index({ userId: 1 }, { unique: true });

const GoogleToken: Model<IGoogleToken> =
  mongoose.models.GoogleToken || mongoose.model<IGoogleToken>('GoogleToken', GoogleTokenSchema);

export default GoogleToken;
