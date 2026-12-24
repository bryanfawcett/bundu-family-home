"use client";

import React from "react";
import { logger } from "@/lib/utils/logger";

interface ComponentErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  name?: string;
}

/** Nobody can press a button in a widget with a TV remote, so it retries. */
const RETRY_MS = 30_000;

interface ComponentErrorBoundaryState {
  hasError: boolean;
}

export class ComponentErrorBoundary extends React.Component<
  ComponentErrorBoundaryProps,
  ComponentErrorBoundaryState
> {
  private timer?: ReturnType<typeof setTimeout>;

  constructor(props: ComponentErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ComponentErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    logger.error(`Component error in ${this.props.name || "unknown"}`, error, {
      componentStack: errorInfo.componentStack ?? undefined,
    });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.setState({ hasError: false }), RETRY_MS);
  }

  componentWillUnmount(): void {
    clearTimeout(this.timer);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="rounded-lg bg-error-bg px-4 py-3 text-base text-error-text">
          {this.props.name
            ? `${this.props.name} failed to load`
            : "Something went wrong"}
        </div>
      );
    }

    return this.props.children;
  }
}
