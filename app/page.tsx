'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Area, AreaChart
} from 'recharts';
import {
  TrendingUp, TrendingDown, DollarSign, Activity, Menu, X, RefreshCw,
  Brain, Zap, Plus, Download, Upload, AlertCircle, Target, PieChart as PieIcon,
  BarChart3, Clock, Bell, Star, TrendingUpDown
} from 'lucide-react';
import { format, subDays, subMonths } from 'date-fns';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { StockDetailView } from '@/components/portfolio/stock-detail-view';
import { GrowthRecommendations } from '@/components/portfolio/growth-recommendations';
import { usePortfolioStore } from '@/lib/stores/portfolio-store';
import {
  calculateHoldings,
  calculatePortfolioMetrics,
  calculateSectorAllocation,
  calculateDiversificationScore
} from '@/lib/utils/portfolio-calculator';
import { getMultipleQuotes } from '@/lib/api/stocks';
import { Holding } from '@/lib/stores/portfolio-store';

export default function AIPortfolioManager() {
  const [selectedView, setSelectedView] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [timeRange, setTimeRange] = useState<'1D' | '1W' | '1M' | '3M' | '1Y' | 'ALL'>('1M');
  const [selectedStock, setSelectedStock] = useState<Holding | null>(null);

  const { transactions, importTransactions, lastUpdate, setLastUpdate } = usePortfolioStore();

  // Import legacy transactions on first load
  useEffect(() => {
    if (transactions.length === 0) {
      const legacyTransactions = [{"date":"2023-12-27","ticker":"BOTZ","type":"BUY","quantity":0.13962395,"price":28.72,"amount":5},{"date":"2024-01-09","ticker":"SPY","type":"BUY","quantity":0.10386115,"price":471.88,"amount":50},{"date":"2024-03-28","ticker":"SPY","type":"BUY","quantity":0.09366996,"price":523.22,"amount":50},{"date":"2024-03-28","ticker":"GLD","type":"BUY","quantity":0.23962254,"price":204.53,"amount":50},{"date":"2024-03-28","ticker":"VOO","type":"BUY","quantity":0.20589764,"price":480.87,"amount":100},{"date":"2024-04-01","ticker":"IHAK","type":"BUY","quantity":1.04365417,"price":46.96,"amount":50},{"date":"2024-04-01","ticker":"ARKQ","type":"BUY","quantity":1.07702135,"price":54.79,"amount":60},{"date":"2024-04-01","ticker":"AMZN","type":"BUY","quantity":0.54744,"price":180.86,"amount":100},{"date":"2024-04-01","ticker":"SMCI","type":"BUY","quantity":0.0980297,"price":1010,"amount":100},{"date":"2024-04-01","ticker":"XT","type":"BUY","quantity":0.98563554,"price":59.87,"amount":60},{"date":"2024-04-01","ticker":"ICLN","type":"BUY","quantity":3.49821556,"price":14.01,"amount":50},{"date":"2024-04-01","ticker":"ESGD","type":"BUY","quantity":0.4886022,"price":79.84,"amount":40},{"date":"2024-04-01","ticker":"DRIV","type":"BUY","quantity":3.19490497,"price":24.73,"amount":80},{"date":"2024-05-01","ticker":"SPY","type":"DIV","quantity":0,"price":0,"amount":0.11},{"date":"2024-06-03","ticker":"SMCI","type":"SELL","quantity":0.0980297,"price":763.95,"amount":73.88},{"date":"2024-06-03","ticker":"SPY","type":"BUY","quantity":0.13133254,"price":525.46,"amount":70},{"date":"2024-06-03","ticker":"SPY","type":"BUY","quantity":0.18830711,"price":525.79,"amount":100},{"date":"2024-06-03","ticker":"AAXJ","type":"BUY","quantity":1.40002828,"price":70.72,"amount":100},{"date":"2024-06-03","ticker":"KO","type":"BUY","quantity":1.41871214,"price":62.74,"amount":90},{"date":"2024-06-03","ticker":"CAT","type":"BUY","quantity":0.30222832,"price":327.6,"amount":100},{"date":"2024-06-04","ticker":"GFL","type":"BUY","quantity":1.33251767,"price":36.78,"amount":50},{"date":"2024-06-04","ticker":"NVDA","type":"BUY","quantity":0.13015906,"price":1144.83,"amount":150},{"date":"2024-06-05","ticker":"CRM","type":"BUY","quantity":0.42339106,"price":233.85,"amount":100},{"date":"2024-06-05","ticker":"SAP","type":"BUY","quantity":0.52991864,"price":186.84,"amount":100},{"date":"2024-06-10","ticker":"NVDA","type":"SPLIT","quantity":1.17143154,"price":0,"amount":0},{"date":"2024-06-10","ticker":"ARKQ","type":"SELL","quantity":1.07702135,"price":53.73,"amount":56.86},{"date":"2024-06-10","ticker":"SHOP","type":"BUY","quantity":1.61411803,"price":61.34,"amount":100},{"date":"2024-06-10","ticker":"KO","type":"BUY","quantity":0.87791111,"price":63.64,"amount":56.86},{"date":"2024-06-17","ticker":"AAXJ","type":"SELL","quantity":1.40002828,"price":71.84,"amount":99.57},{"date":"2024-06-18","ticker":"ICLN","type":"DIV","quantity":0,"price":0,"amount":0.23},{"date":"2024-06-18","ticker":"ESGD","type":"DIV","quantity":0,"price":0,"amount":0.5},{"date":"2024-06-18","ticker":"AAXJ","type":"DIV","quantity":0,"price":0,"amount":0.26},{"date":"2024-06-18","ticker":"XT","type":"DIV","quantity":0,"price":0,"amount":0.11},{"date":"2024-06-18","ticker":"V","type":"BUY","quantity":0.36336159,"price":271.3,"amount":99.57},{"date":"2024-06-20","ticker":"MCK","type":"BUY","quantity":0.08309978,"price":603.01,"amount":51.1},{"date":"2024-06-20","ticker":"ARM","type":"BUY","quantity":1.14848799,"price":173.28,"amount":200},{"date":"2024-06-27","ticker":"SPY","type":"BUY","quantity":0.36489484,"price":545.39,"amount":200},{"date":"2024-06-27","ticker":"MCK","type":"BUY","quantity":0.24852396,"price":599.58,"amount":150},{"date":"2024-06-27","ticker":"CRM","type":"BUY","quantity":0.60820408,"price":245,"amount":150},{"date":"2024-06-27","ticker":"SHOP","type":"BUY","quantity":3.04715969,"price":65.31,"amount":200},{"date":"2024-06-27","ticker":"NVDA","type":"BUY","quantity":1.60491935,"price":124,"amount":200},{"date":"2024-07-01","ticker":"NVDA","type":"DIV","quantity":0,"price":0,"amount":0.01},{"date":"2024-07-02","ticker":"KO","type":"DIV","quantity":0,"price":0,"amount":0.78},{"date":"2024-07-03","ticker":"VOO","type":"DIV","quantity":0,"price":0,"amount":0.25},{"date":"2024-07-08","ticker":"DRIV","type":"DIV","quantity":0,"price":0,"amount":0.41},{"date":"2024-07-08","ticker":"BLK","type":"BUY","quantity":0.31496331,"price":790.6,"amount":250},{"date":"2024-07-08","ticker":"BLK","type":"BUY","quantity":1.26866936,"price":790.6,"amount":1004},{"date":"2024-07-08","ticker":"SPY","type":"BUY","quantity":1.7985921,"price":555.44,"amount":1000},{"date":"2024-07-26","ticker":"CRM","type":"DIV","quantity":0,"price":0,"amount":0.29},{"date":"2024-07-31","ticker":"VOO","type":"BUY","quantity":0.5926036,"price":504.57,"amount":300},{"date":"2024-07-31","ticker":"BLK","type":"BUY","quantity":0.34160078,"price":875.32,"amount":300},{"date":"2024-07-31","ticker":"LUMN","type":"BUY","quantity":75.66920152,"price":2.63,"amount":200},{"date":"2024-07-31","ticker":"TSM","type":"BUY","quantity":0.29900555,"price":163.91,"amount":50},{"date":"2024-07-31","ticker":"LUMN","type":"SELL","quantity":75.66920152,"price":2.39,"amount":179.91},{"date":"2024-08-01","ticker":"SPY","type":"DIV","quantity":0,"price":0,"amount":0.63},{"date":"2024-08-02","ticker":"GFL","type":"DIV","quantity":0,"price":0,"amount":0.01},{"date":"2024-08-02","ticker":"CAT","type":"BUY","quantity":0.55463981,"price":322.75,"amount":180},{"date":"2024-08-05","ticker":"BOTZ","type":"SELL","quantity":0.13962395,"price":27.43,"amount":2.82},{"date":"2024-08-05","ticker":"CRM","type":"SELL","quantity":1.03159514,"price":240.69,"amount":247.28},{"date":"2024-08-05","ticker":"SAP","type":"SELL","quantity":0.52991864,"price":199.2,"amount":104.55},{"date":"2024-08-05","ticker":"GFL","type":"SELL","quantity":1.33251767,"price":38.7,"amount":50.56},{"date":"2024-08-05","ticker":"MCK","type":"SELL","quantity":0.33162374,"price":607.71,"amount":200.52},{"date":"2024-08-05","ticker":"VTV","type":"BUY","quantity":3.78027837,"price":160.31,"amount":607},{"date":"2024-08-07","ticker":"SHOP","type":"SELL","quantity":4.66127772,"price":66.16,"amount":307.39},{"date":"2024-08-07","ticker":"VOO","type":"BUY","quantity":0.63111918,"price":484.87,"amount":307},{"date":"2024-08-12","ticker":"TSM","type":"SELL","quantity":0.29900555,"price":165.98,"amount":48.62},{"date":"2024-08-13","ticker":"ICLN","type":"SELL","quantity":3.49821556,"price":14.01,"amount":48},{"date":"2024-08-13","ticker":"NVDA","type":"BUY","quantity":0.84028538,"price":114.26,"amount":97},{"date":"2024-08-13","ticker":"ESGD","type":"SELL","quantity":0.4886022,"price":78.43,"amount":37.31},{"date":"2024-08-13","ticker":"VOO","type":"BUY","quantity":0.07279176,"price":494.7,"amount":37},{"date":"2024-08-14","ticker":"IHAK","type":"SELL","quantity":1.04365417,"price":46.91,"amount":47.95},{"date":"2024-08-14","ticker":"VOO","type":"BUY","quantity":0.09449458,"price":497.49,"amount":48},{"date":"2024-08-20","ticker":"BLK","type":"SELL","quantity":0.13,"price":869.46,"amount":112.02},{"date":"2024-08-21","ticker":"CAT","type":"DIV","quantity":0,"price":0,"amount":0.29},{"date":"2024-08-21","ticker":"VOO","type":"BUY","quantity":0.21578804,"price":514.44,"amount":112},{"date":"2024-08-22","ticker":"XT","type":"SELL","quantity":0.98563554,"price":59.41,"amount":57.55},{"date":"2024-08-22","ticker":"DRIV","type":"SELL","quantity":3.19490497,"price":22.3,"amount":70.23},{"date":"2024-08-22","ticker":"NVDA","type":"BUY","quantity":1.00531349,"price":126.34,"amount":128},{"date":"2024-08-22","ticker":"ARM","type":"BUY","quantity":0.61012148,"price":129.5,"amount":80},{"date":"2024-08-22","ticker":"NET","type":"BUY","quantity":1.8325528,"price":81.31,"amount":150},{"date":"2024-08-22","ticker":"VOO","type":"BUY","quantity":0.09548975,"price":513.25,"amount":50},{"date":"2024-08-30","ticker":"VOO","type":"BUY","quantity":0.5801851,"price":515.37,"amount":300},{"date":"2024-09-04","ticker":"V","type":"DIV","quantity":0,"price":0,"amount":0.13},{"date":"2024-09-23","ticker":"AMZN","type":"SELL","quantity":0.35,"price":191.31,"amount":65.95},{"date":"2024-09-24","ticker":"BLK","type":"DIV","quantity":0,"price":0,"amount":9.15},{"date":"2024-10-01","ticker":"VTV","type":"DIV","quantity":0,"price":0,"amount":2.41},{"date":"2024-10-02","ticker":"VOO","type":"DIV","quantity":0,"price":0,"amount":2.85},{"date":"2024-10-02","ticker":"KO","type":"DIV","quantity":0,"price":0,"amount":0.78},{"date":"2024-10-02","ticker":"VOO","type":"BUY","quantity":0.48098185,"price":521.87,"amount":252},{"date":"2024-10-04","ticker":"NVDA","type":"DIV","quantity":0,"price":0,"amount":0.03},{"date":"2024-10-21","ticker":"BLK","type":"SELL","quantity":0.1,"price":1005,"amount":99.49},{"date":"2024-10-28","ticker":"VTV","type":"BUY","quantity":0.56892489,"price":174.03,"amount":100},{"date":"2024-10-28","ticker":"VOO","type":"BUY","quantity":0.18491334,"price":535.44,"amount":100},{"date":"2024-10-28","ticker":"BLK","type":"BUY","quantity":0.01223014,"price":982,"amount":13},{"date":"2024-11-01","ticker":"SPY","type":"DIV","quantity":0,"price":0,"amount":3.27},{"date":"2024-11-05","ticker":"VOO","type":"BUY","quantity":0.00573606,"price":524.75,"amount":4},{"date":"2024-11-05","ticker":"BLK","type":"BUY","quantity":0.02420362,"price":992,"amount":25},{"date":"2024-11-06","ticker":"LMT","type":"BUY","quantity":0.08751785,"price":560,"amount":50},{"date":"2024-11-21","ticker":"CAT","type":"DIV","quantity":0,"price":0,"amount":0.84},{"date":"2024-11-22","ticker":"BLK","type":"SELL","quantity":0.2,"price":1033,"amount":205.59},{"date":"2024-11-25","ticker":"CAT","type":"BUY","quantity":0.497525,"price":400,"amount":200},{"date":"2024-11-25","ticker":"BLK","type":"SELL","quantity":0.15316672,"price":1048.86,"amount":159.64},{"date":"2024-11-25","ticker":"BLK","type":"BUY","quantity":0.00524388,"price":1048.84,"amount":6.49},{"date":"2024-11-27","ticker":"VOO","type":"BUY","quantity":0.36045353,"price":552.11,"amount":200},{"date":"2024-11-27","ticker":"KO","type":"BUY","quantity":0.13332305,"price":64.88,"amount":9.64},{"date":"2024-11-27","ticker":"BLK","type":"BUY","quantity":0.14473313,"price":1029.55,"amount":150},{"date":"2024-11-27","ticker":"BLK","type":"BUY","quantity":0.19329804,"price":1029.55,"amount":200},{"date":"2024-12-03","ticker":"V","type":"DIV","quantity":0,"price":0,"amount":0.15},{"date":"2024-12-17","ticker":"KO","type":"DIV","quantity":0,"price":0,"amount":0.82},{"date":"2024-12-19","ticker":"GLD","type":"BUY","quantity":0.41310969,"price":239.67,"amount":100},{"date":"2024-12-19","ticker":"VOO","type":"BUY","quantity":0.36596175,"price":543.8,"amount":200},{"date":"2024-12-19","ticker":"CAT","type":"BUY","quantity":0.54014222,"price":368.44,"amount":200},{"date":"2024-12-19","ticker":"BLK","type":"BUY","quantity":0.0955363,"price":1036.36,"amount":100},{"date":"2024-12-19","ticker":"SPY","type":"BUY","quantity":0.33648952,"price":591.43,"amount":200},{"date":"2024-12-19","ticker":"VTV","type":"BUY","quantity":1.17174988,"price":169.84,"amount":200},{"date":"2024-12-24","ticker":"BLK","type":"DIV","quantity":0,"price":0,"amount":6.15},{"date":"2024-12-27","ticker":"VOO","type":"DIV","quantity":0,"price":0,"amount":4.73},{"date":"2024-12-27","ticker":"VTV","type":"DIV","quantity":0,"price":0,"amount":3.79},{"date":"2024-12-30","ticker":"NVDA","type":"DIV","quantity":0,"price":0,"amount":0.03},{"date":"2024-12-30","ticker":"LMT","type":"DIV","quantity":0,"price":0,"amount":0.2},{"date":"2025-01-13","ticker":"BOTZ","type":"BUY","quantity":0.28795142,"price":31.29,"amount":10},{"date":"2025-01-13","ticker":"VT","type":"BUY","quantity":0.04228036,"price":115.42,"amount":5.87},{"date":"2025-01-13","ticker":"BNDX","type":"BUY","quantity":2.04018133,"price":48.53,"amount":100},{"date":"2025-01-13","ticker":"BNDX","type":"BUY","quantity":2.04060181,"price":48.52,"amount":100},{"date":"2025-01-28","ticker":"VT","type":"BUY","quantity":0.8200265,"price":120.74,"amount":100},{"date":"2025-01-28","ticker":"IXG","type":"BUY","quantity":0.97144819,"price":101.92,"amount":100},{"date":"2025-01-30","ticker":"VWO","type":"BUY","quantity":1.76914464,"price":44.66,"amount":80},{"date":"2025-01-30","ticker":"BLK","type":"BUY","quantity":0.13965323,"price":1067,"amount":150},{"date":"2025-01-30","ticker":"VOO","type":"BUY","quantity":0.44942842,"price":554.06,"amount":250},{"date":"2025-02-03","ticker":"SPY","type":"DIV","quantity":0,"price":0,"amount":4.15},{"date":"2025-02-06","ticker":"BNDX","type":"DIV","quantity":0,"price":0,"amount":0.29},{"date":"2025-02-21","ticker":"CAT","type":"DIV","quantity":0,"price":0,"amount":1.87},{"date":"2025-02-27","ticker":"IXG","type":"BUY","quantity":1.90750503,"price":104.33,"amount":200},{"date":"2025-02-28","ticker":"BLK","type":"BUY","quantity":0.21099896,"price":943.18,"amount":200},{"date":"2025-02-28","ticker":"VOO","type":"BUY","quantity":0.27674392,"price":538.44,"amount":150},{"date":"2025-03-03","ticker":"NET","type":"BUY","quantity":0.0548818,"price":145.95,"amount":9},{"date":"2025-03-04","ticker":"V","type":"DIV","quantity":0,"price":0,"amount":0.15},{"date":"2025-03-06","ticker":"BNDX","type":"DIV","quantity":0,"price":0,"amount":0.27},{"date":"2025-03-17","ticker":"SPY","type":"SELL","quantity":2,"price":562.72,"amount":1124.41},{"date":"2025-03-17","ticker":"QQQ","type":"BUY","quantity":2.28086323,"price":481.84,"amount":1100},{"date":"2025-03-20","ticker":"IXG","type":"BUY","quantity":1.92163966,"price":103.56,"amount":200},{"date":"2025-03-25","ticker":"BLK","type":"DIV","quantity":0,"price":0,"amount":7.9},{"date":"2025-03-26","ticker":"VT","type":"DIV","quantity":0,"price":0,"amount":0.23},{"date":"2025-03-26","ticker":"VWO","type":"DIV","quantity":0,"price":0,"amount":0.06},{"date":"2025-04-01","ticker":"LMT","type":"DIV","quantity":0,"price":0,"amount":0.2},{"date":"2025-04-01","ticker":"VTV","type":"DIV","quantity":0,"price":0,"amount":3.91},{"date":"2025-04-01","ticker":"VOO","type":"DIV","quantity":0,"price":0,"amount":5.85},{"date":"2025-04-02","ticker":"BLK","type":"BUY","quantity":0.0182114,"price":934.03,"amount":18},{"date":"2025-04-02","ticker":"KO","type":"DIV","quantity":0,"price":0,"amount":0.86},{"date":"2025-04-03","ticker":"AMZN","type":"SELL","quantity":0.19744,"price":182.99,"amount":35.12},{"date":"2025-04-04","ticker":"NVDA","type":"DIV","quantity":0,"price":0,"amount":0.03},{"date":"2025-04-04","ticker":"BNDX","type":"DIV","quantity":0,"price":0,"amount":0.3},{"date":"2025-04-04","ticker":"QQQ","type":"BUY","quantity":0.07990961,"price":438.12,"amount":36},{"date":"2025-04-14","ticker":"VOO","type":"BUY","quantity":0.02214534,"price":497.17,"amount":12},{"date":"2025-05-01","ticker":"QQQ","type":"DIV","quantity":0,"price":0,"amount":1.14},{"date":"2025-05-01","ticker":"SPY","type":"DIV","quantity":0,"price":0,"amount":1.2},{"date":"2025-05-06","ticker":"BNDX","type":"DIV","quantity":0,"price":0,"amount":0.29},{"date":"2025-05-21","ticker":"CAT","type":"DIV","quantity":0,"price":0,"amount":1.87},{"date":"2025-06-03","ticker":"V","type":"DIV","quantity":0,"price":0,"amount":0.15},{"date":"2025-06-04","ticker":"CAT","type":"BUY","quantity":0.85141945,"price":351.19,"amount":300},{"date":"2025-06-05","ticker":"BNDX","type":"DIV","quantity":0,"price":0,"amount":0.3},{"date":"2025-06-23","ticker":"IXG","type":"DIV","quantity":0,"price":0,"amount":4.7},{"date":"2025-06-24","ticker":"BLK","type":"DIV","quantity":0,"price":0,"amount":7.97},{"date":"2025-06-25","ticker":"VT","type":"DIV","quantity":0,"price":0,"amount":0.36},{"date":"2025-06-25","ticker":"VWO","type":"DIV","quantity":0,"price":0,"amount":0.17},{"date":"2025-06-30","ticker":"LMT","type":"DIV","quantity":0,"price":0,"amount":0.2},{"date":"2025-06-30","ticker":"VOO","type":"BUY","quantity":0.35144943,"price":566.26,"amount":200},{"date":"2025-07-02","ticker":"KO","type":"DIV","quantity":0,"price":0,"amount":0.86},{"date":"2025-07-03","ticker":"VTV","type":"DIV","quantity":0,"price":0,"amount":3.72},{"date":"2025-07-03","ticker":"VOO","type":"DIV","quantity":0,"price":0,"amount":5.66},{"date":"2025-07-07","ticker":"NVDA","type":"DIV","quantity":0,"price":0,"amount":0.03},{"date":"2025-07-07","ticker":"BNDX","type":"DIV","quantity":0,"price":0,"amount":0.29},{"date":"2025-07-08","ticker":"BOTZ","type":"DIV","quantity":0,"price":0,"amount":0.01},{"date":"2025-07-14","ticker":"LMT","type":"SELL","quantity":0.08751785,"price":469.96,"amount":40.13},{"date":"2025-07-16","ticker":"ARM","type":"SELL","quantity":1.75860947,"price":151.5,"amount":265.43},{"date":"2025-07-23","ticker":"VWO","type":"SELL","quantity":1.76914464,"price":51.05,"amount":89.31},{"date":"2025-07-31","ticker":"QQQ","type":"DIV","quantity":0,"price":0,"amount":0.97},{"date":"2025-07-31","ticker":"SPY","type":"DIV","quantity":0,"price":0,"amount":1.25},{"date":"2025-08-05","ticker":"BNDX","type":"DIV","quantity":0,"price":0,"amount":0.3},{"date":"2025-08-07","ticker":"BLK","type":"SELL","quantity":0.44075403,"price":1114,"amount":490},{"date":"2025-08-08","ticker":"NET","type":"BUY","quantity":2.33819269,"price":210.59,"amount":493.39},{"date":"2025-08-20","ticker":"CAT","type":"DIV","quantity":0,"price":0,"amount":2.9},{"date":"2025-08-29","ticker":"VOO","type":"BUY","quantity":0.1696877,"price":595.27,"amount":102},{"date":"2025-09-02","ticker":"V","type":"DIV","quantity":0,"price":0,"amount":0.15},{"date":"2025-09-02","ticker":"VOO","type":"BUY","quantity":0.3395148,"price":586.16,"amount":200},{"date":"2025-09-02","ticker":"CAT","type":"BUY","quantity":0.480805,"price":413.91,"amount":200},{"date":"2025-09-02","ticker":"NET","type":"BUY","quantity":0.49112103,"price":201.6,"amount":100},{"date":"2025-09-04","ticker":"BNDX","type":"DIV","quantity":0,"price":0,"amount":0.31},{"date":"2025-09-23","ticker":"VT","type":"DIV","quantity":0,"price":0,"amount":0.29},{"date":"2025-09-23","ticker":"BLK","type":"DIV","quantity":0,"price":0,"amount":6.36},{"date":"2025-09-29","ticker":"VOO","type":"BUY","quantity":0.32579192,"price":610.85,"amount":200},{"date":"2025-09-29","ticker":"QQQ","type":"BUY","quantity":0.33215942,"price":599.14,"amount":200},{"date":"2025-09-29","ticker":"VTV","type":"BUY","quantity":0.53182575,"price":186.17,"amount":100},{"date":"2025-09-29","ticker":"VT","type":"BUY","quantity":1.08418218,"price":137.44,"amount":150},{"date":"2025-10-01","ticker":"VTV","type":"DIV","quantity":0,"price":0,"amount":3.64},{"date":"2025-10-01","ticker":"VOO","type":"DIV","quantity":0,"price":0,"amount":6.69},{"date":"2025-10-01","ticker":"KO","type":"DIV","quantity":0,"price":0,"amount":0.86},{"date":"2025-10-02","ticker":"NVDA","type":"DIV","quantity":0,"price":0,"amount":0.03},{"date":"2025-10-03","ticker":"BNDX","type":"DIV","quantity":0,"price":0,"amount":0.29},{"date":"2025-10-14","ticker":"GLD","type":"SELL","quantity":0.65273223,"price":378.3,"amount":245.93},{"date":"2025-10-31","ticker":"QQQ","type":"DIV","quantity":0,"price":0,"amount":1.14},{"date":"2025-10-31","ticker":"SPY","type":"DIV","quantity":0,"price":0,"amount":1.3},{"date":"2025-11-05","ticker":"BNDX","type":"DIV","quantity":0,"price":0,"amount":0.31},{"date":"2025-11-19","ticker":"NET","type":"BUY","quantity":0.50417557,"price":196.38,"amount":100},{"date":"2025-11-20","ticker":"CAT","type":"DIV","quantity":0,"price":0,"amount":3.41},{"date":"2025-11-24","ticker":"BNDX","type":"SELL","quantity":4.08078314,"price":49.52,"amount":201.08},{"date":"2025-12-01","ticker":"V","type":"DIV","quantity":0,"price":0,"amount":0.17},{"date":"2025-12-01","ticker":"QQQ","type":"BUY","quantity":0.65021347,"price":613.66,"amount":400},{"date":"2025-12-01","ticker":"VUG","type":"BUY","quantity":0.20751926,"price":486.75,"amount":102},{"date":"2025-12-01","ticker":"VOO","type":"BUY","quantity":0.95953673,"price":624.27,"amount":600},{"date":"2025-12-01","ticker":"NET","type":"BUY","quantity":1.05747533,"price":197.65,"amount":210},{"date":"2025-12-01","ticker":"NET","type":"BUY","quantity":1.00759455,"price":197.51,"amount":200},{"date":"2025-12-15","ticker":"VT","type":"SELL","quantity":1.94648904,"price":142.12,"amount":275.64},{"date":"2025-12-15","ticker":"KO","type":"DIV","quantity":0,"price":0,"amount":0.86},{"date":"2025-12-17","ticker":"VOO","type":"BUY","quantity":0.4426531,"price":625.23,"amount":277.75},{"date":"2025-12-18","ticker":"VOO","type":"BUY","quantity":0.80086343,"price":623.09,"amount":500},{"date":"2025-12-19","ticker":"IXG","type":"DIV","quantity":0,"price":0,"amount":3.59},{"date":"2025-12-23","ticker":"BLK","type":"DIV","quantity":0,"price":0,"amount":6.36},{"date":"2025-12-24","ticker":"VOO","type":"DIV","quantity":0,"price":0,"amount":9.95},{"date":"2025-12-24","ticker":"VTV","type":"DIV","quantity":0,"price":0,"amount":4.17},{"date":"2025-12-24","ticker":"VUG","type":"DIV","quantity":0,"price":0,"amount":0.07},{"date":"2025-12-26","ticker":"NVDA","type":"DIV","quantity":0,"price":0,"amount":0.03},{"date":"2025-12-26","ticker":"VWO","type":"BUY","quantity":0.42737741,"price":53.84,"amount":24},{"date":"2025-12-31","ticker":"QQQ","type":"DIV","quantity":0,"price":0,"amount":1.85},{"date":"2026-01-07","ticker":"BOTZ","type":"DIV","quantity":0,"price":0,"amount":0.03}].map((txn, idx) => ({
        ...txn,
        id: `legacy_${idx}`,
        type: txn.type as 'BUY' | 'SELL' | 'DIV' | 'SPLIT'
      }));

      importTransactions(legacyTransactions);
    }
  }, [transactions, importTransactions]);

  // Get unique tickers
  const tickers = useMemo(() => {
    return Array.from(new Set(transactions.map(t => t.ticker)));
  }, [transactions]);

  // Fetch stock prices
  const { data: stockPrices = {}, refetch: refetchPrices, isLoading: pricesLoading } = useQuery({
    queryKey: ['stock-prices', tickers],
    queryFn: async () => {
      const prices = await getMultipleQuotes(tickers);
      const priceMap: Record<string, number> = {};
      Object.entries(prices).forEach(([ticker, quote]) => {
        priceMap[ticker] = quote.price;
      });
      setLastUpdate(new Date().toISOString());
      return priceMap;
    },
    enabled: tickers.length > 0,
    refetchInterval: 60000, // Refetch every minute
    staleTime: 30000, // Consider data stale after 30 seconds
  });

  // Calculate holdings and metrics
  const holdings = useMemo(() => {
    return calculateHoldings(transactions, stockPrices);
  }, [transactions, stockPrices]);

  const metrics = useMemo(() => {
    return calculatePortfolioMetrics(holdings);
  }, [holdings]);

  const sectorAllocation = useMemo(() => {
    return calculateSectorAllocation(holdings);
  }, [holdings]);

  const diversificationScore = useMemo(() => {
    return calculateDiversificationScore(holdings);
  }, [holdings]);

  const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#6366f1', '#f97316'];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white p-4">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              Bundu Family Portfolio
            </h1>
            <p className="text-slate-400 text-sm mt-1">
              Nyuchi Africa • Professional Portfolio Manager
              {lastUpdate && ` • Updated ${format(new Date(lastUpdate), 'HH:mm:ss')}`}
            </p>
          </div>
          <Button onClick={() => refetchPrices()} disabled={pricesLoading} size="sm">
            <RefreshCw className={`w-4 h-4 mr-2 ${pricesLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-300 text-xs">Portfolio Value</span>
              <DollarSign className="w-4 h-4 text-green-400" />
            </div>
            <p className="text-2xl font-bold text-green-400">${metrics.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
            <p className="text-xs text-slate-400 mt-1">{holdings.length} positions</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-300 text-xs">Total Return</span>
              {metrics.totalReturnPercent >= 0 ? <TrendingUp className="w-4 h-4 text-green-400" /> : <TrendingDown className="w-4 h-4 text-red-400" />}
            </div>
            <p className={`text-2xl font-bold ${metrics.totalReturnPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              {metrics.totalReturnPercent >= 0 ? '+' : ''}{metrics.totalReturnPercent.toFixed(2)}%
            </p>
            <p className="text-xs text-slate-400 mt-1">${metrics.totalReturn.toFixed(2)}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-300 text-xs">Unrealized P&L</span>
              <Activity className="w-4 h-4 text-blue-400" />
            </div>
            <p className={`text-2xl font-bold ${metrics.totalGain >= 0 ? 'text-green-400' : 'text-red-400'}`}>
              ${metrics.totalGain.toFixed(2)}
            </p>
            <p className="text-xs text-slate-400 mt-1">{metrics.totalGainPercent.toFixed(2)}%</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-300 text-xs">Dividends</span>
              <TrendingUp className="w-4 h-4 text-purple-400" />
            </div>
            <p className="text-2xl font-bold text-purple-400">${metrics.totalDividends.toFixed(2)}</p>
            <p className="text-xs text-slate-400 mt-1">Passive income</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-slate-300 text-xs">Diversification</span>
              <Target className="w-4 h-4 text-yellow-400" />
            </div>
            <p className={`text-2xl font-bold ${
              diversificationScore.score >= 75 ? 'text-green-400' :
              diversificationScore.score >= 60 ? 'text-yellow-400' : 'text-red-400'
            }`}>
              {diversificationScore.score}/100
            </p>
            <p className="text-xs text-slate-400 mt-1">{diversificationScore.message}</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Tabs>
        <TabsList className="mb-4">
          <TabsTrigger
            active={selectedView === 'dashboard'}
            onClick={() => setSelectedView('dashboard')}
          >
            <BarChart3 className="w-4 h-4 mr-2" />
            Dashboard
          </TabsTrigger>
          <TabsTrigger
            active={selectedView === 'holdings'}
            onClick={() => setSelectedView('holdings')}
          >
            <PieIcon className="w-4 h-4 mr-2" />
            Holdings
          </TabsTrigger>
          <TabsTrigger
            active={selectedView === 'transactions'}
            onClick={() => setSelectedView('transactions')}
          >
            <Clock className="w-4 h-4 mr-2" />
            Transactions
          </TabsTrigger>
          <TabsTrigger
            active={selectedView === 'analytics'}
            onClick={() => setSelectedView('analytics')}
          >
            <TrendingUpDown className="w-4 h-4 mr-2" />
            Analytics
          </TabsTrigger>
        </TabsList>

        {/* Dashboard Tab */}
        {selectedView === 'dashboard' && (
          <TabsContent>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Sector Allocation Pie Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>Sector Allocation</CardTitle>
                  <CardDescription>Breakdown by sector and asset class</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={sectorAllocation as any}
                        dataKey="value"
                        nameKey="sector"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={(props: any) => {
                          const sector = props.sector || props.payload?.sector;
                          const percent = props.percent || props.payload?.percent;
                          return sector && percent !== undefined ? `${sector} ${(percent).toFixed(0)}%` : '';
                        }}
                      >
                        {sectorAllocation.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Top Performers */}
              <Card>
                <CardHeader>
                  <CardTitle>Top Performers</CardTitle>
                  <CardDescription>Best performing assets by total return</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {holdings
                      .sort((a, b) => b.totalReturnPercent - a.totalReturnPercent)
                      .slice(0, 5)
                      .map((holding, idx) => (
                        <div
                          key={idx}
                          onClick={() => setSelectedStock(holding)}
                          className="flex justify-between items-center p-3 bg-white/5 rounded-lg hover:bg-blue-500/20 transition-colors cursor-pointer group"
                        >
                          <div>
                            <p className="font-bold text-blue-400 group-hover:text-blue-300">{holding.ticker}</p>
                            <p className="text-xs text-slate-400">
                              {holding.quantity.toFixed(2)} @ ${holding.currentPrice.toFixed(2)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className={`font-bold ${holding.totalReturnPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                              {holding.totalReturnPercent >= 0 ? '+' : ''}{holding.totalReturnPercent.toFixed(2)}%
                            </p>
                            <p className="text-xs text-slate-400">${holding.totalReturn.toFixed(2)}</p>
                          </div>
                        </div>
                      ))}
                  </div>
                </CardContent>
              </Card>

              {/* Diversification Analysis */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Diversification Analysis</CardTitle>
                  <CardDescription>Portfolio risk assessment and recommendations</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-300">Diversification Score</span>
                      <Badge variant={
                        diversificationScore.score >= 75 ? 'success' :
                        diversificationScore.score >= 60 ? 'default' : 'destructive'
                      }>
                        {diversificationScore.score}/100 - {diversificationScore.message}
                      </Badge>
                    </div>
                    <div className="w-full bg-white/10 rounded-full h-3">
                      <div
                        className={`h-3 rounded-full ${
                          diversificationScore.score >= 75 ? 'bg-green-500' :
                          diversificationScore.score >= 60 ? 'bg-yellow-500' : 'bg-red-500'
                        }`}
                        style={{ width: `${diversificationScore.score}%` }}
                      />
                    </div>
                    {diversificationScore.suggestions.length > 0 && (
                      <div className="mt-4 space-y-2">
                        <p className="text-sm font-semibold text-slate-300">Suggestions:</p>
                        {diversificationScore.suggestions.map((suggestion, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-sm text-slate-400">
                            <AlertCircle className="w-4 h-4 mt-0.5 text-yellow-400 flex-shrink-0" />
                            <span>{suggestion}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        )}

        {/* Holdings Tab */}
        {selectedView === 'holdings' && (
          <TabsContent>
            <Card>
              <CardHeader>
                <CardTitle>Current Holdings</CardTitle>
                <CardDescription>All active positions in your portfolio</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-white/20">
                        <th className="text-left py-3 px-4 text-sm font-semibold">Ticker</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Qty</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Avg Cost</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Current Price</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Market Value</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Gain/Loss</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Total Return</th>
                      </tr>
                    </thead>
                    <tbody>
                      {holdings.map((holding, idx) => (
                        <tr
                          key={idx}
                          onClick={() => setSelectedStock(holding)}
                          className="border-b border-white/10 hover:bg-blue-500/10 transition-colors cursor-pointer group"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-blue-400 group-hover:text-blue-300">{holding.ticker}</span>
                              <span className="text-xs text-slate-500 group-hover:text-slate-400">Click for details →</span>
                            </div>
                          </td>
                          <td className="text-right py-3 px-4 text-sm">{holding.quantity.toFixed(4)}</td>
                          <td className="text-right py-3 px-4 text-sm">${holding.avgCost.toFixed(2)}</td>
                          <td className="text-right py-3 px-4 text-sm font-semibold">${holding.currentPrice.toFixed(2)}</td>
                          <td className="text-right py-3 px-4 text-sm font-bold">${holding.marketValue.toFixed(2)}</td>
                          <td className={`text-right py-3 px-4 text-sm font-bold ${holding.unrealizedGainPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {holding.unrealizedGainPercent >= 0 ? '+' : ''}{holding.unrealizedGainPercent.toFixed(2)}%
                            <div className="text-xs">${holding.unrealizedGain.toFixed(2)}</div>
                          </td>
                          <td className={`text-right py-3 px-4 text-sm font-bold ${holding.totalReturnPercent >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {holding.totalReturnPercent >= 0 ? '+' : ''}{holding.totalReturnPercent.toFixed(2)}%
                            <div className="text-xs">${holding.totalReturn.toFixed(2)}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Transactions Tab */}
        {selectedView === 'transactions' && (
          <TabsContent>
            <Card>
              <CardHeader>
                <CardTitle>Transaction History</CardTitle>
                <CardDescription>{transactions.length} total transactions</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-white/20">
                        <th className="text-left py-3 px-4 text-sm font-semibold">Date</th>
                        <th className="text-left py-3 px-4 text-sm font-semibold">Type</th>
                        <th className="text-left py-3 px-4 text-sm font-semibold">Ticker</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Quantity</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Price</th>
                        <th className="text-right py-3 px-4 text-sm font-semibold">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.slice().reverse().slice(0, 50).map((txn, idx) => (
                        <tr key={idx} className="border-b border-white/10 hover:bg-white/5 transition-colors">
                          <td className="py-3 px-4 text-sm">{format(new Date(txn.date), 'MMM dd, yyyy')}</td>
                          <td className="py-3 px-4">
                            <Badge variant={
                              txn.type === 'BUY' ? 'success' :
                              txn.type === 'SELL' ? 'destructive' :
                              txn.type === 'DIV' ? 'secondary' : 'default'
                            }>
                              {txn.type}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-sm font-semibold text-blue-400">{txn.ticker}</td>
                          <td className="text-right py-3 px-4 text-sm">{txn.quantity > 0 ? txn.quantity.toFixed(4) : '-'}</td>
                          <td className="text-right py-3 px-4 text-sm">{txn.price > 0 ? `$${txn.price.toFixed(2)}` : '-'}</td>
                          <td className="text-right py-3 px-4 text-sm font-semibold">${txn.amount.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {/* Analytics Tab */}
        {selectedView === 'analytics' && (
          <TabsContent>
            <div className="grid grid-cols-1 gap-6">
              {/* Growth Recommendations - Top Priority */}
              <GrowthRecommendations
                holdings={holdings}
                sectorAllocation={sectorAllocation}
                totalValue={metrics.totalValue}
                totalGainPercent={metrics.totalGainPercent}
              />

              <Card>
                <CardHeader>
                  <CardTitle>Sector Breakdown</CardTitle>
                  <CardDescription>Detailed allocation by sector</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={sectorAllocation}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ffffff20" />
                      <XAxis dataKey="sector" stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155' }}
                        labelStyle={{ color: '#e2e8f0' }}
                      />
                      <Bar dataKey="value" fill="#3b82f6" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Asset Allocation</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {sectorAllocation.map((sector, idx) => (
                        <div key={idx} className="space-y-1">
                          <div className="flex justify-between text-sm">
                            <span className="text-slate-300">{sector.sector}</span>
                            <span className="font-semibold">{sector.percent.toFixed(1)}%</span>
                          </div>
                          <div className="w-full bg-white/10 rounded-full h-2">
                            <div
                              className="h-2 rounded-full"
                              style={{
                                width: `${sector.percent}%`,
                                backgroundColor: COLORS[idx % COLORS.length]
                              }}
                            />
                          </div>
                          <div className="flex gap-1 flex-wrap">
                            {sector.tickers.map((ticker, tidx) => (
                              <Badge key={tidx} variant="outline" className="text-xs">
                                {ticker}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Portfolio Stats</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex justify-between py-2 border-b border-white/10">
                        <span className="text-slate-300">Total Invested</span>
                        <span className="font-semibold">${metrics.totalCost.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-white/10">
                        <span className="text-slate-300">Current Value</span>
                        <span className="font-semibold text-green-400">${metrics.totalValue.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-white/10">
                        <span className="text-slate-300">Unrealized Gain/Loss</span>
                        <span className={`font-semibold ${metrics.totalGain >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          ${metrics.totalGain.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-white/10">
                        <span className="text-slate-300">Dividends Earned</span>
                        <span className="font-semibold text-purple-400">${metrics.totalDividends.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between py-2 border-b border-white/10">
                        <span className="text-slate-300">Total Return</span>
                        <span className={`font-semibold ${metrics.totalReturn >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                          ${metrics.totalReturn.toFixed(2)} ({metrics.totalReturnPercent.toFixed(2)}%)
                        </span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span className="text-slate-300">Number of Positions</span>
                        <span className="font-semibold">{holdings.length}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
        )}
      </Tabs>

      {/* Footer */}
      <div className="mt-12 text-center text-slate-400 text-sm">
        <p>Bundu Family Portfolio Manager • Built with Next.js + React Query + Zustand</p>
        <p className="mt-1">Nyuchi Africa • Zimbabwe 🇿🇼 • Real-time Market Data</p>
      </div>

      {/* Stock Detail Dialog */}
      <Dialog open={!!selectedStock}>
        <DialogContent>
          {selectedStock && (
            <StockDetailView
              holding={selectedStock}
              transactions={transactions}
              onClose={() => setSelectedStock(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
