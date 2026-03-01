'use client';

import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { formatDistanceToNow } from 'date-fns';
import { useSignageStore } from '@/lib/stores/signage-store';
import { ClockWidget } from './widgets/clock-widget';
import { WeatherWidget } from './widgets/weather-widget';
import { StockTickerWidget } from './widgets/stock-ticker-widget';
import { CalendarWidget } from './widgets/calendar-widget';
import { TasksWidget } from './widgets/tasks-widget';
import { NewsWidget } from './widgets/news-widget';
import { PortfolioSummaryWidget } from './widgets/portfolio-summary-widget';
import { ExchangeRatesWidget } from './widgets/exchange-rates-widget';
import { Check } from 'lucide-react';
import { ComponentErrorBoundary } from '@/components/ui/component-error-boundary';
import type { SignagePhoto } from '@/lib/types/signage';
import type { AuthStatus } from '@/lib/hooks/use-signage-data';

interface WidgetOverlayProps {
  currentPhoto: SignagePhoto | null;
  isAuthenticated: boolean;
  authStatus?: AuthStatus;
}

export function WidgetOverlay({ currentPhoto, isAuthenticated, authStatus }: WidgetOverlayProps) {
  const visibility = useSignageStore((s) => s.widgetVisibility);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col overflow-hidden p-8">
      {/* Three-column layout */}
      <div className="flex min-h-0 flex-1 gap-6">
        {/* Left column: Clock/Date + News */}
        <div className="flex w-full sm:w-96 md:w-[28%] shrink-0 flex-col gap-4 overflow-hidden">
          <div className="shrink-0">
            {visibility.clock && (
              <ComponentErrorBoundary name="Clock">
                <ClockWidget />
              </ComponentErrorBoundary>
            )}
          </div>
          {visibility.news && (
            <div className="min-h-0 flex-1 overflow-hidden">
              <ComponentErrorBoundary name="News">
                <NewsWidget />
              </ComponentErrorBoundary>
            </div>
          )}
        </div>

        {/* Center column: Calendar (main focus) */}
        <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
          {isAuthenticated && visibility.calendar && (
            <ComponentErrorBoundary name="Calendar">
              <CalendarWidget />
            </ComponentErrorBoundary>
          )}
        </div>

        {/* Right column: Weather + Tasks */}
        <div className="flex w-full sm:w-80 md:w-[24%] shrink-0 flex-col gap-4 overflow-hidden">
          {visibility.weather && (
            <div className="shrink-0">
              <ComponentErrorBoundary name="Weather">
                <WeatherWidget />
              </ComponentErrorBoundary>
            </div>
          )}
          {isAuthenticated && visibility.tasks && (
            <ComponentErrorBoundary name="Tasks">
              <TasksWidget />
            </ComponentErrorBoundary>
          )}
        </div>
      </div>

      {/* Bottom bar: portfolio info (left+center) | QR/identity (right) */}
      <div className="mt-4 flex shrink-0 items-stretch gap-6">
        {/* Portfolio/stocks/rates spanning left + center */}
        <div className="min-w-0 flex-1">
          {(visibility.portfolio || visibility.stocks || visibility.rates) && (
            <div className="flex h-full flex-wrap items-center gap-5 rounded-xl bg-black/50 px-6 py-4 backdrop-blur-md">
              {visibility.portfolio && (
                <ComponentErrorBoundary name="Portfolio">
                  <PortfolioSummaryWidget />
                </ComponentErrorBoundary>
              )}
              {(visibility.portfolio && visibility.stocks) && (
                <div className="h-6 w-px bg-white/20" />
              )}
              {visibility.stocks && (
                <ComponentErrorBoundary name="Stocks">
                  <StockTickerWidget />
                </ComponentErrorBoundary>
              )}
              {((visibility.portfolio || visibility.stocks) && visibility.rates) && (
                <div className="h-6 w-px bg-white/20" />
              )}
              {visibility.rates && (
                <ComponentErrorBoundary name="Rates">
                  <ExchangeRatesWidget />
                </ComponentErrorBoundary>
              )}
            </div>
          )}
        </div>

        {/* QR code / identity card (aligned with right column) */}
        <div className="w-full sm:w-80 md:w-[24%] shrink-0">
          <div className="flex justify-end">
            <div className="rounded-xl bg-black/50 px-5 py-3 backdrop-blur-md">
              {isAuthenticated ? (
                <div className="flex items-center gap-3">
                  {authStatus?.userPhoto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={authStatus.userPhoto}
                      alt=""
                      className="h-10 w-10 rounded-full"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/20">
                      <Check className="h-5 w-5 text-emerald-400" />
                    </div>
                  )}
                  <div className="flex-1">
                    {authStatus?.userName && (
                      <div className="text-sm font-semibold text-white/80">
                        {authStatus.userName}
                      </div>
                    )}
                    <div className="text-xs font-medium text-white/40">
                      {authStatus?.authenticatedAt
                        ? `Signed in ${formatDistanceToNow(new Date(authStatus.authenticatedAt), { addSuffix: true })}`
                        : 'Connected'}
                    </div>
                  </div>
                  {origin && (
                    <div className="rounded-lg bg-black p-2">
                      <QRCodeSVG
                        value={`${origin}/api/auth/google/logout`}
                        size={88}
                        bgColor="#000000"
                        fgColor="rgba(255,255,255,0.4)"
                        level="M"
                      />
                    </div>
                  )}
                </div>
              ) : origin ? (
                <div className="flex items-center gap-4">
                  <div className="rounded-lg bg-black p-2.5">
                    <QRCodeSVG
                      value={`${origin}/api/auth/google`}
                      size={110}
                      bgColor="#000000"
                      fgColor="#ffffff"
                      level="M"
                    />
                  </div>
                  <div className="pr-1">
                    <div className="text-sm font-semibold text-white/70">Scan to sign in</div>
                    <div className="text-xs font-medium text-white/30">Calendar &amp; Tasks</div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
