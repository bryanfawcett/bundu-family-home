import Link from "next/link";

interface BeingRebuiltProps {
  title: string;
}

/**
 * Shown where a page needed a signed-in user. Sign-in moves to Mukoko
 * (WorkOS) in the rebuild: https://github.com/mukoko-dev/mukoko-home/issues/24
 */
export function BeingRebuilt({ title }: BeingRebuiltProps) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="text-center max-w-md">
        <h1 className="text-2xl font-bold text-foreground">{title}</h1>
        <p className="text-muted-foreground mt-2">
          This part of Mukoko Home is being rebuilt. Signing in moves to your
          Mukoko account, and it will be back here once the rebuild ships.
        </p>
        <div className="mt-8 flex gap-4 justify-center">
          <Link
            href="/"
            className="inline-flex h-12 items-center justify-center rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Go Home
          </Link>
          <Link
            href="/signage"
            className="inline-flex h-12 items-center justify-center rounded-lg border border-border bg-background px-6 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            Signage
          </Link>
        </div>
      </div>
    </div>
  );
}
