import React from 'react';
import { useStore } from '../context/StoreContext';
import { X, ZoomIn, Eye } from 'lucide-react';
import { formatETB } from '../utils/constants';

export default function ImagePreviewModal() {
  const { enlargedImage, setEnlargedImage } = useStore();

  if (!enlargedImage) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col justify-between p-4 animate-in fade-in duration-200"
      onClick={() => setEnlargedImage(null)}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between text-white safe-top pt-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center space-x-2">
          <Eye className="w-5 h-5 text-boutique-300" />
          <span className="text-xs uppercase tracking-wider font-semibold text-stone-300">
            Pattern & Print Inspection
          </span>
        </div>
        <button
          onClick={() => setEnlargedImage(null)}
          className="w-10 h-10 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-white/30 active-press transition"
          aria-label="Close Preview"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Image Viewer */}
      <div
        className="flex-1 flex items-center justify-center py-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative max-w-full max-h-[70vh] rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-stone-900">
          <img
            src={enlargedImage.src}
            alt={enlargedImage.title || 'Product Preview'}
            className="w-full h-full object-contain max-h-[65vh] select-none"
          />
        </div>
      </div>

      {/* Bottom Info Bar */}
      <div
        className="bg-white/10 backdrop-blur-md rounded-2xl p-4 text-white border border-white/10 max-w-md mx-auto w-full safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-bold text-base text-white">
              {enlargedImage.title}
            </h3>
            {enlargedImage.subtitle && (
              <p className="text-xs text-stone-300 mt-0.5">
                {enlargedImage.subtitle}
              </p>
            )}
          </div>
          {enlargedImage.price && (
            <span className="text-sm font-extrabold text-amber-300 bg-amber-400/20 px-2.5 py-1 rounded-lg">
              {formatETB(enlargedImage.price)}
            </span>
          )}
        </div>
        <p className="text-[11px] text-stone-400 mt-2 text-center">
          Tap anywhere or the X to return to POS
        </p>
      </div>
    </div>
  );
}
