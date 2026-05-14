import React, { useEffect, useState } from 'react'
import { getKots, completeKot } from '../db'
import { ChefHat, CheckCircle2, Clock, X, AlertTriangle, ClipboardList } from 'lucide-react'

export default function KotPage() {
  const [kots, setKots] = useState([])
  const loadKots = async () => {
    const data = await getKots()
    const sorted = (data || []).filter(k => k.status === 'pending').sort((a, b) => {
      // is_urgent can be 1 or 0 (or true/false)
      const aUrgent = !!a.is_urgent;
      const bUrgent = !!b.is_urgent;
      if (aUrgent && !bUrgent) return -1;
      if (!aUrgent && bUrgent) return 1;
      return new Date(a.created_at) - new Date(b.created_at);
    });
    setKots(sorted)
  }

  useEffect(() => {
    loadKots()
    const interval = setInterval(loadKots, 3000)
    return () => clearInterval(interval)
  }, [])

  const handleComplete = async (id) => {
    await completeKot({ id })
    await loadKots()
  }

  const getWaitMins = (iso) => {
    const min = Math.floor((new Date() - new Date(iso)) / 60000)
    return min < 0 ? 0 : min
  }

  const formatBilledTime = (iso) => {
    if (!iso) return 'N/A';
    const d = new Date(iso);
    return `${d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} at ${d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
  };

  const waitColor = (iso) => {
    const min = getWaitMins(iso)
    if (min >= 15) return 'text-red-100 bg-red-600/30'
    if (min >= 8) return 'text-amber-100 bg-amber-500/30'
    return 'text-emerald-100 bg-emerald-500/30'
  }

  return (
    <div className="flex-1 h-full bg-[#f1f5f9] flex flex-col overflow-hidden font-sans">
      
      {/* Main Grid Layout */}
      <div className="flex-1 overflow-y-auto p-5">
        {kots.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full opacity-60 gap-4">
            <div className="w-20 h-20 bg-white rounded-3xl border border-gray-200 flex items-center justify-center shadow-sm">
              <ClipboardList className="w-10 h-10 text-gray-400" strokeWidth={1.5} />
            </div>
            <div className="text-center">
              <p className="text-xl font-black text-gray-500 tracking-wider">CLEAR QUEUE</p>
              <p className="text-sm font-medium text-gray-400 mt-1">Waiting for incoming orders...</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-start pb-10">
            {kots.map(kot => (
              <div
                key={kot.id}
                className="bg-white rounded-xl shadow-[0_4px_15px_rgba(0,0,0,0.05)] border border-gray-200 flex flex-col overflow-hidden transition-all duration-200 hover:shadow-[0_8px_25px_rgba(21,101,192,0.1)] relative"
              >
                {/* Header Ticket Section */}
                {kot.is_urgent ? (
                  <div className="absolute top-0 right-0 bg-red-600 text-white px-3 py-1.5 rounded-bl-xl text-[12px] font-black uppercase tracking-widest z-10 animate-[pulse_2s_ease-in-out_infinite] shadow-lg border-b-2 border-l-2 border-red-700">
                    FIRST PRIORITY
                  </div>
                ) : null}
                <div className="bg-[#1565C0] text-white p-4">
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <span className="text-blue-200 text-[10px] font-black uppercase tracking-widest block mb-0.5 opacity-90">Token Number</span>
                      <h2 className="text-[42px] font-black leading-none tracking-tight">#{kot.token_no || kot.tokenNo || '---'}</h2>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      {kot.orderType && typeof kot.orderType === 'string' && (
                        <span className="bg-white/20 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest shadow-sm">
                          {kot.orderType.replace('_', ' ')}
                        </span>
                      )}
                      {kot.orderType === 'dine_in' && kot.tableNo && (
                        <span className="bg-emerald-500 px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-widest shadow-sm">
                          Table {kot.tableNo}
                        </span>
                      )}
                    </div>
                  </div>
                  
                  {/* Billed Time Info */}
                  <div className="mt-3 pt-2 border-t border-white/20 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-blue-50">
                      <span className="text-[11px] font-bold tracking-wide uppercase">Billed Time:</span>
                      <span className="text-[11px] font-medium tracking-wide">{formatBilledTime(kot.created_at)}</span>
                    </div>
                    <div className="flex items-center justify-between text-blue-50">
                      <span className="text-[11px] font-bold tracking-wide uppercase">Queue Wait:</span>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded shadow-sm inline-flex items-center gap-1 ${waitColor(kot.created_at)}`}>
                         <Clock className="w-3 h-3"/> {getWaitMins(kot.created_at)} MINS
                      </span>
                    </div>
                  </div>
                </div>

                {/* Items List - Compact Receipt Style */}
                <div className="bg-white p-0 m-0">
                  <table className="w-full text-left border-collapse">
                    <tbody>
                      {(kot.items || []).map((item, idx) => (
                        <tr key={idx} className="border-b-2 border-gray-200 last:border-0 hover:bg-gray-50/80 transition-colors">
                          <td className="w-[45px] p-2 align-middle border-r-2 border-gray-200 text-center bg-gray-50/50">
                            <span className="text-[15px] font-black text-gray-400 block">{idx + 1}</span>
                          </td>
                          <td className="p-3.5 align-middle border-r-2 border-gray-200">
                            <div className="text-[16px] font-black text-gray-800 leading-snug">{item.name}</div>
                            {item.note && (
                              <div className="mt-1.5 flex items-start gap-1">
                                <span className="bg-amber-100 text-amber-700 text-[10px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-sm shrink-0 mt-0.5">Note</span>
                                <span className="text-amber-700 font-bold text-[13px] leading-tight flex-1">
                                  {item.note}
                                </span>
                              </div>
                            )}
                          </td>
                          <td className="w-[65px] p-3 align-middle bg-blue-50/40 text-center">
                            <span className="text-[24px] font-black text-[#1565C0] block leading-tight">{item.qty}</span>
                            <span className="text-[9px] font-black text-gray-500 tracking-widest uppercase block">Qty</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Footer Ready Ticket */}
                <div className="p-3 bg-gray-50 border-t border-gray-200">
                  <button
                    onClick={() => handleComplete(kot.id)}
                    className="w-full py-3.5 rounded-lg bg-[#22c55e] hover:bg-[#16a34a] text-white font-black text-[14px] uppercase tracking-widest transition-all hover:shadow-lg hover:shadow-green-500/20 active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 className="w-5 h-5" strokeWidth={2.5} />
                    MARK ORDER READY
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
