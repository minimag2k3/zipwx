import { useState, useEffect, useRef } from 'react';
import {
  Cpu, HardDrive, Network, Zap, Box, Plus, X, ChevronDown, ChevronUp,
  Trash2, Pencil, Check, Server,
} from 'lucide-react';

const ROW_H = 30; // px per rack unit
const STORAGE_KEY = 'rack-builder-v1';

const CATEGORIES = {
  compute: { label: 'Compute', icon: Cpu, color: '#22d3ee' },
  storage: { label: 'Storage', icon: HardDrive, color: '#f59e0b' },
  network: { label: 'Network', icon: Network, color: '#a78bfa' },
  power: { label: 'Power', icon: Zap, color: '#fb7185' },
  other: { label: 'Other', icon: Box, color: '#94a3b8' },
};

const seedDevices = [
  {
    id: 'd1', name: 'Unraid Server', category: 'compute', units: 4, startRow: 0,
    services: [
      { id: 's1', name: 'Home Assistant', note: 'core + ha-mcp' },
      { id: 's2', name: 'Ollama', note: 'RTX 4060' },
      { id: 's3', name: 'Open WebUI', note: '' },
      { id: 's4', name: 'Portainer', note: '' },
      { id: 's5', name: 'Plex', note: '' },
    ],
  },
  {
    id: 'd2', name: 'Gaming Rig', category: 'compute', units: 4, startRow: 4,
    services: [
      { id: 's6', name: 'Whisper', note: 'GPU transcription, RX 6800' },
    ],
  },
  {
    id: 'd3', name: 'Network Switch', category: 'network', units: 1, startRow: 8,
    services: [
      { id: 's7', name: 'Omada Controller', note: 'TP-Link SDN' },
    ],
  },
  {
    id: 'd4', name: 'UPS', category: 'power', units: 2, startRow: 9,
    services: [],
  },
];

let idCounter = 1000;
const nextId = (prefix) => `${prefix}${idCounter++}`;

function findFreeSlot(devices, rackSize, units, excludeId) {
  const occ = new Array(rackSize).fill(false);
  devices.forEach((d) => {
    if (d.id === excludeId) return;
    for (let r = d.startRow; r < d.startRow + d.units; r++) occ[r] = true;
  });
  for (let start = 0; start <= rackSize - units; start++) {
    let ok = true;
    for (let r = start; r < start + units; r++) {
      if (occ[r]) { ok = false; break; }
    }
    if (ok) return start;
  }
  return -1;
}

function RailColumn({ count }) {
  return (
    <div className="w-3 flex-shrink-0 bg-black/40 flex flex-col">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ height: ROW_H }} className="flex items-center justify-center">
          <div className="w-1 h-1 rounded-full bg-white/15" />
        </div>
      ))}
    </div>
  );
}

function EmptySlot({ top, rackSize }) {
  const uNumber = rackSize - top;
  return (
    <div style={{ height: ROW_H }} className="flex items-center px-3 text-[10px] font-mono text-slate-600">
      U{uNumber} · open
    </div>
  );
}

function DeviceBlock({ device, selected, onClick }) {
  const cat = CATEGORIES[device.category];
  const Icon = cat.icon;
  return (
    <div
      onClick={onClick}
      style={{
        height: device.units * ROW_H,
        borderLeftColor: cat.color,
        backgroundColor: selected ? `${cat.color}22` : 'rgba(255,255,255,0.03)',
        boxShadow: selected ? `inset 0 0 0 1px ${cat.color}` : 'none',
      }}
      className="flex items-center gap-2 px-3 border-l-4 cursor-pointer transition-colors"
    >
      <Icon size={14} style={{ color: cat.color }} />
      <span className="text-sm font-medium truncate flex-1">{device.name}</span>
      {device.services.length > 0 && (
        <span className="text-[10px] font-mono text-slate-500">{device.services.length} svc</span>
      )}
      <span className="text-xs font-mono text-slate-400">{device.units}U</span>
    </div>
  );
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      return {
        rackSize: data.rackSize || 24,
        devices: Array.isArray(data.devices) ? data.devices : seedDevices,
      };
    }
  } catch {
    // nothing saved yet, keep seed
  }
  return { rackSize: 24, devices: seedDevices };
}

export default function RackBuilder() {
  const [rackSize, setRackSize] = useState(() => loadSavedState().rackSize);
  const [devices, setDevices] = useState(() => loadSavedState().devices);
  const [selectedId, setSelectedId] = useState(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('compute');
  const [newUnits, setNewUnits] = useState(1);
  const [formError, setFormError] = useState('');
  const [sizeError, setSizeError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('compute');
  const [editUnits, setEditUnits] = useState(1);
  const [editError, setEditError] = useState('');

  const [serviceDrafts, setServiceDrafts] = useState({});
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const confirmTimer = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ rackSize, devices }));
    } catch {
      // ignore save errors
    }
  }, [rackSize, devices]);

  const usedU = devices.reduce((sum, d) => sum + d.units, 0);
  const freeU = rackSize - usedU;

  const usageByCategory = Object.keys(CATEGORIES)
    .map((key) => ({ key, units: devices.filter((d) => d.category === key).reduce((s, d) => s + d.units, 0) }))
    .filter((c) => c.units > 0);

  function handleAddDevice() {
    const name = newName.trim();
    if (!name) { setFormError("Name the gear before adding it."); return; }
    const slot = findFreeSlot(devices, rackSize, newUnits, null);
    if (slot === -1) {
      setFormError(`No ${newUnits}U gap left. Free up space or grow the rack.`);
      return;
    }
    const device = { id: nextId('d'), name, category: newCategory, units: newUnits, startRow: slot, services: [] };
    setDevices((prev) => [...prev, device]);
    setNewName(''); setNewCategory('compute'); setNewUnits(1);
    setFormError(''); setShowAddForm(false);
    setSelectedId(device.id);
  }

  function handleDeleteDevice(id) {
    setDevices((prev) => prev.filter((d) => d.id !== id));
    if (selectedId === id) setSelectedId(null);
    if (editingId === id) setEditingId(null);
    setConfirmDeleteId(null);
  }

  function requestDelete(id) {
    if (confirmDeleteId === id) { handleDeleteDevice(id); return; }
    setConfirmDeleteId(id);
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    confirmTimer.current = setTimeout(() => setConfirmDeleteId(null), 3000);
  }

  function startEdit(d) {
    setEditingId(d.id);
    setEditName(d.name);
    setEditCategory(d.category);
    setEditUnits(d.units);
    setEditError('');
  }

  function saveEdit(d) {
    const name = editName.trim();
    if (!name) { setEditError("Name can't be empty."); return; }
    let startRow = d.startRow;
    if (editUnits !== d.units) {
      const occ = new Array(rackSize).fill(false);
      devices.forEach((other) => {
        if (other.id === d.id) return;
        for (let r = other.startRow; r < other.startRow + other.units; r++) occ[r] = true;
      });
      let fits = startRow + editUnits <= rackSize;
      if (fits) {
        for (let r = startRow; r < startRow + editUnits; r++) {
          if (occ[r]) { fits = false; break; }
        }
      }
      if (!fits) {
        const slot = findFreeSlot(devices, rackSize, editUnits, d.id);
        if (slot === -1) {
          setEditError(`No room to resize to ${editUnits}U. Free up space first.`);
          return;
        }
        startRow = slot;
      }
    }
    setDevices((prev) => prev.map((item) => (item.id === d.id
      ? { ...item, name, category: editCategory, units: editUnits, startRow }
      : item)));
    setEditingId(null);
    setEditError('');
  }

  function handleRackSizeChange(size) {
    const maxRow = devices.reduce((m, d) => Math.max(m, d.startRow + d.units), 0);
    if (size < maxRow) {
      setSizeError(`Free up space below U${maxRow} before shrinking the rack.`);
      return;
    }
    setSizeError('');
    setRackSize(size);
  }

  function updateDraft(deviceId, field, value) {
    setServiceDrafts((prev) => ({
      ...prev,
      [deviceId]: { ...(prev[deviceId] || { name: '', note: '' }), [field]: value },
    }));
  }

  function addService(deviceId) {
    const draft = serviceDrafts[deviceId] || { name: '', note: '' };
    const name = (draft.name || '').trim();
    if (!name) return;
    setDevices((prev) => prev.map((d) => (d.id === deviceId
      ? { ...d, services: [...d.services, { id: nextId('s'), name, note: (draft.note || '').trim() }] }
      : d)));
    setServiceDrafts((prev) => ({ ...prev, [deviceId]: { name: '', note: '' } }));
  }

  function removeService(deviceId, serviceId) {
    setDevices((prev) => prev.map((d) => (d.id === deviceId
      ? { ...d, services: d.services.filter((s) => s.id !== serviceId) }
      : d)));
  }

  // build rack visual rows
  const rackRows = [];
  {
    let i = 0;
    while (i < rackSize) {
      const dev = devices.find((d) => d.startRow === i);
      if (dev) { rackRows.push({ type: 'device', device: dev }); i += dev.units; }
      else { rackRows.push({ type: 'empty', top: i }); i += 1; }
    }
  }

  const sortedDevices = [...devices].sort((a, b) => a.startRow - b.startRow);

  return (
    <div
      className="min-h-screen text-slate-100"
      style={{ background: 'linear-gradient(180deg, #0a0e16 0%, #0d1424 45%, #0a0e16 100%)' }}
    >
      <div className="max-w-md mx-auto px-4 py-6">
        <header className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Server size={20} className="text-cyan-400" />
            <h1 className="text-lg font-semibold tracking-tight">Rack Builder</h1>
          </div>
          <select
            value={rackSize}
            onChange={(e) => handleRackSizeChange(Number(e.target.value))}
            className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-sm font-mono"
          >
            {[12, 16, 24, 27, 42].map((n) => (
              <option key={n} value={n} className="bg-slate-900">{n}U</option>
            ))}
          </select>
        </header>

        {sizeError && <p className="text-xs text-rose-400 mb-2">{sizeError}</p>}

        <div className="mb-4">
          <div className="flex justify-between text-xs text-slate-400 font-mono mb-1">
            <span>{usedU}U used</span>
            <span>{freeU}U free</span>
          </div>
          <div className="h-2 rounded-full bg-white/5 overflow-hidden flex">
            {usageByCategory.map((c) => (
              <div
                key={c.key}
                style={{ width: `${(c.units / rackSize) * 100}%`, backgroundColor: CATEGORIES[c.key].color }}
              />
            ))}
          </div>
        </div>

        <button
          onClick={() => { setShowAddForm((s) => !s); setFormError(''); }}
          className="w-full flex items-center justify-center gap-2 mb-4 py-2.5 rounded-xl border border-dashed border-white/15 text-sm text-slate-300 transition-colors active:border-cyan-400/50 active:text-cyan-300"
        >
          <Plus size={16} /> {showAddForm ? 'Cancel' : 'Add gear'}
        </button>

        {showAddForm && (
          <div className="mb-4 p-3 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md space-y-3">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Device name"
              className="w-full bg-black/20 border border-white/10 rounded-lg px-2.5 py-1.5 text-sm placeholder-slate-500"
            />
            <div className="flex gap-1.5 flex-wrap">
              {Object.entries(CATEGORIES).map(([key, c]) => {
                const Icon = c.icon;
                const active = newCategory === key;
                return (
                  <button
                    key={key}
                    onClick={() => setNewCategory(key)}
                    style={{
                      borderColor: active ? c.color : 'rgba(255,255,255,0.1)',
                      backgroundColor: active ? `${c.color}22` : 'transparent',
                      color: active ? c.color : '#94a3b8',
                    }}
                    className="text-xs px-2 py-1 rounded-lg border flex items-center gap-1"
                  >
                    <Icon size={12} /> {c.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400">Size</span>
              <div className="flex items-center gap-2">
                <button onClick={() => setNewUnits((u) => Math.max(1, u - 1))} className="w-7 h-7 rounded-lg bg-white/5 border border-white/10">−</button>
                <span className="font-mono text-sm w-8 text-center">{newUnits}U</span>
                <button onClick={() => setNewUnits((u) => Math.min(8, u + 1))} className="w-7 h-7 rounded-lg bg-white/5 border border-white/10">+</button>
              </div>
            </div>
            {formError && <p className="text-xs text-rose-400">{formError}</p>}
            <button
              onClick={handleAddDevice}
              className="w-full py-2 rounded-lg bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 text-sm font-medium"
            >
              Add to rack
            </button>
          </div>
        )}

        <div className="flex rounded-xl overflow-hidden border border-white/10 bg-black/30 mb-5">
          <RailColumn count={rackSize} />
          <div className="flex-1 divide-y divide-white/5">
            {rackRows.map((row, i) => (row.type === 'device'
              ? (
                <DeviceBlock
                  key={row.device.id}
                  device={row.device}
                  selected={selectedId === row.device.id}
                  onClick={() => setSelectedId((id) => (id === row.device.id ? null : row.device.id))}
                />
              )
              : <EmptySlot key={`empty-${i}`} top={row.top} rackSize={rackSize} />
            ))}
          </div>
          <RailColumn count={rackSize} />
        </div>

        <div className="space-y-2 pb-6">
          {sortedDevices.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-6">No gear racked yet. Tap "Add gear" to get started.</p>
          )}
          {sortedDevices.map((device) => {
            const cat = CATEGORIES[device.category];
            const Icon = cat.icon;
            const expanded = selectedId === device.id;
            const isEditing = editingId === device.id;
            const topU = rackSize - device.startRow;
            const bottomU = topU - device.units + 1;
            const draft = serviceDrafts[device.id] || { name: '', note: '' };

            return (
              <div key={device.id} className="rounded-xl bg-white/5 border border-white/10 backdrop-blur-md overflow-hidden">
                <button
                  onClick={() => setSelectedId((id) => (id === device.id ? null : device.id))}
                  className="w-full flex items-center gap-3 px-3 py-3 text-left"
                >
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${cat.color}22` }}>
                    <Icon size={16} style={{ color: cat.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{device.name}</div>
                    <div className="text-xs text-slate-400 font-mono">
                      {cat.label} · {device.units}U · U{bottomU === topU ? topU : `${bottomU}-${topU}`}
                    </div>
                  </div>
                  {expanded ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
                </button>

                {expanded && (
                  <div className="px-3 pb-3 space-y-3 border-t border-white/5 pt-3">
                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full bg-black/20 border border-white/10 rounded-lg px-2.5 py-1.5 text-sm"
                        />
                        <div className="flex gap-1.5 flex-wrap">
                          {Object.entries(CATEGORIES).map(([key, c]) => {
                            const CIcon = c.icon;
                            const active = editCategory === key;
                            return (
                              <button
                                key={key}
                                onClick={() => setEditCategory(key)}
                                style={{
                                  borderColor: active ? c.color : 'rgba(255,255,255,0.1)',
                                  backgroundColor: active ? `${c.color}22` : 'transparent',
                                  color: active ? c.color : '#94a3b8',
                                }}
                                className="text-xs px-2 py-1 rounded-lg border flex items-center gap-1"
                              >
                                <CIcon size={12} /> {c.label}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-slate-400">Size</span>
                          <div className="flex items-center gap-2">
                            <button onClick={() => setEditUnits((u) => Math.max(1, u - 1))} className="w-7 h-7 rounded-lg bg-white/5 border border-white/10">−</button>
                            <span className="font-mono text-sm w-8 text-center">{editUnits}U</span>
                            <button onClick={() => setEditUnits((u) => Math.min(8, u + 1))} className="w-7 h-7 rounded-lg bg-white/5 border border-white/10">+</button>
                          </div>
                        </div>
                        {editError && <p className="text-xs text-rose-400">{editError}</p>}
                        <div className="flex gap-2">
                          <button onClick={() => saveEdit(device)} className="flex-1 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 text-sm flex items-center justify-center gap-1">
                            <Check size={14} /> Save
                          </button>
                          <button onClick={() => { setEditingId(null); setEditError(''); }} className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300 text-sm">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <button onClick={() => startEdit(device)} className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-300">
                          <Pencil size={12} /> Edit
                        </button>
                        <button
                          onClick={() => requestDelete(device.id)}
                          className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg border ${confirmDeleteId === device.id ? 'bg-rose-500/20 border-rose-400/40 text-rose-300' : 'bg-white/5 border-white/10 text-slate-300'}`}
                        >
                          <Trash2 size={12} /> {confirmDeleteId === device.id ? 'Confirm delete' : 'Remove'}
                        </button>
                      </div>
                    )}

                    <div>
                      <div className="text-xs uppercase tracking-wide text-slate-500 mb-1.5">Running here</div>
                      {device.services.length === 0 && <p className="text-xs text-slate-500">Nothing logged yet.</p>}
                      <div className="space-y-1.5">
                        {device.services.map((s) => (
                          <div key={s.id} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-black/20">
                            <div className="min-w-0">
                              <span className="text-sm">{s.name}</span>
                              {s.note && <span className="text-xs text-slate-500 ml-2">{s.note}</span>}
                            </div>
                            <button onClick={() => removeService(device.id, s.id)} className="text-slate-500 flex-shrink-0">
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2 mt-2">
                        <input
                          value={draft.name}
                          onChange={(e) => updateDraft(device.id, 'name', e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') addService(device.id); }}
                          placeholder="Container / service"
                          className="flex-1 bg-black/20 border border-white/10 rounded-lg px-2.5 py-1.5 text-sm placeholder-slate-500"
                        />
                        <input
                          value={draft.note}
                          onChange={(e) => updateDraft(device.id, 'note', e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') addService(device.id); }}
                          placeholder="Note"
                          className="w-20 bg-black/20 border border-white/10 rounded-lg px-2.5 py-1.5 text-sm placeholder-slate-500"
                        />
                        <button onClick={() => addService(device.id)} className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/30 text-cyan-300">
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
