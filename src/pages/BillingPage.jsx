import { useState, useRef, useEffect, useMemo } from 'react';
import { X, Package, Upload, Image, Trash2, Save, Printer, FileText, Monitor, ChevronDown, Plus, Minus, Banknote, Smartphone, CreditCard, Clock, PauseCircle, Check, ScanLine, LayoutGrid, MessageSquare, UserCircle, LogOut, Lock, ShoppingBag, PlayCircle, User, Phone, AlertCircle, CheckCircle, ReceiptText, ArrowRight, Cpu, Coffee, Shirt, Sparkles, BookOpen, Search } from 'lucide-react';
import useBillingStore from '../stores/billingStore'
import toast from 'react-hot-toast'
import { Toaster } from 'react-hot-toast'
import Sidebar from '../components/Sidebar'
import TopBar from '../components/TopBar'
import KotPage from './KotPage'
import ProductsPage from './ProductsPage'
import SettingsPage from './SettingsPage'
import ReportsPage from './ReportsPage'

import { AddProductModal } from './ProductsPage'

// --- Start of BillPreview.jsx ---

function A4Bill({ bill, settings }) {
  const fmt = (n) => `${settings.currency}${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const totals = bill.totals
  const date = new Date(bill.createdAt || Date.now())
  const dateStr = date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  const timeStr = date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })

  return (
    <div id="bill-a4" style={{ fontFamily: 'Arial, sans-serif', fontSize: '12px', color: '#222', padding: '32px', maxWidth: '680px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ textAlign: 'center', borderBottom: '2px solid #1565C0', paddingBottom: '12px', marginBottom: '12px' }}>
        <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#1565C0' }}>{settings.shopName}</div>
        <div style={{ fontSize: '11px', color: '#555', marginTop: '2px' }}>{settings.shopAddress}</div>
        <div style={{ fontSize: '11px', color: '#555' }}>Ph: {settings.shopPhone} | GSTIN: {settings.gstin}</div>
      </div>

      {/* Bill Meta */}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', fontSize: '11px' }}>
        <div>
          <strong>Bill No:</strong> INV-{String(bill.billNumber).padStart(4, '0')}<br />
          <strong>Date:</strong> {dateStr} {timeStr}
          {bill.orderType === 'parcel' && <div style={{ fontSize: '14px', color: '#E65100', marginTop: '4px' }}><strong>TOKEN NO:</strong> #{bill.tokenNo}</div>}
          {bill.orderType === 'delivery' && (
            <div style={{ marginTop: '4px', fontSize: '13px' }}>
              <span style={{ color: '#E65100', fontWeight: 'bold' }}>DELIVERY</span>
              {bill.deliveryPartner && <span style={{ marginLeft: '10px' }}><strong>Partner:</strong> {bill.deliveryPartner}</span>}
              {(bill.scheduledDate || bill.scheduledTime) && <span style={{ marginLeft: '10px', color: '#6A1B9A' }}><strong>Scheduled:</strong> {[bill.scheduledDate, bill.scheduledTime].filter(Boolean).join(' ')}</span>}
              <div style={{ marginTop: '6px', fontSize: '11px', color: '#444', lineHeight: '1.5' }}>
                {bill.customer?.name && <div>Customer: {bill.customer.name}</div>}
                {bill.customer?.phone && <div>Mobile No: {bill.customer.phone}</div>}
                {bill.customer?.address && <div>Address: {bill.customer.address}</div>}
                {bill.customer?.landmark && <div>Landmark: {bill.customer.landmark}</div>}
                {bill.customer?.pincode && <div>Pincode: {bill.customer.pincode}</div>}
              </div>
            </div>
          )}
          {bill.orderType === 'dine_in' && (
            <div style={{ marginTop: '2px', fontSize: '13px' }}>
              <strong>Table:</strong> {bill.tableNo}
              {bill.waiterName && <span style={{ marginLeft: '10px' }}><strong>Staff:</strong> {bill.waiterName}</span>}
            </div>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          {bill.orderType !== 'delivery' && bill.customer?.name && <><strong>Customer:</strong> {bill.customer.name}<br /></>}
          {bill.orderType !== 'delivery' && bill.customer?.phone && <><strong>Mobile No:</strong> {bill.customer.phone}<br /></>}
          <strong>Payment:</strong> {bill.paymentMode?.toUpperCase()}
        </div>
      </div>

      {/* Items Table */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '10px' }}>
        <thead>
          <tr style={{ background: '#1565C0', color: 'white' }}>
            <th style={{ padding: '6px 8px', textAlign: 'left', fontSize: '11px' }}>#</th>
            <th style={{ padding: '6px 8px', textAlign: 'left', fontSize: '11px' }}>Item</th>
            <th style={{ padding: '6px 8px', textAlign: 'center', fontSize: '11px' }}>Code</th>
            <th style={{ padding: '6px 8px', textAlign: 'center', fontSize: '11px' }}>Qty</th>
            <th style={{ padding: '6px 8px', textAlign: 'right', fontSize: '11px' }}>Rate</th>
            <th style={{ padding: '6px 8px', textAlign: 'right', fontSize: '11px' }}>Disc</th>
            {bill.gstEnabled && <th style={{ padding: '6px 8px', textAlign: 'center', fontSize: '11px' }}>GST</th>}
            <th style={{ padding: '6px 8px', textAlign: 'right', fontSize: '11px' }}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {bill.items.map((item, idx) => {
            const base = item.price * item.qty
            const discAmt = item.itemDiscount > 0
              ? (item.itemDiscountType === 'percent' ? (base * item.itemDiscount) / 100 : Math.min(item.itemDiscount, base))
              : 0
            const after = base - discAmt
            return (
              <tr key={item.id} style={{ background: idx % 2 === 0 ? '#F0F7FF' : 'white' }}>
                <td style={{ padding: '5px 8px', textAlign: 'left' }}>{idx + 1}</td>
                <td style={{ padding: '5px 8px', textAlign: 'left', fontWeight: '500' }}>
                  <div>{item.name}</div>
                  {item.note && <div style={{ fontSize: '9px', color: '#666', fontStyle: 'italic', marginTop: '2px' }}>* {item.note}</div>}
                </td>
                <td style={{ padding: '5px 8px', textAlign: 'center', fontFamily: 'monospace', fontSize: '10px' }}>{item.code}</td>
                <td style={{ padding: '5px 8px', textAlign: 'center' }}>{item.qty}</td>
                <td style={{ padding: '5px 8px', textAlign: 'right' }}>{fmt(item.price)}</td>
                <td style={{ padding: '5px 8px', textAlign: 'right', color: discAmt > 0 ? '#2E7D32' : '#aaa' }}>
                  {discAmt > 0 ? `-${fmt(discAmt)}` : '-'}
                </td>
                {bill.gstEnabled && <td style={{ padding: '5px 8px', textAlign: 'center', color: '#1565C0' }}>{item.tax > 0 ? `${item.tax}%` : '-'}</td>}
                <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: '600' }}>{fmt(after)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {/* Totals */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{ width: '220px', fontSize: '11px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
            <span>Subtotal</span><span>{fmt(totals.rawTotal)}</span>
          </div>
          {totals.itemDiscounts > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', color: '#2E7D32' }}>
              <span>Item Discounts</span><span>-{fmt(totals.itemDiscounts)}</span>
            </div>
          )}
          {totals.billDiscAmt > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', color: '#2E7D32' }}>
              <span>Bill Discount</span><span>-{fmt(totals.billDiscAmt)}</span>
            </div>
          )}
          {totals.pointsDiscount > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', color: '#B45309' }}>
              <span>Points Redeemed ({totals.pointsRedeemed})</span><span>-{fmt(totals.pointsDiscount)}</span>
            </div>
          )}
          {totals.packingCharge > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
              <span>Packing Chg</span><span>+{fmt(totals.packingCharge)}</span>
            </div>
          )}
          {totals.deliveryFee > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
              <span>Delivery Fee</span><span>+{fmt(totals.deliveryFee)}</span>
            </div>
          )}
          {bill.gstEnabled && totals.totalCgst > 0 && (() => {
            const rates = [...new Set(bill.items.filter(i => i.tax > 0).map(i => i.tax))]
            const pct = rates.length === 1 ? rates[0] / 2 : null
            return (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', color: '#1565C0' }}>
                  <span>CGST{pct !== null ? ` ${pct}%` : ''}</span><span>+{fmt(totals.totalCgst)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', color: '#1565C0' }}>
                  <span>SGST{pct !== null ? ` ${pct}%` : ''}</span><span>+{fmt(totals.totalSgst)}</span>
                </div>
              </>
            )
          })()}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 8px', marginTop: '4px', background: '#1565C0', color: 'white', borderRadius: '6px', fontWeight: 'bold', fontSize: '13px' }}>
            <span>Grand Total</span><span>{fmt(totals.grandTotal)}</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{ marginTop: '24px', borderTop: '1px dashed #ccc', paddingTop: '10px', textAlign: 'center', color: '#777', fontSize: '10px' }}>
        {settings.thankYouMsg}<br />
        <span style={{ color: '#1565C0', fontWeight: '600' }}>Powered by POS Billing System</span>
      </div>
    </div>
  )
}

function ThermalBill({ bill, settings }) {
  const fmt = (n) => `${settings.currency}${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const totals = bill.totals
  const date = new Date(bill.createdAt || Date.now())
  const dateStr = date.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: '2-digit' })
  const timeStr = date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
  const divider = '--------------------------------'

  return (
    <div id="bill-thermal" style={{ fontFamily: 'monospace', fontSize: '12px', color: '#000', width: '280px', padding: '12px', margin: '0 auto', letterSpacing: '0.02em' }}>
      <div style={{ textAlign: 'center', marginBottom: '8px' }}>
        <div style={{ fontWeight: 'bold', fontSize: '15px' }}>{settings.shopName}</div>
        <div style={{ fontSize: '10px', color: '#333' }}>{settings.shopAddress}</div>
        <div style={{ fontSize: '10px', color: '#333' }}>Ph: {settings.shopPhone}</div>
        {settings.gstin && <div style={{ fontSize: '10px' }}>GSTIN: {settings.gstin}</div>}
      </div>
      <div style={{ color: '#666', textAlign: 'center', fontSize: '10px' }}>{divider}</div>

      {bill.orderType === 'parcel' && (
        <>
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <div style={{ fontSize: '24px', fontWeight: 'bold' }}>TOKEN #{bill.tokenNo}</div>
          </div>
          <div style={{ color: '#666', textAlign: 'center', fontSize: '10px' }}>{divider}</div>
        </>
      )}
      {bill.orderType === 'delivery' && (
        <>
          <div style={{ textAlign: 'center', padding: '6px 0' }}>
            <div style={{ fontSize: '18px', fontWeight: 'bold' }}>DELIVERY</div>
            {bill.deliveryPartner && <div style={{ fontSize: '10px', marginTop: '4px' }}>Partner: {bill.deliveryPartner}</div>}
            {(bill.scheduledDate || bill.scheduledTime) && <div style={{ fontSize: '10px', marginTop: '2px', color: '#6A1B9A', fontWeight: 'bold' }}>Scheduled: {[bill.scheduledDate, bill.scheduledTime].filter(Boolean).join(' ')}</div>}
            <div style={{ fontSize: '10px', marginTop: '8px', color: '#111', lineHeight: '1.5', textAlign: 'left', padding: '0 16px' }}>
              {bill.customer?.name && <div>Customer: {bill.customer.name}</div>}
              {bill.customer?.phone && <div>Mobile No: {bill.customer.phone}</div>}
              {bill.customer?.address && <div>Address: {bill.customer.address}</div>}
              {bill.customer?.landmark && <div>Landmark: {bill.customer.landmark}</div>}
              {bill.customer?.pincode && <div>Pincode: {bill.customer.pincode}</div>}
            </div>
          </div>
          <div style={{ color: '#666', textAlign: 'center', fontSize: '10px' }}>{divider}</div>
        </>
      )}
      {bill.orderType === 'dine_in' && (
        <>
          <div style={{ textAlign: 'center', padding: '6px 0' }}>
            <div style={{ fontSize: '18px', fontWeight: 'bold' }}>{bill.tableNo}</div>
            {bill.waiterName && <div style={{ fontSize: '10px', marginTop: '4px' }}>Staff: {bill.waiterName}</div>}
          </div>
          <div style={{ color: '#666', textAlign: 'center', fontSize: '10px' }}>{divider}</div>
        </>
      )}

      <div style={{ fontSize: '10px', margin: '4px 0', textAlign: 'left' }}>
        <div>Bill: INV-{String(bill.billNumber).padStart(4, '0')}  {dateStr} {timeStr}</div>
        {bill.orderType !== 'delivery' && bill.customer?.name && <div>Customer: {bill.customer.name}</div>}
        {bill.orderType !== 'delivery' && bill.customer?.phone && <div>Mobile No: {bill.customer.phone}</div>}
        <div>Pay: {bill.paymentMode?.toUpperCase()}</div>
      </div>
      <div style={{ color: '#666', textAlign: 'center', fontSize: '10px' }}>{divider}</div>
      <div style={{ fontSize: '10px', display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', margin: '2px 0' }}>
        <span style={{ flex: 2 }}>Item</span>
        <span>Qty</span>
        <span style={{ textAlign: 'right', flex: 1, marginLeft: '4px' }}>Amt</span>
      </div>
      <div style={{ color: '#666', textAlign: 'center', fontSize: '10px' }}>{divider}</div>
      {bill.items.map((item, idx) => {
        const base = item.price * item.qty
        const discAmt = item.itemDiscount > 0
          ? (item.itemDiscountType === 'percent' ? (base * item.itemDiscount) / 100 : Math.min(item.itemDiscount, base))
          : 0
        const after = base - discAmt
        return (
          <div key={idx} style={{ marginBottom: '4px', fontSize: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ flex: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: '4px' }}>
                {item.name}
                {item.note && <span style={{ display: 'block', fontSize: '8px', color: '#555', fontStyle: 'italic', marginTop: '1px' }}>- {item.note}</span>}
              </span>
              <span>{item.qty}</span>
              <span style={{ textAlign: 'right', flex: 1, marginLeft: '4px' }}>{fmt(after)}</span>
            </div>
            <div style={{ color: '#666', fontSize: '9px' }}>
              @{fmt(item.price)} {item.tax > 0 ? `· GST ${item.tax}%` : ''} {discAmt > 0 ? `· Disc -${fmt(discAmt)}` : ''}
            </div>
          </div>
        )
      })}
      <div style={{ color: '#666', textAlign: 'center', fontSize: '10px' }}>{divider}</div>
      <div style={{ fontSize: '10px', marginTop: '4px' }}>
        {totals.itemDiscounts > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Item Disc</span><span>-{fmt(totals.itemDiscounts)}</span></div>}
        {totals.billDiscAmt > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Bill Disc</span><span>-{fmt(totals.billDiscAmt)}</span></div>}
        {totals.pointsDiscount > 0 && <div style={{ display: 'flex', justifyContent: 'space-between', color: '#B45309' }}><span>Loyalty Points</span><span>-{fmt(totals.pointsDiscount)}</span></div>}
        {totals.packingCharge > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Packing Chg</span><span>+{fmt(totals.packingCharge)}</span></div>}
        {totals.deliveryFee > 0 && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Delivery Fee</span><span>+{fmt(totals.deliveryFee)}</span></div>}
        {bill.gstEnabled && totals.totalCgst > 0 && (() => {
          const rates = [...new Set(bill.items.filter(i => i.tax > 0).map(i => i.tax))]
          const pct = rates.length === 1 ? rates[0] / 2 : null
          return (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>CGST{pct !== null ? ` ${pct}%` : ''}</span><span>+{fmt(totals.totalCgst)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>SGST{pct !== null ? ` ${pct}%` : ''}</span><span>+{fmt(totals.totalSgst)}</span></div>
            </>
          )
        })()}
      </div>
      <div style={{ color: '#666', textAlign: 'center', fontSize: '10px' }}>{divider}</div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '14px', margin: '4px 0' }}>
        <span>TOTAL</span><span>{fmt(totals.grandTotal)}</span>
      </div>
      <div style={{ color: '#666', textAlign: 'center', fontSize: '10px' }}>{divider}</div>
      <div style={{ textAlign: 'center', marginTop: '8px', fontSize: '10px' }}>
        <div>{settings.thankYouMsg}</div>
        <div style={{ marginTop: '4px', fontWeight: 'bold' }}>*** Thank You ***</div>
      </div>
    </div>
  )
}

function BillPreview({ bill, onClose }) {
  const { settings } = useBillingStore()
  const [mode, setMode] = useState(settings?.print_template || 'thermal')
  const printAreaRef = useRef()

  const handlePrint = () => {
    const printContent = printAreaRef.current.innerHTML
    const printWindow = window.open('', '_blank', 'width=900,height=700')
    printWindow.document.write(`
      <html>
        <head>
          <title>Bill - INV-${String(bill.billNumber).padStart(4, '0')}</title>
          <style>
            body { margin: 0; padding: 0; }
            @media print {
              @page { margin: ${mode === 'thermal' ? '0' : '10mm'}; size: ${mode === 'thermal' ? '80mm auto' : 'A4'}; }
            }
          </style>
        </head>
        <body>${printContent}</body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => { printWindow.print(); printWindow.close() }, 300)
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1565C0] to-[#1976D2] text-white px-5 py-3 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5" />
            <span className="font-semibold">Bill Preview — INV-{String(bill.billNumber).padStart(4, '0')}</span>
          </div>
          <div className="flex items-center gap-2">
            {/* Mode Tabs */}
            <div className="flex bg-white/15 rounded-xl p-0.5 gap-0.5">
              <button
                onClick={() => setMode('a4')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${mode === 'a4' ? 'bg-white text-[#1565C0]' : 'text-white/80 hover:text-white'}`}
              >
                <Monitor className="w-3.5 h-3.5" /> A4 Bill
              </button>
              <button
                onClick={() => setMode('thermal')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${mode === 'thermal' ? 'bg-white text-[#1565C0]' : 'text-white/80 hover:text-white'}`}
              >
                <ChevronDown className="w-3.5 h-3.5" /> Thermal
              </button>
            </div>
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-white text-[#1565C0] px-3 py-1.5 rounded-xl text-sm font-bold hover:bg-blue-50 transition-colors"
            >
              <Printer className="w-4 h-4" />
              Print
            </button>
            <button onClick={onClose} className="w-8 h-8 bg-white/15 hover:bg-white/25 rounded-lg flex items-center justify-center transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview Area */}
        <div className="flex-1 overflow-auto bg-gray-100 p-6">
          <div className={`bg-white shadow-lg mx-auto ${mode === 'thermal' ? 'max-w-[320px]' : 'max-w-[700px]'} rounded-lg overflow-hidden`}>
            <div ref={printAreaRef}>
              {mode === 'a4'
                ? <A4Bill bill={bill} settings={settings} />
                : <ThermalBill bill={bill} settings={settings} />
              }
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-blue-50 flex items-center justify-between flex-shrink-0">
          <p className="text-xs text-gray-400">
            Preview shows exactly how the bill will print. Switch between A4 and Thermal format above.
          </p>
          <button onClick={onClose} className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-[#1565C0] rounded-xl text-sm font-medium transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

// --- End of BillPreview.jsx ---

// --- Start of CartPanel.jsx ---

const COUNTRIES = [
  { code: '91', flag: '🇮🇳' },
  { code: '1', flag: '🇺🇸' },
  { code: '44', flag: '🇬🇧' },
  { code: '971', flag: '🇦🇪' },
  { code: '966', flag: '🇸🇦' },
  { code: '65', flag: '🇸🇬' },
  { code: '61', flag: '🇦🇺' },
  { code: '81', flag: '🇯🇵' },
]

const DELIVERY_PARTNERS = ['Own Delivery', 'Swiggy', 'Zomato', 'Uber Eats', 'Dunzo', 'Other']

const WAITERS = ['Waiter 1', 'Waiter 2', 'Waiter 3', 'Waiter 4', 'Waiter 5', 'Captain']

const TIME_SLOTS = []
for(let h=0; h<24; h++) {
  for(let m=0; m<60; m+=30) {
    const ampm = h >= 12 ? 'PM' : 'AM'
    const hrs = h % 12 || 12
    const mins = m === 0 ? '00' : m
    TIME_SLOTS.push(`${hrs}:${mins} ${ampm}`)
  }
}

const PAYMENT_MODES = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'upi', label: 'UPI', icon: Smartphone },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'credit', label: 'Credit', icon: Clock },
]

function InvoiceRow({ item, index, settings }) {
  const { updateQty, removeFromCart, updateItemDiscount, updateItemNote } = useBillingStore()
  const [discVal, setDiscVal] = useState(String(item.itemDiscount || ''))
  const [discType, setDiscType] = useState(item.itemDiscountType || 'flat')
  const [showNote, setShowNote] = useState(false)
  const [noteVal, setNoteVal] = useState(item.note || '')

  const base = item.price * item.qty
  const discAmt = item.itemDiscount > 0
    ? (item.itemDiscountType === 'percent' ? (base * item.itemDiscount) / 100 : Math.min(item.itemDiscount, base))
    : 0
  const afterDisc = base - discAmt
  const taxAmt = item.tax > 0 ? (afterDisc * item.tax) / 100 : 0
  const finalAmt = afterDisc

  const applyDisc = () => updateItemDiscount(item.id, parseFloat(discVal) || 0, discType)

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.target.blur();
      applyDisc();
    }
  }

  // derive initials
  const initials = item.name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()

  return (
    <div className="flex flex-col border-b border-gray-100 bg-white hover:bg-blue-50/30 hover:shadow-[inset_2px_0_0_#1E5CD4] transition-all duration-200 group">

      <div className="flex items-center text-xs">
        {/* 1. Item with Image */}
        <div className="flex-1 px-3 py-1.5 min-w-0 border-r border-gray-100 flex items-center gap-2">
          <span className="w-3 text-center text-[10px] font-black text-gray-400 opacity-60 shrink-0">{index}</span>
          <div className="w-8 h-8 rounded shrink-0 bg-blue-50 border border-blue-100 flex items-center justify-center overflow-hidden">
            {item.image ? (
              <img src={item.image} alt="" className="w-full h-full object-cover" />
            ) : (
              <span className="text-[10px] font-black text-blue-400">{initials}</span>
            )}
          </div>
          <div className="flex flex-col min-w-0 flex-1 justify-center py-0.5">
            {/* Title and Icon */}
            <div className="flex items-center justify-between w-full gap-2">
              <p className="font-bold text-gray-800 leading-tight truncate text-[11px]">{item.name}</p>
              <button
                title="Add Kitchen Note"
                onClick={() => { setShowNote(!showNote); if(!showNote) setNoteVal(item.note || ''); }}
                className={`shrink-0 p-1 rounded transition-all ${showNote || item.note ? 'text-[#1E5CD4] bg-blue-50' : 'text-gray-400 hover:text-blue-500 hover:bg-blue-50'}`}
              >
                <MessageSquare className="w-4 h-4" strokeWidth={2.5} />
              </button>
            </div>

            {/* Category and Code ALWAYS Visible */}
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[9px] text-[#1E5CD4] font-black uppercase tracking-widest leading-none truncate">{item.category}</span>
              <span className="w-1 h-1 rounded-full bg-gray-300 shrink-0"></span>
              <span className="text-[9px] text-gray-400 font-mono font-bold leading-none shrink-0">{item.code}</span>
            </div>

            {/* Note Input or Display */}
            {showNote ? (
              <textarea
                rows={2}
                value={noteVal}
                onChange={e => setNoteVal(e.target.value)}
                onBlur={() => { updateItemNote(item.id, noteVal); setShowNote(false); }}
                onKeyDown={e => {
                  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.target.blur(); }
                  e.stopPropagation();
                }}
                placeholder="Kitchen note... (Shift+Enter for new line)"
                className="w-full bg-blue-50/80 text-[10px] font-bold text-[#1E5CD4] outline-none px-1.5 py-0.5 mt-1 rounded-sm shadow-inner resize-none leading-snug"
                autoFocus
              />
            ) : item.note ? (
              <div
                className="flex items-center gap-1.5 mt-1 text-[10px] font-black text-[#1E5CD4] cursor-pointer"
                onClick={() => setShowNote(true)}
              >
                <div className="w-1 h-3 bg-blue-400 rounded-full shrink-0"></div>
                <span className="truncate leading-none">{item.note}</span>
              </div>
            ) : null}
          </div>
        </div>

      {/* 2. Rate */}
      <div className="w-20 px-3 py-1.5 flex items-center justify-center border-r border-gray-100 select-all shrink-0">
        <span className="font-bold text-gray-800 tabular-nums text-center">{settings.currency}{item.price.toLocaleString('en-IN')}</span>
      </div>

      {/* 3. Qty (+ / -) */}
      <div className="w-20 px-1 py-1.5 border-r border-gray-100 flex items-center justify-center shrink-0">
        <div className="flex items-center justify-between text-gray-600 w-full max-w-[64px] bg-gray-50 border border-gray-200 rounded px-0.5 py-0.5 shadow-inner">
          <button onClick={() => updateQty(item.id, item.qty - 1)} className="w-[18px] h-[18px] flex items-center justify-center rounded bg-white hover:bg-red-50 text-gray-600 hover:text-red-500 font-bold transition-colors shadow-sm border border-gray-100 shrink-0"><Minus className="w-3 h-3 stroke-[3]" /></button>
          <span className="text-[11px] font-black tabular-nums text-center flex-1">{item.qty}</span>
          <button onClick={() => updateQty(item.id, item.qty + 1)} className="w-[18px] h-[18px] flex items-center justify-center rounded bg-white hover:bg-blue-50 text-gray-600 hover:text-blue-600 font-bold transition-colors shadow-sm border border-gray-100 shrink-0"><Plus className="w-3 h-3 stroke-[3]" /></button>
        </div>
      </div>

      {/* 4. Discount */}
      <div className="w-24 px-1.5 py-1.5 border-r border-gray-100 shrink-0">
        <div className="flex items-center justify-center shadow-inner">
            <div className="flex bg-gray-100 rounded-l border border-gray-200 border-r-0">
               <button onClick={() => {setDiscType('flat'); applyDisc()}} className={`px-1.5 py-[3px] text-[10px] font-black transition-colors ${discType === 'flat' ? 'bg-[#1E5CD4] text-white' : 'text-gray-500 hover:bg-white hover:text-gray-800'}`}>₹</button>
               <button onClick={() => {setDiscType('percent'); applyDisc()}} className={`px-1.5 py-[3px] text-[10px] font-black transition-colors ${discType === 'percent' ? 'bg-[#1E5CD4] text-white' : 'text-gray-500 hover:bg-white hover:text-gray-800'}`}>%</button>
            </div>
            <input
              type="number" value={discVal} onChange={e => setDiscVal(e.target.value)} onBlur={applyDisc} onKeyDown={handleKeyDown}
              className="w-10 text-[10px] font-black text-gray-800 border border-gray-200 rounded-r px-0.5 py-[3px] text-center focus:outline-none focus:border-[#1E5CD4] focus:ring-1 focus:ring-[#1E5CD4]"
            />
        </div>
      </div>

      {/* 5. GST % */}
      <div className="w-12 flex flex-col items-center justify-center px-1 py-1.5 border-r border-gray-100 shrink-0">
        <span className={`text-[10px] font-black ${item.tax > 0 ? 'text-gray-800' : 'text-gray-400'}`}>{item.tax > 0 ? `${item.tax}%` : '-'}</span>
      </div>

      {/* 6. Amount + Action */}
      <div className="w-24 pl-2 pr-2 py-1.5 flex items-center justify-between shrink-0">
        <div className="flex flex-col text-right flex-1 pr-1 border-r border-transparent group-hover:border-gray-200 transition-colors">
          <span className="text-[12px] font-black text-gray-900 tabular-nums leading-tight tracking-tighter">
            {settings.currency}{finalAmt.toLocaleString('en-IN', {minimumFractionDigits: 0, maximumFractionDigits: 2})}
          </span>
          {discAmt > 0 && <span className="text-[8.5px] text-green-600 font-bold line-through pt-0.5 leading-none">{settings.currency}{base.toLocaleString('en-IN')}</span>}
        </div>
        <button
          onClick={() => removeFromCart(item.id)}
          className="w-[20px] h-[20px] flex items-center justify-center rounded hover:bg-red-50 text-red-500 transition-colors opacity-0 group-hover:opacity-100 shrink-0 ml-1"
        >
          <Trash2 className="w-[14px] h-[14px]" strokeWidth={2.5} />
        </button>
      </div>
      </div>

    </div>
  )
}

function CartPanel({ onPreview, onPaymentComplete, onAddProduct, onHoldBills, onToggleProducts, isProductsVisible }) {
  const {
    cartItems, customer, paymentMode, billDiscount, billDiscountType, gstEnabled,
    orderType, tableNo, waiterName, deliveryPartner, setOrderType, setTableNo, setWaiterName, setDeliveryPartner,
    scheduledDate, scheduledTime, deliveryFee, packingCharge, setScheduledDate, setScheduledTime, setDeliveryFee, setPackingCharge,
    setCustomer, setPaymentMode, setBillDiscount, setGstEnabled,
    holdBill, getCartTotals, settings, updateSettings, billNumber, saveBill,
    shiftUser, setShiftUser, isKotEnabled, setKotEnabled,
    isKotUrgent, setKotUrgent, customerPoints, pointsRedeemed, setPointsRedeemed
  } = useBillingStore()

  const [billDiscVal, setBillDiscVal] = useState(String(billDiscount || ''))
  const [billDiscType, setBillDiscType] = useState(billDiscountType || 'flat')
  const [time, setTime] = useState(new Date())
  const [tableOpen, setTableOpen] = useState(false)
  const [waiterOpen, setWaiterOpen] = useState(false)
  const [deliveryOpen, setDeliveryOpen] = useState(false)
  const [countryOpen, setCountryOpen] = useState(false)
  const [dateOpen, setDateOpen] = useState(false)
  const [calendarMonth, setCalendarMonth] = useState(new Date())
  const [timeOpen, setTimeOpen] = useState(false)
  const [countryCode, setCountryCode] = useState('91')

  // Cash Modal State
  const [showCashModal, setShowCashModal] = useState(false)
  const [cashGiven, setCashGiven] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)

  // Dynamic time
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 60000)
    return () => clearInterval(t)
  }, [])

  const totals = getCartTotals()

  // Calendar logic
  const cYear = calendarMonth.getFullYear()
  const cMonth = calendarMonth.getMonth()
  const cDaysInMonth = new Date(cYear, cMonth + 1, 0).getDate()
  const cFirstDay = new Date(cYear, cMonth, 1).getDay()

  const cDaysArray = []
  for (let i = 0; i < cFirstDay; i++) cDaysArray.push(null)
  for (let i = 1; i <= cDaysInMonth; i++) cDaysArray.push(i)

  const todayDt = new Date()
  todayDt.setHours(0,0,0,0)

  const handleCheckout = async () => {
    if (isProcessing) return;
    if (!cartItems.length) return;
    if (!shiftUser) { toast.error('Please Login to Shift first!'); return; }
    if (paymentMode === 'cash') {
       setShowCashModal(true);
       setTimeout(() => {
          const el = document.getElementById('cash-input');
          if (el) el.focus();
       }, 50);
    } else {
       setIsProcessing(true);
       try {
         const bill = await saveBill();
         toast.success('Sale Complete!');
         if (onPaymentComplete) onPaymentComplete(bill);
       } catch (err) {
         console.error('[Billing] saveBill error:', err);
         toast.error('Save failed. Please try again.');
       } finally {
         setIsProcessing(false);
       }
    }
  }

  // Handle Cash Confirmation inside Modal
  const confirmCashPrint = async () => {
     if (isProcessing) return;
     if (!cartItems.length) {
       setShowCashModal(false);
       setCashGiven('');
       return;
     }
     if (cashGiven && parseFloat(cashGiven) < totals.grandTotal) {
        toast.error('Received cash is less than Total!');
        return;
     }
     setIsProcessing(true);
     setShowCashModal(false);
     setCashGiven('');
     try {
       const bill = await saveBill();
       toast.success('Sale Complete!');
       if (onPaymentComplete) onPaymentComplete(bill);
     } catch (err) {
       console.error('[Billing] confirmCashPrint error:', err);
       toast.error('Save failed. Please try again.');
     } finally {
       setIsProcessing(false);
     }
  }

  // Global Enter Key
  useEffect(() => {
    const handleGlobalEnter = (e) => {
      if (e.key === 'Enter') {
         if (document.activeElement.tagName === 'INPUT') return; // ignore typing
         if (showCashModal) {
             confirmCashPrint();
             return;
         }
         e.preventDefault();
         handleCheckout();
      }
    }
    window.addEventListener('keydown', handleGlobalEnter);
    return () => window.removeEventListener('keydown', handleGlobalEnter);
  }, [cartItems.length, paymentMode, showCashModal, cashGiven, totals.grandTotal]);

  const fmt = n => `${settings.currency}${n.toLocaleString('en-IN', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`

  const timeStr = time.toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'})
  const todayStr = time.toLocaleDateString('en-IN', {month: 'short', day: '2-digit', year: 'numeric'}) + ' ' + timeStr

  const handleHold = async () => {
    if (!cartItems.length) { toast.error('List empty'); return }
    if (!shiftUser) { toast.error('Please Login to Shift first!'); return }
    try {
      await holdBill()
      toast.success('Saved to Drafts!')
    } catch (err) {
      console.error('[Billing] holdBill error:', err)
      toast.error('Hold failed. Please try again.')
    }
  }

  const applyBillDiscount = () => {
    setBillDiscount(billDiscVal, billDiscType);
    toast.success('Discount applied!');
  }

  // Modal computations
  const totalAmount = totals.grandTotal;
  const cashGivenFloat = parseFloat(cashGiven) || 0;
  const changeDue = cashGivenFloat > totalAmount ? cashGivenFloat - totalAmount : 0;

  return (
    <div className="flex flex-col h-full bg-white text-gray-800 relative">

      {/* Cash Tender Modal */}
      {showCashModal && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
           <div className="bg-white rounded-2xl shadow-2xl border border-gray-100 p-6 w-full max-w-sm flex flex-col items-center animate-in fade-in zoom-in duration-200">
              <div className="w-12 h-12 bg-green-100 flex items-center justify-center rounded-full mb-4">
                <Banknote className="w-6 h-6 text-green-600" />
              </div>
              <h3 className="text-xl font-black text-gray-900 mb-1 tracking-tight">CASH TENDER</h3>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-6 border-b border-gray-100 pb-4 w-full text-center">Grand Total: {fmt(totalAmount)}</p>

              <div className="w-full flex flex-col gap-2 mb-6">
                <label className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Amount Received</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-black">{settings.currency}</span>
                  <input
                    id="cash-input"
                    type="number" value={cashGiven} onChange={(e) => setCashGiven(e.target.value)}
                    className="w-full bg-gray-50 border-2 border-gray-200 focus:border-green-500 rounded-xl pl-8 pr-4 py-3 text-lg font-black text-gray-900 outline-none transition-all shadow-inner tabular-nums"
                    placeholder="0.00"
                    onKeyDown={(e) => { if(e.key === 'Enter') confirmCashPrint(); }}
                  />
                </div>
              </div>

              {cashGivenFloat > 0 && (
                <div className={`w-full flex items-center justify-between p-3 rounded-xl mb-6 border-2 font-black ${changeDue > 0 ? 'bg-green-50 border-green-200 text-green-700' : 'bg-blue-50 border-blue-200 text-blue-700'}`}>
                  <span className="text-[11px] uppercase tracking-widest leading-none">{changeDue > 0 ? 'Change to Return:' : 'Exact Amount'}</span>
                  <span className="text-2xl leading-none tracking-tighter tabular-nums">{fmt(changeDue)}</span>
                </div>
              )}

              <div className="flex gap-3 w-full">
                 <button onClick={() => setShowCashModal(false)} className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl font-black text-xs uppercase tracking-widest transition-colors">Cancel</button>
                 <button onClick={confirmCashPrint} className="flex-1 py-3 bg-gradient-to-br from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg shadow-green-200 rounded-xl font-black text-xs uppercase tracking-widest transition-all active:scale-95">Complete (↵)</button>
              </div>
           </div>
        </div>
      )}

      {/* ── Top Metadata Row ── */}
      <div className="flex-shrink-0 px-3 py-2.5 bg-white border-b border-gray-200 shadow-sm relative z-50">
        {/* Title bar */}
        <div className="flex items-center justify-between mb-2 flex-wrap gap-x-2 gap-y-1.5 min-w-0">
          <div className="flex items-center gap-3">
            <div className="flex bg-gray-100 p-0.5 rounded-lg border border-gray-200 flex-shrink-0">
              <button
                onClick={() => setOrderType('retail')}
                className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest transition-all ${orderType === 'retail' ? 'bg-white text-[#1E5CD4] shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
              >Retail</button>
              <button
                onClick={() => setOrderType('dine_in')}
                className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest transition-all ${orderType === 'dine_in' ? 'bg-white text-[#1E5CD4] shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
              >Dine-In</button>
              <button
                onClick={() => setOrderType('parcel')}
                className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest transition-all ${orderType === 'parcel' ? 'bg-white text-[#1E5CD4] shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
              >Parcel</button>
              <button
                onClick={() => setOrderType('delivery')}
                className={`px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-widest transition-all ${orderType === 'delivery' ? 'bg-white text-[#1E5CD4] shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
              >Delivery</button>
            </div>
            
            <div className="flex items-center ml-2 border border-indigo-100 bg-indigo-50/50 text-indigo-600 rounded px-2 h-6 gap-1.5 shadow-sm min-w-max">
              <span className="text-[9px] font-black tracking-widest uppercase">
                Items: {cartItems.reduce((sum, i) => sum + i.qty, 0)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 ml-auto flex-shrink-0">
            <div className="flex items-center border border-orange-200 bg-gradient-to-br from-orange-50 to-orange-100/50 rounded pl-2 pr-1.5 h-6 gap-1.5 shadow-sm">
              <span className="text-[9px] font-black text-orange-700 tracking-widest uppercase">Auto KOT</span>
              <button title="Automatically send cart to KOT Display when printed" onClick={() => setKotEnabled(!isKotEnabled)} className={`w-8 h-3.5 rounded-full relative transition-colors shadow-inner outline-none shrink-0 border border-gray-200/50 ${isKotEnabled ? 'bg-orange-500' : 'bg-gray-300'}`}>
                <div className={`absolute top-[1.5px] w-2.5 h-2.5 rounded-full bg-white shadow transition-transform duration-200`} style={{ transform: isKotEnabled ? 'translateX(18px)' : 'translateX(2px)' }}></div>
              </button>
            </div>
            <button onClick={onHoldBills} className="h-6 px-2.5 bg-white border border-gray-200 text-gray-500 hover:border-amber-400 hover:text-amber-600 rounded text-[9px] font-black flex items-center gap-1 transition-all uppercase tracking-widest">
              <PauseCircle className="w-3 h-3 text-amber-500" /> DRAFTS
            </button>
            <button onClick={() => { if(!cartItems.length){toast.error('Add items first');return} onPreview()}} className="h-6 px-2.5 bg-[#EEF4FB] border border-[#1E5CD4] text-[#1E5CD4] hover:bg-[#1E5CD4] hover:text-white rounded text-[9px] font-black flex items-center gap-1 transition-all uppercase tracking-widest">
              <FileText className="w-3 h-3" /> PREVIEW
            </button>
          </div>
        </div>
        {/* Metadata: always 2-col grid */}
        <div className="grid grid-cols-2 gap-1.5">
          {orderType === 'dine_in' && (
            <>
              <div className="relative flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded px-2 py-1.5 overflow-visible z-50">
                <span className="text-[8px] font-black uppercase bg-blue-200 text-blue-700 px-1 py-0.5 rounded shrink-0">TABLE</span>
                <div
                  className="w-full text-[11px] text-[#1E5CD4] font-black cursor-pointer flex justify-between items-center bg-white px-2 py-1 rounded border border-blue-200 shadow-sm"
                  onClick={() => setTableOpen(!tableOpen)}
                >
                  <span>{tableNo}</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${tableOpen ? 'rotate-180' : ''}`} strokeWidth={3} />
                </div>
                {tableOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setTableOpen(false)}></div>
                    <div className="absolute top-full left-0 mt-1 w-full bg-white border border-blue-200 shadow-xl rounded-md max-h-[160px] overflow-y-auto z-50 custom-scrollbar">
                    {[...Array(30)].map((_, i) => (
                      <div
                        key={i+1}
                        className="px-3 py-1.5 text-[11px] font-bold text-gray-700 hover:bg-blue-50 hover:text-[#1E5CD4] cursor-pointer border-b border-gray-50 last:border-0"
                        onClick={() => { setTableNo(`Table ${i+1}`); setTableOpen(false); }}
                      >
                        Table {i+1}
                      </div>
                    ))}
                  </div>
                  </>
                )}
              </div>

              <div className="relative flex items-center gap-1.5 bg-purple-50 border border-purple-200 rounded px-2 py-1.5 overflow-visible z-40">
                <span className="text-[8px] font-black uppercase bg-purple-200 text-purple-700 px-1 py-0.5 rounded shrink-0">STAFF</span>
                <div
                  className="w-full text-[11px] text-purple-700 font-black cursor-pointer flex justify-between items-center bg-white px-2 py-1 rounded border border-purple-200 shadow-sm"
                  onClick={() => setWaiterOpen(!waiterOpen)}
                >
                  <span className="truncate">{waiterName || 'Select'}</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${waiterOpen ? 'rotate-180' : ''}`} strokeWidth={3} />
                </div>
                {waiterOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setWaiterOpen(false)}></div>
                    <div className="absolute top-full left-0 mt-1 w-full bg-white border border-purple-200 shadow-xl rounded-md max-h-[160px] overflow-y-auto z-50 custom-scrollbar">
                    {WAITERS.map((w) => (
                      <div
                        key={w}
                        className="px-3 py-1.5 text-[11px] font-bold text-gray-700 hover:bg-purple-50 hover:text-purple-700 cursor-pointer border-b border-gray-50 last:border-0"
                        onClick={() => { setWaiterName(w); setWaiterOpen(false); }}
                      >
                        {w}
                      </div>
                    ))}
                  </div>
                  </>
                )}
              </div>
            </>
          )}

          {orderType === 'delivery' && (
            <>
              <div className="relative flex items-center gap-1.5 bg-teal-50 border border-teal-200 rounded px-2 py-1.5 overflow-visible z-50">
                <span className="text-[8px] font-black uppercase bg-teal-200 text-teal-800 px-1 py-0.5 rounded shrink-0">PARTNER</span>
                <div
                  className="w-full text-[11px] text-teal-800 font-black cursor-pointer flex justify-between items-center bg-white px-2 py-1 rounded border border-teal-200 shadow-sm"
                  onClick={() => setDeliveryOpen(!deliveryOpen)}
                >
                  <span className="truncate">{deliveryPartner || 'Select'}</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${deliveryOpen ? 'rotate-180' : ''}`} strokeWidth={3} />
                </div>
                {deliveryOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setDeliveryOpen(false)}></div>
                    <div className="absolute top-full left-0 mt-1 w-full bg-white border border-teal-200 shadow-xl rounded-md max-h-[160px] overflow-y-auto z-50 custom-scrollbar">
                    {DELIVERY_PARTNERS.map((p) => (
                      <div
                        key={p}
                        className="px-3 py-1.5 text-[11px] font-bold text-gray-700 hover:bg-teal-50 hover:text-teal-800 cursor-pointer border-b border-gray-50 last:border-0"
                        onClick={() => { setDeliveryPartner(p); setDeliveryOpen(false); }}
                      >
                        {p}
                      </div>
                    ))}
                  </div>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 bg-orange-50 border border-orange-200 rounded px-2 py-1.5 overflow-hidden">
                <span className="text-[8px] font-black uppercase bg-orange-200 text-orange-700 px-1 py-0.5 rounded shrink-0 w-16 text-center">DELIVERY NO</span>
                <span className="w-full text-[12px] font-black text-orange-600 truncate">#{String(billNumber % 100 === 0 ? 100 : billNumber % 100).padStart(2, '0')}</span>
              </div>
            </>
          )}

          {orderType === 'parcel' && (
            <div className="col-span-2 flex items-center gap-1.5 bg-orange-50 border border-orange-200 rounded px-2 py-1.5 overflow-hidden">
              <span className="text-[8px] font-black uppercase bg-orange-200 text-orange-700 px-1 py-0.5 rounded shrink-0">TOKEN</span>
              <span className="w-full text-[12px] font-black text-orange-600 truncate">#{String(billNumber % 100 === 0 ? 100 : billNumber % 100).padStart(2, '0')}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded px-2 py-1.5 overflow-hidden">
            <span className="text-[8px] font-black uppercase bg-gray-200 text-gray-500 px-1 py-0.5 rounded shrink-0">CLIENT</span>
            <input type="text" value={customer.name} onChange={e => setCustomer({...customer, name: e.target.value})} placeholder="Jhon doe" className="w-full bg-transparent text-[11px] text-gray-800 font-bold outline-none placeholder-gray-300 truncate" />
          </div>

          <div className="relative flex items-center gap-1 bg-gray-50 border border-gray-200 rounded px-2 py-1.5 overflow-visible z-30">
            <span className="text-[8px] font-black uppercase bg-gray-200 text-gray-500 px-1 py-0.5 rounded shrink-0">PHONE</span>
            <div className="relative flex items-center shrink-0 border-r border-gray-200 pr-1">
               <div
                 className="flex items-center gap-1 cursor-pointer hover:bg-gray-200 bg-white border border-gray-200 shadow-sm rounded px-1.5 py-1 group"
                 onClick={() => setCountryOpen(!countryOpen)}
               >
                 <span className="text-[12px] leading-none select-none">{COUNTRIES.find(c => c.code === countryCode)?.flag}</span>
                 <span className="text-[10px] font-black text-gray-800 tracking-tight">+{countryCode}</span>
                 <ChevronDown className={`w-3 h-3 text-gray-500 transition-transform ${countryOpen ? 'rotate-180' : ''}`} strokeWidth={3} />
               </div>
               {countryOpen && (
                 <>
                   <div className="fixed inset-0 z-40" onClick={() => setCountryOpen(false)}></div>
                   <div className="absolute top-full left-0 mt-1 w-[120px] bg-white border border-gray-300 shadow-2xl rounded-md max-h-48 overflow-y-auto z-50 p-1 custom-scrollbar">
                   {COUNTRIES.map(c => (
                     <div
                       key={c.code}
                       className="flex items-center justify-between px-2 py-1.5 text-[11px] font-bold text-gray-700 hover:bg-blue-50 hover:text-[#1E5CD4] cursor-pointer rounded"
                       onClick={() => { setCountryCode(c.code); setCountryOpen(false); }}
                     >
                       <div className="flex items-center gap-2">
                         <span className="text-[14px] leading-none select-none">{c.flag}</span>
                         <span className="text-gray-800">+{c.code}</span>
                       </div>
                     </div>
                   ))}
                 </div>
                 </>
               )}
            </div>
            <input type="tel" value={customer.phone} onChange={e => setCustomer({...customer, phone: e.target.value.replace(/\D/g, '')})} placeholder="Number..." className="w-full bg-transparent text-[11px] text-gray-800 font-bold outline-none placeholder-gray-300 truncate pl-1" />
            
            {/* Loyalty Points Pill (if enabled and points exist) */}
            {(settings?.loyalty_enabled === 'true' || settings?.loyalty_enabled === true) && customer.phone?.length >= 10 && (
              <div className="flex items-center gap-1 shrink-0 ml-1">
                {customerPoints > 0 ? (
                  pointsRedeemed > 0 ? (
                    <button onClick={() => setPointsRedeemed(0)} className="flex items-center gap-1 bg-amber-100 hover:bg-amber-200 text-amber-700 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-widest transition-colors shadow-inner">
                      <Sparkles className="w-3 h-3" />
                      Applied: {pointsRedeemed}
                      <X className="w-2.5 h-2.5 ml-0.5 opacity-60" />
                    </button>
                  ) : (
                    <button onClick={() => setPointsRedeemed(customerPoints)} className="flex items-center gap-1 bg-gray-100 hover:bg-amber-500 hover:text-white text-gray-500 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-widest transition-all">
                      <Sparkles className="w-3 h-3" />
                      {customerPoints} PTS
                    </button>
                  )
                ) : (
                  <span className="flex items-center gap-1 bg-gray-100 text-gray-400 px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-widest">
                    <Sparkles className="w-3 h-3" />
                    0 PTS
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded px-2 py-1.5 overflow-hidden">
            <span className="text-[8px] font-black uppercase bg-gray-200 text-gray-500 px-1 py-0.5 rounded shrink-0">INVOICE</span>
            <span className="text-[11px] font-black text-[#1E5CD4] truncate">#{String(billNumber).padStart(4, '0')}</span>
          </div>

          <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded px-2 py-1.5 overflow-visible">
            <span className="text-[8px] font-black uppercase bg-gray-200 text-gray-500 px-1 py-0.5 rounded shrink-0">DATE TIME</span>
            <span className="text-[10px] font-bold text-gray-700 whitespace-nowrap">{todayStr}</span>
          </div>

            {orderType === 'delivery' && (
              <>
                <div className="relative flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded px-2 py-1.5 overflow-visible z-30">
                  <span className="text-[8px] font-black uppercase bg-gray-200 text-gray-500 px-1 py-0.5 rounded shrink-0 w-20 text-center">SCHEDULE DATE</span>
                  <div
                    className="w-full text-[11px] text-[#1E5CD4] font-black cursor-pointer flex justify-between items-center outline-none bg-transparent"
                    onClick={() => {
                       setDateOpen(!dateOpen);
                       if (!dateOpen) {
                         setCalendarMonth(scheduledDate ? new Date(scheduledDate) : new Date());
                       }
                    }}
                  >
                    <span className="truncate">
                      {scheduledDate ? (() => {
                         const d = new Date(scheduledDate);
                         const isToday = new Date().toDateString() === d.toDateString();
                         return isToday ? 'Today' : d.toLocaleDateString('en-IN', {weekday:'short', day:'2-digit', month:'short'});
                      })() : 'Select Date'}
                    </span>
                    <ChevronDown className={`w-3 h-3 text-gray-500 transition-transform ${dateOpen ? 'rotate-180' : ''}`} strokeWidth={3} />
                  </div>
                  {dateOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setDateOpen(false)}></div>
                      <div className="absolute top-full left-0 mt-1 w-56 bg-white border border-[#1E5CD4]/50 shadow-2xl rounded-md z-50 p-2 custom-scrollbar select-none">
                        <div className="flex justify-between items-center mb-2 px-1">
                          <button onClick={(e) => { e.stopPropagation(); setCalendarMonth(new Date(cYear, cMonth - 1, 1)); }} className="flex items-center justify-center w-6 h-6 text-gray-500 hover:bg-gray-100 hover:text-gray-900 rounded transition-colors">&lt;</button>
                          <div className="font-bold text-[11px] text-[#1E5CD4] truncate tracking-wide uppercase">
                            {calendarMonth.toLocaleString('default', { month: 'short', year: 'numeric' })}
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); setCalendarMonth(new Date(cYear, cMonth + 1, 1)); }} className="flex items-center justify-center w-6 h-6 text-gray-500 hover:bg-gray-100 hover:text-gray-900 rounded transition-colors">&gt;</button>
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center mb-1">
                          {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
                            <div key={d} className="text-[9.5px] font-black text-gray-400">{d}</div>
                          ))}
                        </div>
                        <div className="grid grid-cols-7 gap-1 text-center">
                          {cDaysArray.map((d, i) => {
                            if (!d) return <div key={`empty-${i}`}></div>;

                            const thisDate = new Date(cYear, cMonth, d);
                            thisDate.setHours(0,0,0,0);
                            const isPast = thisDate < todayDt;

                            const dateStr = `${cYear}-${String(cMonth + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
                            const isSelected = scheduledDate === dateStr;

                            return (
                              <div
                                key={i}
                                onClick={isPast ? undefined : (e) => { e.stopPropagation(); setScheduledDate(dateStr); setDateOpen(false); }}
                                className={`
                                  py-1 text-[11px] font-bold rounded transition-colors flex items-center justify-center h-6
                                  ${isPast ? 'text-gray-300 cursor-not-allowed bg-transparent' :
                                    isSelected ? 'bg-[#1E5CD4] text-white cursor-pointer shadow-sm' :
                                    'text-gray-700 hover:bg-blue-50 hover:text-[#1E5CD4] cursor-pointer'
                                  }
                                `}
                              >
                                {d}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div className="relative flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded px-2 py-1.5 overflow-visible z-20">
                  <span className="text-[8px] font-black uppercase bg-gray-200 text-gray-500 px-1 py-0.5 rounded shrink-0 w-20 text-center">SCHEDULE TIME</span>
                  <div
                    className="w-full text-[11px] text-[#1E5CD4] font-black cursor-pointer flex justify-between items-center outline-none bg-transparent"
                    onClick={() => setTimeOpen(!timeOpen)}
                  >
                    <span className="truncate">{scheduledTime || 'Select Time'}</span>
                    <ChevronDown className={`w-3 h-3 text-gray-500 transition-transform ${timeOpen ? 'rotate-180' : ''}`} strokeWidth={3} />
                  </div>
                  {timeOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setTimeOpen(false)}></div>
                      <div className="absolute top-full left-0 mt-1 w-full bg-white border border-[#1E5CD4]/30 shadow-2xl rounded-md max-h-[160px] overflow-y-auto z-50 custom-scrollbar">
                        {TIME_SLOTS.map((t) => (
                          <div
                            key={t}
                            className="px-3 py-1.5 text-[11px] font-bold text-gray-700 hover:bg-blue-50 hover:text-[#1E5CD4] cursor-pointer border-b border-gray-50 last:border-0 text-center"
                            onClick={() => { setScheduledTime(t); setTimeOpen(false); }}
                          >
                            {t}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </>
            )}


          {orderType === 'delivery' && (
            <>
              <div className="col-span-2 flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded px-2 py-1.5 overflow-hidden">
                <span className="text-[8px] font-black uppercase bg-gray-200 text-gray-500 px-1 py-0.5 rounded shrink-0">ADDRESS</span>
                <input
                  type="text"
                  value={customer.address || ''}
                  onChange={e => setCustomer({...customer, address: e.target.value})}
                  placeholder="Complete delivery address..."
                  className="w-full bg-transparent text-[11px] text-gray-800 font-bold outline-none placeholder-gray-300 truncate"
                />
              </div>
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded px-2 py-1.5 overflow-hidden">
                <span className="text-[8px] font-black uppercase bg-gray-200 text-gray-500 px-1 py-0.5 rounded shrink-0">LANDMARK</span>
                <input type="text" value={customer.landmark || ''} onChange={e => setCustomer({...customer, landmark: e.target.value})} placeholder="Near..." className="w-full bg-transparent text-[11px] text-gray-800 font-bold outline-none placeholder-gray-300 truncate" />
              </div>
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded px-2 py-1.5 overflow-hidden">
                <span className="text-[8px] font-black uppercase bg-gray-200 text-gray-500 px-1 py-0.5 rounded shrink-0">PINCODE</span>
                <input type="text" value={customer.pincode || ''} onChange={e => setCustomer({...customer, pincode: e.target.value.replace(/\D/g, '')})} placeholder="6 digits..." maxLength={6} className="w-full bg-transparent text-[11px] text-gray-800 font-bold outline-none placeholder-gray-300 truncate" />
              </div>
            </>
          )}

        </div>
      </div>

      {/* ── Table body ── */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden bg-gray-50/20">
         <div className="min-w-[400px]">
            {/* Table Header */}
            <div className="sticky top-0 flex items-center bg-white border-b border-gray-200 text-[8.5px] font-black text-gray-400 uppercase tracking-widest leading-none z-10 shadow-sm py-2">
               <div className="flex-1 px-4 border-r border-gray-100">Item Details</div>
               <div className="w-20 px-3 text-center border-r border-gray-100 shrink-0">Price</div>
               <div className="w-20 px-2 text-center border-r border-gray-100 shrink-0">Qty</div>
               <div className="w-24 px-2 text-center border-r border-gray-100 shrink-0">Discount</div>
               <div className="w-12 px-2 text-center border-r border-gray-100 shrink-0">Tax</div>
               <div className="w-24 px-4 text-right border-r border-gray-100 shrink-0">Row Total</div>
            </div>

            {/* List */}
            <div className="bg-white min-h-[50px]">
               {cartItems.length === 0 ? (
                  <div className="py-12 flex flex-col items-center justify-center text-gray-300">
                    <ScanLine className="w-8 h-8 mb-2 opacity-50 stroke-[1.5]" />
                    <p className="font-black text-gray-400 text-[9px] uppercase tracking-widest leading-none">Cart is completely empty</p>
                  </div>
               ) : (
                  cartItems.map((item, index) => <InvoiceRow key={item.id} item={item} index={index + 1} settings={settings} />)
               )}
            </div>
         </div>
      </div>

      {/* ── Bottom Fixed Footer ── */}
      {cartItems.length > 0 && (
        <div className="flex-shrink-0 bg-white border-t border-gray-200 z-20 shadow-[0_-8px_20px_rgba(0,0,0,0.04)]">
          {/* Row 1: Payment mode buttons */}
          <div className="grid grid-cols-4 gap-0 border-b border-gray-100">
            {PAYMENT_MODES.map(mode => {
              const isActive = paymentMode === mode.id;
              return (
                <button
                  key={mode.id}
                  onClick={() => setPaymentMode(mode.id)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 outline-none border-r last:border-r-0 border-gray-100 transition-all ${
                    isActive
                    ? 'bg-green-50 text-green-600 border-b-2 border-b-green-500'
                    : 'bg-white text-gray-400 hover:bg-green-50 hover:text-green-600'
                  }`}
                >
                  <mode.icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-[10px] font-black uppercase tracking-widest">{mode.label}</span>
                </button>
              )
            })}
          </div>



          {/* Row 2: Overheads */}
          <div className="flex flex-nowrap overflow-x-hidden items-center gap-x-2 px-2 py-2 border-b border-gray-100 bg-gray-50/50 whitespace-nowrap">
            <div className="flex items-center gap-1.5">
              <span className="text-[8.5px] font-black text-gray-400 uppercase tracking-widest shrink-0">Disc:</span>
              <div className="flex border border-gray-200 rounded overflow-hidden bg-white h-6 shadow-sm">
                <button onClick={() => setBillDiscType('flat')} className={`w-6 h-full text-[9px] font-black transition-colors ${billDiscType==='flat'?'bg-[#1E5CD4] text-white':'text-gray-500 hover:bg-gray-100'}`}>₹</button>
                <button onClick={() => setBillDiscType('percent')} className={`w-6 h-full text-[9px] font-black border-l border-gray-200 transition-colors ${billDiscType==='percent'?'bg-[#1E5CD4] text-white':'text-gray-500 hover:bg-gray-100'}`}>%</button>
                <input
                  type="number" value={billDiscVal} onChange={e => setBillDiscVal(e.target.value)} placeholder="0"
                  onKeyDown={(e) => { if(e.key === 'Enter') { e.target.blur(); applyBillDiscount() } }}
                  className="w-10 bg-transparent text-[10px] font-black text-gray-800 px-1 focus:outline-none text-center border-l border-gray-200" min={0}
                />
              </div>
            </div>

            {orderType === 'delivery' && (
              <div className="flex items-center gap-1 border-l border-gray-200 pl-2">
                <span className="text-[8.5px] font-black text-gray-400 uppercase tracking-widest shrink-0 hidden lg:inline-block">Delivery Fee:</span>
                <span className="text-[8.5px] font-black text-gray-400 uppercase tracking-widest shrink-0 lg:hidden">Del Fee:</span>
                <div className="flex items-center bg-white border border-gray-200 rounded overflow-hidden h-6 shadow-sm">
                  <span className="text-[9px] font-black text-gray-400 px-1 bg-gray-50 border-r border-gray-200">{settings.currency}</span>
                  <input type="number" value={deliveryFee || ''} onChange={e => setDeliveryFee(e.target.value)} placeholder="0" className="w-8 bg-transparent text-[10px] text-gray-800 font-bold px-1 outline-none text-center" min={0} />
                </div>
              </div>
            )}

            {['delivery', 'parcel', 'retail'].includes(orderType) && (
              <div className="flex items-center gap-1 border-l border-gray-200 pl-2">
                <span className="text-[8.5px] font-black text-gray-400 uppercase tracking-widest shrink-0 hidden lg:inline-block">Packing Charge:</span>
                <span className="text-[8.5px] font-black text-gray-400 uppercase tracking-widest shrink-0 lg:hidden">Pack Chg:</span>
                <div className="flex items-center bg-white border border-gray-200 rounded overflow-hidden h-6 shadow-sm">
                  <span className="text-[9px] font-black text-gray-400 px-1 bg-gray-50 border-r border-gray-200">{settings.currency}</span>
                  <input type="number" value={packingCharge || ''} onChange={e => setPackingCharge(e.target.value)} placeholder="0" className="w-8 bg-transparent text-[10px] text-gray-800 font-bold px-1 outline-none text-center" min={0} />
                </div>
              </div>
            )}

            <div className="ml-auto flex items-center gap-1.5 border-l border-gray-200 pl-2">
              <span className="text-[8.5px] font-black text-gray-400 uppercase tracking-widest shrink-0">Tax (GST):</span>
              <button onClick={() => setGstEnabled(!gstEnabled)} className={`w-8 h-4 rounded-full relative transition-colors shadow-inner outline-none shrink-0 ${gstEnabled?'bg-[#1E5CD4]':'bg-gray-300'}`}>
                <div className={`absolute top-[1.5px] w-3 h-3 rounded-full bg-white shadow transition-transform duration-200 ${gstEnabled?'translate-x-4':'translate-x-0.5'}`}></div>
              </button>
            </div>
            {gstEnabled && (
              <div className="flex items-center gap-1 border-l border-gray-200 pl-2">
                <span className="text-[8.5px] font-black text-purple-600 uppercase tracking-widest shrink-0" title="Calculate prices backwards from MRP (Tax Inclusive)">Tax Incl:</span>
                <button title="Toggle Tax Inclusive Pricing (MRP)" onClick={() => updateSettings({...settings, tax_inclusive: (settings?.tax_inclusive === 'true' || settings?.tax_inclusive === true) ? 'false' : 'true'})} className={`w-8 h-4 rounded-full relative transition-colors shadow-inner outline-none shrink-0 ${(settings?.tax_inclusive === 'true' || settings?.tax_inclusive === true) ? 'bg-purple-500' : 'bg-gray-300'}`}>
                  <div className={`absolute top-[1.5px] w-3 h-3 rounded-full bg-white shadow transition-transform duration-200 ${(settings?.tax_inclusive === 'true' || settings?.tax_inclusive === true) ? 'translate-x-4' : 'translate-x-0.5'}`}></div>
                </button>
              </div>
            )}
          </div>

          {/* Row 3: Totals summary */}
          <div className="px-4 pt-3 pb-2 flex flex-col gap-1.5">
            <div className="flex justify-between items-center text-[11px] font-bold text-gray-500 uppercase tracking-widest">
              <span>Subtotal</span>
              <span className="tabular-nums text-gray-700">{fmt(totals.rawTotal)}</span>
            </div>
            {(totals.itemDiscounts + totals.billDiscAmt > 0) && (
              <div className="flex justify-between items-center text-[11px] font-bold text-green-600 uppercase tracking-widest mt-0.5">
                <span>Savings</span>
                <span className="tabular-nums">-{fmt(totals.itemDiscounts + totals.billDiscAmt)}</span>
              </div>
            )}
            {totals.pointsDiscount > 0 && (
              <div className="flex justify-between items-center text-[11px] font-black text-amber-600 uppercase tracking-widest mt-0.5 bg-amber-50 px-1 -mx-1 rounded">
                <span className="flex items-center gap-1"><Sparkles className="w-3 h-3" /> Loyalty (-{totals.pointsRedeemed} pts)</span>
                <span className="tabular-nums">-{fmt(totals.pointsDiscount)}</span>
              </div>
            )}
            {totals.deliveryFee > 0 && (
              <div className="flex justify-between items-center text-[11px] font-bold text-gray-500 uppercase tracking-widest mt-0.5">
                <span>Delivery Fee</span>
                <span className="tabular-nums">+{fmt(totals.deliveryFee)}</span>
              </div>
            )}
            {totals.packingCharge > 0 && (
              <div className="flex justify-between items-center text-[11px] font-bold text-gray-500 uppercase tracking-widest mt-0.5">
                <span>Packing Chg</span>
                <span className="tabular-nums">+{fmt(totals.packingCharge)}</span>
              </div>
            )}
            {gstEnabled && totals.totalCgst > 0 && (
              <div className="flex justify-between items-center text-[11px] font-bold text-[#1E5CD4] uppercase tracking-widest mt-0.5">
                <span>CGST{totals.cgstPct !== null && totals.cgstPct !== undefined ? ` ${totals.cgstPct}%` : ''}</span>
                <span className="tabular-nums">+{fmt(totals.totalCgst)}</span>
              </div>
            )}
            {gstEnabled && totals.totalSgst > 0 && (
              <div className="flex justify-between items-center text-[11px] font-bold text-[#1E5CD4] uppercase tracking-widest mt-0.5">
                <span>SGST{totals.cgstPct !== null && totals.cgstPct !== undefined ? ` ${totals.cgstPct}%` : ''}</span>
                <span className="tabular-nums">+{fmt(totals.totalSgst)}</span>
              </div>
            )}
          </div>

          {/* Row 4: Grand Total + Actions */}
          <div className="flex items-center gap-2 px-3 pb-3">
            <div className="flex-1">
              <div className="text-[9px] font-black text-gray-400 uppercase tracking-widest leading-none mb-0.5">Net Total</div>
              <div className="flex items-end gap-1.5">
                <div className="text-[22px] font-black text-[#1E5CD4] leading-none tabular-nums tracking-tighter">{fmt(totals.grandTotal)}</div>
                {totals.pointsEarned > 0 && (
                  <span className="text-[9px] font-black text-amber-600 uppercase tracking-widest bg-amber-50 px-1.5 py-0.5 rounded shadow-sm mb-0.5 animate-pulse">+{totals.pointsEarned} Pts</span>
                )}
              </div>
            </div>
            {/* Urgent KOT Toggle Button */}
            <button
              onClick={() => setKotUrgent(!isKotUrgent)}
              title={isKotUrgent ? 'Click to remove First Priority' : 'Click to mark as First Priority'}
              className={`h-10 px-5 rounded-lg font-black uppercase tracking-widest transition-all shrink-0 flex flex-row items-center justify-center gap-2 whitespace-nowrap ${
                isKotUrgent
                  ? 'bg-red-500 border-2 border-red-700 text-white shadow-[0_0_10px_rgba(239,68,68,0.5)]'
                  : 'bg-white border-2 border-dashed border-gray-300 text-gray-500 hover:border-red-400 hover:text-red-500 hover:bg-red-50'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2.5} />
              <span className="text-[10px] font-black tracking-widest leading-none">FIRST PRIORITY</span>
            </button>
            <button onClick={handleHold} className="h-10 px-4 border border-amber-300 bg-amber-50 text-amber-600 rounded-lg text-[10px] font-black uppercase tracking-widest hover:bg-amber-100 shadow-sm transition-colors shrink-0 flex items-center justify-center text-center leading-none">
              {orderType === 'dine_in' ? 'SAVE\nTABLE' : (orderType === 'parcel' || orderType === 'delivery' ? 'HOLD\nORDER' : 'HOLD')}
            </button>
            <button
              onClick={handleCheckout}
              className="h-10 px-6 bg-[#1E5CD4] hover:bg-[#12419E] text-white rounded-lg text-[11px] font-black uppercase tracking-widest shadow-[0_3px_8px_rgba(30,92,212,0.30)] active:scale-[0.98] transition-all shrink-0 flex items-center justify-center"
            >
              PRINT (↵)
            </button>
          </div>
        </div>
      )}

    </div>
  )
}


// --- End of CartPanel.jsx ---

// --- Start of HoldBillsModal.jsx ---

function HoldBillsModal({ onClose }) {
  const [deleteConfirmId, setDeleteConfirmId] = useState(null)
  const { holdBills, resumeHoldBill, deleteHoldBill, settings } = useBillingStore()
  const fmt = (n) => `${settings.currency}${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  const getHoldTotal = (bill) => {
    let total = 0
    bill.items.forEach(item => {
      const base = item.price * item.qty
      const disc = item.itemDiscount > 0
        ? (item.itemDiscountType === 'percent' ? (base * item.itemDiscount) / 100 : Math.min(item.itemDiscount, base))
        : 0
      total += base - disc
    })
    if (bill.billDiscount > 0) {
      const bd = bill.billDiscountType === 'percent'
        ? (total * bill.billDiscount) / 100
        : Math.min(bill.billDiscount, total)
      total -= bd
    }
    return total
  }

  const formatTime = (iso) => {
    const d = new Date(iso)
    return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  }

  const handleResume = (id) => {
    resumeHoldBill(id)
    toast.success('Draft resumed in cart!')
    onClose()
  }

  const handleDelete = (id) => {
    deleteHoldBill(id)
    toast.success('Saved draft deleted!')
    setDeleteConfirmId(null)
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-[20px] shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-white px-6 py-4 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-white/90" />
            <span className="font-bold text-lg tracking-wide">Saved Drafts</span>
            {holdBills.length > 0 && (
              <span className="bg-black/10 text-white text-[11px] px-2.5 py-1 rounded-md font-bold uppercase tracking-wider">
                {holdBills.length} saved
              </span>
            )}
          </div>
          <button onClick={onClose} className="text-white/80 hover:text-white transition-colors p-1">
            <X className="w-6 h-6 stroke-[2.5]" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {holdBills.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-center">
              <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mb-4 inner-shadow">
                <FileText className="w-8 h-8 text-amber-500" />
              </div>
              <p className="text-gray-800 font-bold text-lg mb-1">No saved drafts</p>
              <p className="text-gray-500 text-sm">Your saved drafts will appear here</p>
            </div>
          ) : (
            <div className="space-y-4">
              {holdBills.map((bill, idx) => (
                <div key={bill.id} className="bg-amber-50/50 border border-amber-100 rounded-xl p-4 hover:border-amber-300 transition-all">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      {/* Title row */}
                      <div className="flex items-center gap-2 mb-2">
                        <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-0.5 rounded-md">
                          Draft #{idx + 1}
                        </span>
                        <span className="flex items-center gap-1.5 text-[11px] font-medium text-gray-400">
                          <Clock className="w-3.5 h-3.5" /> {formatTime(bill.heldAt)}
                        </span>
                      </div>

                      {/* Customer */}
                      {bill.customer?.name && (
                        <div className="flex items-center gap-2 text-sm text-gray-700 mb-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="font-semibold">{bill.customer.name}</span>
                          {bill.customer.phone && (
                            <span className="flex items-center gap-1.5 text-gray-500 text-xs border-l border-gray-200 pl-2">
                              <Phone className="w-3 h-3" /> {bill.customer.phone}
                            </span>
                          )}
                        </div>
                      )}

                      {/* Items summary */}
                      <div className="flex items-start gap-2 mb-3">
                        <ShoppingBag className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
                        <span className="text-xs text-gray-600 leading-relaxed">
                          <span className="font-semibold text-gray-700">{bill.items.length} item{bill.items.length !== 1 ? 's' : ''}:</span>&nbsp;
                          {bill.items.slice(0, 3).map(i => i.name).join(', ')}
                          {bill.items.length > 3 && ` +${bill.items.length - 3} more`}
                        </span>
                      </div>

                      {/* Total */}
                      <div className="text-lg font-black text-amber-700">
                        {fmt(getHoldTotal(bill))}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-col gap-2 flex-shrink-0 w-28">
                      {deleteConfirmId === bill.id ? (
                        <div className="flex flex-col gap-2 animate-in fade-in zoom-in duration-200 bg-red-50 p-2 rounded-xl border border-red-100">
                          <span className="text-[10px] font-black text-red-500 uppercase tracking-widest text-center flex items-center justify-center gap-1">
                            <AlertCircle className="w-3 h-3" /> DELETE?
                          </span>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => setDeleteConfirmId(null)}
                              className="flex-1 bg-white hover:bg-gray-100 text-gray-600 border border-gray-200 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-colors"
                            >
                              No
                            </button>
                            <button
                              onClick={() => handleDelete(bill.id)}
                              className="flex-1 bg-red-500 hover:bg-red-600 text-white shadow shadow-red-200 py-1.5 rounded-lg text-[10px] font-bold uppercase transition-colors"
                            >
                              Yes
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={() => handleResume(bill.id)}
                            className="flex justify-center items-center gap-1.5 bg-[#1565C0] hover:bg-[#0D47A1] text-white px-3 h-10 rounded-xl text-sm font-semibold transition-colors shadow-sm"
                          >
                            <PlayCircle className="w-4 h-4" />
                            Resume
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(bill.id)}
                            className="flex justify-center items-center gap-1.5 bg-red-50 hover:bg-red-100 text-red-500 border border-red-100 px-3 h-9 rounded-xl text-xs font-semibold transition-colors mt-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// --- End of HoldBillsModal.jsx ---

// --- Start of PaymentModal.jsx ---

const MODAL_PAYMENT_MODES = [
  { id: 'cash', label: 'Cash', icon: Banknote, desc: 'Physical cash payment', color: 'border-green-300 bg-green-50 text-green-700', activeColor: 'border-green-500 bg-green-100 ring-2 ring-green-400' },
  { id: 'upi', label: 'UPI', icon: Smartphone, desc: 'GPay, PhonePe, Paytm', color: 'border-purple-200 bg-purple-50 text-purple-700', activeColor: 'border-purple-500 bg-purple-100 ring-2 ring-purple-400' },
  { id: 'card', label: 'Card', icon: CreditCard, desc: 'Debit / Credit card', color: 'border-blue-200 bg-blue-50 text-blue-700', activeColor: 'border-blue-500 bg-blue-100 ring-2 ring-blue-400' },
  { id: 'credit', label: 'Credit', icon: Clock, desc: 'Pay later / Credit sale', color: 'border-orange-200 bg-orange-50 text-orange-700', activeColor: 'border-orange-500 bg-orange-100 ring-2 ring-orange-400' },
]

function PaymentModal({ onClose, onComplete }) {
  const { paymentMode, setPaymentMode, getCartTotals, cartItems, customer, saveBill, clearCart, settings, billNumber } = useBillingStore()
  const [cashReceived, setCashReceived] = useState('')
  const [paid, setPaid] = useState(false)
  const [savedBill, setSavedBill] = useState(null)

  const totals = getCartTotals()
  const fmt = (n) => `${settings.currency}${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const change = paymentMode === 'cash' && cashReceived ? Math.max(0, parseFloat(cashReceived) - totals.grandTotal) : 0

  const handleConfirmPayment = async () => {
    if (paymentMode === 'cash' && cashReceived && parseFloat(cashReceived) < totals.grandTotal) {
      toast.error('Cash received is less than total amount!')
      return
    }
    try {
      const bill = await saveBill()
      setSavedBill(bill)
      setPaid(true)
      toast.success('Payment confirmed! Bill saved.')
    } catch (err) {
      console.error('[PaymentModal] saveBill error:', err)
      toast.error('Save failed. Please try again.')
    }
  }

  const handleDone = () => {
    clearCart()
    onComplete(savedBill)
  }

  if (paid && savedBill) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
          <div className="p-8 text-center">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
              <CheckCircle className="w-10 h-10 text-green-500" />
            </div>
            <h2 className="text-2xl font-bold text-gray-800 mb-1">Payment Done!</h2>
            <p className="text-gray-500 mb-6">Bill INV-{String(savedBill.billNumber).padStart(4, '0')} saved successfully</p>

            <div className="bg-blue-50 rounded-xl p-4 mb-6 space-y-2 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Items</span>
                <span className="font-semibold">{cartItems.length === 0 ? savedBill.items.length : cartItems.length}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Payment Mode</span>
                <span className="font-semibold capitalize">{savedBill.paymentMode}</span>
              </div>
              {change > 0 && (
                <div className="flex justify-between text-green-700 font-semibold">
                  <span>Change to Return</span>
                  <span>{fmt(change)}</span>
                </div>
              )}
              <div className="flex justify-between items-center pt-2 border-t border-blue-100">
                <span className="font-bold text-gray-800">Total Paid</span>
                <span className="text-xl font-bold text-[#1565C0]">{fmt(savedBill.totals.grandTotal)}</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => onComplete(savedBill)}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-blue-50 hover:bg-blue-100 text-[#1565C0] rounded-xl font-semibold text-sm transition-colors"
              >
                <ReceiptText className="w-4 h-4" />
                View & Print Bill
              </button>
              <button
                onClick={handleDone}
                className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-[#1565C0] to-[#1976D2] text-white rounded-xl font-bold text-sm transition-all hover:from-[#0D47A1] hover:to-[#1565C0] shadow-md shadow-blue-300/40"
              >
                New Bill <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1565C0] to-[#1976D2] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ReceiptText className="w-5 h-5" />
            <span className="font-semibold">Confirm Payment</span>
          </div>
          <button onClick={onClose} className="w-8 h-8 bg-white/20 hover:bg-white/30 rounded-lg flex items-center justify-center transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Bill Summary */}
          <div className="bg-[#F0F7FF] rounded-xl p-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-gray-500">Bill No:</span>
              <span className="font-semibold text-gray-700">INV-{String(billNumber).padStart(4, '0')}</span>
            </div>
            {customer?.name && (
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-gray-500">Customer:</span>
                <span className="font-medium text-gray-700">{customer.name}</span>
              </div>
            )}
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-gray-500">Items:</span>
              <span className="font-medium text-gray-700">{cartItems.length}</span>
            </div>
            {totals.itemDiscounts + totals.billDiscAmt > 0 && (
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-green-600">Total Discount:</span>
                <span className="font-medium text-green-600">-{fmt(totals.itemDiscounts + totals.billDiscAmt)}</span>
              </div>
            )}
            {(totals.totalCgst > 0 || totals.totalSgst > 0) && (
              <>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm text-blue-600">CGST{totals.cgstPct !== null && totals.cgstPct !== undefined ? ` ${totals.cgstPct}%` : ''}</span>
                  <span className="font-medium text-blue-600">+{fmt(totals.totalCgst || 0)}</span>
                </div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm text-blue-600">SGST{totals.cgstPct !== null && totals.cgstPct !== undefined ? ` ${totals.cgstPct}%` : ''}</span>
                  <span className="font-medium text-blue-600">+{fmt(totals.totalSgst || 0)}</span>
                </div>
              </>
            )}
            <div className="flex justify-between items-center border-t border-blue-100 pt-2 mt-1">
              <span className="font-bold text-gray-800">Grand Total</span>
              <span className="text-2xl font-bold text-[#1565C0]">{fmt(totals.grandTotal)}</span>
            </div>
          </div>

          {/* Payment Mode */}
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">Select Payment Mode</p>
            <div className="grid grid-cols-2 gap-2">
              {MODAL_PAYMENT_MODES.map(mode => {
                const Icon = mode.icon
                const active = paymentMode === mode.id
                return (
                  <button
                    key={mode.id}
                    onClick={() => setPaymentMode(mode.id)}
                    className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all ${active ? mode.activeColor : mode.color + ' border-transparent hover:border-opacity-50'}`}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" />
                    <div className="text-left">
                      <div className="font-semibold text-sm">{mode.label}</div>
                      <div className="text-xs opacity-70">{mode.desc}</div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Cash Received (only for cash) */}
          {paymentMode === 'cash' && (
            <div>
              <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Cash Received (Optional)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">{settings.currency}</span>
                <input
                  type="number"
                  value={cashReceived}
                  onChange={e => setCashReceived(e.target.value)}
                  placeholder={totals.grandTotal.toFixed(2)}
                  className="w-full pl-7 pr-4 py-2.5 border border-blue-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  min={0}
                />
              </div>
              {cashReceived && change >= 0 && (
                <div className={`mt-2 text-sm font-semibold py-2 px-3 rounded-lg ${change > 0 ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700'}`}>
                  {change > 0 ? `Change to return: ${fmt(change)}` : '✓ Exact amount'}
                </div>
              )}
            </div>
          )}

          {/* Confirm Button */}
          <button
            onClick={handleConfirmPayment}
            className="w-full flex items-center justify-center gap-2 py-3.5 bg-gradient-to-r from-[#1565C0] to-[#1976D2] hover:from-[#0D47A1] hover:to-[#1565C0] text-white rounded-xl font-bold text-sm transition-all shadow-md shadow-blue-300/40 active:scale-[0.98]"
          >
            <CheckCircle className="w-5 h-5" />
            Confirm Payment — {fmt(totals.grandTotal)}
          </button>
        </div>
      </div>
    </div>
  )
}

// --- End of PaymentModal.jsx ---

// --- Start of ProductGrid.jsx ---

const PRODUCT_CATEGORIES = ['All', 'Electronics', 'Food & Drinks', 'Clothing', 'Cosmetics', 'Stationery', 'Others']

const catIcons = {
  All: LayoutGrid, Electronics: Cpu, 'Food & Drinks': Coffee,
  Clothing: Shirt, Cosmetics: Sparkles, Stationery: BookOpen, Others: Package,
}

const catGradients = {
  Electronics: 'from-blue-100 to-blue-200 text-blue-700',
  'Food & Drinks': 'from-green-100 to-green-200 text-green-700',
  Clothing: 'from-purple-100 to-purple-200 text-purple-700',
  Cosmetics: 'from-pink-100 to-pink-200 text-pink-700',
  Stationery: 'from-orange-100 to-orange-200 text-orange-700',
  Others: 'from-slate-100 to-slate-200 text-slate-700',
}

function ProductRowTile({ product, onAdd, currency }) {
  const gradient = catGradients[product.category] || 'from-gray-100 to-gray-200 text-gray-700'
  const initials = product.name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase()

  return (
    <button
      onClick={() => onAdd(product)}
      className="flex items-center bg-white rounded-lg shadow-[0_2px_4px_rgba(0,0,0,0.02)] border border-gray-200/60 hover:border-[#1E5CD4] transition-all overflow-hidden group active:scale-[0.98] outline-none p-1 gap-2"
    >
      <div className="h-10 w-10 flex-shrink-0 relative rounded overflow-hidden">
        {product.image ? (
          <img src={product.image} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${gradient} flex items-center justify-center shadow-inner`}>
            <span className="text-sm font-black opacity-80">{initials}</span>
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col justify-center text-left min-w-0 pr-1">
        <p className="text-[10px] font-extrabold text-gray-800 leading-tight truncate">{product.name}</p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className="text-[8px] bg-blue-50 text-[#1E5CD4] border border-blue-100 px-1 py-[1px] rounded font-black tracking-widest leading-none">{product.code}</span>
        </div>
      </div>

      <div className="flex-shrink-0 text-right pr-2">
         <span className="text-[11px] font-black text-[#1E5CD4] tabular-nums tracking-tighter">{currency}{product.price.toLocaleString()}</span>
      </div>
    </button>
  )
}

function ProductGrid() {
  const { products, addToCart, settings } = useBillingStore()
  const [search, setSearch] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')

  const filtered = useMemo(() => {
    return products.filter(p => {
      const matchCat = activeCategory === 'All' || p.category === activeCategory
      const query = search.toLowerCase().trim()
      const matchSearch = !query || p.name.toLowerCase().includes(query) || p.code.toLowerCase().includes(query)
      return matchCat && matchSearch
    })
  }, [products, search, activeCategory])

  const existingCats = useMemo(() => {
    let customCats = ['Electronics', 'Food & Drinks', 'Clothing', 'Cosmetics', 'Stationery', 'Others'];
    try {
      if (settings?.custom_categories) {
        customCats = JSON.parse(settings.custom_categories);
      }
    } catch (e) {}
    
    const allCats = ['All', ...customCats];
    const cats = new Set(products.map(p => p.category))
    return allCats.filter(c => c === 'All' || cats.has(c))
  }, [products, settings])

  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden min-w-0">

      {/* Search Header */}
      <div className="p-2.5 bg-white border-b border-gray-200 relative shrink-0">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-[14px] h-[14px] text-gray-400 stroke-[3]" />
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="FIND PRODUCT..."
          className="w-full pl-8 pr-8 py-2 bg-gray-50 border border-gray-200 rounded-lg text-[10px] uppercase tracking-widest font-black text-gray-800 placeholder-gray-400 focus:outline-none focus:bg-white focus:border-[#1E5CD4] focus:ring-1 focus:ring-[#1E5CD4] transition-all shadow-inner"
        />
        {search && (
          <button onClick={() => setSearch('')} className="absolute right-4 top-1/2 -translate-y-1/2 bg-gray-200 rounded-full p-0.5 hover:bg-gray-300">
            <X className="w-3 h-3 text-gray-600 stroke-[3]" />
          </button>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex bg-[#F8FAFC] border-b border-gray-200 overflow-x-auto scrollbar-thin px-0.5 shrink-0 h-[46px]">
        {existingCats.map(cat => {
          const Icon = catIcons[cat] || Package
          const active = activeCategory === cat
          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`flex items-center gap-1.5 px-3 h-full text-[9px] font-black uppercase tracking-widest transition-all whitespace-nowrap border-b-[3px] flex-shrink-0 ${
                active
                  ? 'bg-white text-[#1E5CD4] border-[#1E5CD4] shadow-sm'
                  : 'text-gray-400 border-transparent hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={active ? 2.5 : 2} />
              {cat}
            </button>
          )
        })}
      </div>

      {/* Product List - Compact Rows */}
      <div className="flex-1 overflow-y-auto bg-gray-50 p-1.5">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full pb-6 text-center opacity-60">
            <Search className="w-8 h-8 text-gray-300 mb-2" strokeWidth={2} />
            <p className="text-gray-500 font-black text-[10px] uppercase tracking-widest">No matching products</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {filtered.map(product => (
              <ProductRowTile
                key={product.id}
                product={product}
                currency={settings.currency}
                onAdd={addToCart}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// --- End of ProductGrid.jsx ---

// --- Start of BillingPage.jsx ---

export default function BillingPage() {
  const [activePage, setActivePage] = useState('billing')
  const [showHoldBills, setShowHoldBills] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [previewBill, setPreviewBill] = useState(null)
  const [showPayment, setShowPayment] = useState(false)
  const [showAddProduct, setShowAddProduct] = useState(false)
  const [editProduct, setEditProduct] = useState(null)

  const { cartItems, customer, paymentMode, orderType, tableNo, billDiscount, billDiscountType, gstEnabled, getCartTotals, billNumber, init, shiftUser } = useBillingStore()

  useEffect(() => { init() }, [])

  // ── When shiftUser changes, kick user off any page they no longer have access to ──
  useEffect(() => {
    if (!shiftUser) return; // not logged in — no restrictions
    if (shiftUser.role === 'admin') return; // admin always has full access
    const allowedPages = (shiftUser.allowed_pages || '')
      .split(',').map(p => p.trim()).filter(Boolean);
    if (allowedPages.length === 0) return;
    if (!allowedPages.includes(activePage)) {
      // Redirect to first allowed page
      setActivePage(allowedPages[0] || 'billing');
      toast.error('Access restricted — redirecting to allowed page');
    }
  }, [shiftUser]) // eslint-disable-line react-hooks/exhaustive-deps

  // Guard navigation — also block direct setActivePage calls
  const handleNavigate = (page) => {
    if (shiftUser && shiftUser.role !== 'admin' && shiftUser.allowed_pages) {
      const allowed = shiftUser.allowed_pages.split(',').map(p => p.trim()).filter(Boolean);
      if (!allowed.includes(page)) {
        toast.error('Access restricted — you do not have permission to view this page');
        return;
      }
    }
    setActivePage(page);
  }

  const buildLiveBill = () => ({
    billNumber,
    items: cartItems,
    customer,
    paymentMode,
    orderType,
    tableNo,
    tokenNo: String(billNumber % 100 === 0 ? 100 : billNumber % 100).padStart(2, '0'),
    billDiscount,
    billDiscountType,
    gstEnabled,
    totals: getCartTotals(),
    createdAt: new Date().toISOString(),
  })

  const handlePreview = () => {
    setPreviewBill(buildLiveBill())
    setShowPreview(true)
  }

  const handlePaymentComplete = (savedBill) => {
    setShowPayment(false)
    setPreviewBill(savedBill)
    setShowPreview(true)
  }

  const handleEditProduct = (product) => {
    setEditProduct(product)
    setShowAddProduct(true)
  }

  const handleCreateProduct = () => {
    setEditProduct(null)
    setShowAddProduct(true)
  }

  return (
    <div className="h-screen flex bg-[#EEF4FB] overflow-hidden font-sans select-none">
      <Toaster
        position="top-center"
        toastOptions={{
          duration: 2000,
          style: { fontSize: '11px', borderRadius: '8px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em' },
          success: { style: { background: '#F0FDF4', color: '#166534', border: '1px solid #BBF7D0' } },
          error: { style: { background: '#FEF2F2', color: '#991B1B', border: '1px solid #FECACA' } },
        }}
      />

      {/* Fixed Sidebar */}
      <Sidebar active={activePage} onNavigate={handleNavigate} />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <TopBar activePage={activePage} />

        {/* Access guard — if somehow on a restricted page, show block screen */}
        {(() => {
          // Admin always has full access — only restrict non-admin users with explicit allowed_pages
          const isPageRestricted = (
            shiftUser &&
            shiftUser.role !== 'admin' &&
            !!(shiftUser.allowed_pages)
          ) ? !shiftUser.allowed_pages.split(',').map(p => p.trim()).filter(Boolean).includes(activePage)
            : false;

          if (isPageRestricted) {
            return (
              <div className="flex-1 flex flex-col items-center justify-center bg-[#EEF4FB] gap-4">
                <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
                  <span className="text-3xl">🚫</span>
                </div>
                <h2 className="text-lg font-black text-gray-800 uppercase tracking-widest">Access Restricted</h2>
                <p className="text-sm font-bold text-gray-500">You do not have permission to view this page.</p>
                <button
                  onClick={() => setActivePage('billing')}
                  className="mt-2 px-6 py-3 bg-[#1E5CD4] text-white font-black text-xs uppercase tracking-widest rounded-xl shadow-lg shadow-blue-200"
                >
                  ← Go to Billing
                </button>
              </div>
            );
          }

          return activePage === 'kot' ? (
            <KotPage />
          ) : activePage === 'products' ? (
            <ProductsPage />
          ) : activePage === 'settings' ? (
            <SettingsPage />
          ) : activePage === 'reports' ? (
            <ReportsPage />
          ) : (
          <div className="flex flex-1 overflow-hidden p-3 gap-3 min-w-0">
            {/* Left: Product Grid — exactly 40% */}
            <div className="flex flex-col overflow-hidden rounded-xl border border-gray-200/50 bg-white shadow-sm" style={{ flex: '0 0 calc(40% - 6px)', width: 'calc(40% - 6px)', overflow: 'hidden' }}>
              <ProductGrid onEditProduct={handleEditProduct} />
            </div>

            {/* Right: Cart Panel — exactly 60% */}
            <div className="flex flex-col overflow-hidden rounded-xl border border-gray-200/50 bg-white shadow-sm" style={{ flex: '0 0 calc(60% - 6px)', width: 'calc(60% - 6px)', overflow: 'hidden' }}>
              <CartPanel
                onPreview={handlePreview}
                onPaymentComplete={handlePaymentComplete}
                onAddProduct={handleCreateProduct}
                onHoldBills={() => setShowHoldBills(true)}
                isProductsVisible={true}
                onToggleProducts={() => {}}
              />
            </div>
          </div>
          )
        })()}
      </div>

      {/* Modals */}
      {showHoldBills && <HoldBillsModal onClose={() => setShowHoldBills(false)} />}
      {showPreview && previewBill && <BillPreview bill={previewBill} onClose={() => setShowPreview(false)} />}
      {showPayment && <PaymentModal onClose={() => setShowPayment(false)} onComplete={handlePaymentComplete} />}
      {showAddProduct && <AddProductModal editProduct={editProduct} onClose={() => { setShowAddProduct(false); setEditProduct(null) }} />}
    </div>
  )
}

// --- End of BillingPage.jsx ---
