# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| latest  | :white_check_mark: |

## Reporting a Vulnerability

If you discover a security vulnerability within Bundu Family, please report it responsibly.

**Do not open a public GitHub issue for security vulnerabilities.**

Instead, please email us at **<security@nyuchi.com>** with:

1. A description of the vulnerability
2. Steps to reproduce the issue
3. Any potential impact assessment
4. Suggested fix (if you have one)

We will acknowledge your report within **48 hours** and aim to provide a fix within **7 days** for critical issues.

## Security Practices

### Authentication

- There is no sign-in in this legacy codebase. Sign-in moves to Mukoko
  (WorkOS) in the rebuild ([#24](https://github.com/mukoko-dev/mukoko-home/issues/24)).

### Data Protection

- MongoDB connections use TLS in production
- Environment variables for all secrets (never committed to source)
- API route input validation on all user-facing endpoints

### Application Security

- Security headers, the Content Security Policy (CSP) included, in
  `lib/security-headers.ts`. A new outside address must be added there first
- CORS restricted to allowed origins
- API routes sanitize error messages in production (no stack traces)
- Structured error logging via `lib/utils/logger.ts`
- Per-component error boundaries prevent cascading failures

### Dependencies

- Regular dependency updates via Dependabot
- pnpm lockfile integrity verification on CI

## Scope

The following are **in scope** for security reports:

- Authentication bypass or session hijacking
- Cross-site scripting (XSS)
- SQL/NoSQL injection
- Server-side request forgery (SSRF)
- Sensitive data exposure
- Insecure direct object references

The following are **out of scope**:

- Issues in third-party dependencies (report to the upstream project)
- Denial of service attacks
- Social engineering
- Issues requiring physical access to a user's device

## Recognition

We appreciate responsible disclosure and will credit security researchers who report valid vulnerabilities (with your permission) in our release notes.
