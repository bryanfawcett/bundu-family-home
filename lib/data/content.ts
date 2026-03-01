/**
 * Page content data using schema.org WebPageElement and HowToStep vocabulary.
 * Single source of truth for all content arrays across pages.
 */

// --- Schema.org interfaces ---

export interface Feature {
  "@type": "WebPageElement";
  name: string;
  description: string;
  icon: string;
}

export interface HowToStep {
  "@type": "HowToStep";
  position: number;
  name: string;
  text: string;
  details?: string[];
}

export interface QuickHelpItem {
  "@type": "WebPageElement";
  name: string;
  description: string;
  href: string;
  icon: string;
  gradientKey: "blue" | "purple" | "green";
}

export interface ContactMethod {
  "@type": "WebPageElement";
  name: string;
  description: string;
  detail: string;
  icon: string;
}

export interface AdminStat {
  "@type": "WebPageElement";
  name: string;
  value: string;
  change: string;
  icon: string;
  description: string;
}

export interface PortfolioSection {
  "@type": "WebPageElement";
  id: string;
  icon: string;
  name: string;
  description: string;
  steps?: string[];
  tips?: string[];
  metrics?: { name: string; description: string }[];
  features?: string[];
}

export interface TroubleshootingItem {
  "@type": "WebPageElement";
  name: string;
  icon: string;
  solutions: string[];
}

export interface HelpSection {
  "@type": "WebPageElement";
  name: string;
  description: string;
  links: { href: string; label: string }[];
}

// --- Landing page content ---

export const landingFeatures: Feature[] = [
  {
    "@type": "WebPageElement",
    icon: "TrendingUp",
    name: "Smart Portfolio Tracking",
    description:
      "Track your investments in real-time with AI-powered insights and recommendations. Know exactly where your money is and how it's performing.",
  },
  {
    "@type": "WebPageElement",
    icon: "Tv",
    name: "Digital Signage Dashboard",
    description:
      "Turn any TV into a beautiful family dashboard showing photos, calendar, weather, news, and your portfolio performance.",
  },
  {
    "@type": "WebPageElement",
    icon: "Shield",
    name: "Secure & Private",
    description:
      "Enterprise-grade authentication with Stytch B2B. Your financial data is encrypted and never shared with third parties.",
  },
  {
    "@type": "WebPageElement",
    icon: "Zap",
    name: "Real-Time Updates",
    description:
      "Live stock prices, automatic calculations, and instant sync across all your devices.",
  },
];

export const landingBenefits: string[] = [
  "Track multiple portfolios in one place",
  "AI-powered investment recommendations",
  "Beautiful TV dashboard for family",
  "Sector diversification analysis",
  "Transaction history & performance charts",
  "Multi-device pairing & management",
];

export const landingUseCases: Feature[] = [
  {
    "@type": "WebPageElement",
    icon: "BarChart3",
    name: "For Investors",
    description:
      "Monitor your portfolio performance, track gains/losses, and get AI-powered recommendations for better diversification.",
  },
  {
    "@type": "WebPageElement",
    icon: "Users",
    name: "For Families",
    description:
      "Share a beautiful dashboard on your living room TV with photos, calendar, weather, and family portfolio updates.",
  },
  {
    "@type": "WebPageElement",
    icon: "Shield",
    name: "For Wealth Managers",
    description:
      "Manage multiple client portfolios with advanced analytics, sector allocation views, and automated reporting.",
  },
];

// --- Help page content ---

export const helpSections: HelpSection[] = [
  {
    "@type": "WebPageElement",
    name: "Getting Started",
    description: "Learn the basics of the Bundu Family platform.",
    links: [{ href: "/login", label: "Create an Account" }],
  },
  {
    "@type": "WebPageElement",
    name: "Portfolio Manager",
    description: "Track your investments and get AI-powered insights.",
    links: [{ href: "/dashboard", label: "Go to Dashboard" }],
  },
  {
    "@type": "WebPageElement",
    name: "Device Pairing",
    description:
      "Connect your TV or tablet to display the signage dashboard.",
    links: [{ href: "/link", label: "Pair a Device" }],
  },
];

// --- Getting Started page content ---

export const gettingStartedSteps: HowToStep[] = [
  {
    "@type": "HowToStep",
    position: 1,
    name: "Create Your Account",
    text: "Sign up with your email address and join the Bundu Family organization.",
    details: [
      'Visit app.bundu.family and click "Get Started"',
      "Enter your email address",
      "Check your email for the magic link",
      "Click the link to complete setup",
    ],
  },
  {
    "@type": "HowToStep",
    position: 2,
    name: "Set Up Your Portfolio",
    text: "Add your first investment transactions to start tracking performance.",
    details: [
      "Navigate to the Dashboard",
      'Click "Add Transaction"',
      "Enter stock ticker, quantity, price, and date",
      "Watch your portfolio come to life with real-time prices",
    ],
  },
  {
    "@type": "HowToStep",
    position: 3,
    name: "Pair Your First Device",
    text: "Connect a TV or display to show your family dashboard.",
    details: [
      "Open home.bundu.family on your TV browser",
      "Note the 6-digit pairing code shown on screen",
      "On your phone, visit app.bundu.family/link",
      "Enter the code to complete pairing",
    ],
  },
  {
    "@type": "HowToStep",
    position: 4,
    name: "Customize Your Experience",
    text: "Configure your dashboard and connect services like Google Photos and Calendar.",
    details: [
      "Go to Settings to manage your profile",
      "Connect Google account for Photos and Calendar",
      "Choose which widgets to display on signage",
      "Set your location for weather updates",
    ],
  },
];

export const gettingStartedFeatures: Feature[] = [
  {
    "@type": "WebPageElement",
    icon: "TrendingUp",
    name: "Portfolio Tracking",
    description:
      "Monitor your investments with real-time prices, performance charts, and AI-powered insights.",
  },
  {
    "@type": "WebPageElement",
    icon: "Tv",
    name: "Digital Signage",
    description:
      "Transform any TV into a beautiful family dashboard with photos, calendar, weather, and news.",
  },
  {
    "@type": "WebPageElement",
    icon: "Users",
    name: "Family Sharing",
    description:
      "Share your portfolio and signage dashboard with family members in your organization.",
  },
];

export const nextStepLinks = [
  {
    href: "/help/portfolio",
    title: "Portfolio Management",
    description: "Learn advanced portfolio features",
  },
  {
    href: "/help/signage",
    title: "Signage Dashboard",
    description: "Customize your TV dashboard",
  },
  {
    href: "/help/device-pairing",
    title: "Device Pairing",
    description: "Connect more displays",
  },
  {
    href: "/help/settings",
    title: "Account Settings",
    description: "Manage your profile and preferences",
  },
];

// --- Device Pairing page content ---

export const devicePairingSteps: HowToStep[] = [
  {
    "@type": "HowToStep",
    position: 1,
    name: "Open Signage on Your TV",
    text: "Navigate to home.bundu.family on your TV browser",
    details: [
      "Use your TV's web browser (Chrome, Edge, or built-in browser)",
      "Enter the URL: home.bundu.family",
      "A pairing screen will appear with a QR code and 6-digit code",
      "Leave this screen open while you complete pairing",
    ],
  },
  {
    "@type": "HowToStep",
    position: 2,
    name: "Open Pairing Page on Phone",
    text: "Visit app.bundu.family/link on your phone",
    details: [
      "Make sure you're logged into your Bundu Family account",
      "On your phone, open a browser and go to app.bundu.family/link",
      "You'll see options to scan QR code or enter code manually",
    ],
  },
  {
    "@type": "HowToStep",
    position: 3,
    name: "Scan QR Code or Enter Code",
    text: "Connect your TV to your account",
    details: [
      'Option 1: Tap "Scan QR Code" and point your phone at the TV',
      'Option 2: Tap "Enter Code Manually" and type the 6-digit code',
      "Grant camera permission if using QR scanner",
      "The code is valid for 10 minutes",
    ],
  },
  {
    "@type": "HowToStep",
    position: 4,
    name: "Complete Setup",
    text: "Give your device a name and configure preferences",
    details: [
      'Enter a friendly name (e.g., "Living Room TV", "Bedroom Display")',
      "Choose which widgets to display",
      "Set refresh intervals for content",
      "Your device will appear in Settings > Connected Devices",
    ],
  },
];

export const devicePairingStepIcons: Record<number, string> = {
  1: "Tv",
  2: "Smartphone",
  3: "QrCode",
  4: "CheckCircle2",
};

export const deviceTroubleshooting: TroubleshootingItem[] = [
  {
    "@type": "WebPageElement",
    name: "QR Code Won't Scan",
    icon: "QrCode",
    solutions: [
      "Make sure your phone camera has a clear view of the QR code",
      "Try increasing screen brightness on your TV",
      "Move closer or farther from the screen",
      "Use the manual code entry option instead",
      "Ensure camera permissions are granted to your browser",
    ],
  },
  {
    "@type": "WebPageElement",
    name: "Code Expired",
    icon: "RefreshCw",
    solutions: [
      "Pairing codes expire after 10 minutes for security",
      "Refresh the TV page to generate a new code",
      "Complete pairing within the 10-minute window",
      "Make sure you're logged in on your phone before starting",
    ],
  },
  {
    "@type": "WebPageElement",
    name: "Device Not Showing Online",
    icon: "Wifi",
    solutions: [
      "Check that both devices are on the same network",
      "Refresh the signage page on your TV",
      "Check your internet connection on the TV",
      "Wait a few seconds for the connection to establish",
      "Try restarting the TV browser",
    ],
  },
  {
    "@type": "WebPageElement",
    name: "Content Not Displaying",
    icon: "AlertCircle",
    solutions: [
      "Verify you've connected Google account for Photos/Calendar",
      "Check that widgets are enabled in device settings",
      "Ensure you have content (photos, calendar events) to display",
      "Some widgets require authentication - check Settings",
      "Try refreshing the page or clearing browser cache",
    ],
  },
];

export const deviceProTips: string[] = [
  "You can pair multiple devices to the same account",
  "Each device can have different widget configurations",
  "Device names can be changed later in Settings",
  "Unpair devices you no longer use from Settings > Connected Devices",
  "Signage automatically updates throughout the day",
  "For best results, use a modern browser (Chrome or Edge)",
];

// --- Portfolio Help page content ---

export const portfolioSections: PortfolioSection[] = [
  {
    "@type": "WebPageElement",
    id: "overview",
    icon: "TrendingUp",
    name: "Portfolio Overview",
    description:
      "The portfolio dashboard gives you a comprehensive view of your investments. You'll see your total portfolio value, overall return percentage, unrealized gains/losses, and dividend income at a glance.",
    tips: [
      "Portfolio value updates in real-time during market hours",
      "Return percentage shows your total profit/loss since inception",
      "Click any holding to see detailed information and transaction history",
    ],
  },
  {
    "@type": "WebPageElement",
    id: "transactions",
    icon: "Plus",
    name: "Adding Transactions",
    description:
      "Track every buy, sell, and dividend with detailed transaction records. Each transaction updates your portfolio automatically with calculated metrics.",
    steps: [
      'Click the "Add Transaction" button in the top right',
      "Select transaction type: BUY, SELL, or DIVIDEND",
      "Enter the stock ticker symbol (e.g., AAPL, MSFT)",
      "Input quantity, price, and transaction date",
      "Add optional notes for your records",
      "Click save - your portfolio updates instantly",
    ],
    tips: [
      "Buy transactions increase your position size",
      "Sell transactions decrease position size and realize gains/losses",
      "Dividend transactions add to your passive income totals",
    ],
  },
  {
    "@type": "WebPageElement",
    id: "metrics",
    icon: "BarChart3",
    name: "Understanding Metrics",
    description:
      "Bundu Family calculates comprehensive metrics to help you understand your portfolio performance.",
    metrics: [
      {
        name: "Portfolio Value",
        description:
          "Current market value of all holdings based on latest prices",
      },
      {
        name: "Total Cost",
        description: "Total amount invested across all buy transactions",
      },
      {
        name: "Total Return",
        description:
          "Overall profit/loss including realized and unrealized gains plus dividends",
      },
      {
        name: "Unrealized P&L",
        description: "Profit/loss on current holdings (not yet sold)",
      },
      {
        name: "Average Cost",
        description:
          "Weighted average purchase price per share for each holding",
      },
      {
        name: "Dividends",
        description:
          "Total passive income received from dividend payments",
      },
    ],
  },
  {
    "@type": "WebPageElement",
    id: "diversification",
    icon: "PieChart",
    name: "Sector Diversification",
    description:
      "Track how your portfolio is distributed across different sectors to manage risk and identify concentration.",
    tips: [
      "Aim for diversification across 5-8 different sectors",
      "Avoid having more than 25-30% in any single sector",
      "Tech-heavy portfolios may be more volatile",
      "Use the diversification score as a guide for balance",
    ],
  },
  {
    "@type": "WebPageElement",
    id: "performance",
    icon: "Activity",
    name: "Performance Charts",
    description:
      "Visualize your portfolio growth over time with interactive charts showing value trends, sector allocation, and individual stock performance.",
    tips: [
      "Switch between 1M, 3M, 1Y, and ALL time periods",
      "Hover over charts to see exact values at any point",
      "Performance is calculated using time-weighted returns",
      "Charts update automatically as prices change",
    ],
  },
  {
    "@type": "WebPageElement",
    id: "recommendations",
    icon: "Target",
    name: "AI Recommendations",
    description:
      "Get personalized investment insights powered by Claude AI based on your portfolio composition, sector allocation, and diversification.",
    features: [
      "Sector rebalancing suggestions",
      "Diversification improvement tips",
      "Position sizing recommendations",
      "Risk management insights",
      "Market context and analysis",
    ],
  },
];

// --- Support page content ---

export const supportQuickHelp: QuickHelpItem[] = [
  {
    "@type": "WebPageElement",
    icon: "Book",
    name: "Documentation",
    description: "Browse our comprehensive guides and tutorials",
    href: "/help",
    gradientKey: "blue",
  },
  {
    "@type": "WebPageElement",
    icon: "HelpCircle",
    name: "FAQ",
    description: "Find answers to commonly asked questions",
    href: "/help",
    gradientKey: "purple",
  },
  {
    "@type": "WebPageElement",
    icon: "Zap",
    name: "Getting Started",
    description: "New to Bundu Family? Start here",
    href: "/help/getting-started",
    gradientKey: "green",
  },
];

export const contactMethods: ContactMethod[] = [
  {
    "@type": "WebPageElement",
    icon: "Mail",
    name: "Email Support",
    description: "hello@bundu.family",
    detail: "We typically respond within 24 hours",
  },
  {
    "@type": "WebPageElement",
    icon: "MessageCircle",
    name: "In-App Chat",
    description: "Available 9 AM - 5 PM CAT",
    detail: "Get real-time help from our team",
  },
];

// --- Admin page content ---

export const adminStats: AdminStat[] = [
  {
    "@type": "WebPageElement",
    name: "Total Users",
    value: "2",
    change: "+0%",
    icon: "Users",
    description: "Active organization members",
  },
  {
    "@type": "WebPageElement",
    name: "Portfolio Value",
    value: "$0",
    change: "+0%",
    icon: "TrendingUp",
    description: "Total portfolio holdings",
  },
  {
    "@type": "WebPageElement",
    name: "Active Devices",
    value: "0",
    change: "0%",
    icon: "Activity",
    description: "Signage devices paired",
  },
  {
    "@type": "WebPageElement",
    name: "API Requests",
    value: "0",
    change: "+0%",
    icon: "BarChart3",
    description: "Last 24 hours",
  },
];
