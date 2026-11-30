import React from 'react';
import { useStore } from '../context/StoreContext';
import PosRegisterPanel from './PosRegisterPanel';

export default function CartDrawer() {
  const { isCartOpen, setIsCartOpen } = useStore();

  if (!isCartOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end justify-center lg:hidden animate-in fade-in duration-150"
      onClick={() => setIsCartOpen(false)}
    >
      <div
        className="w-full max-w-md flex flex-col animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <PosRegisterPanel isDrawer onCloseDrawer={() => setIsCartOpen(false)} />
      </div>
    </div>
  );
}
