import React, { useState } from 'react';
import {
  Cpu,
  KeyRound,
  Search,
  RefreshCw,
  Ban,
  ArrowRightLeft,
  CalendarPlus,
  X,
  CheckCircle2,
  ShieldAlert
} from 'lucide-react';

export function AdminDevicesTab({
  devicesRegistry = [],
  licensesRegistry = [],
  onExtendDevice,
  onRevokeDevice,
  onTransferDevice
}) {
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'active' | 'trial' | 'expired' | 'deactivated'
  const [search, setSearch] = useState('');
  const [inspectDevice, setInspectDevice] = useState(null);
  const [transferSource, setTransferSource] = useState(null);
  const [toDeviceId, setToDeviceId] = useState('');
  const [toDeviceName, setToDeviceName] = useState('Replacement POS Terminal');
  const [transferReason, setTransferReason] = useState('Hardware upgrade / broken phone replacement');
  const [extendDays, setExtendDays] = useState(30);
  const [feedback, setFeedback] = useState(null);

  const normalizedFilter = statusFilter.toLowerCase();
  const filteredDevices = devicesRegistry.filter((d) => {
    const devStatus = String(d.status || '').toLowerCase();
    if (normalizedFilter !== 'all') {
      if (normalizedFilter === 'deactivated') {
        if (devStatus !== 'deactivated' && devStatus !== 'transferred') return false;
      } else if (devStatus !== normalizedFilter) {
        return false;
      }
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        String(d.device_id || '').toLowerCase().includes(q) ||
        String(d.tenant_phone || '').toLowerCase().includes(q) ||
        String(d.shop_name || '').toLowerCase().includes(q) ||
        String(d.device_name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const statusCounts = {
    all: devicesRegistry.length,
    active: devicesRegistry.filter((d) => d.status === 'active').length,
    trial: devicesRegistry.filter((d) => d.status === 'trial').length,
    expired: devicesRegistry.filter((d) => d.status === 'expired').length,
    deactivated: devicesRegistry.filter((d) => d.status === 'deactivated' || d.status === 'transferred').length
  };

  const handleConfirmTransfer = async (e) => {
    e.preventDefault();
    if (!transferSource || !toDeviceId.trim()) return;
    await onTransferDevice({
      phone: transferSource.tenant_phone,
      fromDeviceId: transferSource.device_id,
      toDeviceId: toDeviceId.trim(),
      toDeviceName: toDeviceName.trim() || 'Replacement Terminal',
      reason: transferReason.trim(),
      initiatedBy: 'super_admin'
    });
    setFeedback(`Transferred ${transferSource.device_id} → ${toDeviceId.trim()}`);
    setTransferSource(null);
    setToDeviceId('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-amber-400" />
            <span>Registered Devices & Cryptographic Licenses</span>
          </h2>
          <p className="text-xs text-stone-400">
            Inspect physical `device_id` bindings, extend or revoke licenses, and manage hardware transfers.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search device ID, phone, or boutique..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-900 border border-stone-800 text-xs text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `All (${statusCounts.all})` },
          { id: 'active', label: `Active (${statusCounts.active})` },
          { id: 'trial', label: `Trial (${statusCounts.trial})` },
          { id: 'expired', label: `Expired (${statusCounts.expired})` },
          { id: 'deactivated', label: `Deactivated (${statusCounts.deactivated})` }
        ].map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setStatusFilter(pill.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
              statusFilter === pill.id
                ? 'bg-amber-500 text-stone-950 border-amber-400'
                : 'bg-stone-900 text-stone-300 border-stone-800 hover:border-stone-700'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-700/60 text-emerald-200 text-xs flex items-center justify-between">
          <span className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-emerald-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Devices Table */}
      <div className="bg-stone-900/90 border border-stone-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-950/90 text-stone-400 uppercase text-[10px] tracking-wider border-b border-stone-800">
              <tr>
                <th className="py-3 px-4">Device & Platform</th>
                <th className="py-3 px-4">Boutique / Owner</th>
                <th className="py-3 px-4">Status & Tier</th>
                <th className="py-3 px-4">Last Verified</th>
                <th className="py-3 px-4 text-right">Overrides</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/70">
              {filteredDevices.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-stone-500">
                    No matching devices in this filter.
                  </td>
                </tr>
              ) : (
                filteredDevices.map((dev) => {
                  const statusColor =
                    dev.status === 'active'
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                      : dev.status === 'trial'
                      ? 'bg-sky-950 text-sky-300 border-sky-700'
                      : dev.status === 'expired'
                      ? 'bg-amber-950 text-amber-300 border-amber-700'
                      : 'bg-red-950 text-red-300 border-red-800';

                  return (
                    <tr key={dev.device_id} className="hover:bg-stone-800/40 transition">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-white text-[11px]">{dev.device_id}</div>
                        <div className="text-[11px] text-stone-400">
                          {dev.device_name || 'POS Terminal'} &bull;{' '}
                          <span className="uppercase font-semibold">{dev.platform || 'web'}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-stone-100">{dev.shop_name || 'Boutique'}</div>
                        <div className="font-mono text-[11px] text-stone-400">{dev.tenant_phone}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black border uppercase ${statusColor}`}>
                          {dev.status}
                        </span>
                        <div className="text-[11px] text-stone-400 mt-1">
                          Tier: <strong className="text-stone-200">{dev.plan_tier || 'trial'}</strong>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[11px] text-stone-300">
                        <div>
                          Verified:{' '}
                          {dev.last_verified_at
                            ? new Date(dev.last_verified_at).toLocaleDateString()
                            : '—'}
                        </div>
                        {dev.expires_at && (
                          <div className="text-stone-400">
                            Expires: {new Date(dev.expires_at).toLocaleDateString()}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={async () => {
                            await onExtendDevice(dev.device_id, 30, dev.plan_tier);
                            setFeedback(`Extended license for ${dev.device_id} (+30 days)`);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/70 font-bold inline-flex items-center gap-1"
                          title="Extend License +30 Days"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>Extend</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTransferSource(dev);
                            setToDeviceId(`dev_${Date.now().toString(36)}`);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 font-bold inline-flex items-center gap-1"
                          title="Transfer License to Another Device"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400" />
                          <span>Transfer</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setInspectDevice(dev)}
                          className="px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-sky-300 border border-stone-700 font-bold inline-flex items-center gap-1"
                          title="Inspect Public Key & Signatures"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Key</span>
                        </button>
                        {dev.status !== 'deactivated' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await onRevokeDevice(dev.device_id, 'Manual Super Admin Revocation');
                              setFeedback(`Revoked device ${dev.device_id}`);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-red-950 hover:bg-red-900 text-red-300 border border-red-800/70 font-bold inline-flex items-center gap-1"
                            title="Revoke Device License"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Revoke</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Public Key Modal */}
      {inspectDevice && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-700 rounded-2xl max-w-lg w-full p-5 space-y-4">
            <div className="flex justify-between items-center border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2 text-white font-black text-sm">
                <KeyRound className="w-4 h-4 text-sky-400" />
                <span>Device Public Key & Signed License Metadata</span>
              </div>
              <button type="button" onClick={() => setInspectDevice(null)} className="text-stone-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="p-3 bg-stone-950 rounded-xl border border-stone-800 space-y-1">
                <div><span className="text-stone-400">Device ID:</span> <span className="font-mono text-white">{inspectDevice.device_id}</span></div>
                <div><span className="text-stone-400">Shop Phone:</span> <span className="font-mono text-amber-300">{inspectDevice.tenant_phone}</span></div>
                <div><span className="text-stone-400">Status:</span> <span className="font-bold text-white uppercase">{inspectDevice.status}</span></div>
                <div><span className="text-stone-400">Signing Standard:</span> <span className="font-mono text-emerald-300">ECDSA P-256 (ES256)</span></div>
              </div>
              <div className="p-3 bg-stone-950 rounded-xl border border-stone-800">
                <div className="text-stone-400 font-bold mb-1">Device Public Key / Key ID:</div>
                <pre className="text-[11px] font-mono text-sky-300 whitespace-pre-wrap break-all">
                  {inspectDevice.public_key || 'No client key registered yet (using server ES256 envelope verification)'}
                </pre>
              </div>
              <div className="p-3 bg-stone-950 rounded-xl border border-stone-800">
                <div className="text-stone-400 font-bold mb-1">
                  Latest Issued Licenses ({licensesRegistry.filter((l) => l.device_id === inspectDevice.device_id).length}):
                </div>
                {licensesRegistry.filter((l) => l.device_id === inspectDevice.device_id).slice(0, 2).map((lic) => (
                  <div key={lic.id} className="text-[11px] font-mono text-stone-300 border-t border-stone-800 pt-1 mt-1">
                    {lic.id} &bull; {lic.plan_tier} &bull; exp {lic.expires_at?.slice(0, 10)}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <div className="flex items-center gap-1.5 mr-auto">
                <select
                  value={extendDays}
                  onChange={(e) => setExtendDays(Number(e.target.value))}
                  className="px-2 py-1.5 rounded-lg bg-stone-800 border border-stone-700 text-xs text-white"
                >
                  <option value={30}>+30 Days (1M)</option>
                  <option value={90}>+90 Days (3M)</option>
                  <option value={180}>+180 Days (6M)</option>
                  <option value={365}>+365 Days (1Y)</option>
                  <option value={730}>+730 Days (2Y)</option>
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    await onExtendDevice(inspectDevice.device_id, extendDays);
                    setFeedback(`Extended ${inspectDevice.device_id} by ${extendDays} days`);
                    setInspectDevice(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-stone-950 font-black text-xs"
                >
                  Apply Extension
                </button>
              </div>
              <button
                type="button"
                onClick={() => setInspectDevice(null)}
                className="px-4 py-1.5 rounded-lg bg-stone-800 text-white font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Device Modal */}
      {transferSource && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmTransfer}
            className="bg-stone-900 border border-stone-700 rounded-2xl max-w-md w-full p-5 space-y-4"
          >
            <div className="flex justify-between items-center border-b border-stone-800 pb-3">
              <div className="flex items-center gap-2 font-black text-sm text-white">
                <ArrowRightLeft className="w-4 h-4 text-amber-400" />
                <span>Admin Device License Transfer</span>
              </div>
              <button type="button" onClick={() => setTransferSource(null)} className="text-stone-400">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-800/60 text-[11px] text-amber-200 flex gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400" />
              <span>
                Source device <strong>{transferSource.device_id}</strong> will be immediately deactivated and its signed license revoked before issuing a fresh license to the new terminal.
              </span>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-stone-400 font-bold mb-1">Destination Device ID</label>
                <input
                  type="text"
                  required
                  value={toDeviceId}
                  onChange={(e) => setToDeviceId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-stone-400 font-bold mb-1">New Terminal Label</label>
                <input
                  type="text"
                  value={toDeviceName}
                  onChange={(e) => setToDeviceName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white"
                />
              </div>
              <div>
                <label className="block text-stone-400 font-bold mb-1">Transfer Audit Reason</label>
                <input
                  type="text"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-stone-950 border border-stone-800 text-white"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTransferSource(null)}
                className="flex-1 py-2 rounded-xl bg-stone-800 text-stone-300 font-bold text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs inline-flex items-center justify-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Revoke & Transfer License</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
