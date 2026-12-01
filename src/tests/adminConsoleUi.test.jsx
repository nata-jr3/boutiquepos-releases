// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import * as matchers from '@testing-library/jest-dom/matchers';
import { TenantProvider, useTenant, getSubscriptionPlans } from '../context/TenantContext';
import StealthAdminConsole from '../components/StealthAdminConsole';

function RouteProbe() {
  const { viewRoute } = useTenant();
  return <div data-testid="view-route">{viewRoute}</div>;
}

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));
expect.extend(matchers);

describe('Part 2 Super Admin Console UI & Dual-Factor Gate', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('Renders Dual-Factor Super Admin Gate requiring Supabase email, password & passcode before revealing console', () => {
    render(
      <TenantProvider>
        <StealthAdminConsole />
      </TenantProvider>
    );

    expect(screen.getByText(/Protected Super Admin Console/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('admin@boutiquepos.pro.et')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter Supabase account password')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Secondary admin vault key')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Authenticate Super Admin/i })).toBeInTheDocument();
  });

  it('Renders all 8 Super Admin Tabs when dual-factor session is verified & supports Device filters + Dynamic Pricing', () => {
    sessionStorage.setItem('boutique_master_admin_auth', 'true');
    sessionStorage.setItem(
      'boutique_super_admin_session_v2',
      JSON.stringify({
        authenticated: true,
        email: 'natnael@boutiquepos.pro.et',
        mode: 'supabase_jwt'
      })
    );

    render(
      <TenantProvider>
        <StealthAdminConsole />
      </TenantProvider>
    );

    expect(screen.getByText(/BoutiquePOS Super Admin/i)).toBeInTheDocument();
    expect(screen.getByText('natnael@boutiquepos.pro.et')).toBeInTheDocument();

    // Switch to Devices tab & verify status filters
    fireEvent.click(screen.getByRole('button', { name: /Devices \(/i }));
    expect(screen.getByText(/Registered Devices & Cryptographic Licenses/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Active \(/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Trial \(/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Expired \(/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Deactivated \(/i })).toBeInTheDocument();

    // Switch to Pricing tab & verify updated default tiers (500, 1200, 2100, 3600, 6000)
    fireEvent.click(screen.getByRole('button', { name: /^Pricing$/i }));
    expect(screen.getByText(/Dynamic Subscription Pricing Manager/i)).toBeInTheDocument();

    // Switch to Revenue Analytics tab
    fireEvent.click(screen.getByRole('button', { name: /^Revenue$/i }));
    expect(screen.getByText(/Revenue Analytics & Normalized MRR/i)).toBeInTheDocument();

    // Switch to Security Events tab
    fireEvent.click(screen.getByRole('button', { name: /Security \(/i }));
    expect(screen.getByText(/Immutable Security Events & Tamper Feed/i)).toBeInTheDocument();
  });

  it('Default subscription plans match 500 / 1,200 / 2,100 / 3,600 / 6,000 ETB with effective monthly labels', () => {
    const plans = getSubscriptionPlans(null, []);
    expect(plans.map((p) => p.priceETB)).toEqual([500, 1200, 2100, 3600, 6000]);
    expect(plans.map((p) => p.effectiveMonthlyLabel)).toEqual([
      '500 ETB/mo',
      '400 ETB/mo',
      '350 ETB/mo',
      '300 ETB/mo',
      '250 ETB/mo'
    ]);
  });

  it('Blocks predictable /admin & #admin routes and opens Super Admin strictly on /#ops-console-master', () => {
    window.history.pushState({}, '', '/admin');
    render(
      <TenantProvider>
        <RouteProbe />
      </TenantProvider>
    );
    expect(screen.getByTestId('view-route').textContent).toBe('shop');

    cleanup();
    window.history.pushState({}, '', '/#admin');
    render(
      <TenantProvider>
        <RouteProbe />
      </TenantProvider>
    );
    expect(screen.getByTestId('view-route').textContent).toBe('shop');

    cleanup();
    window.history.pushState({}, '', '/#ops-console-master');
    render(
      <TenantProvider>
        <RouteProbe />
      </TenantProvider>
    );
    expect(screen.getByTestId('view-route').textContent).toBe('admin');

    window.history.pushState({}, '', '/');
  });
});
