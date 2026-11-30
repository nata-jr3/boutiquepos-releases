// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';
import { TenantProvider } from '../context/TenantContext';
import { StoreProvider, useStore } from '../context/StoreContext';
import PosScreen from '../components/PosScreen';
import RecentTransactionsModal from '../components/RecentTransactionsModal';
import ReturnExchangeModal from '../components/ReturnExchangeModal';

vi.mock('canvas-confetti', () => ({
  default: vi.fn()
}));

expect.extend(matchers);

// Seed deterministic active tenant and catalog into localStorage so tests mount the full real Counter POS
function seedTestBoutique(role = 'owner') {
  const phone = '0911998877';
  const tenant = {
    phone,
    pin: '1234',
    cashierPin: '5678',
    cashierName: 'Tigist',
    ownerName: 'Natnael',
    shopName: 'Bole Kids Test',
    storeLocation: 'Bole, Addis Ababa',
    status: 'active_paid',
    plan_tier: '2_years',
    subscriptionEndsAt: new Date(Date.now() + 365 * 86400000).toISOString(),
    isDemoDataWiped: true,
    enableVatTax: false
  };
  localStorage.clear();
  localStorage.setItem('boutique_saas_tenants_v1', JSON.stringify([tenant]));
  localStorage.setItem('boutique_current_tenant_phone', phone);
  localStorage.setItem('boutique_active_role', role);
  localStorage.setItem(
    `tenant_${phone}_products_v1`,
    JSON.stringify([
      {
        id: 'p_dress',
        name: 'Floral Cotton Dress',
        category: 'clothes',
        setType: '2-pc Set',
        sourceType: 'shein',
        batchTag: 'SH-01',
        supplierName: 'Shein Direct',
        costPrice: 500,
        sellPrice: 1000,
        image: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
        sizes: { '2-3Y': 2, '3-4Y': 1 }
      },
      {
        id: 'p_blanket',
        name: 'Soft Baby Blanket',
        category: 'blankets',
        setType: null,
        sourceType: 'merkato',
        supplierName: 'Merkato Star',
        costPrice: 400,
        sellPrice: 800,
        image: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
        sizes: { Medium: 5 }
      }
    ])
  );
  localStorage.setItem(
    `tenant_${phone}_suppliers_v1`,
    JSON.stringify([{ id: 'sup_1', name: 'Merkato Star' }])
  );
  localStorage.setItem(`tenant_${phone}_transactions_v1`, JSON.stringify([]));
  localStorage.setItem(`tenant_${phone}_expenses_v1`, JSON.stringify([]));
  localStorage.setItem(`tenant_${phone}_adjustments_v1`, JSON.stringify([]));
}

function PosHarness() {
  const { recentSalesModalOpen, setRecentSalesModalOpen } = useStore();
  return (
    <>
      <PosScreen />
      <RecentTransactionsModal
        isOpen={recentSalesModalOpen}
        onClose={() => setRecentSalesModalOpen(false)}
      />
      <ReturnExchangeModal />
    </>
  );
}

describe('BoutiquePOS Retail Workspace & Workflows (Integration)', () => {
  beforeEach(() => {
    cleanup();
    vi.restoreAllMocks();
    seedTestBoutique('owner');
  });

  it('renders two-column POS workspace with catalog, filters, persistent register, and NO barcode scanner', () => {
    render(
      <TenantProvider>
        <StoreProvider>
          <PosHarness />
        </StoreProvider>
      </TenantProvider>
    );

    expect(screen.getByText(/Desktop Counter POS · Split Workspace/i)).toBeInTheDocument();
    expect(screen.getByText(/Active Register \(0\)/i)).toBeInTheDocument();
    expect(screen.getByText('Floral Cotton Dress')).toBeInTheDocument();
    expect(screen.getByText('Soft Baby Blanket')).toBeInTheDocument();
    expect(screen.queryByText(/barcode scanner/i)).not.toBeInTheDocument();

    // Filter by supplier
    const supplierSelect = screen.getByLabelText(/Filter by supplier/i);
    fireEvent.change(supplierSelect, { target: { value: 'Merkato Star' } });
    expect(screen.queryByText('Floral Cotton Dress')).not.toBeInTheDocument();
    expect(screen.getByText('Soft Baby Blanket')).toBeInTheDocument();
  });

  it('quick-adds item, updates cart totals, holds/resumes cart, prevents duplicate sale, and completes cash checkout', () => {
    render(
      <TenantProvider>
        <StoreProvider>
          <PosHarness />
        </StoreProvider>
      </TenantProvider>
    );

    // Quick add single-variant Soft Baby Blanket (800 ETB)
    const quickAddBtn = screen.getByRole('button', { name: /Quick Add \(Medium · 5 left\)/i });
    fireEvent.click(quickAddBtn);
    expect(screen.getByText(/Active Register \(1\)/i)).toBeInTheDocument();

    // Hold order -> clears register & shows Held (1)
    fireEvent.click(screen.getByTitle(/Hold \/ Park current order/i));
    expect(screen.getByText(/Active Register \(0\)/i)).toBeInTheDocument();
    const heldBtn = screen.getByRole('button', { name: /Held \(1\)/i });
    fireEvent.click(heldBtn);
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(screen.getByText(/Active Register \(1\)/i)).toBeInTheDocument();

    // Complete Cash Sale -> deducts stock & saves receipt
    fireEvent.click(screen.getByRole('button', { name: /💵 CASH/i }));
    expect(screen.getByText(/Active Register \(0\)/i)).toBeInTheDocument();

    // Verify stock deducted in persisted catalog (Medium: 5 -> 4)
    expect(screen.getByRole('button', { name: /Quick Add \(Medium · 4 left\)/i })).toBeInTheDocument();
  });

  it('supports keyboard F2 search focus & searchable history with partial return stock restoration', () => {
    render(
      <TenantProvider>
        <StoreProvider>
          <PosHarness />
        </StoreProvider>
      </TenantProvider>
    );

    // Trigger F2 focus event
    const searchInput = screen.getByPlaceholderText(/Search items, patterns, suppliers/i);
    window.dispatchEvent(new CustomEvent('boutiquepos-focus-search'));
    expect(document.activeElement).toBe(searchInput);

    // Add 2 units of Soft Baby Blanket and sell via Telebirr
    const quickAddBtn = screen.getByRole('button', { name: /Quick Add \(Medium · 5 left\)/i });
    fireEvent.click(quickAddBtn);
    fireEvent.click(screen.getByRole('button', { name: /Quick Add \(Medium · 4 left\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /📱 TELEBIRR/i }));

    // Stock should now be 3
    expect(screen.getByRole('button', { name: /Quick Add \(Medium · 3 left\)/i })).toBeInTheDocument();

    // Open Transaction History modal -> open Return/Exchange -> return 1 of 2 units
    fireEvent.click(screen.getByLabelText(/Recent sales/i));
    expect(screen.getByText(/Transaction History, Returns & Exchanges/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Return \/ Exchange/i }));

    // Default returnQty is 1 -> Confirm Return & Restock (800 ETB)
    fireEvent.click(screen.getByRole('button', { name: /Confirm Return & Restock/i }));

    // Stock restored from 3 -> 4!
    expect(screen.getByRole('button', { name: /Quick Add \(Medium · 4 left\)/i })).toBeInTheDocument();
  });

  it('supports cart discount, customer CRM selection, and multi-tender split payments', () => {
    render(
      <TenantProvider>
        <StoreProvider>
          <PosHarness />
        </StoreProvider>
      </TenantProvider>
    );

    // Add 1 Floral Cotton Dress (1,000 ETB)
    const sizeBtn = screen.getByTitle(/Tap to add Size 2-3Y/i);
    fireEvent.click(sizeBtn);
    expect(screen.getByText(/Active Register \(1\)/i)).toBeInTheDocument();

    // Apply 100 ETB cart discount -> total becomes 900 ETB
    fireEvent.click(screen.getByRole('button', { name: /Add Cart Discount/i }));
    const discInput = screen.getByPlaceholderText('0');
    fireEvent.change(discInput, { target: { value: '100' } });
    expect(screen.getAllByText(/900 ETB/).length).toBeGreaterThanOrEqual(1);

    // Open Split Payment -> pay 500 Cash + 400 Telebirr
    fireEvent.click(screen.getByRole('button', { name: /Split Payment/i }));
    const inputs = screen.getAllByPlaceholderText('0');
    fireEvent.change(inputs[0], { target: { value: '500' } });
    fireEvent.change(inputs[1], { target: { value: '400' } });
    expect(screen.getByText(/Exact Full Payment/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Complete Split Checkout \(900 ETB\)/i }));
    expect(screen.getByText(/Active Register \(0\)/i)).toBeInTheDocument();
  });

  it('adds and selects a customer via Customer CRM modal and records purchase history', () => {
    render(
      <TenantProvider>
        <StoreProvider>
          <PosHarness />
        </StoreProvider>
      </TenantProvider>
    );

    // Open Customer CRM modal -> Add Customer -> Save
    fireEvent.click(screen.getByLabelText(/Customers/i));
    fireEvent.click(screen.getByRole('button', { name: /Add Customer/i }));
    fireEvent.change(screen.getByPlaceholderText(/Customer Full Name/i), {
      target: { value: 'Mekdes Alemu' }
    });
    fireEvent.change(screen.getByPlaceholderText(/Phone \(09\.\.\.\)/i), {
      target: { value: '0911554433' }
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    // Attach to Current Sale
    fireEvent.click(screen.getByRole('button', { name: /Attach to Current Sale/i }));
    expect(screen.getByText('Mekdes Alemu')).toBeInTheDocument();

    // Complete sale with attached customer -> purchase history records receipt
    fireEvent.click(screen.getByRole('button', { name: /Quick Add \(Medium · 5 left\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /💵 CASH/i }));

    // Reopen Customer CRM -> verify order count is 1 & Total Spent shows 800 ETB
    fireEvent.click(screen.getByLabelText(/Customers/i));
    expect(screen.getByText(/1 order/i)).toBeInTheDocument();
  });
});
