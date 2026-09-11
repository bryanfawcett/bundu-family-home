# Stytch B2B Authentication - Bundu Family

## Current Implementation ✅

### Provider Setup

```typescript
// lib/auth/stytch-provider.tsx
import { StytchB2BProvider } from '@stytch/nextjs/b2b';
import { createStytchB2BUIClient } from '@stytch/nextjs/b2b/ui';

export function StytchProvider({ children }: StytchProviderProps) {
  const stytchClient = useMemo(() => {
    return createStytchB2BUIClient(process.env.NEXT_PUBLIC_STYTCH_PUBLIC_TOKEN!);
  }, []);

  return (
    <StytchB2BProvider stytch={stytchClient}>
      {children}
    </StytchB2BProvider>
  );
}
```

### Auth Hook Usage

```typescript
// lib/auth/use-auth.ts
import { useStytchMember, useStytchB2BClient } from '@stytch/nextjs/b2b';

export function useAuth() {
  const { member, isInitialized } = useStytchMember();
  const stytch = useStytchB2BClient();

  // member has B2B-specific fields like:
  // - member_id
  // - organization_id
  // - email_address
  // - status
  // - roles
}
```

### Magic Link (Discovery Flow)

```typescript
// app/login/login-form.tsx
import { useStytchB2BClient } from '@stytch/nextjs/b2b';

const stytch = useStytchB2BClient();

// Send discovery magic link
await stytch.magicLinks.email.discovery.send({
  email_address: email,
  discovery_redirect_url: `${window.location.origin}/authenticate`,
});
```

### OAuth (Discovery Flow)

```typescript
// app/login/login-form.tsx
import { useStytchB2BClient } from '@stytch/nextjs/b2b';

const stytch = useStytchB2BClient();

// Start OAuth discovery
stytch.oauth.google.discovery.start({
  discovery_redirect_url: `${window.location.origin}/authenticate`,
});
```

### Authentication Callback

```typescript
// app/authenticate/authenticate-content.tsx
import { useStytchB2BClient } from '@stytch/nextjs/b2b';

const stytch = useStytchB2BClient();

// Authenticate discovery magic link
const discoveryResponse = await stytch.magicLinks.discovery.authenticate({
  discovery_magic_links_token: token,
});

// Exchange for session if organization found
if (discoveryResponse.discovered_organizations?.length > 0) {
  const org = discoveryResponse.discovered_organizations[0];
  await stytch.discovery.intermediateSessions.exchange({
    intermediate_session_token: discoveryResponse.intermediate_session_token,
    organization_id: org.organization.organization_id,
    session_duration_minutes: 60 * 24 * 7, // 7 days
  });
}
```

## ❌ Wrong Patterns (Consumer SDK)

### DON'T Use Consumer Provider

```typescript
// ❌ WRONG - This is for B2C
import { StytchProvider } from '@stytch/nextjs';
import { createStytchUIClient } from '@stytch/nextjs/ui';
```

### DON'T Use Consumer Hooks

```typescript
// ❌ WRONG - These are for B2C
import { useStytchUser, useStytch } from '@stytch/nextjs';

const { user } = useStytchUser(); // ❌ Use useStytchMember() instead
const stytch = useStytch(); // ❌ Use useStytchB2BClient() instead
```

### DON'T Use Consumer Auth Methods

```typescript
// ❌ WRONG - Consumer magic links
await stytch.magicLinks.email.loginOrCreate(email, {
  login_magic_link_url: url,
  signup_magic_link_url: url,
});

// ✅ CORRECT - B2B discovery flow
await stytch.magicLinks.email.discovery.send({
  email_address: email,
  discovery_redirect_url: url,
});
```

## Key Differences: B2C vs B2B

| Feature            | B2C (Consumer)           | B2B (Organizations)            |
| ------------------ | ------------------------ | ------------------------------ |
| **Provider**       | `StytchProvider`         | `StytchB2BProvider`            |
| **Client Factory** | `createStytchUIClient()` | `createStytchB2BUIClient()`    |
| **User Hook**      | `useStytchUser()`        | `useStytchMember()`            |
| **Client Hook**    | `useStytch()`            | `useStytchB2BClient()`         |
| **Auth Flow**      | Direct login/signup      | Discovery → Organization       |
| **User Model**     | `user_id`, `emails[]`    | `member_id`, `organization_id` |
| **Magic Links**    | `.loginOrCreate()`       | `.discovery.send()`            |
| **OAuth**          | `.start()`               | `.discovery.start()`           |

## B2B Organization Concepts

### Discovery Flow

```
1. User enters email
2. Stytch searches for organizations with this user
3. Returns list of discovered organizations
4. User selects organization (or creates new one)
5. Exchange intermediate session for full session
```

### Member Roles

```typescript
member.roles // ['admin', 'member', 'viewer']
```

### Organization Data

```typescript
member.organization_id // "org_12345"
member.organization.organization_name // "Smith Family"
member.organization.organization_slug // "smith-family"
```

## Testing

### Test Magic Link Flow

```bash
1. Visit http://localhost:3073/login
2. Enter email address
3. Click "Send Magic Link"
4. Check email inbox
5. Click link → redirects to /authenticate
6. Should see organization discovery
7. Select/create organization
8. Redirects to / (dashboard)
```

### Test OAuth Flow

```bash
1. Visit http://localhost:3073/login
2. Click "Continue with Google"
3. Select Google account
4. Should see organization discovery
5. Select/create organization
6. Redirects to / (dashboard)
```

## Environment Variables

```bash
# B2B Token (starts with "public-token-live-" or "public-token-test-")
NEXT_PUBLIC_STYTCH_PUBLIC_TOKEN=public-token-test-xxx

# B2B Secret (starts with "secret-live-" or "secret-test-")
STYTCH_SECRET=secret-test-xxx

# B2B Project ID
STYTCH_PROJECT_ID=project-test-xxx
```

## Stytch Dashboard Configuration

### Redirect URLs

```
Add these to your Stytch B2B dashboard:

Development:
- http://localhost:3073/authenticate

Production:
- https://app.bundu.family/authenticate
```

### Enabled Products

```
☑ Email Magic Links (Discovery)
☑ OAuth (Discovery)
  ☑ Google
```

## Common Errors

### "Consumer project, but token is for B2B"

**Cause**: Using Consumer SDK imports with B2B token
**Fix**: Use B2B imports (`@stytch/nextjs/b2b`)

### "SSR not supported"

**Cause**: Using `new StytchB2BUIClient()` instead of factory
**Fix**: Use `createStytchB2BUIClient()`

### "No organizations found"

**Cause**: Email not associated with any organization yet
**Solution**: First user should create organization, then invite others

### "Intermediate session expired"

**Cause**: Took too long between discovery and organization selection
**Solution**: Discovery tokens expire after 5 minutes - restart flow

## Resources

- [Stytch B2B Docs](https://stytch.com/docs/b2b)
- [Next.js B2B SDK](https://stytch.com/docs/b2b/sdks/javascript-sdk)
- [Discovery Flow Guide](https://stytch.com/docs/b2b/guides/discovery/overview)
