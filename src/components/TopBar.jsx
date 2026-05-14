import { useState, useEffect } from 'react'
import { User, ChevronDown, Minus, Square, X, ChefHat, Check, LogOut, Key } from 'lucide-react'
import { getKots, getUsers, verifyUser } from '../db'
import useBillingStore from '../stores/billingStore'
import toast from 'react-hot-toast'

export default function TopBar({ activePage }) {
  const { shiftUser, setShiftUser } = useBillingStore()
  const [time, setTime] = useState(new Date())
  const [kotCount, setKotCount] = useState(0)
  const [dbUsers, setDbUsers] = useState([])
  
  // Login State
  const [userOpen, setUserOpen] = useState(false)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [loginTarget, setLoginTarget] = useState(null)
  const [loginPass, setLoginPass] = useState('')

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 60000)
    getUsers().then(res => setDbUsers(res || []));
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (activePage === 'kot') {
      const load = async () => {
        const data = await getKots()
        setKotCount((data || []).filter(k => k.status === 'pending').length)
      }
      load()
      const t = setInterval(load, 3000)
      return () => clearInterval(t)
    }
  }, [activePage])

  const dateStr = time.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
  const timeStr = time.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })

  const winAction = (action) => {
    if (window.electronAPI && window.electronAPI[action]) {
      window.electronAPI[action]()
    }
  }

  return (
    <>
      <div 
        className="bg-white border-b border-gray-200 px-5 flex items-center justify-between flex-shrink-0 h-16 w-full relative z-50"
        style={{ WebkitAppRegion: 'drag' }}
      >
      <div className="flex items-center gap-4 text-gray-800">
        {activePage === 'kot' ? (
          <>
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-blue-50 border border-blue-100 rounded-lg flex items-center justify-center">
                <ChefHat className="w-5 h-5 text-[#1565C0]" strokeWidth={2} />
              </div>
              <h1 className="text-sm font-black uppercase tracking-widest text-[#1565C0]">Kitchen Dashboard</h1>
            </div>
            <div className="h-4 w-[2px] bg-gray-200"></div>
            <div className="flex items-center gap-3">
              <p className="text-[10px] font-bold text-gray-500 tracking-wider mt-0.5">
                {kotCount} ACTIVE TICKET{kotCount !== 1 ? 'S' : ''}
              </p>
              <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 px-2 py-0.5 rounded shadow-sm">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-[9px] font-black text-emerald-700 tracking-widest mt-0.5">LIVE QUEUE</span>
              </div>
            </div>
          </>
        ) : activePage === 'products' ? (
          <>
            <h1 className="text-sm font-black uppercase tracking-widest text-[#1E5CD4]">Products Management</h1>
            <div className="h-4 w-[2px] bg-gray-200"></div>
            <p className="text-[10px] font-bold text-gray-500 tracking-wider">
              {dateStr} • {timeStr}
            </p>
          </>
        ) : activePage === 'settings' ? (
          <>
            <h1 className="text-sm font-black uppercase tracking-widest text-[#1E5CD4]">System Settings</h1>
            <div className="h-4 w-[2px] bg-gray-200"></div>
            <p className="text-[10px] font-bold text-gray-500 tracking-wider">
              {dateStr} • {timeStr}
            </p>
          </>
        ) : activePage === 'reports' ? (
          <>
            <h1 className="text-sm font-black uppercase tracking-widest text-[#1E5CD4]">Analytics & Reports</h1>
            <div className="h-4 w-[2px] bg-gray-200"></div>
            <p className="text-[10px] font-bold text-gray-500 tracking-wider">
              {dateStr} • {timeStr}
            </p>
          </>
        ) : (
          <>
            <h1 className="text-sm font-black uppercase tracking-widest text-[#1E5CD4]">Billing Dashboard</h1>
            <div className="h-4 w-[2px] bg-gray-200"></div>
            <p className="text-[10px] font-bold text-gray-500 tracking-wider">
              {dateStr} • {timeStr}
            </p>
          </>
        )}
      </div>

      <div className="flex items-center gap-4" style={{ WebkitAppRegion: 'no-drag' }}>
        {/* Profile */}
        <div className="relative">
          <button 
            onClick={async () => {
              if (!userOpen) {
                const res = await getUsers();
                setDbUsers(res || []);
              }
              setUserOpen(!userOpen);
            }}
            className="flex items-center gap-2 bg-[#F8FAFC] hover:bg-[#EEF4FB] text-[#1E5CD4] border border-gray-200 pl-2 pr-3 py-1.5 rounded-lg transition-colors"
          >
            <div className="w-6 h-6 bg-[#1E5CD4] rounded flex items-center justify-center">
              <User className="w-3.5 h-3.5 text-white stroke-[2.5]" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-700">
              {shiftUser?.name || 'LOGIN'}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${userOpen ? 'rotate-180' : ''}`} />
          </button>
          
          {userOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setUserOpen(false)}></div>
              <div className="absolute top-full right-0 mt-1 w-44 bg-white border border-indigo-100 shadow-xl rounded-md z-[120] overflow-hidden" style={{ WebkitAppRegion: 'no-drag' }}>
                <div className="px-3 py-2 bg-indigo-50/50 border-b border-indigo-100">
                  <p className="text-[9px] font-black text-indigo-400 uppercase tracking-widest mb-0.5">Current Shift</p>
                  <p className="text-[11px] font-bold text-indigo-900 truncate">{shiftUser?.name || 'None Allowed'}</p>
                </div>
                <div className="py-1 max-h-[200px] overflow-y-auto custom-scrollbar">
                  {dbUsers.map(u => (
                    <button
                      key={u.id}
                      onClick={() => {
                        if (shiftUser?.name === u.name) return;
                        setLoginTarget(u);
                        setShowLoginModal(true);
                        setUserOpen(false);
                      }}
                      className={`w-full text-left flex justify-between items-center px-3 py-2 text-[11px] font-bold transition-colors ${shiftUser?.name === u.name ? 'bg-indigo-50 text-indigo-700 cursor-default' : 'text-gray-700 hover:bg-gray-50 hover:text-indigo-600'}`}
                    >
                      {u.name}
                      {shiftUser?.name === u.name && <Check className="w-3 h-3 text-indigo-500" />}
                    </button>
                  ))}
                </div>
                {shiftUser && (
                  <div className="border-t border-gray-100 p-1">
                    <button
                      onClick={() => { setShiftUser(null); setUserOpen(false); toast.success('Logged out of shift'); }}
                      className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[10px] font-black text-red-500 hover:bg-red-50 rounded transition-colors uppercase tracking-widest"
                    >
                      <LogOut className="w-3 h-3" /> Logout
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Custom Window Controls */}
        <div className="flex items-center border-l border-gray-200 pl-4 space-x-1.5">
          <button onClick={() => winAction('minimize')} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-gray-100 text-gray-500 transition-colors">
            <Minus className="w-4 h-4 stroke-[2.5]" />
          </button>
          <button onClick={() => winAction('maximize')} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-gray-100 text-gray-500 transition-colors">
            <Square className="w-3.5 h-3.5 stroke-[2.5]" />
          </button>
          <button onClick={() => winAction('close')} className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-red-500 hover:text-white text-gray-500 transition-colors">
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </div>
    </div>
    {showLoginModal && (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[400] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-[320px] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-indigo-50/30">
              <div className="flex items-center gap-2 text-indigo-600">
                <Key className="w-5 h-5" />
                <h3 className="font-black text-sm uppercase tracking-widest text-gray-800">Auth Required</h3>
              </div>
              <button onClick={() => { setShowLoginModal(false); setLoginPass(''); }} className="text-gray-400 hover:bg-white hover:text-red-500 p-1 rounded-lg transition-colors">
                <X className="w-4 h-4 text-red-500" strokeWidth={3} />
              </button>
            </div>
            
            <div className="p-5">
              <div className="text-center mb-5">
                <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <User className="w-6 h-6 text-indigo-600" />
                </div>
                <h4 className="text-sm font-black text-gray-900">Sign in as {loginTarget?.name}</h4>
                <p className="text-[10px] uppercase tracking-widest font-bold text-gray-500 mt-1">Enter your 4-digit PIN</p>
              </div>

              <input
                autoFocus
                type="password"
                maxLength={4}
                value={loginPass}
                onChange={e => setLoginPass(e.target.value.replace(/\D/g, ''))}
                onKeyDown={async e => {
                  if (e.key === 'Enter' && loginPass.length === 4) {
                    const res = await verifyUser({ name: loginTarget.name, password: loginPass });
                    if (res && res.success) {
                      setShiftUser(res.user);
                      toast.success(`Welcome, ${res.user.name}`);
                      setShowLoginModal(false);
                      setLoginPass('');
                    } else {
                      toast.error('Invalid PIN');
                      setLoginPass('');
                    }
                  }
                }}
                className="w-full text-center text-2xl font-black tracking-[0.5em] text-indigo-600 bg-gray-50 border-2 border-gray-200 focus:border-indigo-500 focus:bg-white rounded-xl py-3 outline-none transition-all shadow-inner"
              />

              <button
                disabled={loginPass.length < 4}
                onClick={async () => {
                  if (loginPass.length !== 4) return;
                  const res = await verifyUser({ name: loginTarget.name, password: loginPass });
                  if (res && res.success) {
                    setShiftUser(res.user);
                    toast.success(`Welcome, ${res.user.name}`);
                    setShowLoginModal(false);
                    setLoginPass('');
                  } else {
                    toast.error('Invalid PIN');
                    setLoginPass('');
                  }
                }}
                className="w-full mt-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[11px] uppercase tracking-widest py-3 rounded-xl shadow-lg shadow-indigo-200 transition-all active:scale-95 disabled:opacity-50"
              >
                Authenticate Now
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
