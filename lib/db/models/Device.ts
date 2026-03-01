import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IDevice extends Document {
  userId: Types.ObjectId | null; // null until paired
  deviceCode: string; // 6-digit pairing code
  name: string; // e.g., "Living Room TV", "Kitchen Display"
  type: 'tv' | 'tablet' | 'other';
  isPaired: boolean;
  lastSeenAt: Date;
  pairingExpiresAt: Date; // Code expires after 10 minutes
  userAgent?: string;
  ipAddress?: string;
  createdAt: Date;
  updatedAt: Date;
  regenerateCode(): Promise<string>;
}

export interface IDeviceModel extends Model<IDevice> {
  generateUniqueCode(): Promise<string>;
}

/**
 * Generate a random 6-digit code
 */
function generateDeviceCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

const DeviceSchema = new Schema<IDevice>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    deviceCode: {
      type: String,
      required: true,
      unique: true,
      default: generateDeviceCode,
    },
    name: {
      type: String,
      default: 'Unnamed Device',
    },
    type: {
      type: String,
      enum: ['tv', 'tablet', 'other'],
      default: 'tv',
    },
    isPaired: {
      type: Boolean,
      default: false,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
    pairingExpiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
    },
    userAgent: String,
    ipAddress: String,
  },
  {
    timestamps: true,
  }
);

// Index for finding unpaired devices by code
DeviceSchema.index({ deviceCode: 1, isPaired: 1 });

// Index for user's devices
DeviceSchema.index({ userId: 1, isPaired: 1 });

// Static method to generate a new unique code
DeviceSchema.statics.generateUniqueCode = async function (): Promise<string> {
  let code: string;
  let exists = true;

  while (exists) {
    code = generateDeviceCode();
    exists = !!(await this.findOne({ deviceCode: code }));
  }

  return code!;
};

// Method to regenerate code (if expired)
DeviceSchema.methods.regenerateCode = async function (): Promise<string> {
  const Device = this.constructor as Model<IDevice>;
  this.deviceCode = await (Device as IDeviceModel).generateUniqueCode();
  this.pairingExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await this.save();
  return this.deviceCode;
};

const Device =
  (mongoose.models.Device as IDeviceModel) || mongoose.model<IDevice, IDeviceModel>('Device', DeviceSchema);

export default Device;
