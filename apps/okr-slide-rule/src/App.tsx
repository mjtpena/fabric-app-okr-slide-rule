import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { BeadWorkPage } from './pages/BeadWorkPage';
import { CountingHousePage } from './pages/CountingHousePage';
import { FrameCheckPage } from './pages/FrameCheckPage';
import { HomePage } from './pages/HomePage';
import { WeeklySlidePage } from './pages/WeeklySlidePage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/beads" element={<BeadWorkPage />} />
      <Route path="/checkin" element={<WeeklySlidePage />} />
      <Route path="/grading" element={<CountingHousePage />} />
      <Route path="/compare" element={<FrameCheckPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
