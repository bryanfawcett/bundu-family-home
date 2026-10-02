"use client";

import React from "react";
import { logger } from "@/lib/utils/logger";

interface ComponentErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  name?: string;
}

interface ComponentErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ComponentErrorBoundary extends React.Component<
  ComponentErrorBoundaryProps,
  ComponentErrorBoundaryState
> {
  constructor(props: ComponentErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ComponentErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    logger.error(`Component error in ${this.props.name || "unknown"}`, error, {
      componentStack: errorInfo.componentStack ?? undefined,
    });
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex items-center gap-3 rounded-lg bg-error-bg px-4 py-3 text-sm text-error-text">
          <span>
            {this.props.name
              ? `${this.props.name} failed to load`
              : "Something went wrong"}
          </span>
          <button
            onClick={this.handleRetry}
            className="rounded-md bg-destructive/10 px-2 py-1 text-xs font-medium hover:bg-destructive/20"
          >
            Retry
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
