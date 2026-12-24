"use client";

import { Component, ReactNode } from "react";
import { ProblemScreen } from "@/components/ui/problem-screen";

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
    console.error("ErrorBoundary caught an error:", error, errorInfo);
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
