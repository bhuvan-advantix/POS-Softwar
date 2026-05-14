/**
 * db.js — React-side database helper
 * Calls window.electronAPI (Electron) when running as desktop app.
 * Falls back to localStorage for browser dev mode.
 */

const isElectron = typeof window !== 'undefined' && !!window.electronAPI;

// ─── localStorage fallback helpers (dev/browser only) ─────────────────────────
const LS = {
  get: (key, def) => { try { return JSON.parse(localStorage.getItem(key)) ?? def } catch { return def } },
  set: (key, val) => localStorage.setItem(key, JSON.stringify(val)),
};

const fallbackSettings = {
  shop_name: 'My Shop', shop_address: '123 Main Street, City - 600001',
  shop_phone: '+91 9876543210', gstin: '33ABCDE1234F1Z5',
  thank_you_msg: 'Thank you for shopping with us! Visit Again.', currency: '₹',
};

const fallbackProducts = [];

const fallbackUsers = [
  { id: 1, name: 'Admin',     password: '1234', role: 'admin' },
  { id: 2, name: 'Cashier 1', password: '0000', role: 'cashier' },
  { id: 3, name: 'Cashier 2', password: '1111', role: 'cashier' },
];

// ─── Settings ─────────────────────────────────────────────────────────────────
export async function getSettings() {
  if (isElectron) return window.electronAPI.getSettings();
  return LS.get('pos_settings', fallbackSettings);
}

export async function updateSettings(data) {
  if (isElectron) return window.electronAPI.updateSettings(data);
  LS.set('pos_settings', data);
  return data;
}

// ─── Users ────────────────────────────────────────────────────────────────────
export async function getUsers() {
  if (isElectron) return window.electronAPI.getUsers();
  return fallbackUsers.map(u => ({ id: u.id, name: u.name, role: u.role }));
}

export async function verifyUser({ name, password }) {
  if (isElectron) return window.electronAPI.verifyUser({ name, password });
  const user = fallbackUsers.find(u => u.name === name && u.password === password);
  return user ? { success: true, user: { id: user.id, name: user.name, role: user.role } } : { success: false };
}

export async function addUser(data) {
  if (isElectron) return window.electronAPI.addUser(data);
  return { id: Date.now(), ...data };
}

export async function updateUserPassword(data) {
  if (isElectron) return window.electronAPI.updateUserPassword(data);
  return { success: true };
}

export async function getShiftLogs({ date } = {}) {
  if (isElectron && window.electronAPI.getShiftLogs) return window.electronAPI.getShiftLogs({ date });
  return [];
}

export async function deleteUser(data) {
  if (isElectron) return window.electronAPI.deleteUser(data);
  return { success: true };
}

// ─── Shifts ───────────────────────────────────────────────────────────────────
export async function loginShift({ user_id, user_name }) {
  if (isElectron) return window.electronAPI.loginShift({ user_id, user_name });
  return { shift_id: Date.now() };
}

export async function logoutShift({ shift_id }) {
  if (isElectron) return window.electronAPI.logoutShift({ shift_id });
  return { success: true };
}

// ─── Customers ─────────────────────────────────────────────────────────────────
export async function getCustomerByPhone({ phone }) {
  if (isElectron && window.electronAPI.getCustomerByPhone) {
    return window.electronAPI.getCustomerByPhone({ phone });
  }
  return null; // fallback returns null in browser mode
}

// ─── Products ─────────────────────────────────────────────────────────────────
export async function getProducts() {
  if (isElectron) return window.electronAPI.getProducts();
  return LS.get('pos_products', fallbackProducts);
}

export async function addProduct(data) {
  if (isElectron) return window.electronAPI.addProduct(data);
  const products = LS.get('pos_products', fallbackProducts);
  const newProduct = { ...data, id: Date.now() };
  LS.set('pos_products', [...products, newProduct]);
  return newProduct;
}

export async function updateProduct(data) {
  if (isElectron) return window.electronAPI.updateProduct(data);
  const products = LS.get('pos_products', fallbackProducts);
  const updated = products.map(p => p.id === data.id ? { ...p, ...data } : p);
  LS.set('pos_products', updated);
  return data;
}

export async function deleteProduct({ id }) {
  if (isElectron) return window.electronAPI.deleteProduct({ id });
  const products = LS.get('pos_products', fallbackProducts);
  LS.set('pos_products', products.filter(p => p.id !== id));
  return { success: true };
}

// ─── Bill Number ──────────────────────────────────────────────────────────────
export async function getNextBillNumber() {
  if (isElectron) return window.electronAPI.getNextBillNumber();
  return LS.get('pos_bill_counter', 1001);
}

// ─── Bills ────────────────────────────────────────────────────────────────────
export async function saveBill({ bill, items, cashGiven, changeReturned }) {
  if (isElectron) return window.electronAPI.saveBill({ bill, items, cashGiven, changeReturned });
  // localStorage fallback
  const bills = LS.get('pos_bills', []);
  const counter = LS.get('pos_bill_counter', 1001);
  const nextNum = counter + 1;
  const newBill = { ...bill, id: Date.now(), bill_number: nextNum, items, created_at: new Date().toISOString() };
  LS.set('pos_bills', [...bills, newBill]);
  LS.set('pos_bill_counter', nextNum);
  return newBill;
}

export async function getBills({ date, startDate, endDate, limit } = {}) {
  if (isElectron) return window.electronAPI.getBills({ date, startDate, endDate, limit });
  const bills = LS.get('pos_bills', []);
  return bills.slice(-(limit || 100)).reverse();
}

export async function getBillById({ id }) {
  if (isElectron) return window.electronAPI.getBillById({ id });
  const bills = LS.get('pos_bills', []);
  return bills.find(b => b.id === id) || null;
}

// ─── Hold Bills (Drafts) ──────────────────────────────────────────────────────
export async function getHoldBills() {
  if (isElectron) return window.electronAPI.getHoldBills();
  return LS.get('pos_hold_bills', []);
}

export async function saveHoldBill(data) {
  if (isElectron) return window.electronAPI.saveHoldBill(data);
  const holds = LS.get('pos_hold_bills', []);
  const newHold = { ...data, id: Date.now(), held_at: new Date().toISOString() };
  LS.set('pos_hold_bills', [...holds, newHold]);
  return { id: newHold.id };
}

export async function deleteHoldBill({ id }) {
  if (isElectron) return window.electronAPI.deleteHoldBill({ id });
  const holds = LS.get('pos_hold_bills', []);
  LS.set('pos_hold_bills', holds.filter(h => h.id !== id));
  return { success: true };
}

// ─── Reports ──────────────────────────────────────────────────────────────────
export async function getDailySummary({ date } = {}) {
  if (isElectron) return window.electronAPI.getDailySummary({ date });
  const d = date || new Date().toISOString().slice(0, 10);
  const bills = LS.get('pos_bills', []).filter(b => (b.created_at || '').startsWith(d));
  return {
    date: d,
    total_bills: bills.length,
    total_revenue: bills.reduce((s, b) => s + (b.totals?.grandTotal || 0), 0),
    total_discounts: bills.reduce((s, b) => s + (b.totals?.itemDiscounts || 0) + (b.totals?.billDiscAmt || 0), 0),
    total_tax: bills.reduce((s, b) => s + (b.totals?.totalTax || 0), 0),
  };
}

export async function getMonthlySummary({ year, month } = {}) {
  if (isElectron && window.electronAPI.getMonthlySummary) return window.electronAPI.getMonthlySummary({ year, month });
  return [];
}

export async function getTopProducts({ days } = {}) {
  if (isElectron && window.electronAPI.getTopProducts) return window.electronAPI.getTopProducts({ days });
  return [];
}

export async function getShiftSummary({ date } = {}) {
  if (isElectron && window.electronAPI.getShiftSummary) return window.electronAPI.getShiftSummary({ date });
  return [];
}

// ─── KOT (Kitchen Order Tickets) ─────────────────────────────────────────────
export async function getKots() {
  if (isElectron && window.electronAPI && window.electronAPI.getKots) return window.electronAPI.getKots();
  return LS.get('pos_kots', []);
}

export async function getKotHistory({ date, startDate, endDate } = {}) {
  if (isElectron && window.electronAPI && window.electronAPI.getKotHistory) return window.electronAPI.getKotHistory({ date, startDate, endDate });
  return LS.get('pos_kots', []);
}

export async function saveKot(data) {
  if (isElectron && window.electronAPI && window.electronAPI.saveKot) return window.electronAPI.saveKot(data);
  const kots = LS.get('pos_kots', []);
  const newKot = { ...data, id: Date.now(), status: 'pending', is_urgent: data.isUrgent ? 1 : 0, created_at: new Date().toISOString() };
  LS.set('pos_kots', [...kots, newKot]);
  return newKot;
}

export async function completeKot({ id }) {
  if (isElectron && window.electronAPI && window.electronAPI.completeKot) return window.electronAPI.completeKot({ id });
  const kots = LS.get('pos_kots', []);
  LS.set('pos_kots', kots.map(k => k.id === id ? { ...k, status: 'completed', ready_at: new Date().toISOString() } : k));
  return { success: true };
}
