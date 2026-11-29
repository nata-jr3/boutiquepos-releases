import React from 'react';
import { useStore } from '../context/StoreContext';
import { useTenant } from '../context/TenantContext';
import {
  ShoppingCart,
  PlusCircle,
  Boxes,
  CalendarDays,
  BarChart3,
  BookOpen,
  Settings,
  Store,
  Keyboard
} from 'lucide-react';
import { playTapSound } from '../utils/sound';

export default function BottomNav() {
  const {
    activeTab,
    setActiveTab,
    summarySubTab,
    setSummarySubTab,
    cartItemCount,
    products
  } = useStore();
  const { isPartnerView, isOwnerMode, currentTenant } = useTenant();

  const canAddStock = Boolean(currentTenant?.cashierPermissions?.canAddStock);
  const canViewStock = Boolean(currentTenant?.cashierPermissions?.canViewStock);

  const mobileNavItems = [
    {
      id: 'sell',
      label: 'Sell',
      icon: ShoppingCart,
      badge: cartItemCount > 0 ? cartItemCount : null,
      badgeColor: 'bg-boutique-600 text-white',
      ownerOnly: false
    },
    {
      id: 'add',
      label: 'Add',
      icon: PlusCircle,
      badge: null,
      ownerOnly: true
    },
    {
      id: 'inventory',
      label: 'Stock',
      icon: Boxes,
      badge: products.length > 0 ? products.length : null,
      badgeColor: 'bg-stone-200 text-stone-700'
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: CalendarDays,
      badge: null,
      ownerOnly: true
    },
    {
      id: 'summary',
      label: 'Summary',
      icon: BarChart3,
      badge: null,
      ownerOnly: true
    }
  ];

  const desktopSidebarItems = [
    {
      id: 'sell',
      label: 'Sell / Counter',
      icon: ShoppingCart,
      badge: cartItemCount > 0 ? cartItemCount : null,
      badgeColor: 'bg-boutique-600 text-white',
      isActive: activeTab === 'sell',
      onClick: () => setActiveTab('sell')
    },
    {
      id: 'add',
      label: 'Add Stock',
      icon: PlusCircle,
      badge: null,
      isActive: activeTab === 'add',
      onClick: () => setActiveTab('add')
    },
    {
      id: 'inventory',
      label: 'Inventory',
      icon: Boxes,
      badge: products.length > 0 ? products.length : null,
      badgeColor: 'bg-stone-200 text-stone-700',
      isActive: activeTab === 'inventory',
      onClick: () => setActiveTab('inventory')
    },
    {
      id: 'debtbook',
      label: 'Debt Book',
      icon: BookOpen,
      badge: null,
      isActive: activeTab === 'summary' && summarySubTab === 'debtbook',
      onClick: () => {
        setSummarySubTab('debtbook');
        setActiveTab('summary');
      }
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: CalendarDays,
      badge: null,
      isActive: activeTab === 'calendar',
      onClick: () => setActiveTab('calendar')
    },
    {
      id: 'summary',
      label: 'Summary & ERP',
      icon: BarChart3,
      badge: null,
      isActive: activeTab === 'summary' && summarySubTab !== 'debtbook',
      onClick: () => {
        setSummarySubTab('summary');
        setActiveTab('summary');
      }
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      badge: null,
      isActive: false,
      onClick: () => {
        window.dispatchEvent(new CustomEvent('boutiquepos-open-settings'));
      }
    }
  ];

  const filterNavItems = (items) => {
    if (isPartnerView) {
      return items.filter(
        (item) =>
          item.id === 'inventory' ||
          item.id === 'calendar' ||
          item.id === 'summary' ||
          item.id === 'debtbook'
      );
    }
    if (!isOwnerMode) {
      // POS-Only Cashier Lockout: Strictly POS Checkout by default
      return items.filter((item) => {
        if (item.id === 'sell') return true;
        if (item.id === 'add' && canAddStock) return true;
        if (item.id === 'inventory' && canViewStock) return true;
        return false;
      });
    }
    return items;
  };

  const navItems = filterNavItems(mobileNavItems);
  const sidebarItems = filterNavItems(desktopSidebarItems);

  const handleTabClick = (tabId) => {
    playTapSound();
    if (tabId === 'summary') {
      setSummarySubTab('summary');
    }
    setActiveTab(tabId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const gridColsClass =
    navItems.length === 1
      ? 'grid-cols-1'
      : navItems.length === 2
      ? 'grid-cols-2'
      : navItems.length === 3
      ? 'grid-cols-3'
      : navItems.length === 4
      ? 'grid-cols-4'
      : 'grid-cols-5';

  return (
    <>
      {/* Desktop Left-Hand Vertical Sidebar (>= 1024px) */}
      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:z-40 bg-white border-r border-stone-200 shadow-xs">
        <div className="px-5 py-4 border-b border-stone-200 flex items-center space-x-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-boutique-500 to-boutique-700 text-white flex items-center justify-center shadow-md shrink-0">
            <Store className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <span className="font-black text-stone-900 tracking-tight text-sm block truncate">
              Boutique<span className="text-boutique-600">POS</span>
            </span>
            <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block truncate">
              Desktop Counter
            </span>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playTapSound();
                  item.onClick();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs transition-all active-press ${
                  item.isActive
                    ? 'bg-boutique-600 text-white font-black shadow-md shadow-boutique-600/20'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 font-bold'
                }`}
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      item.isActive ? 'text-white' : 'text-stone-500'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge !== null && (
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                      item.isActive
                        ? 'bg-white/25 text-white'
                        : item.badgeColor || 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Keyboard Shortcuts Reference Card */}
        <div className="p-3 m-3 rounded-2xl bg-stone-50 border border-stone-200 space-y-1.5 text-[11px] text-stone-600">
          <div className="flex items-center space-x-1.5 font-extrabold text-stone-800 text-[10px] uppercase tracking-wider">
            <Keyboard className="w-3.5 h-3.5 text-boutique-600" />
            <span>Shortcuts</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Search</span>
            <span className="font-mono font-bold text-stone-800">F2 / /</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Checkout</span>
            <span className="font-mono font-bold text-stone-800">Enter</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Close Modal</span>
            <span className="font-mono font-bold text-stone-800">Esc</span>
          </div>
        </div>
      </aside>

      {/* Mobile Fixed Bottom Navigation Bar (< 1024px) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-lg border-t border-stone-200 shadow-float">
        <div className={`max-w-md mx-auto grid px-1 py-1 safe-bottom ${gridColsClass}`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => handleTabClick(item.id)}
                className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl transition-all duration-200 relative min-h-[50px] active-press ${
                  isActive
                    ? 'text-boutique-600 font-bold'
                    : 'text-stone-500 hover:text-stone-800 font-medium'
                }`}
                style={{ minHeight: '48px', minWidth: '44px' }}
              >
                <div className="relative">
                  <div
                    className={`p-1 rounded-xl transition-all ${
                      isActive ? 'bg-boutique-100 text-boutique-600 scale-110 shadow-xs' : ''
                    }`}
                  >
                    <Icon className="w-5 h-5 stroke-[2.2]" />
                  </div>
                  {item.badge !== null && (
                    <span
                      className={`absolute -top-1.5 -right-2 text-[9px] font-black px-1.5 py-0.2 rounded-full min-w-[16px] text-center shadow-xs ${
                        item.badgeColor || 'bg-boutique-600 text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[10px] mt-0.5 tracking-tight truncate max-w-full ${
                    isActive ? 'text-boutique-700 font-black' : 'text-stone-500 font-semibold'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
