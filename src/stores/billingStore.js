/**
 * src/stores/billingStore.js
 * Zustand store — reactive in-memory UI state.
 * Persistence (save/load) → src/db.js → SQLite via Electron IPC.
 * Falls back to localStorage when running in browser dev mode.
 */

import { create } from 'zustand'
import * as db from '../db'

export const CATEGORY_COLORS = {
  'All': '#1565C0',
  'Electronics': '#1565C0',
  'Food & Drinks': '#2E7D32',
  'Clothing': '#6A1B9A',
  'Cosmetics': '#AD1457',
  'Stationery': '#E65100',
  'Others': '#37474F',
}

const defaultSettings = {
  shop_name: 'My Shop',
  shop_address: '123 Main Street, City - 600001',
  shop_phone: '+91 9876543210',
  gstin: '33ABCDE1234F1Z5',
  thank_you_msg: 'Thank you for shopping with us! Visit Again.',
  currency: '₹',
}

const useBillingStore = create((set, get) => ({
  // ── Data from DB ────────────────────────────────────────────────────────────
  products:  [],
  settings:  defaultSettings,
  holdBills: [],
  billNumber: 1001,

  // ── Live cart / session state ────────────────────────────────────────────────
  cartItems:        [],
  customer:         { name: '', phone: '', address: '', landmark: '', pincode: '' },
  paymentMode:      'cash',
  orderType:        'retail',
  tableNo:          'Table 1',
  waiterName:       '',
  deliveryPartner:  'Own Delivery',
  scheduledDate:    '',
  scheduledTime:    '',
  deliveryFee:      0,
  packingCharge:    0,
  billDiscount:     0,
  billDiscountType: 'flat',
  gstEnabled:       false,
  isKotEnabled:     true,
  isKotUrgent:      false,
  shiftUser:        null,
  shiftId:          null,
  
  // Loyalty
  pointsRedeemed:   0,
  customerPoints:   0,

  // UI State
  settingsDirty:    false,
  setSettingsDirty: (val) => set({ settingsDirty: val }),

  // ── Init — load all data from SQLite ────────────────────────────────────────
  init: async () => {
    try {
      const [products, settings, holdBills, nextNum] = await Promise.all([
        db.getProducts(),
        db.getSettings(),
        db.getHoldBills(),
        db.getNextBillNumber(),
      ])
      // Normalize product fields (SQLite uses tax_percent, UI uses tax)
      const normalizedProducts = (products || []).map(p => ({
        ...p,
        tax: p.tax_percent ?? p.tax ?? 0,
      }))
      set({
        products:  normalizedProducts,
        settings:  settings  || defaultSettings,
        holdBills: holdBills || [],
        billNumber: nextNum  || 1001,
      })
    } catch (e) {
      console.warn('[Store] init failed, using defaults:', e.message)
    }
  },

  // ── Cart actions ────────────────────────────────────────────────────────────
  addToCart: (product) => set((state) => {
    const existing = state.cartItems.find(i => i.id === product.id)
    if (existing) {
      return { cartItems: state.cartItems.map(i => i.id === product.id ? { ...i, qty: i.qty + 1 } : i) }
    }
    return { cartItems: [...state.cartItems, { ...product, qty: 1, itemDiscount: 0, itemDiscountType: 'flat', note: '' }] }
  }),

  removeFromCart: (id) => set((state) => ({ cartItems: state.cartItems.filter(i => i.id !== id) })),

  updateQty: (id, qty) => set((state) => ({
    cartItems: qty <= 0
      ? state.cartItems.filter(i => i.id !== id)
      : state.cartItems.map(i => i.id === id ? { ...i, qty } : i)
  })),

  updateItemDiscount: (id, discount, type) => set((state) => ({
    cartItems: state.cartItems.map(i =>
      i.id === id ? { ...i, itemDiscount: parseFloat(discount) || 0, itemDiscountType: type } : i
    )
  })),

  updateItemNote: (id, note) => set((state) => ({
    cartItems: state.cartItems.map(i => i.id === id ? { ...i, note } : i)
  })),

  // ── Order metadata setters ───────────────────────────────────────────────────
  setCustomer: async (customerData) => {
    set((state) => ({ customer: { ...state.customer, ...customerData } }))
    // If phone changes, try to fetch their points
    if (customerData.phone !== undefined) {
      const phone = customerData.phone
      if (phone && phone.length >= 10) {
        const cust = await db.getCustomerByPhone({ phone })
        if (cust) {
          set({ 
            customer: { ...get().customer, name: cust.name || '', address: cust.address || '', landmark: cust.landmark || '', pincode: cust.pincode || '' },
            customerPoints: cust.points || 0
          })
        } else {
          set({ customerPoints: 0 })
        }
      } else {
        set({ customerPoints: 0, pointsRedeemed: 0 })
      }
    }
  },
  setPaymentMode:     (mode)           => set({ paymentMode: mode }),
  setOrderType:       (type)           => set({ orderType: type }),
  setTableNo:         (no)             => set({ tableNo: no }),
  setWaiterName:      (name)           => set({ waiterName: name }),
  setDeliveryPartner: (partner)        => set({ deliveryPartner: partner }),
  setScheduledDate:   (date)           => set({ scheduledDate: date }),
  setScheduledTime:   (time)           => set({ scheduledTime: time }),
  setDeliveryFee:     (fee)            => set({ deliveryFee: parseFloat(fee) || 0 }),
  setPackingCharge:   (charge)         => set({ packingCharge: parseFloat(charge) || 0 }),
  setBillDiscount:    (discount, type) => set({ billDiscount: parseFloat(discount) || 0, billDiscountType: type }),
  setGstEnabled:      (val)            => set({ gstEnabled: val }),
  setKotEnabled:      (val)            => set({ isKotEnabled: val }),
  setKotUrgent:       (val)            => set({ isKotUrgent: val }),
  setPointsRedeemed:  (val)            => set({ pointsRedeemed: parseFloat(val) || 0 }),

  // ── Shift login/logout ───────────────────────────────────────────────────────
  setShiftUser: async (objOrName) => {
    if (!objOrName) {
      const { shiftId } = get()
      if (shiftId) await db.logoutShift({ shift_id: shiftId })
      set({ shiftUser: null, shiftId: null })
      return
    }
    const name = typeof objOrName === 'string' ? objOrName : objOrName.name;
    const users = await db.getUsers()
    const user  = users.find(u => u.name === name)
    const result = await db.loginShift({ user_id: user?.id || null, user_name: name })
    const baseUser = user || (typeof objOrName === 'object' ? objOrName : { name })
    // Ensure allowed_pages is never null so access guards always work correctly
    const ALL_PAGES = 'billing,kot,products,customers,reports,settings'
    const shiftUserObj = {
      ...baseUser,
      allowed_pages: baseUser.allowed_pages || (baseUser.role === 'admin' ? ALL_PAGES : ALL_PAGES),
    }
    set({ shiftUser: shiftUserObj, shiftId: result?.shift_id || null })
  },

  // ── Clear cart after save ────────────────────────────────────────────────────
  clearCart: () => set({
    cartItems:        [],
    customer:         { name: '', phone: '', address: '', landmark: '', pincode: '' },
    paymentMode:      'cash',
    scheduledDate:    '',
    scheduledTime:    '',
    deliveryFee:      0,
    packingCharge:    0,
    billDiscount:     0,
    billDiscountType: 'flat',
    isKotUrgent:      false,
    pointsRedeemed:   0,
    customerPoints:   0,
  }),

  // ── Hold bill → save to SQLite ───────────────────────────────────────────────
  holdBill: async () => {
    const state = get()
    if (!state.cartItems.length) return
    
    if (state.isKotEnabled) {
      try {
        await db.saveKot({
          tokenNo: String(state.billNumber % 100 === 0 ? 100 : state.billNumber % 100).padStart(2, '0'),
          orderType: state.orderType,
          tableNo: state.tableNo,
          isUrgent: state.isKotUrgent,
          items: state.cartItems.map(i => ({ name: i.name, qty: i.qty, note: i.note, image: i.image, category: i.category })),
        })
      } catch(kotErr) {
        console.warn('[KOT] holdBill KOT save failed (non-fatal):', kotErr)
      }
    }

    await db.saveHoldBill({
      orderType:        state.orderType,
      tableNo:          state.tableNo,
      waiterName:       state.waiterName,
      customer:         state.customer,
      paymentMode:      state.paymentMode,
      billDiscount:     state.billDiscount,
      billDiscountType: state.billDiscountType,
      deliveryPartner:  state.deliveryPartner,
      scheduledDate:    state.scheduledDate,
      scheduledTime:    state.scheduledTime,
      deliveryFee:      state.deliveryFee,
      packingCharge:    state.packingCharge,
      items:            state.cartItems,
      shiftUser:        state.shiftUser?.name || state.shiftUser,
    })
    const holdBills = await db.getHoldBills()
    set({
      holdBills,
      cartItems:        [],
      customer:         { name: '', phone: '', address: '', landmark: '', pincode: '' },
      scheduledDate:    '',
      scheduledTime:    '',
      deliveryFee:      0,
      packingCharge:    0,
      billDiscount:     0,
      billDiscountType: 'flat',
    })
  },

  // ── Resume hold bill ─────────────────────────────────────────────────────────
  resumeHoldBill: async (holdId) => {
    const state = get()
    const bill = state.holdBills.find(b => b.id === holdId)
    if (!bill) return
    await db.deleteHoldBill({ id: holdId })
    const holdBills = await db.getHoldBills()
    set({
      holdBills,
      cartItems:        bill.items || [],
      customer:         { name: bill.customer_name || '', phone: bill.customer_phone || '', address: '', landmark: '', pincode: '' },
      paymentMode:      bill.payment_mode  || 'cash',
      orderType:        bill.order_type    || 'retail',
      tableNo:          bill.table_no      || 'Table 1',
      waiterName:       bill.staff_name    || '',
      deliveryPartner:  bill.delivery_partner || 'Own Delivery',
      scheduledDate:    bill.scheduled_date || '',
      scheduledTime:    bill.scheduled_time || '',
      deliveryFee:      bill.delivery_fee   || 0,
      packingCharge:    bill.packing_charge || 0,
      billDiscount:     bill.bill_discount  || 0,
      billDiscountType: bill.bill_discount_type || 'flat',
    })
  },

  // ── Delete hold bill ─────────────────────────────────────────────────────────
  deleteHoldBill: async (holdId) => {
    await db.deleteHoldBill({ id: holdId })
    const holdBills = await db.getHoldBills()
    set({ holdBills })
  },

  // ── Save bill to SQLite ──────────────────────────────────────────────────────
  saveBill: async ({ cashGiven = 0, changeReturned = 0 } = {}) => {
    const state  = get()
    if (!state.cartItems || state.cartItems.length === 0) throw new Error("Cart is empty")
    
    const totals = get().getCartTotals()

    // Auto-KOT: fire and forget — never block the bill save
    if (state.isKotEnabled) {
      try {
        await db.saveKot({
          tokenNo: String(state.billNumber % 100 === 0 ? 100 : state.billNumber % 100).padStart(2, '0'),
          orderType: state.orderType,
          tableNo: state.tableNo,
          isUrgent: state.isKotUrgent,
          items: state.cartItems.map(i => ({ name: i.name, qty: i.qty, note: i.note, image: i.image, category: i.category })),
        })
      } catch (kotErr) {
        console.warn('[KOT] saveBill KOT save failed (non-fatal):', kotErr)
      }
    }

    const saved  = await db.saveBill({
      bill: {
        orderType:        state.orderType,
        tableNo:          state.tableNo,
        waiterName:       state.waiterName,
        customer:         state.customer,
        paymentMode:      state.paymentMode,
        deliveryPartner:  state.deliveryPartner,
        scheduledDate:    state.scheduledDate,
        scheduledTime:    state.scheduledTime,
        billDiscountType: state.billDiscountType,
        shiftUser:        state.shiftUser?.name || state.shiftUser,
        gstEnabled:       state.gstEnabled,
        pointsEarned:     totals.pointsEarned,
        pointsRedeemed:   totals.pointsRedeemed,
        totals,
      },
      items:          state.cartItems,
      cashGiven,
      changeReturned,
    })
    const nextNum = await db.getNextBillNumber()
    set({ billNumber: nextNum })
    get().clearCart()

    // Return a fully-shaped camelCase bill object that BillPreview can render,
    // regardless of whether we are in Electron (SQLite snake_case) or browser (localStorage camelCase).
    return {
      id:               saved?.id || saved?.bill_number || state.billNumber,
      billNumber:       state.billNumber,
      tokenNo:          String(state.billNumber % 100 === 0 ? 100 : state.billNumber % 100).padStart(2, '0'),
      orderType:        state.orderType,
      tableNo:          state.tableNo,
      waiterName:       state.waiterName,
      paymentMode:      state.paymentMode,
      customer:         state.customer,
      deliveryPartner:  state.deliveryPartner,
      scheduledDate:    state.scheduledDate,
      scheduledTime:    state.scheduledTime,
      gstEnabled:       state.gstEnabled,
      shiftUser:        state.shiftUser?.name || state.shiftUser,
      items:            state.cartItems,
      totals,
      cashGiven,
      changeReturned,
      createdAt:        new Date().toISOString(),
    }
  },

  // ── Products CRUD ────────────────────────────────────────────────────────────
  addProduct: async (data) => {
    const product = await db.addProduct({ ...data, tax_percent: data.tax || 0 })
    const normalized = { ...product, tax: product.tax_percent }
    set((state) => ({ products: [...state.products, normalized] }))
    return normalized
  },

  updateProduct: async (id, data) => {
    const product = await db.updateProduct({ id, ...data, tax_percent: data.tax || 0 })
    const normalized = { ...product, tax: product.tax_percent }
    set((state) => ({ products: state.products.map(p => p.id === id ? normalized : p) }))
    return normalized
  },

  deleteProduct: async (id) => {
    await db.deleteProduct({ id })
    set((state) => ({ products: state.products.filter(p => p.id !== id) }))
  },

  // ── Settings ─────────────────────────────────────────────────────────────────
  updateSettings: async (data) => {
    const updated = await db.updateSettings(data)
    set({ settings: updated })
    return updated
  },

  // ── Totals calculation (pure, in-memory) ─────────────────────────────────────
  getCartTotals: () => {
    const { cartItems, billDiscount, billDiscountType, gstEnabled, orderType, deliveryFee, packingCharge, settings } = get()
    let rawTotal = 0, itemDiscounts = 0, afterItemDisc = 0, totalTax = 0, totalCgst = 0, totalSgst = 0

    const isInclusive = settings?.tax_inclusive === 'true' || settings?.tax_inclusive === true

    cartItems.forEach(item => {
      const base    = item.price * item.qty
      const discAmt = item.itemDiscount > 0
        ? (item.itemDiscountType === 'percent' ? (base * item.itemDiscount) / 100 : Math.min(item.itemDiscount, base))
        : 0
      const after   = base - discAmt

      let itemBaseForTotal = after
      let itemTax = 0

      if (gstEnabled && item.tax > 0) {
        if (isInclusive) {
          itemBaseForTotal = after / (1 + (item.tax / 100))
          itemTax = after - itemBaseForTotal
        } else {
          itemTax = (after * item.tax) / 100
        }
        totalTax += itemTax
        totalCgst += itemTax / 2
        totalSgst += itemTax / 2
      }

      rawTotal += (isInclusive && gstEnabled && item.tax > 0) ? (base / (1 + (item.tax / 100))) : base
      itemDiscounts += (isInclusive && gstEnabled && item.tax > 0) ? (discAmt / (1 + (item.tax / 100))) : discAmt
      afterItemDisc += itemBaseForTotal
    })

    const billDiscAmt = billDiscount > 0
      ? (billDiscountType === 'percent' ? (afterItemDisc * billDiscount) / 100 : Math.min(billDiscount, afterItemDisc))
      : 0

    const fee     = orderType === 'delivery' ? (deliveryFee || 0) : 0
    const packing = ['delivery', 'parcel', 'retail'].includes(orderType) ? (packingCharge || 0) : 0
    
    // Calculate intermediate grand total
    let grandTotal = afterItemDisc - billDiscAmt + totalTax + fee + packing
    
    // Apply points redemption
    const { pointsRedeemed } = get()
    const isLoyaltyEnabled = settings?.loyalty_enabled === 'true' || settings?.loyalty_enabled === true
    const redeemVal = isLoyaltyEnabled ? parseFloat(settings?.loyalty_redeem_value || 1) : 0
    const pointsDiscount = (pointsRedeemed > 0 && isLoyaltyEnabled) ? pointsRedeemed * redeemVal : 0
    
    // Points discount cannot exceed grand total
    const actualPointsDiscount = Math.min(pointsDiscount, grandTotal)
    const actualPointsRedeemed = actualPointsDiscount > 0 ? (actualPointsDiscount / redeemVal) : 0
    
    grandTotal -= actualPointsDiscount

    // Compute display percentage: if all taxed items share same rate → show rate/2, else null
    const taxedRates = [...new Set(cartItems.filter(i => gstEnabled && i.tax > 0).map(i => i.tax))]
    const cgstPct = taxedRates.length === 1 ? taxedRates[0] / 2 : null
    
    // Earn points based on final grand total
    const earnRate   = parseFloat(settings?.loyalty_earn_rate   || 100)
    const earnPoints = parseFloat(settings?.loyalty_earn_points || 1)
    const pointsEarned = (isLoyaltyEnabled && earnRate > 0) ? Math.floor(grandTotal / earnRate) * earnPoints : 0

    return { 
      rawTotal, 
      itemDiscounts, 
      afterItemDisc, 
      billDiscAmt, 
      totalTax, 
      totalCgst, 
      totalSgst, 
      cgstPct,
      deliveryFee: fee, 
      packingCharge: packing, 
      pointsRedeemed: actualPointsRedeemed,
      pointsDiscount: actualPointsDiscount,
      pointsEarned,
      grandTotal 
    }
  },
}))

export default useBillingStore
