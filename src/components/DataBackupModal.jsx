import React, { useRef } from 'react';
import { useStore } from '../context/StoreContext';
import {
  X,
  Download,
  Upload,
  FileSpreadsheet,
  FileCode,
  ShieldCheck,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { playTapSound } from '../utils/sound';

export default function DataBackupModal({ isOpen, onClose }) {
  const {
    exportData,
    importData,
    resetDemoData,
    products,
    transactions,
    expenses,
    inventoryAdjustments
  } = useStore();

  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result;
      if (content) {
        importData(content);
        onClose();
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-boutique-100 text-boutique-700 flex items-center justify-center font-bold">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-sm">
                Data Backup & Resilience
              </h2>
              <p className="text-xs text-stone-500">
                Local mobile storage & safe exports
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center hover:bg-stone-300 active-press transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Status Banner */}
          <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-stone-400 block font-medium">Inventory Items:</span>
              <strong className="text-stone-900 text-sm">{products.length} products</strong>
            </div>
            <div>
              <span className="text-stone-400 block font-medium">Recorded Sales:</span>
              <strong className="text-stone-900 text-sm">{transactions.length} sales</strong>
            </div>
            <div>
              <span className="text-stone-400 block font-medium">Daily Expenses:</span>
              <strong className="text-stone-900 text-sm">{expenses.length} logged</strong>
            </div>
            <div>
              <span className="text-stone-400 block font-medium">Stock Adjustments:</span>
              <strong className="text-stone-900 text-sm">{inventoryAdjustments.length} logged</strong>
            </div>
          </div>

          {/* Export Options */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-stone-700 block">
              1. Download Phone Backup:
            </label>

            {/* BPOS One-Tap Full Backup */}
            <button
              onClick={() => exportData('bpos')}
              className="w-full p-3 rounded-2xl bg-boutique-50 hover:bg-boutique-100 border border-boutique-200 text-boutique-950 flex items-center justify-between active-press transition min-h-[48px]"
            >
              <div className="flex items-center space-x-2.5 text-left">
                <FileCode className="w-5 h-5 text-boutique-600 shrink-0" />
                <div>
                  <p className="text-xs font-extrabold flex items-center gap-1.5">
                    <span>One-Tap Local Backup (.bpos)</span>
                    <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-boutique-200 text-boutique-900 font-black">
                      Recommended
                    </span>
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Saves all stock, photos, transactions, debt book & expenses to phone
                  </p>
                </div>
              </div>
              <Download className="w-4 h-4 text-boutique-700 shrink-0 ml-2" />
            </button>

            {/* JSON Full Backup */}
            <button
              onClick={() => exportData('json')}
              className="w-full p-3 rounded-2xl bg-stone-50 hover:bg-stone-100 border border-stone-200 text-stone-900 flex items-center justify-between active-press transition min-h-[48px]"
            >
              <div className="flex items-center space-x-2.5 text-left">
                <FileCode className="w-5 h-5 text-stone-600 shrink-0" />
                <div>
                  <p className="text-xs font-extrabold">Complete Store Backup (JSON)</p>
                  <p className="text-[11px] text-stone-500">
                    Standard raw JSON file export
                  </p>
                </div>
              </div>
              <Download className="w-4 h-4 text-stone-700 shrink-0 ml-2" />
            </button>

            {/* CSV Sales Export */}
            <button
              onClick={() => exportData('csv')}
              className="w-full p-3 rounded-2xl bg-stone-50 hover:bg-stone-100 border border-stone-200 text-stone-900 flex items-center justify-between active-press transition min-h-[48px]"
            >
              <div className="flex items-center space-x-2.5 text-left">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-xs font-extrabold">Export Sales & Debts (CSV)</p>
                  <p className="text-[11px] text-stone-500">
                    Excel & Google Sheets compatible tabular format
                  </p>
                </div>
              </div>
              <Download className="w-4 h-4 text-stone-600 shrink-0 ml-2" />
            </button>
          </div>

          {/* Restore / Import */}
          <div className="space-y-2 pt-2 border-t border-stone-200">
            <label className="text-xs font-bold text-stone-700 block">
              2. Restore from Backup File:
            </label>

            <input
              type="file"
              ref={fileInputRef}
              accept=".bpos,.json"
              className="hidden"
              onChange={handleFileUpload}
            />

            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full p-3 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-800 flex items-center justify-center space-x-2 font-bold text-xs active-press transition min-h-[44px]"
            >
              <Upload className="w-4 h-4 text-stone-600" />
              <span>Upload & Restore .bpos / .json File</span>
            </button>
          </div>

          {/* Reset Demo State Option */}
          <div className="pt-2 border-t border-stone-200">
            <button
              onClick={() => {
                if (
                  window.confirm(
                    'Reset all inventory and sales back to the original boutique demo data?'
                  )
                ) {
                  resetDemoData();
                  onClose();
                }
              }}
              className="w-full p-2.5 rounded-xl text-stone-500 hover:text-red-600 text-xs font-bold flex items-center justify-center space-x-1.5 transition active-press"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset to Sample Boutique Demo State</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
