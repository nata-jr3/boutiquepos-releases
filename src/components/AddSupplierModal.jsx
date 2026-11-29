import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { X, Building2, Phone, MapPin, Plus } from 'lucide-react';
import { playTapSound } from '../utils/sound';

export default function AddSupplierModal({ isOpen, onClose, onSupplierCreated }) {
  const { addSupplier } = useStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [shopLocation, setShopLocation] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Supplier name is required');
      return;
    }

    playTapSound();
    const newSup = addSupplier({
      name: name.trim(),
      phone: phone.trim() || 'N/A',
      shopLocation: shopLocation.trim() || 'Merkato, Addis Ababa'
    });

    setName('');
    setPhone('');
    setShopLocation('');
    setError('');

    if (onSupplierCreated) {
      onSupplierCreated(newSup.id);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-float overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-boutique-100 text-boutique-700 flex items-center justify-center font-bold">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-stone-900 text-base">New Merkato Supplier</h2>
              <p className="text-xs text-stone-500">Quick-save wholesale contact</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-200/70 text-stone-600 flex items-center justify-center hover:bg-stone-300 active-press transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 text-red-700 text-xs font-semibold border border-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Supplier / Wholesale Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 absolute left-3 top-3 text-stone-400" />
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError('');
                }}
                placeholder="e.g. Al-Nur Kids Wholesale"
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-boutique-500 focus:border-boutique-500 bg-white"
                autoFocus
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Phone Number
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 absolute left-3 top-3 text-stone-400" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 0911 234 567"
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-boutique-500 focus:border-boutique-500 bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Shop Location / Building
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 absolute left-3 top-3 text-stone-400" />
              <input
                type="text"
                value={shopLocation}
                onChange={(e) => setShopLocation(e.target.value)}
                placeholder="e.g. Tana Mall 2nd Fl #204, Dubai Tera..."
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-stone-300 focus:outline-hidden focus:ring-2 focus:ring-boutique-500 focus:border-boutique-500 bg-white"
              />
            </div>
          </div>

          {/* Quick preset locations */}
          <div>
            <p className="text-[11px] font-semibold text-stone-500 mb-1.5">Common Merkato Hubs:</p>
            <div className="flex flex-wrap gap-1.5">
              {['Tana Mall', 'Dubai Tera', 'Bomb Tera', 'Gojam Berenda', 'Shema Tera'].map((hub) => (
                <button
                  type="button"
                  key={hub}
                  onClick={() => setShopLocation(prev => prev ? `${prev}, ${hub}` : hub)}
                  className="text-[11px] font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 px-2 py-1 rounded-lg border border-stone-200"
                >
                  +{hub}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 flex items-center space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-xl border border-stone-300 text-stone-700 text-sm font-semibold hover:bg-stone-100 active-press transition min-h-[48px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-3 px-4 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white text-sm font-bold shadow-md shadow-boutique-600/30 active-press transition flex items-center justify-center space-x-1.5 min-h-[48px]"
            >
              <Plus className="w-4 h-4" />
              <span>Save Supplier</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
