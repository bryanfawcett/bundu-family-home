# Bundu Family App - Usage Guide

## Getting Started

### 1. Sign In / Sign Up

**Visit**: `http://localhost:3073` (dev) or `https://app.bundu.family` (production)

#### Option A: Google OAuth (Recommended)

```
1. Click "Continue with Google"
2. Select your Google account
3. Authorize Bundu Family
4. You'll be redirected to the dashboard
```

#### Option B: Magic Link Email

```
1. Enter your email address
2. Click "Send Magic Link"
3. Check your email inbox
4. Click the link in the email
5. You'll be signed in automatically
```

### 2. Portfolio Management

#### Add Your First Transaction

```typescript
// Navigate to: /dashboard
// Click: "Add Transaction" button

// Example Stock Purchase:
{
  type: "buy",
  symbol: "AAPL",
  quantity: 10,
  price: 150.00,
  date: "2026-01-15",
  currency: "USD"
}
```

#### View Holdings

```
Dashboard shows:
- Total portfolio value
- Individual stock holdings
- Gain/loss per position
- Sector allocation pie chart
- Performance over time
```

#### AI-Powered Recommendations

```
Click "Get AI Recommendations" to receive:
- Diversification analysis
- Sector concentration warnings
- Rebalancing suggestions
- Risk assessment
```

### 3. Digital Signage

#### Pair a TV Device

```
1. On your TV, visit: https://app.bundu.family/link
2. You'll see a 6-digit pairing code
3. On your phone/computer, go to: /settings → Devices
4. Enter the 6-digit code
5. Click "Pair Device"
```

#### Configure Signage Display

```javascript
// Navigate to: /signage

// Widgets Available:
- Clock (time and date)
- Weather (current conditions and forecast)
- Google Photos (slideshow from your albums)
- Calendar (upcoming events)
- Stock Ticker (your portfolio holdings)
- Exchange Rates
- News Feed
```

#### Signage URL for TV

```
Full-screen TV display: https://app.bundu.family/signage
```

### 4. Organization Management (B2B)

#### Create Organization

```
When first signing in:
1. You'll be prompted to create or join an organization
2. Enter organization name (e.g., "Smith Family")
3. Choose organization slug (e.g., "smith-family")
4. Click "Create Organization"
```

#### Invite Family Members

```
Navigate to: /settings → Members
1. Click "Invite Member"
2. Enter email address
3. Select role: Admin, Member, or Viewer
4. Click "Send Invitation"
```

#### Member Roles

```
Admin:    Full access, can manage members
Member:   Can add transactions, view all data
Viewer:   Read-only access to portfolio
```

## API Usage Examples

### Fetch Portfolio Holdings

```typescript
// GET /api/holdings
const response = await fetch('/api/holdings');
const holdings = await response.json();

console.log(holdings);
// [
//   {
//     symbol: "AAPL",
//     quantity: 10,
//     avgPrice: 150.00,
//     currentPrice: 165.00,
//     totalValue: 1650.00,
//     gainLoss: 150.00,
//     gainLossPercent: 10.00
//   }
// ]
```

### Add Transaction

```typescript
// POST /api/transactions
const response = await fetch('/api/transactions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    type: 'buy',
    symbol: 'MSFT',
    quantity: 5,
    price: 380.00,
    date: '2026-01-30',
    currency: 'USD'
  })
});

const transaction = await response.json();
```

### Get AI Recommendations

```typescript
// POST /api/ai/recommendations
const response = await fetch('/api/ai/recommendations', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    holdings: [
      { symbol: 'AAPL', quantity: 10, value: 1650 },
      { symbol: 'MSFT', quantity: 5, value: 1900 }
    ]
  })
});

const recommendations = await response.json();
console.log(recommendations.suggestions);
// [
//   "Consider diversifying into healthcare sector",
//   "Tech allocation at 78% - consider reducing exposure",
//   "Add bonds for stability"
// ]
```

### Fetch Weather for Signage

```typescript
// GET /api/signage/weather
const response = await fetch('/api/signage/weather');
const weather = await response.json();

console.log(weather.current);
// {
//   temp: 72,
//   condition: "Sunny",
//   icon: "01d",
//   humidity: 45,
//   windSpeed: 8
// }
```

## Authentication Examples

### Check Auth Status

```typescript
import { useAuth } from '@/lib/auth/use-auth';

function MyComponent() {
  const { member, isAuthenticated, isLoading, logout } = useAuth();

  if (isLoading) return <div>Loading...</div>;
  if (!isAuthenticated) return <div>Please sign in</div>;

  return (
    <div>
      <p>Welcome, {member.email_address}</p>
      <button onClick={logout}>Sign Out</button>
    </div>
  );
}
```

### Protected API Route

```typescript
// app/api/protected/route.ts
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET() {
  const cookieStore = cookies();
  const session = cookieStore.get('stytch_session');

  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return NextResponse.json({ data: 'Protected data' });
}
```

## Environment Variables Required

```bash
# Stytch B2B Authentication
NEXT_PUBLIC_STYTCH_PUBLIC_TOKEN=public-token-test-xxx
STYTCH_SECRET=secret-test-xxx
STYTCH_PROJECT_ID=project-test-xxx

# MongoDB Database
MONGODB_URI=mongodb://192.168.3.206:27017/bundu-portfolio

# Stock Price APIs
POLYGON_API_KEY=your-polygon-key  # Optional
# Falls back to Yahoo Finance if not provided

# Claude AI (for recommendations)
ANTHROPIC_API_KEY=sk-ant-xxx

# Google Services (for signage)
GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=xxx
```

## Common Workflows

### Daily Portfolio Check

```
1. Visit /dashboard
2. Review overnight price changes
3. Check AI recommendations
4. Review news feed for your holdings
```

### Weekly Review

```
1. Review performance charts
2. Check sector allocation
3. Compare against benchmarks
4. Add new transactions if any
```

### TV Signage Setup

```
1. Pair TV using /link
2. Navigate TV browser to /signage
3. Enable full-screen mode (F11)
4. Configure auto-start in TV settings
```

## Troubleshooting

### Authentication Issues

```
Problem: "Stytch B2B token error"
Solution: Ensure NEXT_PUBLIC_STYTCH_PUBLIC_TOKEN starts with "public-token-"

Problem: Can't sign in
Solution: Check email spam folder for magic link

Problem: OAuth redirect fails
Solution: Verify redirect URL matches Stytch dashboard config
```

### Styling Not Loading

```
Problem: Page shows no colors/gradients
Solution:
1. Clear .next cache: rm -rf .next
2. Restart dev server: pnpm dev
3. Hard refresh browser: Cmd+Shift+R
```

### Stock Prices Not Updating

```
Problem: Prices show as $0.00
Solution:
1. Check POLYGON_API_KEY is valid
2. Falls back to Yahoo Finance automatically
3. Check network connectivity
4. Run: pnpm price-fetcher to test manually
```

## Support

- Help Center: <https://app.bundu.family/help>
- Support: <https://app.bundu.family/support>
- Admin Dashboard: <https://app.bundu.family/admin>
- Jenkins (local): <http://192.168.3.206:8080>
