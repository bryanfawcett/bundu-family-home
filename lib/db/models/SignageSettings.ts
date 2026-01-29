import mongoose, { Schema, Document, Model, Types } from 'mongoose';

interface WidgetVisibility {
  weather: boolean;
  stocks: boolean;
  calendar: boolean;
  tasks: boolean;
  photoMeta: boolean;
  clock: boolean;
  portfolio: boolean;
  rates: boolean;
  news: boolean;
}

interface WeatherLocation {
  lat: number;
  lon: number;
  name: string;
}

interface NewsPreferences {
  sources: string[];
  categories: string[];
}

export interface ISignageSettings extends Document {
  userId: Types.ObjectId;

  // Onboarding
  onboardingCompleted: boolean;
  userName: string;

  // Display settings
  photoIntervalMs: number;
  temperatureUnit: 'metric' | 'imperial';
  clockFormat: '12h' | '24h';
  widgetVisibility: WidgetVisibility;

  // Location
  weatherLocation: WeatherLocation | null;

  // Stocks
  stockSymbols: string[];

  // News
  newsPreferences: NewsPreferences;

  // Calendar
  selectedCalendarId: string | null;

  createdAt: Date;
  updatedAt: Date;
}

const DEFAULT_NEWS_SOURCES = ['bbc-news', 'reuters', 'the-verge', 'techcrunch'];
const DEFAULT_NEWS_CATEGORIES = ['technology', 'business', 'science'];

const SignageSettingsSchema = new Schema<ISignageSettings>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },

    // Onboarding
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    userName: {
      type: String,
      default: '',
    },

    // Display settings
    photoIntervalMs: {
      type: Number,
      default: 20000,
    },
    temperatureUnit: {
      type: String,
      enum: ['metric', 'imperial'],
      default: 'metric',
    },
    clockFormat: {
      type: String,
      enum: ['12h', '24h'],
      default: '12h',
    },
    widgetVisibility: {
      type: {
        weather: { type: Boolean, default: true },
        stocks: { type: Boolean, default: true },
        calendar: { type: Boolean, default: true },
        tasks: { type: Boolean, default: true },
        photoMeta: { type: Boolean, default: false },
        clock: { type: Boolean, default: true },
        portfolio: { type: Boolean, default: true },
        rates: { type: Boolean, default: true },
        news: { type: Boolean, default: true },
      },
      default: {
        weather: true,
        stocks: true,
        calendar: true,
        tasks: true,
        photoMeta: false,
        clock: true,
        portfolio: true,
        rates: true,
        news: true,
      },
    },

    // Location
    weatherLocation: {
      type: {
        lat: Number,
        lon: Number,
        name: String,
      },
      default: null,
    },

    // Stocks
    stockSymbols: {
      type: [String],
      default: ['AAPL', 'MSFT', 'GOOG', 'AMZN', 'TSLA'],
    },

    // News
    newsPreferences: {
      type: {
        sources: [String],
        categories: [String],
      },
      default: {
        sources: DEFAULT_NEWS_SOURCES,
        categories: DEFAULT_NEWS_CATEGORIES,
      },
    },

    // Calendar
    selectedCalendarId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const SignageSettings: Model<ISignageSettings> =
  mongoose.models.SignageSettings ||
  mongoose.model<ISignageSettings>('SignageSettings', SignageSettingsSchema);

export default SignageSettings;
