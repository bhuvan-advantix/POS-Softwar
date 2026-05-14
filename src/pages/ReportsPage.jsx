import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar, TrendingUp, BarChart3, ShoppingBag, Clock,
  Download, FileText, Utensils, Box, User, Phone, CheckCircle, Package, Activity, ChevronDown
} from 'lucide-react';
import { getBills, getKotHistory, getUsers } from '../db';
import useBillingStore from '../stores/billingStore';
import * as XLSX from 'xlsx';
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';

// Use this safely for Vite, if missing, it might fall back but usually it works.
if (pdfFonts && pdfFonts.pdfMake) {
  pdfMake.vfs = pdfFonts.pdfMake.vfs;
}

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RechartsPieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.error("ErrorBoundary caught:", error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-red-500 bg-red-50 relative z-50 rounded-xl max-w-full overflow-hidden">
          <h2 className="font-bold text-lg mb-2">Something crashed here:</h2>
          <p className="text-sm font-mono break-words">{this.state.error?.toString()}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

const safeDate = (d) => {
  const dt = new Date(d);
  return isNaN(dt.valueOf()) ? new Date() : dt;
};

export default function ReportsPageWrapper(props) {
  return (
    <ErrorBoundary>
      <ReportsPage {...props} />
    </ErrorBoundary>
  );
}

function ReportsPage() {
  const { settings } = useBillingStore();
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [billUserFilter, setBillUserFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [orderSourceFilter, setOrderSourceFilter] = useState('All');
  const [bills, setBills] = useState([]);
  const [kots, setKots] = useState([]);
  const [allStaff, setAllStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('sales');
  const [isSourceOpen, setIsSourceOpen] = useState(false);
  const [isUserOpen, setIsUserOpen] = useState(false);
  
  // Toolbar auto-hide state
  const [showToolbar, setShowToolbar] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);

  const handleScroll = (e) => {
    const currentScrollY = e.target.scrollTop;
    if (currentScrollY > lastScrollY && currentScrollY > 50) {
      setShowToolbar(false);
    } else {
      setShowToolbar(true);
    }
    setLastScrollY(currentScrollY);
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [b, k, u] = await Promise.all([
        getBills({ startDate, endDate }),
        getKotHistory({ startDate, endDate }),
        getUsers()
      ]);
      setBills(b || []);
      setKots(k || []);
      setAllStaff(u || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fmt = (val) => `${settings?.currency || '₹'}${Number(val).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  // ─── AGGREGATIONS ─────────────────────────────────────────────────────────────

  const filteredBills = useMemo(() => {
    return bills.filter(b => {
      if (billUserFilter !== 'All' && b.shift_user !== billUserFilter) return false;
      if (orderSourceFilter !== 'All' && b.order_type !== orderSourceFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const invMatch = String(b.bill_number).includes(q);
        const prodMatch = (b.items || []).some(i => (i.product_name || i.name || '').toLowerCase().includes(q));
        if (!invMatch && !prodMatch) return false;
      }
      return true;
    });
  }, [bills, billUserFilter, orderSourceFilter, searchQuery]);

  const summary = useMemo(() => {
    try {
      let revenue = 0, tax = 0, discount = 0;
      const orderTypesMap = { retail: 0, dine_in: 0, parcel: 0, delivery: 0 };
      const paymentModesMap = { cash: 0, upi: 0, card: 0 };
      
      const isMultiDay = startDate !== endDate;
      const timeMap = {};
      
      if (isMultiDay) {
        let curr = new Date(startDate);
        const endDt = new Date(endDate);
        while (curr <= endDt) {
          const l = curr.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          timeMap[l] = { timeLabel: l, revenue: 0 };
          curr.setDate(curr.getDate() + 1);
        }
      } else {
        for (let i = 0; i < 24; i++) {
          const l = `${String(i).padStart(2, '0')}:00`;
          timeMap[l] = { timeLabel: l, revenue: 0 };
        }
      }

      const prodMap = {};

    filteredBills.forEach(b => {
      revenue += b.grand_total || 0;
      tax += b.tax_total || 0;
      discount += (b.item_discount || 0) + (b.bill_discount || 0);

      const oType = b.order_type || 'retail';
      if (orderTypesMap[oType] !== undefined) orderTypesMap[oType] += b.grand_total;
      
      const pMode = b.payment_mode || 'cash';
      if (paymentModesMap[pMode] !== undefined) paymentModesMap[pMode] += b.grand_total;

      const t = safeDate(b.created_at);
      if (isMultiDay) {
         const dLabel = t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
         if (timeMap[dLabel]) timeMap[dLabel].revenue += b.grand_total || 0;
      } else {
         const hLabel = `${String(t.getHours()).padStart(2, '0')}:00`;
         if (timeMap[hLabel]) timeMap[hLabel].revenue += b.grand_total || 0;
      }

      (b.items || []).forEach(item => {
        const pName = item.product_name || item.name || String(item.product_id || 'Unknown Item');
        if (!prodMap[pName]) {
          prodMap[pName] = { name: pName, qty: 0, revenue: 0, category: item.category };
        }
        prodMap[pName].qty += item.qty || 0;
        prodMap[pName].revenue += item.row_total || 0;
      });
    });

    const timeTrend = Object.values(timeMap);

    const orderTypes = Object.entries(orderTypesMap)
      .filter(([_, v]) => v > 0)
      .map(([k, v]) => ({ name: k.replace(/_/g, ' ').toUpperCase(), value: Math.round(v) }));

    const paymentModes = Object.entries(paymentModesMap)
      .filter(([_, v]) => v > 0)
      .map(([k, v]) => ({ name: k.toUpperCase(), value: Math.round(v) }));

    const topProducts = Object.values(prodMap)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10); // Top 10

    return { 
      revenue, tax, discount, totalBills: filteredBills.length, 
      orderTypes, paymentModes, timeTrend, topProducts, isMultiDay
    };
    } catch (err) {
      console.error(err);
      return { revenue: 0, tax: 0, discount: 0, totalBills: 0, orderTypes: [], paymentModes: [], timeTrend: [], topProducts: [], error: err.toString(), isMultiDay: false };
    }
  }, [filteredBills, startDate, endDate]);


  const kotData = useMemo(() => {
    return kots.filter(k => k.status === 'completed' && k.ready_at && k.created_at).map(k => {
      const waitMs = new Date(k.ready_at) - new Date(k.created_at);
      const waitMins = Math.round(waitMs / 60000);
      const kDate = new Date(k.created_at);
      const korDateStr = kDate.toLocaleDateString();
      const correspondingBill = bills.find(b => 
        String(parseInt(b.token_no, 10)) === String(parseInt(k.token_no, 10)) &&
        safeDate(b.created_at).toLocaleDateString() === korDateStr
      );

      return {
        id: k.id,
        token: k.token_no,
        orderType: k.order_type || 'retail',
        timeTaken: waitMins,
        itemsCount: (k.items || []).reduce((sum, i) => sum + i.qty, 0),
        itemNames: (k.items || []).map(i => `${i.name} (x${i.qty})`).join(', '),
        rawItems: k.items || [],
        createdTime: kDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        readyTime: new Date(k.ready_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        dateLabel: kDate.toLocaleDateString('en-IN'),
        user: correspondingBill ? correspondingBill.shift_user : 'Unknown'
      };
    }).sort((a, b) => b.timeTaken - a.timeTaken); // Longest first
  }, [kots]);

  const avgKotTime = kotData.length > 0 ? Math.round(kotData.reduce((s, k) => s + k.timeTaken, 0) / kotData.length) : 0;

  // ─── EXPORT Handlers ──────────────────────────────────────────────────────────

  const handleExportExcel = () => {
    let filename = '';

    if (activeTab === 'sales') {
      filename = `Sales_Statement_${startDate}_to_${endDate}`;
      const headers = ['S.No','Date','Time','Invoice','Billed By','Order Type','Item Name','Qty','Item Total (₹)','Customer','Phone','Payment','Discount (₹)','Tax (₹)','Grand Total (₹)'];
      const rows = [headers];
      let sno = 0;
      let lastDate = null;
      let dayTotal = 0;
      let dayBillsCount = 0;

      filteredBills.forEach(b => {
        const bDate = safeDate(b.created_at).toLocaleDateString('en-IN');
        const bTime = safeDate(b.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        if (lastDate && bDate !== lastDate) {
          rows.push([`DAY TOTAL — ${lastDate}`, '', '', '', `${dayBillsCount} bills`, '', '', '', '', '', '', '', '', '', dayTotal]);
          dayTotal = 0; dayBillsCount = 0;
        }
        lastDate = bDate;
        dayTotal += b.grand_total || 0;
        dayBillsCount++;
        (b.items || []).forEach((item, idx) => {
          rows.push([
            idx === 0 ? ++sno : '',
            idx === 0 ? bDate : '',
            idx === 0 ? bTime : '',
            idx === 0 ? `INV-${b.bill_number}` : '',
            idx === 0 ? (b.shift_user || 'Unknown') : '',
            idx === 0 ? (b.order_type || '').replace('_', ' ').toUpperCase() : '',
            item.product_name || item.name || '',
            item.qty,
            Number(item.row_total || 0).toFixed(2),
            idx === 0 ? (b.customer_name || 'Walk-in') : '',
            idx === 0 ? (b.customer_phone || '') : '',
            idx === 0 ? String(b.payment_mode || '').toUpperCase() : '',
            idx === 0 ? Number((b.item_discount||0)+(b.bill_discount||0)).toFixed(2) : '',
            idx === 0 ? Number(b.tax_total || 0).toFixed(2) : '',
            idx === 0 ? Number(b.grand_total || 0).toFixed(2) : '',
          ]);
        });
      });
      if (lastDate) rows.push([`DAY TOTAL — ${lastDate}`, '', '', '', `${dayBillsCount} bills`, '', '', '', '', '', '', '', '', '', dayTotal]);

      const ws = XLSX.utils.aoa_to_sheet(rows);
      // Column widths
      ws['!cols'] = [6,12,10,14,14,12,24,6,14,16,14,10,12,10,16].map(w => ({ wch: w }));
      // Style header row blue
      const range = XLSX.utils.decode_range(ws['!ref']);
      for (let C = range.s.c; C <= range.e.c; C++) {
        const addr = XLSX.utils.encode_cell({ r: 0, c: C });
        if (!ws[addr]) ws[addr] = { v: headers[C] };
        ws[addr].s = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { fgColor: { rgb: '1E5CD4' } }, alignment: { horizontal: 'center' } };
      }
      // Style Day Total rows and Grand Total column
      rows.forEach((row, ri) => {
        if (ri === 0) return;
        if (String(row[0]).startsWith('DAY TOTAL')) {
          for (let C = 0; C <= 14; C++) {
            const addr = XLSX.utils.encode_cell({ r: ri, c: C });
            if (!ws[addr]) ws[addr] = { v: row[C] || '' };
            ws[addr].s = { font: { bold: true, color: { rgb: '166534' } }, fill: { fgColor: { rgb: 'DCFCE7' } } };
          }
          const billsAddr = XLSX.utils.encode_cell({ r: ri, c: 4 });
          if (ws[billsAddr]) ws[billsAddr].s = { font: { bold: true, sz: 11, color: { rgb: '166534' } }, fill: { fgColor: { rgb: 'DCFCE7' } }, alignment: { horizontal: 'center' } };
          const totalAddr = XLSX.utils.encode_cell({ r: ri, c: 14 });
          if (ws[totalAddr]) ws[totalAddr].s = { font: { bold: true, sz: 12, color: { rgb: '166534' } }, fill: { fgColor: { rgb: 'DCFCE7' } }, alignment: { horizontal: 'right' } };
        } else if (row[14] !== '') {
          const addr = XLSX.utils.encode_cell({ r: ri, c: 14 });
          if (ws[addr]) ws[addr].s = { font: { bold: true, color: { rgb: '1E5CD4' } } };
        }
      });
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Statement Log');
      XLSX.writeFile(wb, `${filename}.xlsx`);
      return;
    }

    // KOT export
    const data = kotData.map(k => ({
      'Token No': k.token,
      'Order Type': k.orderType,
      'Created Time': k.createdTime,
      'Ready Time': k.readyTime,
      'Time Taken (Mins)': k.timeTaken,
      'Total Items': k.itemsCount,
      'Items Detail': k.itemNames
    }));
    filename = `Kitchen_Response_Times_${startDate}_to_${endDate}`;

    if (data.length === 0) return alert('No data to export!');

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Kitchen Response');
    XLSX.writeFile(wb, `${filename}.xlsx`);
  };

  const handleExportPDF = () => {
    if (bills.length === 0 && activeTab === 'sales') return alert('No data to export!');
    if (kotData.length === 0 && activeTab === 'kots') return alert('No data to export!');

    const gridLine = { hLineWidth: () => 0.5, vLineWidth: () => 0.5, hLineColor: () => '#CBD5E1', vLineColor: () => '#CBD5E1' };
    const blueHeaderLayout = {
      hLineWidth: () => 0.5, vLineWidth: () => 0.5,
      hLineColor: (i, node) => i === 0 || i === node.table.body.length ? '#1E5CD4' : '#E2E8F0',
      vLineColor: () => '#CBD5E1',
      fillColor: (rowIndex) => rowIndex === 0 ? '#1E5CD4' : null,
    };

    const docDefinition = {
      content: [
        { text: settings?.shop_name || 'My Shop', style: 'shopName', alignment: 'center' },
        { text: `${activeTab === 'sales' ? 'Statement Log' : 'Kitchen Response Times'} — ${startDate} to ${endDate}`, style: 'subheader', alignment: 'center', margin: [0, 2, 0, 16] },
      ],
      styles: {
        shopName:    { fontSize: 20, bold: true, color: '#1E5CD4' },
        subheader:   { fontSize: 11, bold: true, color: '#64748B' },
        colHeader:   { bold: true, fontSize: 8, color: 'white', fillColor: '#1E5CD4', margin: [3,4,3,4] },
        cell:        { fontSize: 8, margin: [3,3,3,3] },
        cellBold:    { fontSize: 8, bold: true, margin: [3,3,3,3] },
        invoice:     { fontSize: 8, bold: true, color: '#1E5CD4', margin: [3,3,3,1] },
        user:        { fontSize: 7, color: '#64748B', margin: [3,1,3,3] },
        badge:       { fontSize: 7, bold: true, color: '#374151', fillColor: '#F3F4F6', margin: [3,2,3,3] },
        itemHeader:  { fontSize: 7, bold: true, color: '#6B7280', fillColor: '#F9FAFB', margin: [2,2,2,2] },
        itemCell:    { fontSize: 7, margin: [2,2,2,2] },
        total:       { fontSize: 11, bold: true, color: '#1E5CD4', margin: [3,3,3,1] },
        payBadge:    { fontSize: 7, bold: true, color: '#1D4ED8', margin: [3,1,3,3] },
        dayRow:      { fontSize: 9, bold: true, color: '#1E5CD4', fillColor: '#EFF6FF', margin: [3,4,3,4] },
      },
      defaultStyle: { font: 'Roboto' },
      pageOrientation: 'landscape',
      pageMargins: [20, 30, 20, 30],
    };

    if (activeTab === 'sales') {
      // Header row
      const mainBody = [[
        { text: 'S.No',          style: 'colHeader' },
        { text: 'Date & Time',   style: 'colHeader' },
        { text: 'Invoice',       style: 'colHeader' },
        { text: 'Order Details', style: 'colHeader' },
        { text: 'Customer Info', style: 'colHeader' },
        { text: 'Totals',        style: 'colHeader', alignment: 'right' },
      ]];

      let sno = 0;
      let lastDate = null;
      let dayTotal = 0;
      let dayCount = 0;

      const flushDay = (lbl) => {
        mainBody.push([
          { text: `DAY TOTAL — ${lbl}`, colSpan: 4, style: 'dayRow' }, {}, {}, {},
          { text: `${dayCount} bills`, style: 'dayRow', alignment: 'center' },
          { text: Number(dayTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 }), style: 'dayRow', alignment: 'right' },
        ]);
        dayTotal = 0; dayCount = 0;
      };

      filteredBills.forEach(b => {
        const bDate = safeDate(b.created_at).toLocaleDateString('en-IN');
        const bTime = safeDate(b.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
        if (lastDate && bDate !== lastDate) flushDay(lastDate);
        lastDate = bDate; dayTotal += b.grand_total || 0; dayCount++;

        const items = b.items || [];
        // Build nested order-details table
        const itemsTableBody = [
          [
            { text: 'ITEM',  style: 'itemHeader' },
            { text: 'QTY',   style: 'itemHeader', alignment: 'center' },
            { text: 'TOTAL', style: 'itemHeader', alignment: 'right' },
          ],
          ...items.map(i => [
            { text: i.product_name || i.name || '', style: 'itemCell' },
            { text: `x${i.qty}`, style: 'itemCell', alignment: 'center' },
            { text: Number(i.row_total || 0).toFixed(2), style: 'itemCell', alignment: 'right' },
          ])
        ];

        const orderDetailsCell = {
          stack: [
            { text: (b.order_type || 'retail').replace('_', ' ').toUpperCase(), style: 'badge' },
            {
              table: { headerRows: 1, widths: ['*', 24, 42], body: itemsTableBody },
              layout: gridLine,
            }
          ]
        };

        const customerCell = b.customer_name || b.customer_phone
          ? { stack: [
              b.customer_name ? { text: b.customer_name, style: 'cellBold' } : null,
              b.customer_phone ? { text: b.customer_phone, style: 'user' } : null,
            ].filter(Boolean) }
          : { text: 'Walk-in', style: 'cell', color: '#94A3B8' };

        const totalCell = { stack: [
          { text: Number(b.grand_total || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }), style: 'total', alignment: 'right' },
          { text: String(b.payment_mode || '').toUpperCase(), style: 'payBadge', alignment: 'right' },
          ...(((b.item_discount||0)+(b.bill_discount||0)) > 0 ? [{ text: `Disc: ${Number((b.item_discount||0)+(b.bill_discount||0)).toFixed(2)}`, fontSize: 7, color: '#F97316', alignment: 'right', margin: [3,1,3,3] }] : []),
        ] };

        mainBody.push([
          { text: String(++sno), style: 'cell', alignment: 'center' },
          { stack: [{ text: bTime, style: 'cellBold' }, { text: bDate, style: 'user' }] },
          { stack: [{ text: `INV-${b.bill_number}`, style: 'invoice' }, { text: b.shift_user || 'Unknown', style: 'user' }] },
          orderDetailsCell,
          customerCell,
          totalCell,
        ]);
      });
      if (lastDate) flushDay(lastDate);

      docDefinition.content.push({
        table: { headerRows: 1, widths: [20, 52, 54, '*', 70, 64], body: mainBody },
        layout: gridLine,
      });

    } else if (activeTab === 'kots') {
      const tableBody = [
        [{ text: 'Token', style: 'colHeader' }, { text: 'Order Type', style: 'colHeader' }, { text: 'Created', style: 'colHeader' }, { text: 'Ready', style: 'colHeader' }, { text: 'Prep (min)', style: 'colHeader' }, { text: 'Items', style: 'colHeader' }]
      ];
      kotData.forEach(k => {
        tableBody.push([
          { text: `#${k.token}`, style: 'cellBold', alignment: 'center' },
          { text: String(k.orderType).replace('_',' ').toUpperCase(), style: 'cell' },
          { text: k.createdTime, style: 'cell' },
          { text: k.readyTime, style: 'cell' },
          { text: String(k.timeTaken), style: 'cellBold', alignment: 'right' },
          { text: k.itemNames, style: 'cell' }
        ]);
      });
      docDefinition.content.push({
        table: { headerRows: 1, widths: ['auto','auto','auto','auto','auto','*'], body: tableBody },
        layout: gridLine,
      });
    }

    try {
      pdfMake.createPdf(docDefinition).download(`Report_${startDate}_to_${endDate}.pdf`);
    } catch(e) {
      console.error(e);
      window.print();
    }
  };

  const COLORS = ['#1E5CD4', '#10B981', '#F59E0B', '#8B5CF6'];
  const PIE_COLORS = ['#3B82F6', '#10B981', '#F43F5E', '#A855F7', '#EAB308'];

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-100 shadow-xl rounded-xl">
          <p className="text-xs font-black text-gray-500 mb-1">{label}</p>
          {payload.map((entry, index) => (
             <p key={index} className="text-sm font-bold truncate flex gap-2 items-center" style={{ color: entry.color }}>
                <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: entry.color }}></span>
                {entry.name}: {String(entry.name) === 'Revenue' || String(entry.name).includes('Total') ? fmt(entry.value) : entry.value}
             </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#f4f7fb] overflow-hidden relative">
      
      <div className="flex-1 overflow-y-auto scrollbar-hide" onScroll={handleScroll}>
        {/* ── TOOLBAR / TABS ── */}
        <div className={`sticky top-0 z-50 transition-transform duration-300 ${showToolbar ? 'translate-y-0' : '-translate-y-full'}`}>
          <div className="bg-white/95 backdrop-blur-sm px-6 py-4 border-b border-gray-200 flex items-center justify-between shadow-sm">
        <div className="flex gap-1.5 p-1 bg-gray-100 border border-gray-200 rounded-xl w-fit">
          {[
            { id: 'sales', label: 'Sales Overview', icon: BarChart3 },
            { id: 'kots', label: 'Kitchen Response', icon: Utensils },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all ${
                activeTab === t.id 
                  ? 'bg-white text-[#1E5CD4] shadow-sm ring-1 ring-black/5' 
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <t.icon className="w-4 h-4 shrink-0" />
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-gray-300 shadow-sm hover:border-gray-400 rounded-xl px-3 py-2 transition-colors">
            <Calendar className="w-4 h-4 text-[#1E5CD4]" />
            <input 
              type="date" 
              value={startDate} 
              onChange={e => setStartDate(e.target.value)}
              className="bg-transparent border-none text-[13px] font-bold text-gray-800 outline-none w-[116px] cursor-pointer cursor-text select-none"
            />
            <span className="text-gray-400 font-bold px-1 text-sm">to</span>
            <input 
              type="date" 
              value={endDate} 
              onChange={e => setEndDate(e.target.value)}
              className="bg-transparent border-none text-[13px] font-bold text-gray-800 outline-none w-[116px] cursor-pointer cursor-text select-none"
            />
          </div>

          <div className="h-6 w-px bg-gray-300 mx-1" />

          <button onClick={handleExportExcel} className="flex items-center gap-2 bg-[#10B981] hover:bg-[#059669] text-white px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest shadow-md shadow-emerald-200 transition-all active:scale-95">
            <Download className="w-4 h-4" /> EXCEL
          </button>
          <button onClick={handleExportPDF} className="flex items-center gap-2 bg-[#EF4444] hover:bg-[#DC2626] text-white px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest shadow-md shadow-red-200 transition-all active:scale-95">
            <FileText className="w-4 h-4" /> PDF
          </button>
        </div>
      </div>
    </div>

      {/* ── CONTENT ── */}
      <div className="p-6">
        {loading ? (
          <div className="flex h-full items-center justify-center">
             <div className="w-10 h-10 border-4 border-[#1E5CD4] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : bills.length === 0 && kots.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-400 animate-in fade-in zoom-in duration-500">
            <Box className="w-16 h-16 mb-4 text-[#1E5CD4] opacity-50" />
            <p className="font-extrabold text-xl text-gray-600">No Data Available</p>
            <p className="text-sm font-medium mt-1">There are no records for selected date range.</p>
          </div>
        ) : (
          <div className="space-y-6 max-w-7xl mx-auto pb-10">
            
            {/* ══ TAB: SALES OVERVIEW ══ */}
            {activeTab === 'sales' && (
              <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
                
                {summary.error && (
                  <div className="p-4 bg-red-100 text-red-700 font-bold mb-4 rounded-xl">
                    Data Parsing Error: {summary.error}
                  </div>
                )}
                
                {/* 1. Metrics Cards */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">
                  {[
                    { label: 'Total Revenue', v: fmt(summary.revenue), c: 'text-[#1E5CD4]', bg: 'bg-blue-50' },
                    { label: 'Total Bills', v: summary.totalBills, c: 'text-gray-800', bg: 'bg-gray-100' },
                    { label: 'Discounts', v: fmt(summary.discount), c: 'text-orange-500', bg: 'bg-orange-50' },
                    { label: 'Avg Bill Value', v: summary.totalBills > 0 ? fmt(summary.revenue / summary.totalBills) : fmt(0), c: 'text-green-600', bg: 'bg-green-50' },
                    { label: 'GST (Including)', v: (settings?.tax_inclusive === 'true' || settings?.tax_inclusive === true) ? fmt(summary.tax) : fmt(0), c: 'text-purple-600', bg: 'bg-purple-50' },
                    { label: 'GST (Excluding)', v: !(settings?.tax_inclusive === 'true' || settings?.tax_inclusive === true) ? fmt(summary.tax) : fmt(0), c: 'text-purple-600', bg: 'bg-purple-50' },
                  ].map((m, i) => (
                    <div key={i} className="bg-white p-4 rounded-2xl shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100 flex flex-col justify-center relative overflow-hidden group hover:shadow-lg transition-all">
                      <div className={`absolute -right-4 -top-4 w-16 h-16 ${m.bg} rounded-full blur-2xl opacity-50 group-hover:scale-150 transition-transform`}></div>
                      <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 z-10 leading-tight">{m.label}</p>
                      <p className={`text-xl font-black ${m.c} tracking-tight z-10 leading-none truncate`}>{m.v}</p>
                    </div>
                  ))}
                </div>

                {/* 2. Charts Row */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Hourly Line Chart */}
                  <div className="lg:col-span-2 bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100">
                     <div className="flex items-center justify-between mb-6">
                        <div>
                          <h3 className="text-[13px] font-black text-gray-800 uppercase tracking-widest">Revenue Forecast</h3>
                          <p className="text-xs text-gray-400 font-medium mt-1">{summary.isMultiDay ? `Daily revenue trends from ${startDate} to ${endDate}` : `Hourly revenue trends for ${startDate}`}</p>
                        </div>
                     </div>
                     <div className="h-64 w-full">
                       <ResponsiveContainer width="100%" height="100%">
                         <LineChart data={summary.timeTrend.filter(h => h.revenue > 0 || (summary.isMultiDay ? true : h.timeLabel.includes('12:00')))} margin={{ top: 5, right: 20, left: -20, bottom: 0 }}>
                           <defs>
                              <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#1E5CD4" stopOpacity={0.3}/>
                                <stop offset="95%" stopColor="#1E5CD4" stopOpacity={0}/>
                              </linearGradient>
                           </defs>
                           <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                           <XAxis dataKey="timeLabel" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6B7280', fontWeight: 'bold' }} dy={10} />
                           <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6B7280', fontWeight: 'bold' }} tickFormatter={(val) => `₹${val/1000}k`} />
                           <Tooltip content={<CustomTooltip />} />
                           <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#1E5CD4" strokeWidth={3} dot={{ r: 4, fill: '#1E5CD4', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                         </LineChart>
                       </ResponsiveContainer>
                     </div>
                  </div>

                  {/* Order Types Pie */}
                  <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100 flex flex-col">
                     <h3 className="text-[13px] font-black text-gray-800 uppercase tracking-widest mb-1 text-center">Order Sources</h3>
                     <p className="text-[10px] text-gray-400 font-medium text-center mb-2">{startDate === endDate ? `For ${new Date(startDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})}` : `From ${new Date(startDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})} to ${new Date(endDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})}`}</p>
                     <div className="flex-1 w-full" style={{minHeight: 220}}>
                       <ResponsiveContainer width="100%" height={220}>
                         <RechartsPieChart>
                           <Pie
                             data={summary.orderTypes.length ? summary.orderTypes : [{name: 'No Data', value: 1}]}
                             cx="50%" cy="50%"
                             outerRadius={80}
                             paddingAngle={3} dataKey="value"
                           >
                             {(summary.orderTypes.length ? summary.orderTypes : [{name:'No Data',value:1}]).map((entry, index) => (
                               <Cell key={`cell-${index}`} fill={summary.orderTypes.length ? PIE_COLORS[index % PIE_COLORS.length] : '#E5E7EB'} />
                             ))}
                           </Pie>
                           <Tooltip content={<CustomTooltip />} />
                           <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
                         </RechartsPieChart>
                       </ResponsiveContainer>
                     </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Top Products Bar Chart */}
                  <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100">
                    <h3 className="text-[13px] font-black text-gray-800 uppercase tracking-widest">Top Selling Items</h3>
                    <p className="text-xs text-gray-400 font-medium mt-1 mb-5">{startDate === endDate ? `For ${new Date(startDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})}` : `From ${new Date(startDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})} to ${new Date(endDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})}`}</p>
                    <div className="h-[360px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={summary.topProducts} layout="vertical" margin={{ top: 0, right: 30, left: 30, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E5E7EB" />
                          <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6B7280', fontWeight: 'bold' }} />
                          <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} width={100} tick={{ fontSize: 10, fill: '#374151', fontWeight: 'bold' }} interval={0} />
                          <Tooltip content={<CustomTooltip />} cursor={{ fill: '#F3F4F6' }} />
                          <Bar dataKey="qty" name="Qty Sold" fill="#10B981" radius={[0, 4, 4, 0]} barSize={16}>
                            {summary.topProducts.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={['#10B981', '#34D399', '#059669', '#047857'][index % 4]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                   {/* Payment Modes Pie */}
                  <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.1)] border border-gray-100 flex flex-col">
                     <h3 className="text-[13px] font-black text-gray-800 uppercase tracking-widest mb-1 text-center">Payment Methods</h3>
                     <p className="text-[10px] text-gray-400 font-medium text-center mb-2">{startDate === endDate ? `For ${new Date(startDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})}` : `From ${new Date(startDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})} to ${new Date(endDate).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'})}`}</p>
                     <div className="flex-1 w-full" style={{minHeight: 280}}>
                       <ResponsiveContainer width="100%" height={280}>
                         <RechartsPieChart>
                           <Pie
                             data={summary.paymentModes.length ? summary.paymentModes : [{name: 'No Data', value: 1}]}
                             cx="50%" cy="50%"
                             outerRadius={105}
                             paddingAngle={3} dataKey="value"
                           >
                             {(summary.paymentModes.length ? summary.paymentModes : [{name:'No Data',value:1}]).map((entry, index) => (
                               <Cell key={`cell-${index}`} fill={summary.paymentModes.length ? ['#F59E0B', '#3B82F6', '#8B5CF6'][index % 3] : '#E5E7EB'} />
                             ))}
                           </Pie>
                           <Tooltip content={<CustomTooltip />} />
                           <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '10px', fontWeight: 'bold' }} />
                         </RechartsPieChart>
                       </ResponsiveContainer>
                     </div>
                  </div>
                </div>

                {/* Day Statement Table */}
                <div className="bg-white rounded-2xl shadow-[0_5px_15px_-3px_rgba(6,81,237,0.05)] border border-gray-100">
                  <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-white flex-wrap gap-4">
                    <div>
                      <h3 className="text-base font-black text-gray-900 tracking-tight flex items-center gap-2">
                        <Activity className="w-5 h-5 text-[#1E5CD4]" /> Statement Log
                      </h3>
                      <p className="text-[10px] uppercase font-bold tracking-widest text-gray-500 mt-1">Full transaction log for the selected date range</p>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                       <div className="relative">
                         <input 
                            type="text" 
                            placeholder="Search invoice or product..." 
                            value={searchQuery} 
                            onChange={e => setSearchQuery(e.target.value)} 
                            className="text-xs font-bold border border-gray-300 rounded-lg pl-8 pr-3 py-2 outline-none focus:border-[#1E5CD4] w-52" 
                         />
                         <svg className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                       </div>
                       <div className="relative" tabIndex={0} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setIsSourceOpen(false); }}>
                         <div 
                            onClick={() => setIsSourceOpen(!isSourceOpen)}
                            className="flex justify-between items-center text-[11px] font-black uppercase tracking-widest border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-[#1E5CD4] w-36 cursor-pointer bg-white shadow-sm"
                         >
                           <span className="truncate">{orderSourceFilter === 'All' ? 'All Sources' : String(orderSourceFilter).replace(/_/g, ' ')}</span>
                           <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${isSourceOpen ? 'rotate-180' : ''}`} />
                         </div>
                         {isSourceOpen && (
                           <div className="absolute top-full mt-1 left-0 w-36 bg-white border border-gray-100 rounded-xl shadow-[0_10px_20px_-3px_rgba(0,0,0,0.1)] z-50 overflow-hidden text-[11px] font-black uppercase tracking-widest text-gray-700">
                             {['All', 'retail', 'dine_in', 'parcel', 'delivery'].map(val => (
                               <div 
                                 key={val} 
                                 onClick={() => { setOrderSourceFilter(val); setIsSourceOpen(false); }}
                                 className={`px-4 py-2 hover:bg-[#1E5CD4] hover:text-white cursor-pointer transition-colors ${orderSourceFilter === val ? 'bg-blue-50 text-[#1E5CD4]' : ''}`}
                               >
                                 {val === 'All' ? 'All Sources' : val.replace(/_/g, ' ')}
                               </div>
                             ))}
                           </div>
                         )}
                       </div>

                       <div className="relative" tabIndex={0} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setIsUserOpen(false); }}>
                         <div 
                            onClick={() => setIsUserOpen(!isUserOpen)}
                            className="flex justify-between items-center text-[11px] font-black uppercase tracking-widest border border-gray-300 rounded-xl px-3 py-2 outline-none focus:border-[#1E5CD4] w-32 cursor-pointer bg-white shadow-sm"
                         >
                           <span className="truncate">{billUserFilter === 'All' ? 'All Users' : billUserFilter}</span>
                           <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform ${isUserOpen ? 'rotate-180' : ''}`} />
                         </div>
                         {isUserOpen && (
                           <div className="absolute top-full mt-1 right-0 w-36 bg-white border border-gray-100 rounded-xl shadow-[0_10px_20px_-3px_rgba(0,0,0,0.1)] z-50 overflow-hidden text-[11px] font-black uppercase tracking-widest text-gray-700 max-h-48 overflow-y-auto">
                             <div 
                               onClick={() => { setBillUserFilter('All'); setIsUserOpen(false); }}
                               className={`px-4 py-2 hover:bg-[#1E5CD4] hover:text-white cursor-pointer transition-colors ${billUserFilter === 'All' ? 'bg-blue-50 text-[#1E5CD4]' : ''}`}
                             >
                               All Users
                             </div>
                             {Array.from(new Set([...allStaff.map(u => u.name), ...bills.map(b => b.shift_user).filter(Boolean)])).map(u => (
                               <div 
                                 key={u} 
                                 onClick={() => { setBillUserFilter(u); setIsUserOpen(false); }}
                                 className={`px-4 py-2 hover:bg-[#1E5CD4] hover:text-white cursor-pointer transition-colors ${billUserFilter === u ? 'bg-blue-50 text-[#1E5CD4]' : ''}`}
                               >
                                 {u}
                               </div>
                             ))}
                           </div>
                         )}
                       </div>
                    </div>
                  </div>
                  <div className="overflow-x-auto rounded-b-2xl">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50 text-gray-500">
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200">S.No</th>
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200">Date & Time</th>
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200">Invoice</th>
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200 w-[35%]">Order Details</th>
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200">Customer Info</th>
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200 text-right">Totals</th>
                        </tr>
                      </thead>
                      <tbody className="text-sm">
                        {(() => {
                          // Group by date for daily totals
                          const rows = [];
                          let lastDate = null;
                          let dayTotal = 0;
                          let dayBills = 0;
                          filteredBills.forEach((b, idx) => {
                            const bDate = safeDate(b.created_at).toLocaleDateString('en-IN');
                            if (lastDate && bDate !== lastDate) {
                              // Insert day total row
                              rows.push(
                                <tr key={`daytotal-${lastDate}`} className="bg-green-50 border-y-2 border-green-300">
                                  <td colSpan={3} className="py-3 px-4 border border-green-200">
                                    <span className="text-[11px] font-black text-green-800 uppercase tracking-widest">⬛ Day Total — {lastDate}</span>
                                  </td>
                                  <td className="py-3 px-4 border border-green-200">
                                    <span className="text-sm font-black text-green-700 bg-green-100 px-2 py-0.5 rounded">{dayBills} bills</span>
                                  </td>
                                  <td className="py-3 px-4 border border-green-200"></td>
                                  <td className="py-3 px-4 border border-green-200 text-right">
                                    <span className="font-black text-green-800 text-base tracking-tight">{fmt(dayTotal)}</span>
                                  </td>
                                </tr>
                              );
                              dayTotal = 0; dayBills = 0;
                            }
                            dayTotal += b.grand_total || 0;
                            dayBills++;
                            lastDate = bDate;
                            const PtsAdd = Number(b.points_earned || 0).toFixed(0);
                            const userStr = b.shift_user || '';
                            const userInitials = userStr ? String(userStr).substring(0, 2).toUpperCase() : 'U';
                            rows.push(
                              <tr key={b.id} className="hover:bg-blue-50/10 transition-colors group">
                                <td className="py-3 px-4 align-top border border-gray-200"><span className="font-black text-gray-400 text-xs">{idx + 1}</span></td>
                                <td className="py-3 px-4 align-top border border-gray-200">
                                  <p className="font-bold text-gray-900 text-[13px]">{safeDate(b.created_at).toLocaleTimeString('en-US', {hour:'2-digit', minute:'2-digit'})}</p>
                                  <p className="font-bold text-gray-400 text-[10px] tracking-wider mt-1">{bDate}</p>
                                </td>
                                <td className="py-3 px-4 align-top border border-gray-200">
                                  <p className="font-black text-[#1E5CD4] bg-blue-50 w-fit px-2 py-0.5 rounded text-xs select-all">INV-{b.bill_number}</p>
                                  <div className="flex items-center gap-1.5 mt-2">
                                    <div className="w-4 h-4 bg-gray-200 rounded-full flex items-center justify-center text-[8px] font-black text-gray-600">{userInitials}</div>
                                    <p className="font-bold text-gray-500 text-[10px]">{b.shift_user || 'Unknown'}</p>
                                  </div>
                                </td>
                                <td className="py-3 px-4 align-top border border-gray-200 max-w-[320px]">
                                  <div className="flex items-center gap-2 mb-2">
                                    <span className="bg-gray-100 text-gray-700 font-black px-2 py-0.5 rounded text-[9px] uppercase tracking-widest border border-gray-200">{(b.order_type || 'retail').replace('_', ' ')}</span>
                                  </div>
                                  <div className="border border-gray-200 rounded overflow-hidden">
                                    <table className="w-full text-xs text-left text-gray-600">
                                      <thead className="bg-gray-50 text-[9px] uppercase tracking-wider text-gray-500 border-b border-gray-200">
                                        <tr>
                                          <th className="px-2 py-1.5 border-r border-gray-200 font-bold">Item</th>
                                          <th className="px-2 py-1.5 border-r border-gray-200 font-bold text-center w-10">Qty</th>
                                          <th className="px-2 py-1.5 font-bold text-right w-16">Total</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-gray-200">
                                        {(b.items || []).map((i, iIdx) => (
                                          <tr key={iIdx} className={`hover:bg-gray-50 ${searchQuery && (i.product_name || i.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ? 'bg-yellow-50' : ''}`}>
                                            <td className="px-2 py-1.5 border-r border-gray-200 font-medium">{i.product_name || i.name}</td>
                                            <td className="px-2 py-1.5 border-r border-gray-200 text-center font-bold">x{i.qty}</td>
                                            <td className="px-2 py-1.5 text-right whitespace-nowrap">{fmt(i.row_total)}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </td>
                                <td className="py-3 px-4 align-top border border-gray-200">
                                  {b.customer_name || b.customer_phone ? (
                                    <div className="flex flex-col gap-1 text-xs">
                                      {b.customer_name && <span className="font-bold text-gray-800 flex items-center gap-1"><User className="w-3 h-3 text-gray-400" /> {b.customer_name}</span>}
                                      {b.customer_phone && <span className="font-semibold text-gray-500 flex items-center gap-1"><Phone className="w-3 h-3 text-gray-400" /> {b.customer_phone}</span>}
                                    </div>
                                  ) : (
                                    <span className="text-gray-300 font-bold text-xs">- Walk-in -</span>
                                  )}
                                  {PtsAdd > 0 && (
                                    <div className="inline-flex mt-2 items-center gap-1 text-[9px] font-black text-yellow-600 bg-yellow-50 px-2 py-0.5 rounded uppercase tracking-widest border border-yellow-200">+ {PtsAdd} Pts</div>
                                  )}
                                </td>
                                <td className="py-3 px-4 align-top border border-gray-200 text-right">
                                  <div className="flex flex-col items-end gap-1">
                                    <p className="text-lg font-black text-gray-900 tracking-tight">{fmt(b.grand_total)}</p>
                                    <span className={`inline-block px-2 py-[2px] rounded text-[9px] font-black uppercase tracking-widest border ${ b.payment_mode === 'cash' ? 'bg-green-50 text-green-700 border-green-200' : b.payment_mode === 'upi' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-orange-50 text-orange-700 border-orange-200'}`}>{b.payment_mode}</span>
                                    {(b.item_discount > 0 || b.bill_discount > 0) && (<p className="text-[10px] font-bold text-orange-500 mt-1 uppercase">Disc: {fmt((b.item_discount||0) + (b.bill_discount||0))}</p>)}
                                  </div>
                                </td>
                              </tr>
                            );
                          });
                          // Last day total
                          if (lastDate && filteredBills.length > 0) {
                            rows.push(
                              <tr key={`daytotal-last`} className="bg-green-50 border-y-2 border-green-300">
                                <td colSpan={3} className="py-3 px-4 border border-green-200">
                                  <span className="text-[11px] font-black text-green-800 uppercase tracking-widest">⬛ Day Total — {lastDate}</span>
                                </td>
                                <td className="py-3 px-4 border border-green-200">
                                  <span className="text-sm font-black text-green-700 bg-green-100 px-2 py-0.5 rounded">{dayBills} bills</span>
                                </td>
                                <td className="py-3 px-4 border border-green-200"></td>
                                <td className="py-3 px-4 border border-green-200 text-right">
                                  <span className="font-black text-green-800 text-base tracking-tight">{fmt(dayTotal)}</span>
                                </td>
                              </tr>
                            );
                          }
                          return rows;
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>
            )}

            {/* ══ TAB: KITCHEN RESPONSE ══ */}
            {activeTab === 'kots' && (
              <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
                <div className="flex items-center gap-5">
                  <div className="bg-white border text-center border-gray-100 rounded-2xl p-8 shadow-sm flex-1 relative overflow-hidden group">
                     <div className={`absolute -right-4 -top-4 w-20 h-20 bg-blue-50 rounded-full blur-2xl opacity-50 group-hover:scale-150 transition-transform`}></div>
                    <p className="text-[11px] font-black text-gray-400 uppercase tracking-widest mb-3 z-10 relative">Average Prep Time</p>
                    <p className="text-5xl font-black text-[#1E5CD4] flex items-baseline justify-center gap-2 z-10 relative">
                       {avgKotTime} <span className="text-sm font-bold text-gray-500 uppercase tracking-widest">mins</span>
                    </p>
                  </div>
                  <div className="bg-white border text-center border-gray-100 rounded-2xl p-8 shadow-sm flex-1 relative overflow-hidden group">
                     <div className={`absolute -right-4 -top-4 w-20 h-20 bg-emerald-50 rounded-full blur-2xl opacity-50 group-hover:scale-150 transition-transform`}></div>
                    <p className="text-[11px] font-black text-gray-400 uppercase tracking-widest mb-3 z-10 relative">Total KOTs Completed</p>
                    <p className="text-5xl font-black text-gray-800 z-10 relative tracking-tight">{kotData.length}</p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl shadow-[0_5px_15px_-3px_rgba(6,81,237,0.05)] border border-gray-100">
                  <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between bg-white">
                     <div>
                        <h3 className="text-base font-black text-gray-900 uppercase tracking-widest flex items-center gap-2">
                           <Clock className="w-5 h-5 text-orange-500" /> Kitchen Statement Log
                        </h3>
                        <p className="text-[10px] uppercase font-bold tracking-widest text-gray-500 mt-1">Detailed preparation tracking for selected date range</p>
                     </div>
                  </div>
                  <div className="overflow-x-auto overflow-hidden rounded-b-2xl">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50 text-gray-500">
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200">S.No</th>
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200">Date & Time</th>
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200">Token</th>
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200 w-[45%]">Order Details</th>
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200">Time Range</th>
                          <th className="py-3 px-4 text-[10px] font-black uppercase tracking-widest border border-gray-200 text-right">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="text-sm">
                        {kotData.map((k, idx) => {
                          const userInitials = k.user && k.user !== 'Unknown' ? String(k.user).substring(0, 2).toUpperCase() : 'U';
                          return (
                            <tr key={k.id} className="hover:bg-orange-50/10 transition-colors group">
                              <td className="py-3 px-4 align-top border border-gray-200">
                                <span className="font-black text-gray-400 text-xs">{idx + 1}</span>
                              </td>
                              <td className="py-3 px-4 align-top border border-gray-200">
                                <p className="font-bold text-gray-900 text-[13px]">{k.createdTime}</p>
                                <p className="font-bold text-gray-400 text-[10px] tracking-wider mt-1">{k.dateLabel}</p>
                              </td>
                              <td className="py-3 px-4 align-top border border-gray-200">
                                <span className="text-xl font-black text-[#1E5CD4] block leading-none select-all mb-2">#{String(k.token).padStart(2, '0')}</span>
                                <div className="flex items-center gap-1.5 mt-2">
                                  <div className="w-4 h-4 bg-gray-200 rounded-full flex items-center justify-center text-[8px] font-black text-gray-600">{userInitials}</div>
                                  <p className="font-bold text-gray-500 text-[10px]">{k.user || 'Unknown'}</p>
                                </div>
                              </td>
                              <td className="py-3 px-4 align-top border border-gray-200 max-w-[320px]">
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="bg-gray-100 text-gray-700 font-black px-2 py-0.5 rounded text-[9px] uppercase tracking-widest border border-gray-200">{String(k.orderType).replace(/_/g, ' ')}</span>
                                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">{k.itemsCount} Items</span>
                                </div>
                                <div className="border border-gray-200 rounded overflow-hidden">
                                  <table className="w-full text-xs text-left text-gray-600">
                                    <thead className="bg-gray-50 text-[9px] uppercase tracking-wider text-gray-500 border-b border-gray-200">
                                      <tr>
                                        <th className="px-2 py-1.5 border-r border-gray-200 font-bold">Item</th>
                                        <th className="px-2 py-1.5 font-bold text-center w-10">Qty</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                      {k.rawItems && k.rawItems.length > 0 ? (
                                        k.rawItems.map((i, iIdx) => (
                                          <tr key={iIdx} className="hover:bg-gray-50">
                                            <td className="px-2 py-1.5 border-r border-gray-200 font-medium">{i.name}</td>
                                            <td className="px-2 py-1.5 text-center font-bold">x{i.qty}</td>
                                          </tr>
                                        ))
                                      ) : (
                                        <tr>
                                          <td colSpan={2} className="px-2 py-1.5 font-medium text-gray-400 italic">No details found</td>
                                        </tr>
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </td>
                              <td className="py-3 px-4 align-top border border-gray-200 text-xs text-gray-500 font-bold space-y-1">
                                <p><span className="text-gray-400">Sent:</span> {k.createdTime}</p>
                                <p className="text-green-600"><span className="text-gray-400">Ready:</span> {k.readyTime}</p>
                              </td>
                              <td className="py-3 px-4 align-top border border-gray-200 text-right">
                                <span className={`inline-block px-2.5 py-1 mt-1 rounded text-[11px] font-black tracking-widest border ${
                                  k.timeTaken > 20 ? 'bg-red-50 text-red-700 border-red-200' : 
                                  k.timeTaken > 15 ? 'bg-orange-50 text-orange-700 border-orange-200' : 
                                  'bg-green-50 text-green-700 border-green-200'
                                }`}>
                                  {k.timeTaken} MIN
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
