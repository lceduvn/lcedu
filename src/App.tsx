/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Navbar from './components/Navbar';
import Hero from './components/Hero';
import TrendingCard from './components/TrendingCard';
import SectionGrid from './components/SectionGrid';
import GradeExplorer from './components/GradeExplorer';
import AIAssistant from './components/AIAssistant';
import { CaroLC } from './components/AmbientCaroBackground';

export default function App() {
  return (
    <main className="min-h-screen relative overflow-x-hidden font-['Nunito',sans-serif]">
      {/* Nền CaroLC toàn hệ thống */}
      <CaroLC />
      
      <div className="relative z-10">
        <Navbar />
      </div>
      
      <div className="relative z-10 animate-in fade-in duration-700">
        <Hero />
        <TrendingCard />
        <SectionGrid />
        <GradeExplorer />
        
        <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-slate-200 mt-12 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-xs">AID</span>
            </div>
            <span className="font-display font-bold text-lg tracking-tight text-slate-800">LC Edu</span>
          </div>
          <p className="text-sm text-slate-500">© 2026 LC Edu. Nâng tầm kiến thức mỗi ngày của bạn.</p>
          <div className="flex items-center gap-6">
             <a href="#" className="text-xs font-bold text-slate-400 hover:text-blue-600 transition-all uppercase tracking-widest">Privacy</a>
             <a href="#" className="text-xs font-bold text-slate-400 hover:text-blue-600 transition-all uppercase tracking-widest">Terms</a>
             <a href="#" className="text-xs font-bold text-slate-400 hover:text-blue-600 transition-all uppercase tracking-widest">Contact</a>
          </div>
        </footer>
      </div>

      <AIAssistant />
    </main>
  );
}

