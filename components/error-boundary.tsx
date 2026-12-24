"use client";

import { Component, ReactNode } from "react";
import { ProblemScreen } from "@/components/ui/problem-screen";
import { logger } from "@/lib/utils/logger";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    logger.error("The app stopped", error, {
      componentStack: errorInfo.componentStack ?? undefined,
    });
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <ProblemScreen
          title="Something went wrong"
          detail="Your family home stopped working. Reloading usually helps."
          actions={[
            { label: "Reload", onSelect: () => window.location.reload() },
          ]}
        />
      );
    }

    return this.props.children;
  }
}
