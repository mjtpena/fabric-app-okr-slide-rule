import { mountApp } from '@x10/shared/runtime';
import { Calculator, CalendarCheck2, GitCompareArrows, Info, Ruler, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const icons: Record<string, ReactNode> = {
  '/': <Ruler className="size-4" />,
  '/beads': <SlidersHorizontal className="size-4" />,
  '/checkin': <CalendarCheck2 className="size-4" />,
  '/grading': <Calculator className="size-4" />,
  '/compare': <GitCompareArrows className="size-4" />,
  '/about': <Info className="size-4" />,
};

const nav = config.nav.map((item) => ({
  ...item,
  icon: icons[item.to],
}));

mountApp({ ...config, nav }, <App />);
