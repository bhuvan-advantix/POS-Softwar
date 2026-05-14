import { useState, useEffect } from 'react'
import { ReceiptText, Package, Users, BarChart2, Settings, ShoppingCart, ChevronRight, Wifi, WifiOff, ChefHat } from 'lucide-react'
import useBillingStore from '../stores/billingStore'

const navItems = [
  { id: 'billing',   icon: ReceiptText, label: 'Billing' },
  { id: 'kot',       icon: ChefHat,     label: 'KOT Display' },
  { id: 'products',  icon: Package,     label: 'Products' },
  { id: 'customers', icon: Users,       label: 'Customers' },
  { id: 'reports',   icon: BarChart2,   label: 'Reports' },
  { id: 'settings',  icon: Settings,    label: 'Settings' },
]

export default function Sidebar({ active = 'billing', onNavigate }) {
  const { settings, shiftUser } = useBillingStore()
  const [online, setOnline] = useState(navigator.onLine)
  // unsaved changes prompt state
  const [pendingNav, setPendingNav] = useState(null) // page id to navigate to

  useEffect(() => {
    const on  = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])

  const handleClick = (pageId) => {
    const store = useBillingStore.getState()
    if (active === 'settings' && store.settingsDirty) {
      setPendingNav(pageId) // show custom prompt
    } else {
      onNavigate?.(pageId)
    }
  }

  const confirmUnsaved = () => {
    const store = useBillingStore.getState()
    store.setSettingsDirty(false)
    onNavigate?.(pendingNav)
    setPendingNav(null)
  }

  return (
    <div className="w-[240px] h-full bg-white flex flex-col flex-shrink-0 border-r border-gray-200 z-20 transition-all duration-300 shadow-[2px_0_10px_rgba(0,0,0,0.02)]">

      {/* Brand */}
      <div className="px-5 border-b border-gray-200 flex items-center justify-start flex-shrink-0 h-16 bg-white">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-[#1E5CD4] to-[#12419E] rounded flex items-center justify-center shadow-md">
            <ShoppingCart className="w-4 h-4 text-white stroke-[2.5]" />
          </div>
          <div className="flex flex-col">
            <span className="text-base font-black text-gray-900 tracking-tight leading-none uppercase">POS App</span>
            <span className="text-[9px] uppercase font-black text-gray-400 tracking-widest mt-1 leading-none">{settings.shopName}</span>
          </div>
        </div>
      </div>

      {/* Nav Menu */}
      <div className="flex-1 px-4 pt-6 overflow-y-auto space-y-2">
        <label className="text-[9px] font-black text-[#1E5CD4] uppercase tracking-widest px-2 mb-3 block opacity-80">Navigation</label>
        {navItems.map(item => {
          const Icon = item.icon
          const isActive = active === item.id
          // Compute access — admin bypasses, non-admin restricted by allowed_pages
          const allowedPages = (shiftUser?.allowed_pages || '').split(',').map(p => p.trim()).filter(Boolean)
          const isRestricted = shiftUser && shiftUser.role !== 'admin' && allowedPages.length > 0
            ? !allowedPages.includes(item.id)
            : false

          if (isRestricted) return null // completely remove from DOM

          return (
            <button
              key={item.id}
              onClick={() => handleClick(item.id)}
              className={`w-full flex items-center px-4 gap-3 py-3.5 rounded-xl text-[11px] font-black transition-all group ${
                isActive
                  ? 'bg-[#1E5CD4] text-white shadow-[0_4px_12px_rgba(30,92,212,0.3)]'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-[#1E5CD4] border border-transparent hover:border-gray-200'
              }`}
            >
              <Icon className={`w-[18px] h-[18px] flex-shrink-0 ${isActive ? 'text-white' : 'text-gray-400 group-hover:text-[#1E5CD4]'}`} strokeWidth={isActive ? 2.5 : 2} />
              <span className="flex-1 text-left tracking-widest uppercase">{item.label}</span>
              {isActive && <ChevronRight className="w-4 h-4 opacity-90" strokeWidth={3} />}
            </button>
          )
        })}
      </div>

      {/* Online Status */}
      <div className="p-4 flex-shrink-0 bg-gray-50 border-t border-gray-200 rounded-tr-sm">
        <div className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border-2 transition-all ${
          online
            ? 'bg-green-50 text-green-600 border-green-200 shadow-sm'
            : 'bg-amber-50 text-amber-600 border-amber-200 shadow-sm'
        }`}>
          {online ? <Wifi className="w-4 h-4" strokeWidth={2.5} /> : <WifiOff className="w-4 h-4" strokeWidth={2.5} />}
          <span className="text-[10px] font-black uppercase tracking-widest">{online ? 'System Online' : 'Offline Mode'}</span>
        </div>
      </div>

      {/* ── Unsaved Changes Custom Prompt ── */}
      {pendingNav && (
        <div className="fixed inset-0 z-[300] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xs overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-orange-100 bg-orange-50/60">
              <p className="text-xs font-black text-orange-700 uppercase tracking-widest">⚠ Unsaved Changes</p>
            </div>
            <div className="p-5">
              <p className="text-sm font-bold text-gray-700 leading-relaxed">
                You have unsaved changes in Settings.<br />Leave without saving?
              </p>
              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => setPendingNav(null)}
                  className="flex-1 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-black text-xs uppercase rounded-xl transition-colors"
                >
                  Stay
                </button>
                <button
                  onClick={confirmUnsaved}
                  className="flex-1 py-2 bg-orange-500 hover:bg-orange-600 text-white font-black text-xs uppercase rounded-xl shadow-md shadow-orange-200 transition-colors"
                >
                  Leave
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
