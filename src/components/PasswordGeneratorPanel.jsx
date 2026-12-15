import React, { useState } from 'react';
import { RefreshCw, Check } from 'lucide-react';
import {
  generateSecurePassword,
  estimatePasswordStrength,
} from '../utils/passwordGenerator';

const PasswordGeneratorPanel = ({ currentPassword, onApplyPassword }) => {
  const [length, setLength] = useState(20);
  const [uppercase, setUppercase] = useState(true);
  const [lowercase, setLowercase] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(false);

  const strength = estimatePasswordStrength(currentPassword);

  const handleGenerate = () => {
    const generated = generateSecurePassword({
      length,
      uppercase,
      lowercase,
      numbers,
      symbols,
      excludeAmbiguous,
    });
    onApplyPassword(generated);
  };

  const toggleOption = (currentValue, setter) => {
    const activeCount = [uppercase, lowercase, numbers, symbols].filter(Boolean).length;
    if (currentValue && activeCount <= 1) return;
    setter(!currentValue);
  };

  const strengthColors = {
    0: 'bg-slate-200 w-0',
    1: 'bg-red-500 w-1/4',
    2: 'bg-amber-500 w-2/4',
    3: 'bg-emerald-500 w-3/4',
    4: 'bg-indigo-600 w-full',
  };

  return (
    <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
      <div className="flex items-center justify-between">
        <div className="space-y-1 flex-1 pr-4">
          <div className="flex justify-between text-[11px] font-semibold text-slate-500">
            <span>Strength: {strength.label}</span>
            <span>{strength.entropyBits} bits</span>
          </div>
          <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
            <div className={`h-full transition-all duration-200 ${strengthColors[strength.score]}`} />
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerate}
          className="px-3 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 hover:bg-indigo-700 active:scale-95 transition-all shrink-0"
        >
          <RefreshCw size={14} />
          <span>Generate</span>
        </button>
      </div>

      <div className="space-y-1">
        <div className="flex justify-between text-xs font-semibold text-slate-600">
          <label htmlFor="pw-length-slider">Length</label>
          <span className="font-mono text-indigo-600">{length}</span>
        </div>
        <input
          id="pw-length-slider"
          type="range"
          min={8}
          max={64}
          value={length}
          onChange={(e) => setLength(Number(e.target.value))}
          className="w-full accent-indigo-600"
        />
      </div>

      <div className="flex flex-wrap gap-1.5 pt-1">
        {[
          { label: 'A-Z', active: uppercase, toggle: () => toggleOption(uppercase, setUppercase) },
          { label: 'a-z', active: lowercase, toggle: () => toggleOption(lowercase, setLowercase) },
          { label: '0-9', active: numbers, toggle: () => toggleOption(numbers, setNumbers) },
          { label: '!@#$', active: symbols, toggle: () => toggleOption(symbols, setSymbols) },
          {
            label: 'No Ambiguous',
            active: excludeAmbiguous,
            toggle: () => setExcludeAmbiguous((v) => !v),
          },
        ].map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={chip.toggle}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors flex items-center gap-1 ${
              chip.active
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                : 'bg-white border-slate-200 text-slate-500'
            }`}
          >
            {chip.active && <Check size={11} />}
            <span>{chip.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default PasswordGeneratorPanel;
