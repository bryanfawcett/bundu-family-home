import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IGoogleToken extends Document {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scopes: string[];
  userName?: string;
  userEmail?: string;
  userPhoto?: string;
}

const GoogleTokenSchema = new Schema<IGoogleToken>({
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

const GoogleToken: Model<IGoogleToken> =
  mongoose.models.GoogleToken || mongoose.model<IGoogleToken>('GoogleToken', GoogleTokenSchema);

export default GoogleToken;
