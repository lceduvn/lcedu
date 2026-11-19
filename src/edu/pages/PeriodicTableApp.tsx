import React, { useState } from 'react';
import { FlaskConical, Search, Info } from 'lucide-react';

interface ElementData {
  number: number;
  symbol: string;
  name: string;
  mass: string;
  category: string;
  group: number;
  period: number;
}

const COMMON_ELEMENTS: ElementData[] = [
  { number: 1, symbol: 'H', name: 'Hydrogen', mass: '1.008', category: 'nonmetal', group: 1, period: 1 },
  { number: 2, symbol: 'He', name: 'Helium', mass: '4.0026', category: 'noble-gas', group: 18, period: 1 },
  { number: 3, symbol: 'Li', name: 'Lithium', mass: '6.94', category: 'alkali', group: 1, period: 2 },
  { number: 4, symbol: 'Be', name: 'Beryllium', mass: '9.0122', category: 'alkaline-earth', group: 2, period: 2 },
  { number: 5, symbol: 'B', name: 'Boron', mass: '10.81', category: 'metalloid', group: 13, period: 2 },
  { number: 6, symbol: 'C', name: 'Carbon', mass: '12.011', category: 'nonmetal', group: 14, period: 2 },
  { number: 7, symbol: 'N', name: 'Nitrogen', mass: '14.007', category: 'nonmetal', group: 15, period: 2 },
  { number: 8, symbol: 'O', name: 'Oxygen', mass: '15.999', category: 'nonmetal', group: 16, period: 2 },
  { number: 9, symbol: 'F', name: 'Fluorine', mass: '18.998', category: 'halogen', group: 17, period: 2 },
  { number: 10, symbol: 'Ne', name: 'Neon', mass: '20.180', category: 'noble-gas', group: 18, period: 2 },
  { number: 11, symbol: 'Na', name: 'Sodium', mass: '22.990', category: 'alkali', group: 1, period: 3 },
  { number: 12, symbol: 'Mg', name: 'Magnesium', mass: '24.305', category: 'alkaline-earth', group: 2, period: 3 },
  { number: 13, symbol: 'Al', name: 'Aluminium', mass: '26.982', category: 'post-transition', group: 13, period: 3 },
  { number: 14, symbol: 'Si', name: 'Silicon', mass: '28.085', category: 'metalloid', group: 14, period: 3 },
  { number: 15, symbol: 'P', name: 'Phosphorus', mass: '30.974', category: 'nonmetal', group: 15, period: 3 },
  { number: 16, symbol: 'S', name: 'Sulfur', mass: '32.06', category: 'nonmetal', group: 16, period: 3 },
  { number: 17, symbol: 'Cl', name: 'Chlorine', mass: '35.45', category: 'halogen', group: 17, period: 3 },
  { number: 18, symbol: 'Ar', name: 'Argon', mass: '39.948', category: 'noble-gas', group: 18, period: 3 },
  { number: 19, symbol: 'K', name: 'Potassium', mass: '39.098', category: 'alkali', group: 1, period: 4 },
  { number: 20, symbol: 'Ca', name: 'Calcium', mass: '40.078', category: 'alkaline-earth', group: 2, period: 4 },
  { number: 26, symbol: 'Fe', name: 'Iron', mass: '55.845', category: 'transition', group: 8, period: 4 },
  { number: 29, symbol: 'Cu', name: 'Copper', mass: '63.546', category: 'transition', group: 11, period: 4 },
  { number: 30, symbol: 'Zn', name: 'Zinc', mass: '65.38', category: 'transition', group: 12, period: 4 },
  { number: 47, symbol: 'Ag', name: 'Silver', mass: '107.87', category: 'transition', group: 11, period: 5 },
  { number: 79, symbol: 'Au', name: 'Gold', mass: '196.97', category: 'transition', group: 11, period: 6 },
];

export const PeriodicTableApp: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedElement, setSelectedElement] = useState<ElementData | null>(COMMON_ELEMENTS[0]);

  const filtered = COMMON_ELEMENTS.filter(
    (el) =>
      el.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      el.symbol.toLowerCase().includes(searchTerm.toLowerCase()) ||
      el.number.toString().includes(searchTerm)
  );

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold mb-2">
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Hóa Học Phổ Thông</span>
          </div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight">Bảng Tuần Hoàn Hóa Học</h1>
          <p className="text-xs text-slate-500 font-medium">Khám phá các nguyên tố hóa học, số hiệu nguyên tử và khối lượng mol</p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên hoặc ký hiệu..."
            className="w-full pl-9 pr-4 py-2 rounded-2xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Grid elements */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {filtered.map((el) => {
              const isSelected = selectedElement?.number === el.number;
              return (
                <button
                  key={el.number}
                  type="button"
                  onClick={() => setSelectedElement(el)}
                  className={`p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center relative ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/50 shadow-xs ring-2 ring-emerald-500/20'
                      : 'border-slate-200/80 bg-slate-50/50 hover:bg-slate-100 hover:border-slate-300'
                  }`}
                >
                  <span className="text-[10px] font-mono font-bold text-slate-400 absolute top-1.5 left-2">
                    {el.number}
                  </span>
                  <span className="text-xl font-black text-slate-800 mt-2">{el.symbol}</span>
                  <span className="text-[11px] font-bold text-slate-600 truncate max-w-full">
                    {el.name}
                  </span>
                  <span className="text-[9.5px] font-mono text-slate-400 mt-0.5">{el.mass}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected element details */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs flex flex-col justify-between">
          {selectedElement ? (
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Chi tiết nguyên tố</span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  Ô số {selectedElement.number}
                </span>
              </div>

              <div className="text-center py-6 border-b border-slate-100">
                <div className="text-6xl font-black text-emerald-600 tracking-tight mb-2">
                  {selectedElement.symbol}
                </div>
                <h3 className="text-xl font-black text-slate-800">{selectedElement.name}</h3>
                <p className="text-xs font-semibold text-slate-400 mt-1 capitalize">{selectedElement.category}</p>
              </div>

              <div className="mt-6 space-y-3 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-400 font-medium">Số hiệu nguyên tử (Z):</span>
                  <span className="font-bold text-slate-700 font-mono">{selectedElement.number}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-400 font-medium">Khối lượng nguyên tử:</span>
                  <span className="font-bold text-slate-700 font-mono">{selectedElement.mass} g/mol</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-400 font-medium">Chu kỳ:</span>
                  <span className="font-bold text-slate-700 font-mono">{selectedElement.period}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-50">
                  <span className="text-slate-400 font-medium">Nhóm:</span>
                  <span className="font-bold text-slate-700 font-mono">{selectedElement.group}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 py-12">
              <Info className="w-8 h-8 mb-2 opacity-50" />
              <p className="text-xs font-medium">Chọn một nguyên tố để xem thông tin chi tiết</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PeriodicTableApp;
