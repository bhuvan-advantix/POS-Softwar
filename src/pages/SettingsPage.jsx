import { useState, useEffect, useCallback } from 'react';
import {
  Save, Award, Percent, Banknote, ShieldCheck, Printer, Users as UsersIcon,
  UserPlus, Key, Trash2, Edit2, X, Check, Clock, History, AlertTriangle,
  ChevronRight, Building2, LogIn, LogOut, Timer, Calendar, Coffee
} from 'lucide-react';
import useBillingStore from '../stores/billingStore';
import { getUsers, addUser, updateUserPassword, deleteUser, getShiftLogs } from '../db';
import toast from 'react-hot-toast';

const SETTINGS_PAGES = [
  { id: 'billing',   label: 'Billing Dashboard' },
  { id: 'kot',       label: 'KOT Display' },
  { id: 'products',  label: 'Products' },
  { id: 'customers', label: 'Customers' },
  { id: 'reports',   label: 'Reports' },
  { id: 'settings',  label: 'Settings' },
];

const TABS = [
  { id: 'shop',    label: 'Shop Info',     icon: Building2 },
  { id: 'billing', label: 'Bill Template', icon: Printer },
  { id: 'loyalty', label: 'Loyalty',       icon: Award },
  { id: 'staff',   label: 'Staff',         icon: UsersIcon },
];

// ─── Confirm Modal ────────────────────────────────────────────────────────────
function ConfirmModal({ message, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-[500] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-orange-100 flex items-center gap-3 bg-orange-50">
          <div className="w-9 h-9 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-orange-500" />
          </div>
          <h3 className="font-black text-sm uppercase tracking-widest text-gray-800">Confirm Action</h3>
        </div>
        <div className="p-5">
          <p className="text-sm text-gray-600 font-medium leading-relaxed">{message}</p>
          <div className="flex gap-3 mt-5">
            <button onClick={onCancel} className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-black text-xs uppercase tracking-widest transition-colors">
              Cancel
            </button>
            <button onClick={onConfirm} className="flex-1 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-xl font-black text-xs uppercase tracking-widest transition-colors shadow-lg shadow-red-100">
              Confirm
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Shift Log Modal ──────────────────────────────────────────────────────────
function ShiftLogModal({ focusUser, onClose }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  const loadLogs = useCallback(async (date) => {
    setLoading(true);
    try {
      const all = await getShiftLogs({ date });
      setLogs(focusUser ? all.filter(l => l.user_name === focusUser.name) : all);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [focusUser]);

  useEffect(() => { loadLogs(selectedDate); }, [selectedDate, loadLogs]);

  const fmtTime = (dt) => dt
    ? new Date(dt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    : null;

  const calcMins = (login, logout) => {
    if (!login) return 0;
    return Math.max(0, Math.floor(((logout ? new Date(logout) : new Date()) - new Date(login)) / 60000));
  };

  const fmtDuration = (mins) => {
    if (mins < 1) return '< 1 min';
    const h = Math.floor(mins / 60), m = mins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  // Group by staff
  const staffMap = {};
  logs.forEach(log => {
    const name = log.user_name || 'Unknown';
    if (!staffMap[name]) staffMap[name] = { sessions: [], totalMins: 0 };
    const mins = calcMins(log.login_time, log.logout_time);
    staffMap[name].sessions.push({ ...log, mins });
    staffMap[name].totalMins += mins;
  });
  const staffList = Object.entries(staffMap);
  const grandTotalMins = staffList.reduce((s, [, d]) => s + d.totalMins, 0);

  return (
    <div className="fixed inset-0 z-[300] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[88vh]">

        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-[#1E5CD4] rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center">
              <History className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-sm uppercase tracking-widest text-white">
                Shift Report {focusUser ? `— ${focusUser.name}` : '— All Staff'}
              </h3>
              <p className="text-[10px] font-bold text-blue-200 uppercase tracking-widest mt-0.5">
                Login / Logout Records
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="bg-white/20 border border-white/30 rounded-xl px-3 py-1.5 text-xs font-bold text-white outline-none focus:bg-white/30 [color-scheme:dark]"
            />
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center text-white/60 hover:text-white hover:bg-white/20 rounded-lg transition-colors">
              <X className="w-4 h-4" strokeWidth={3} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-48 text-gray-400 text-sm font-bold">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-2 border-[#1E5CD4] border-t-transparent rounded-full animate-spin" />
                Loading shift data...
              </div>
            </div>
          ) : staffList.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 gap-3">
              <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center">
                <Clock className="w-7 h-7 text-gray-300" />
              </div>
              <p className="text-sm font-bold text-gray-400">No shift records for {selectedDate}</p>
              <p className="text-xs text-gray-300 font-semibold">Try selecting a different date</p>
            </div>
          ) : (
            <div className="p-5 space-y-4">
              {staffList.map(([name, data]) => (
                <div key={name} className="border border-gray-200 rounded-2xl overflow-hidden">

                  {/* Staff banner */}
                  <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#EEF4FB] to-white">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#1E5CD4] flex items-center justify-center text-white font-black text-sm uppercase shadow-md shadow-blue-200">
                        {name.substring(0, 2)}
                      </div>
                      <div>
                        <p className="text-sm font-black text-gray-900 uppercase tracking-wide">{name}</p>
                        <p className="text-[10px] font-bold text-gray-400 mt-0.5">
                          {data.sessions.length} session{data.sessions.length !== 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1">Total Time</p>
                      <div className="bg-[#1E5CD4] text-white px-3 py-1 rounded-lg font-black text-sm">
                        {fmtDuration(data.totalMins)}
                      </div>
                    </div>
                  </div>

                  {/* Sessions */}
                  <div className="divide-y divide-gray-50 bg-white">
                    {data.sessions.map((s, idx) => {
                      const isActive = !s.logout_time;
                      return (
                        <div key={idx} className={`px-4 py-3 flex items-center gap-4 ${isActive ? 'bg-green-50/50' : ''}`}>
                          {/* Index bubble */}
                          <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-500 font-black text-[10px] flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>

                          {/* Timeline */}
                          <div className="flex-1 grid grid-cols-2 gap-3">
                            {/* Login */}
                            <div className="flex items-center gap-2 bg-green-50 border border-green-100 rounded-xl px-3 py-2">
                              <LogIn className="w-3.5 h-3.5 text-green-600 shrink-0" />
                              <div>
                                <p className="text-[9px] font-black text-green-600 uppercase tracking-widest">Clocked In</p>
                                <p className="text-xs font-black text-gray-800 mt-0.5">{fmtTime(s.login_time) || '—'}</p>
                              </div>
                            </div>
                            {/* Logout */}
                            <div className={`flex items-center gap-2 rounded-xl px-3 py-2 border ${isActive ? 'bg-orange-50 border-orange-100' : 'bg-red-50/50 border-red-100'}`}>
                              <LogOut className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-orange-500' : 'text-red-400'}`} />
                              <div>
                                <p className={`text-[9px] font-black uppercase tracking-widest ${isActive ? 'text-orange-600' : 'text-red-500'}`}>Clocked Out</p>
                                <p className={`text-xs font-black mt-0.5 ${isActive ? 'text-orange-600' : 'text-gray-800'}`}>
                                  {isActive ? 'Active Now' : fmtTime(s.logout_time)}
                                </p>
                              </div>
                              {isActive && <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse ml-auto shrink-0" />}
                            </div>
                          </div>

                          {/* Duration pill */}
                          <div className={`shrink-0 px-3 py-1.5 rounded-xl font-black text-xs tabular-nums min-w-[54px] text-center ${isActive ? 'bg-orange-100 text-orange-700' : 'bg-[#EEF4FB] text-[#1E5CD4]'}`}>
                            {fmtDuration(s.mins)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {staffList.length > 0 && (
          <div className="border-t border-gray-100 px-6 py-3 flex items-center justify-between bg-gray-50/60 rounded-b-2xl">
            <div className="flex items-center gap-2 text-gray-400">
              <Calendar className="w-3.5 h-3.5" />
              <span className="text-xs font-bold">{selectedDate} · {logs.length} total session{logs.length !== 1 ? 's' : ''}</span>
            </div>
            <div className="flex items-center gap-2">
              <Timer className="w-3.5 h-3.5 text-[#1E5CD4]" />
              <span className="text-xs font-black text-gray-700">
                Grand Total: <span className="text-[#1E5CD4]">{fmtDuration(grandTotalMins)}</span>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Settings Page ───────────────────────────────────────────────────────
export default function SettingsPage() {
  const { settings, updateSettings, setSettingsDirty } = useBillingStore();
  const [activeTab, setActiveTab] = useState('shop');

  const [formData, setFormData] = useState({
    shop_name: '',
    shop_phone: '',
    shop_address: '',
    gstin: '',
    print_template: 'thermal',
    loyalty_enabled: false,
    loyalty_earn_rate: 100,
    loyalty_earn_points: 1,
    loyalty_redeem_value: 1,
  });
  const [isSaving, setIsSaving] = useState(false);

  // Staff
  const [users, setUsers] = useState([]);
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState({ name: '', password: '', allowed_pages: [], shift_start: '', shift_end: '' });
  const [confirmModal, setConfirmModal] = useState(null);
  const [shiftLogUser, setShiftLogUser] = useState(null);
  const [showShiftLog, setShowShiftLog] = useState(false);

  useEffect(() => { loadUsers(); }, []);

  useEffect(() => {
    if (settings) {
      setFormData({
        shop_name:            settings.shop_name            || '',
        shop_phone:           settings.shop_phone           || '',
        shop_address:         settings.shop_address         || '',
        gstin:                settings.gstin                || '',
        print_template:       settings.print_template       || 'thermal',
        loyalty_enabled:      settings.loyalty_enabled === 'true' || settings.loyalty_enabled === true,
        loyalty_earn_rate:    settings.loyalty_earn_rate    || 100,
        loyalty_earn_points:  settings.loyalty_earn_points  || 1,
        loyalty_redeem_value: settings.loyalty_redeem_value || 1,
      });
      setTimeout(() => setSettingsDirty(false), 50);
    }
  }, [settings]);

  const loadUsers = async () => {
    try { setUsers(await getUsers() || []); } catch (e) { console.error(e); }
  };

  const handleChange = (changes) => {
    setFormData(prev => ({ ...prev, ...changes }));
    setSettingsDirty(true);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateSettings({
        ...settings, ...formData,
        loyalty_enabled:      formData.loyalty_enabled ? 'true' : 'false',
        loyalty_earn_rate:    parseFloat(formData.loyalty_earn_rate)    || 100,
        loyalty_earn_points:  parseFloat(formData.loyalty_earn_points)  || 1,
        loyalty_redeem_value: parseFloat(formData.loyalty_redeem_value) || 1,
      });
      setSettingsDirty(false);
      toast.success('Settings Saved Successfully');
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const openUserModal = (u = null) => {
    const ALL_PAGES = SETTINGS_PAGES.map(p => p.id);
    if (u) {
      setEditingUser(u);
      // Admin always gets all pages shown as checked
      const pages = u.role === 'admin'
        ? ALL_PAGES
        : (u.allowed_pages ? u.allowed_pages.split(',').map(p => p.trim()).filter(Boolean) : ['billing', 'kot']);
      setUserForm({ name: u.name, password: '', allowed_pages: pages, shift_start: u.shift_start || '', shift_end: u.shift_end || '' });
    } else {
      setEditingUser(null);
      setUserForm({ name: '', password: '', allowed_pages: ALL_PAGES, shift_start: '', shift_end: '' });
    }
    setShowUserModal(true);
  };

  const saveUser = async () => {
    if (!userForm.name.trim()) return toast.error('Name is required');
    if (!editingUser && !userForm.password) return toast.error('PIN is required for new users');
    if (userForm.password && userForm.password.length !== 4) return toast.error('PIN must be exactly 4 digits');
    if (userForm.allowed_pages.length === 0) return toast.error('Select at least one page access');
    try {
      if (editingUser) {
        await updateUserPassword({
          id: editingUser.id, name: userForm.name.trim(),
          password: userForm.password || undefined,
          allowed_pages: userForm.allowed_pages.join(','),
          shift_start: userForm.shift_start || null,
          shift_end:   userForm.shift_end   || null,
        });
        toast.success('Staff updated successfully');
      } else {
        await addUser({
          name: userForm.name.trim(), password: userForm.password, role: 'cashier',
          allowed_pages: userForm.allowed_pages.join(','),
          shift_start: userForm.shift_start || null, shift_end: userForm.shift_end || null,
        });
        toast.success('Staff created successfully');
      }
      setShowUserModal(false);
      loadUsers();
    } catch {
      toast.error('Failed to save staff');
    }
  };

  const delUser = (id, role, name) => {
    if (role === 'admin') return toast.error('Cannot delete the Admin account');
    setConfirmModal({
      message: `Are you sure you want to delete "${name}"? This cannot be undone.`,
      onConfirm: async () => {
        await deleteUser({ id });
        toast.success('Staff deleted');
        loadUsers();
        setConfirmModal(null);
      },
    });
  };

  const togglePageAccess = (pageId) => {
    setUserForm(prev => ({
      ...prev,
      allowed_pages: prev.allowed_pages.includes(pageId)
        ? prev.allowed_pages.filter(p => p !== pageId)
        : [...prev.allowed_pages, pageId],
    }));
  };

  // ─── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="flex-1 overflow-y-auto bg-[#EEF4FB]">
      {/* ── Page Header ── */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between sticky top-0 z-10 shadow-sm">
        <div>
          <h1 className="text-lg font-black text-gray-900 tracking-tight">System Settings</h1>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Configure your POS preferences</p>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center gap-2 bg-[#1E5CD4] hover:bg-[#1546A6] text-white px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-widest transition-all shadow-lg shadow-blue-200/50 disabled:opacity-50 active:scale-95"
        >
          <Save className="w-4 h-4" />
          {isSaving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      <div className="flex max-w-6xl mx-auto gap-0 min-h-[calc(100vh-120px)]">

        {/* ── Tab Sidebar ── */}
        <div className="w-52 shrink-0 p-4 pt-6 space-y-1">
          {TABS.map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
                  isActive
                    ? 'bg-[#1E5CD4] text-white shadow-lg shadow-blue-200/50'
                    : 'text-gray-500 hover:bg-white hover:text-[#1E5CD4] hover:shadow-sm'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-gray-400'}`} />
                <span>{tab.label}</span>
                {isActive && <ChevronRight className="w-3.5 h-3.5 ml-auto" />}
              </button>
            );
          })}
        </div>

        {/* ── Tab Content ── */}
        <div className="flex-1 p-6 pl-2 min-w-0">

          {/* ══ SHOP INFO ══ */}
          {activeTab === 'shop' && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 max-w-xl">
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-100">
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-[#1E5CD4]" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-gray-900 uppercase tracking-widest">Shop Details</h2>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Printed on every bill</p>
                </div>
              </div>
              <div className="space-y-4">
                {[
                  { label: 'Shop Name',    key: 'shop_name',  placeholder: 'e.g. My Store' },
                  { label: 'Phone Number', key: 'shop_phone', placeholder: 'e.g. +91 9876543210' },
                  { label: 'GSTIN Number', key: 'gstin',      placeholder: 'e.g. 27AAPFU0939F1ZV' },
                ].map(f => (
                  <div key={f.key}>
                    <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block mb-1.5">{f.label}</label>
                    <input
                      type="text"
                      value={formData[f.key]}
                      placeholder={f.placeholder}
                      onChange={e => handleChange({ [f.key]: e.target.value })}
                      className="w-full bg-[#F8FAFC] border-2 border-gray-200 focus:border-[#1E5CD4] rounded-xl px-4 py-2.5 text-sm font-bold text-gray-900 outline-none transition-all"
                    />
                  </div>
                ))}
                <div>
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block mb-1.5">Address</label>
                  <textarea
                    rows={3}
                    value={formData.shop_address}
                    placeholder="123 Main Street, City - 600001"
                    onChange={e => handleChange({ shop_address: e.target.value })}
                    className="w-full bg-[#F8FAFC] border-2 border-gray-200 focus:border-[#1E5CD4] rounded-xl px-4 py-2.5 text-sm font-bold text-gray-900 outline-none transition-all resize-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ══ BILL TEMPLATE ══ */}
          {activeTab === 'billing' && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 max-w-xl">
              <div className="flex items-center gap-3 mb-6 pb-4 border-b border-gray-100">
                <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center">
                  <Printer className="w-5 h-5 text-teal-600" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-gray-900 uppercase tracking-widest">Bill Template</h2>
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Select default printing format</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  {
                    id: 'thermal', label: 'Thermal', sublabel: '80mm POS Roll',
                    preview: (
                      <div className="w-12 h-16 bg-white border-2 border-gray-200 rounded shadow-sm flex flex-col items-center justify-start p-1.5 gap-1 mx-auto">
                        <div className="w-full h-1 bg-gray-200 rounded-full" />
                        <div className="w-3/4 h-1 bg-gray-200 rounded-full" />
                        <div className="w-full h-px bg-gray-300 mt-1" />
                        <div className="w-full h-1 bg-gray-100 rounded-full" />
                        <div className="w-full h-1 bg-gray-100 rounded-full" />
                        <div className="w-full h-1 bg-gray-100 rounded-full" />
                      </div>
                    ),
                  },
                  {
                    id: 'a4', label: 'A4 Bill', sublabel: 'Professional Format',
                    preview: (
                      <div className="w-14 h-16 bg-white border-2 border-gray-200 rounded shadow-sm flex flex-col p-1.5 gap-1 mx-auto">
                        <div className="w-full h-2 bg-[#1E5CD4] rounded-sm" />
                        <div className="w-full h-1 bg-gray-100 rounded-full mt-1" />
                        <div className="flex gap-1 mt-0.5">
                          <div className="flex-1 h-4 bg-gray-100 rounded-sm" />
                          <div className="flex-1 h-4 bg-gray-100 rounded-sm" />
                        </div>
                      </div>
                    ),
                  },
                ].map(t => (
                  <button
                    key={t.id}
                    onClick={() => handleChange({ print_template: t.id })}
                    className={`flex flex-col items-center gap-3 p-5 rounded-2xl border-2 transition-all ${
                      formData.print_template === t.id
                        ? 'border-[#1E5CD4] bg-[#EEF4FB] shadow-md shadow-blue-100'
                        : 'border-gray-100 hover:border-gray-200 bg-gray-50'
                    }`}
                  >
                    {t.preview}
                    <div className="text-center">
                      <p className="text-xs font-black text-gray-800 uppercase tracking-widest">{t.label}</p>
                      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">{t.sublabel}</p>
                    </div>
                    {formData.print_template === t.id && (
                      <div className="flex items-center gap-1 bg-[#1E5CD4] text-white px-2.5 py-1 rounded-full">
                        <Check className="w-3 h-3" strokeWidth={3} />
                        <span className="text-[9px] font-black uppercase tracking-widest">Active</span>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ══ LOYALTY ══ */}
          {activeTab === 'loyalty' && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 max-w-xl">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-yellow-50 flex items-center justify-center">
                    <Award className="w-5 h-5 text-yellow-600" />
                  </div>
                  <div>
                    <h2 className="text-sm font-black text-gray-900 uppercase tracking-widest">Loyalty Program</h2>
                    <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Offline points reward system</p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={formData.loyalty_enabled}
                    onChange={e => handleChange({ loyalty_enabled: e.target.checked })}
                  />
                  <div className="w-12 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-yellow-500 shadow-inner" />
                </label>
              </div>

              <div className={`space-y-5 transition-opacity duration-200 ${formData.loyalty_enabled ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
                <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-xl flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-yellow-600 shrink-0 mt-0.5" />
                  <p className="text-xs font-bold text-yellow-800">Points are linked to the customer's phone number for accuracy.</p>
                </div>

                {/* Earning Rule */}
                <div>
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest flex items-center gap-1.5 mb-2">
                    <Banknote className="w-3.5 h-3.5" /> Earning Rule
                  </label>
                  <div className="flex items-center gap-2 bg-[#F8FAFC] border-2 border-gray-200 rounded-xl px-4 py-3">
                    <span className="text-sm font-bold text-gray-500 shrink-0">Every</span>
                    <span className="text-sm font-black text-gray-700 shrink-0">{settings?.currency || '₹'}</span>
                    <input
                      type="number" min={1} value={formData.loyalty_earn_rate}
                      onChange={e => handleChange({ loyalty_earn_rate: e.target.value })}
                      className="w-20 bg-white border-2 border-gray-200 rounded-lg px-2 py-1 text-sm font-black text-center text-gray-900 outline-none focus:border-yellow-400 transition-colors"
                    />
                    <span className="text-sm font-bold text-gray-500 shrink-0">=</span>
                    <input
                      type="number" min={1} value={formData.loyalty_earn_points}
                      onChange={e => handleChange({ loyalty_earn_points: e.target.value })}
                      className="w-20 bg-white border-2 border-gray-200 rounded-lg px-2 py-1 text-sm font-black text-center text-gray-900 outline-none focus:border-yellow-400 transition-colors"
                    />
                    <span className="text-sm font-bold text-gray-500 shrink-0">pt(s)</span>
                  </div>
                  <p className="text-[10px] text-gray-400 font-bold mt-1.5 ml-1">
                    e.g. Every {settings?.currency || '₹'}{formData.loyalty_earn_rate} spent = {formData.loyalty_earn_points} point{formData.loyalty_earn_points > 1 ? 's' : ''}
                  </p>
                </div>

                {/* Redemption */}
                <div>
                  <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest flex items-center gap-1.5 mb-2">
                    <Percent className="w-3.5 h-3.5" /> Redemption Value
                  </label>
                  <div className="flex items-center gap-2 bg-[#F8FAFC] border-2 border-gray-200 rounded-xl px-4 py-3">
                    <span className="text-sm font-bold text-gray-500 shrink-0">1 Point =</span>
                    <input
                      type="number" min={0.01} step={0.01} value={formData.loyalty_redeem_value}
                      onChange={e => handleChange({ loyalty_redeem_value: e.target.value })}
                      className="w-20 bg-white border-2 border-gray-200 rounded-lg px-2 py-1 text-sm font-black text-center text-gray-900 outline-none focus:border-yellow-400 transition-colors"
                    />
                    <span className="text-sm font-bold text-gray-500 shrink-0">{settings?.currency || '₹'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══ STAFF ══ */}
          {activeTab === 'staff' && (
            <div className="space-y-4">
              {/* Staff header */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-pink-50 flex items-center justify-center">
                      <UsersIcon className="w-5 h-5 text-pink-500" />
                    </div>
                    <div>
                      <h2 className="text-sm font-black text-gray-900 uppercase tracking-widest">Staff Management</h2>
                      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-0.5">Access Control, PINs & Shift Timings</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => { setShiftLogUser(null); setShowShiftLog(true); }}
                      className="flex items-center gap-1.5 bg-[#EEF4FB] text-[#1E5CD4] hover:bg-[#1E5CD4] hover:text-white border border-[#1E5CD4]/20 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                    >
                      <History className="w-3.5 h-3.5" /> Shift Logs
                    </button>
                    <button
                      onClick={() => openUserModal(null)}
                      className="flex items-center gap-1.5 bg-pink-500 hover:bg-pink-600 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-md shadow-pink-200"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Add Staff
                    </button>
                  </div>
                </div>
              </div>

              {/* Staff Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {users.map(u => {
                  const pages = u.role === 'admin'
                    ? SETTINGS_PAGES.map(p => p.id)
                    : (u.allowed_pages || '').split(',').map(p => p.trim()).filter(Boolean);
                  return (
                    <div key={u.id} className="bg-white border border-gray-200 rounded-2xl p-4 hover:shadow-md transition-shadow group">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2.5">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-black text-sm uppercase shadow-md ${u.role === 'admin' ? 'bg-gradient-to-br from-[#1E5CD4] to-[#12419E] shadow-blue-200' : 'bg-gradient-to-br from-gray-600 to-gray-800 shadow-gray-200'}`}>
                            {u.name.substring(0, 2)}
                          </div>
                          <div>
                            <p className="text-xs font-black text-gray-900 uppercase">{u.name}</p>
                            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full ${u.role === 'admin' ? 'bg-blue-100 text-[#1E5CD4]' : 'bg-gray-100 text-gray-500'}`}>
                              {u.role}
                            </span>
                          </div>
                        </div>
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                          <button title="Shift History" onClick={() => { setShiftLogUser(u); setShowShiftLog(true); }} className="p-1.5 bg-[#EEF4FB] text-[#1E5CD4] hover:bg-[#1E5CD4] hover:text-white rounded-lg transition-colors">
                            <History className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => openUserModal(u)} className="p-1.5 bg-gray-100 text-gray-500 hover:bg-[#1E5CD4] hover:text-white rounded-lg transition-colors">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {u.role !== 'admin' && (
                            <button onClick={() => delUser(u.id, u.role, u.name)} className="p-1.5 bg-gray-100 text-gray-500 hover:bg-red-500 hover:text-white rounded-lg transition-colors">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Shift timing */}
                      {(u.shift_start || u.shift_end) && (
                        <div className="flex items-center gap-1.5 mb-2.5 bg-[#EEF4FB] border border-blue-100 rounded-lg px-2.5 py-1.5">
                          <Coffee className="w-3 h-3 text-[#1E5CD4] shrink-0" />
                          <span className="text-[9px] font-black text-[#1E5CD4] uppercase tracking-widest">
                            {u.shift_start || '--:--'} → {u.shift_end || '--:--'}
                          </span>
                        </div>
                      )}

                      {/* Pages */}
                      <div className="pt-2.5 border-t border-gray-100">
                        <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1.5">
                          {u.role === 'admin' ? 'Full Access (All Pages)' : 'Permitted Pages'}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {pages.map(p => {
                            const pg = SETTINGS_PAGES.find(sp => sp.id === p);
                            if (!pg) return null;
                            return (
                              <span key={p} className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${u.role === 'admin' ? 'bg-blue-50 text-[#1E5CD4] border border-blue-100' : 'bg-gray-100 text-gray-600 border border-gray-200'}`}>
                                {pg.label}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Staff Create/Edit Modal ── */}
      {showUserModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-[440px] overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-[#EEF4FB] to-white">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#1E5CD4] flex items-center justify-center">
                  <Key className="w-4 h-4 text-white" />
                </div>
                <h3 className="font-black text-sm uppercase tracking-widest text-gray-800">
                  {editingUser ? 'Edit Staff' : 'New Staff Login'}
                </h3>
              </div>
              <button onClick={() => setShowUserModal(false)} className="text-gray-400 hover:text-red-500 p-1 rounded-lg transition-colors">
                <X className="w-4 h-4" strokeWidth={3} />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* Name */}
              <div>
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block mb-1.5">Staff Name</label>
                <input
                  type="text" value={userForm.name}
                  onChange={e => setUserForm({ ...userForm, name: e.target.value })}
                  className="w-full bg-[#F8FAFC] border-2 border-gray-200 focus:border-[#1E5CD4] rounded-xl px-4 py-2.5 text-sm font-bold text-gray-900 outline-none transition-all"
                  placeholder="e.g. Cashier 1"
                />
              </div>

              {/* PIN */}
              <div>
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block mb-1.5">
                  {editingUser ? 'New 4-Digit PIN (leave blank to keep)' : '4-Digit Login PIN'}
                </label>
                <input
                  type="password" maxLength={4} value={userForm.password}
                  onChange={e => setUserForm({ ...userForm, password: e.target.value.replace(/\D/g, '') })}
                  className="w-full text-center tracking-[0.5em] bg-[#F8FAFC] border-2 border-gray-200 focus:border-[#1E5CD4] rounded-xl px-4 py-2.5 text-xl font-black text-gray-900 outline-none transition-all"
                  placeholder="****"
                />
              </div>

              {/* Shift Timings */}
              <div>
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block mb-2 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Shift Timings (Optional)
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] font-black text-green-600 uppercase tracking-widest block mb-1">Shift Start</label>
                    <input type="time" value={userForm.shift_start} onChange={e => setUserForm({ ...userForm, shift_start: e.target.value })}
                      className="w-full bg-[#F8FAFC] border-2 border-gray-200 focus:border-green-400 rounded-xl px-3 py-2 text-sm font-bold text-gray-900 outline-none transition-all" />
                  </div>
                  <div>
                    <label className="text-[9px] font-black text-red-500 uppercase tracking-widest block mb-1">Shift End</label>
                    <input type="time" value={userForm.shift_end} onChange={e => setUserForm({ ...userForm, shift_end: e.target.value })}
                      className="w-full bg-[#F8FAFC] border-2 border-gray-200 focus:border-red-400 rounded-xl px-3 py-2 text-sm font-bold text-gray-900 outline-none transition-all" />
                  </div>
                </div>
              </div>

              {/* Page Access */}
              <div>
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest block mb-2">Page Access</label>
                <div className="grid grid-cols-2 gap-2">
                  {SETTINGS_PAGES.map(page => {
                    const isOn = userForm.allowed_pages.includes(page.id);
                    return (
                      <button
                        key={page.id}
                        onClick={() => togglePageAccess(page.id)}
                        className={`flex items-center gap-2 border-2 rounded-xl px-3 py-2 transition-all ${
                          isOn ? 'border-[#1E5CD4] bg-[#EEF4FB] text-[#1E5CD4]' : 'border-gray-200 bg-gray-50 text-gray-500 hover:border-gray-300'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${isOn ? 'bg-[#1E5CD4] border-[#1E5CD4]' : 'bg-white border-gray-300'}`}>
                          {isOn && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                        </div>
                        <span className="text-[9px] font-black uppercase tracking-widest text-left leading-tight">{page.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                onClick={saveUser}
                className="w-full mt-2 bg-[#1E5CD4] hover:bg-[#1546A6] text-white font-black text-xs uppercase tracking-widest py-3 rounded-xl shadow-lg shadow-blue-200 transition-all active:scale-95"
              >
                {editingUser ? 'Update Staff Profile' : 'Create Staff Login'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Shift Log Modal ── */}
      {showShiftLog && (
        <ShiftLogModal
          focusUser={shiftLogUser}
          onClose={() => { setShowShiftLog(false); setShiftLogUser(null); }}
        />
      )}

      {/* ── Confirm Modal ── */}
      {confirmModal && (
        <ConfirmModal
          message={confirmModal.message}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}
    </div>
  );
}
