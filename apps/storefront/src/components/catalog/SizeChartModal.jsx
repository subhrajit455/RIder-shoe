import React, { useState } from 'react';
import { X, Ruler, Sparkles } from 'lucide-react';
import { Button } from '@younora/shared-ui';

export function SizeChartModal({ isOpen, onClose, categoryName = 'Anarkali' }) {
  const [unit, setUnit] = useState('INCHES'); // 'INCHES' | 'CM'

  if (!isOpen) return null;

  const sizeData = [
    { size: 'XS', bustIn: '32-33', waistIn: '25-26', hipIn: '35-36', lengthIn: '52', bustCm: '81-84', waistCm: '63-66', hipCm: '89-91', lengthCm: '132' },
    { size: 'S', bustIn: '34-35', waistIn: '27-28', hipIn: '37-38', lengthIn: '53', bustCm: '86-89', waistCm: '68-71', hipCm: '94-96', lengthCm: '134' },
    { size: 'M', bustIn: '36-37', waistIn: '29-30', hipIn: '39-40', lengthIn: '54', bustCm: '91-94', waistCm: '73-76', hipCm: '99-102', lengthCm: '137' },
    { size: 'L', bustIn: '38-39', waistIn: '31-32', hipIn: '41-42', lengthIn: '54.5', bustCm: '96-99', waistCm: '78-81', hipCm: '104-107', lengthCm: '138' },
    { size: 'XL', bustIn: '40-42', waistIn: '33-35', hipIn: '43-45', lengthIn: '55', bustCm: '101-106', waistCm: '83-89', hipCm: '109-114', lengthCm: '140' },
    { size: 'XXL', bustIn: '43-45', waistIn: '36-38', hipIn: '46-48', lengthIn: '55.5', bustCm: '109-114', waistCm: '91-96', hipCm: '117-122', lengthCm: '141' },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#001244]/70 backdrop-blur-xs transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="flex min-h-full items-center justify-center p-4 text-center">
        <div className="w-full max-w-2xl transform overflow-hidden rounded-md bg-white text-left align-middle shadow-2xl transition-all border border-[#D4AF37]/40">
          {/* Header */}
          <div className="bg-[#001244] px-6 py-4 flex items-center justify-between border-b border-[#D4AF37]/30">
            <div className="flex items-center gap-2.5">
              <Ruler className="w-5 h-5 text-[#D4AF37]" />
              <div>
                <h3 className="font-serif font-bold text-base text-white tracking-wide">
                  Atelier Size & Measurement Guide
                </h3>
                <p className="text-[11px] text-[#FFE7A8]/80 font-mono">
                  Standard Silhouette Sizing for {categoryName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Unit Toggle */}
              <div className="flex bg-[#001A5E] p-0.5 rounded border border-[#D4AF37]/30 text-xs">
                <button
                  type="button"
                  onClick={() => setUnit('INCHES')}
                  className={`px-2.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                    unit === 'INCHES' ? 'bg-[#D4AF37] text-[#001244]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  INCHES
                </button>
                <button
                  type="button"
                  onClick={() => setUnit('CM')}
                  className={`px-2.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                    unit === 'CM' ? 'bg-[#D4AF37] text-[#001244]' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  CM
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-white rounded p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="p-6 space-y-5">
            <div className="border border-slate-200 rounded overflow-hidden">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF7F2] border-b border-slate-200 text-[#001244] font-serif font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Size</th>
                    <th className="py-3 px-4">Bust ({unit === 'INCHES' ? 'in' : 'cm'})</th>
                    <th className="py-3 px-4">Waist ({unit === 'INCHES' ? 'in' : 'cm'})</th>
                    <th className="py-3 px-4">Hip ({unit === 'INCHES' ? 'in' : 'cm'})</th>
                    <th className="py-3 px-4 text-right">Length ({unit === 'INCHES' ? 'in' : 'cm'})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sizeData.map((row) => (
                    <tr key={row.size} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-[#001244]">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                          {row.size}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-mono">
                        {unit === 'INCHES' ? row.bustIn : row.bustCm}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-mono">
                        {unit === 'INCHES' ? row.waistIn : row.waistCm}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-mono">
                        {unit === 'INCHES' ? row.hipIn : row.hipCm}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-700 font-mono">
                        {unit === 'INCHES' ? row.lengthIn : row.lengthCm}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* How to Measure Note */}
            <div className="p-4 bg-[#FAF7F2] border border-[#E2E6EE] rounded-sm text-xs text-slate-600 space-y-2">
              <div className="flex items-center gap-1.5 font-serif font-bold text-[#001244]">
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                <span>Atelier Tailoring Guidance</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[11px] leading-relaxed">
                <li><strong>Bust:</strong> Measure around the fullest part of your chest keeping the tape comfortable.</li>
                <li><strong>Waist:</strong> Measure at your natural narrowest waistline.</li>
                <li><strong>Custom Margin:</strong> Every handcrafted Younora ensemble includes 2 inches of internal seam allowance for bespoke adjustment.</li>
              </ul>
            </div>
          </div>

          <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
            <Button size="sm" onClick={onClose} className="bg-[#001244] text-white hover:bg-[#001244]/90 text-xs">
              Understood
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

