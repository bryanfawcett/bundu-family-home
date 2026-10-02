"use client";

import React from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { format } from "date-fns";

interface PriceData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

interface CandlestickChartViewProps {
  data: PriceData[];
  ticker: string;
}

// Custom Candlestick Shape Component
interface CandlestickProps {
  x: number;
  y: number;
  width: number;
  height: number;
  payload?: PriceData;
}

const Candlestick = (props: CandlestickProps) => {
  const { x, y, width, height, payload } = props;
  if (!payload) return null;

  const { open, close, high, low } = payload;
  const isBullish = close >= open;
  const color = isBullish ? "#22c55e" : "#ef4444";

  const bodyHeight = Math.abs(close - open);
  const bodyY = Math.min(close, open);

  // Scale factor for Y-axis (approximate)
  const yScale = height / (high - low || 1);

  const candleX = x + width / 2;
  const wickTop = y - (high - Math.max(open, close)) * yScale;
  const wickBottom = y + (Math.min(open, close) - low) * yScale + height;
  const bodyTop = y + (Math.max(open, close) - high) * yScale;
  const candleBodyHeight = bodyHeight * yScale;

  return (
    <g>
      {/* High-Low Wick */}
      <line
        x1={candleX}
        y1={wickTop}
        x2={candleX}
        y2={wickBottom}
        stroke={color}
        strokeWidth={1}
      />
      {/* Body */}
      <rect
        x={x + width * 0.2}
        y={bodyTop}
        width={width * 0.6}
        height={Math.max(candleBodyHeight, 1)}
        fill={isBullish ? color : "#1e293b"}
        stroke={color}
        strokeWidth={2}
      />
    </g>
  );
};

export function CandlestickChartView({
  data,
  ticker,
}: CandlestickChartViewProps) {
  const totalVolume = data.reduce((sum, d) => sum + d.volume, 0);
  const avgVolume = totalVolume / data.length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-white">
          Candlestick Chart - OHLC Data
        </h3>
        <div className="flex gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-green-500 border-2 border-green-500"></div>
            <span className="text-slate-400">Bullish</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-slate-900 border-2 border-red-500"></div>
            <span className="text-slate-400">Bearish</span>
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={400}>
        <ComposedChart
          data={data}
          margin={{ top: 20, right: 30, bottom: 80, left: 20 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
          <XAxis
            dataKey="date"
            stroke="#94a3b8"
            tickFormatter={(date) => format(new Date(date), "MMM dd")}
            angle={-45}
            textAnchor="end"
            height={80}
          />
          <YAxis
            stroke="#94a3b8"
            domain={["auto", "auto"]}
            tickFormatter={(value) => `$${value.toFixed(0)}`}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || !payload[0]) return null;
              const data = payload[0].payload;
              const change = data.close - data.open;
              const changePercent = (change / data.open) * 100;
              const isBullish = change >= 0;

              return (
                <div className="bg-slate-800 border border-white/20 rounded-lg p-3 shadow-xl">
                  <p className="text-xs text-slate-400 mb-2">
                    {format(new Date(data.date), "MMM dd, yyyy")}
                  </p>
                  <div className="space-y-1">
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Open:</span>
                      <span className="font-semibold text-white">
                        ${data.open.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">High:</span>
                      <span className="font-semibold text-green-400">
                        ${data.high.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Low:</span>
                      <span className="font-semibold text-red-400">
                        ${data.low.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 pt-1 border-t border-white/10">
                      <span className="text-slate-400">Close:</span>
                      <span className="font-bold text-white">
                        ${data.close.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Change:</span>
                      <span
                        className={`font-bold ${isBullish ? "text-green-400" : "text-red-400"}`}
                      >
                        {isBullish ? "+" : ""}${change.toFixed(2)} (
                        {isBullish ? "+" : ""}
                        {changePercent.toFixed(2)}%)
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-400">Volume:</span>
                      <span className="text-slate-300">
                        {(data.volume / 1000000).toFixed(2)}M
                      </span>
                    </div>
                  </div>
                </div>
              );
            }}
          />
          {/* Render custom candlesticks */}
          {data.map((entry, index) => {
            const x = (index / data.length) * 100; // Approximate x position percentage
            return (
              <Candlestick
                key={`candle-${index}`}
                x={x}
                y={0}
                width={100 / data.length}
                height={400}
                payload={entry}
              />
            );
          })}
        </ComposedChart>
      </ResponsiveContainer>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Total Volume</div>
          <div className="text-xl font-bold text-white">
            {(totalVolume / 1000000000).toFixed(2)}B
          </div>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Avg Volume</div>
          <div className="text-xl font-bold text-blue-400">
            {(avgVolume / 1000000).toFixed(2)}M
          </div>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Data Points</div>
          <div className="text-xl font-bold text-white">{data.length}</div>
        </div>
        <div className="bg-white/5 rounded-lg p-3">
          <div className="text-slate-400">Period</div>
          <div className="text-xl font-bold text-slate-300">
            {format(new Date(data[0].date), "MMM dd")} -{" "}
            {format(new Date(data[data.length - 1].date), "MMM dd")}
          </div>
        </div>
      </div>
    </div>
  );
}
