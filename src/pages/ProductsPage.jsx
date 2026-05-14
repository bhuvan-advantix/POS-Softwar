import React, { useState, useRef } from 'react'
import { Plus, Edit2, Trash2, PackageSearch, Tag, Check, X, Package, Upload, Save, Download, FileSpreadsheet, AlertTriangle, CheckCircle2, FolderOpen } from 'lucide-react'
import useBillingStore from '../stores/billingStore'
import toast from 'react-hot-toast'
import Papa from 'papaparse'
import * as XLSX from 'xlsx'


// Default fallbacks, but we'll try to get custom categories from store next
export const DEFAULT_CATEGORIES = ['Electronics', 'Food & Drinks', 'Clothing', 'Cosmetics', 'Stationery', 'Others']

const categoryGradients = {
  Electronics: 'from-blue-500 to-blue-700',
  'Food & Drinks': 'from-green-500 to-green-700',
  Clothing: 'from-purple-500 to-purple-700',
  Cosmetics: 'from-pink-500 to-pink-700',
  Stationery: 'from-orange-500 to-orange-700',
  Others: 'from-slate-500 to-slate-700',
}

export function AddProductModal({ onClose, editProduct = null }) {
  const { addProduct, updateProduct, settings, updateSettings } = useBillingStore()

  const [isAddingCategory, setIsAddingCategory] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')

  // Parse custom categories from settings or use defaults
  const categoriesList = settings?.custom_categories 
    ? JSON.parse(settings.custom_categories) 
    : DEFAULT_CATEGORIES

  const [form, setForm] = useState({
    name: editProduct?.name || '',
    code: editProduct?.code || '',
    price: editProduct?.price || '',
    category: editProduct?.category || categoriesList[0] || 'Others',
    tax: editProduct?.tax ?? 18,
    image: editProduct?.image || null,
  })
  
  const [imagePreview, setImagePreview] = useState(editProduct?.image || null)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef()

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) { setIsAddingCategory(false); return; }
    const name = newCategoryName.trim();
    if (categoriesList.includes(name)) {
      toast.error('Category already exists!');
      return;
    }
    const updated = [...categoriesList, name];
    if (updateSettings && settings) {
      await updateSettings({ ...settings, custom_categories: JSON.stringify(updated) });
    }
    set('category', name);
    setNewCategoryName('');
    setIsAddingCategory(false);
    toast.success('Category added!');
  }

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }))

  const handleImageUpload = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 500000) { toast.error('Image too large! Max 500KB'); return }
    const reader = new FileReader()
    reader.onloadend = () => {
      setImagePreview(reader.result)
      set('image', reader.result)
    }
    reader.readAsDataURL(file)
  }

  const handleSave = () => {
    if (!form.name.trim()) { toast.error('Product name is required!'); return }
    if (!form.code.trim()) { toast.error('Product code is required!'); return }
    if (!form.price || isNaN(parseFloat(form.price)) || parseFloat(form.price) <= 0) { toast.error('Enter a valid price!'); return }

    setSaving(true)
    const data = { ...form, price: parseFloat(form.price), tax: parseFloat(form.tax) || 0 }

    if (editProduct) {
      updateProduct(editProduct.id, data)
      toast.success('Product updated!')
    } else {
      addProduct(data)
      toast.success('Product added!')
    }
    setSaving(false)
    onClose()
  }

  const initials = form.name.split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?'
  const gradient = categoryGradients[form.category] || 'from-slate-500 to-slate-700'

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1565C0] to-[#1976D2] text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Package className="w-5 h-5" />
            <span className="font-semibold">{editProduct ? 'Edit Product' : 'Add New Product'}</span>
          </div>
          <button onClick={onClose} className="w-8 h-8 bg-white/20 hover:bg-white/30 rounded-lg flex items-center justify-center transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Image Upload */}
          <div className="flex items-center gap-4">
            <div
              className={`w-20 h-20 rounded-2xl overflow-hidden flex-shrink-0 cursor-pointer border-2 border-dashed border-blue-200 hover:border-blue-400 transition-colors relative group`}
              onClick={() => fileRef.current.click()}
            >
              {imagePreview ? (
                <>
                  <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Upload className="w-5 h-5 text-white" />
                  </div>
                </>
              ) : (
                <div className={`w-full h-full bg-gradient-to-br ${gradient} flex flex-col items-center justify-center`}>
                  <span className="text-white text-xl font-bold">{initials}</span>
                </div>
              )}
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-gray-700 mb-1">Product Image</p>
              <p className="text-xs text-gray-400 mb-2">Click the preview to upload. Max 500KB.</p>
              <div className="flex gap-2">
                <button
                  onClick={() => fileRef.current.click()}
                  className="flex items-center gap-1.5 text-xs bg-blue-50 hover:bg-blue-100 text-[#1565C0] px-2.5 py-1.5 rounded-lg font-medium transition-colors"
                >
                  <Upload className="w-3 h-3" /> Upload Image
                </button>
                {imagePreview && (
                  <button
                    onClick={() => { setImagePreview(null); set('image', null) }}
                    className="flex items-center gap-1.5 text-xs bg-red-50 hover:bg-red-100 text-red-500 px-2.5 py-1.5 rounded-lg font-medium transition-colors"
                  >
                    <Trash2 className="w-3 h-3" /> Remove
                  </button>
                )}
              </div>
            </div>
            <input type="file" ref={fileRef} accept="image/*" className="hidden" onChange={handleImageUpload} />
          </div>

          {/* Product Name */}
          <div>
            <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Product Name *</label>
            <input
              type="text"
              value={form.name}
              onChange={e => set('name', e.target.value)}
              placeholder="e.g. Apple iPhone 14"
              className="w-full px-3 py-2.5 border border-blue-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
          </div>

          {/* Code & Price Row */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Product Code *</label>
              <input
                type="text"
                value={form.code}
                onChange={e => set('code', e.target.value.toUpperCase())}
                placeholder="e.g. P001"
                className="w-full px-3 py-2.5 border border-blue-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
            <div className="flex-1">
              <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Price (₹) *</label>
              <input
                type="number"
                value={form.price}
                onChange={e => set('price', e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2.5 border border-blue-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                min={0}
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="text-sm font-semibold text-gray-700 mb-1.5 block">Category</label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {categoriesList.map(cat => (
                <button
                  key={cat}
                  onClick={() => set('category', cat)}
                  className={`py-2 px-2 rounded-xl text-[11px] font-bold border transition-all truncate ${form.category === cat
                    ? 'bg-[#1565C0] border-[#1565C0] text-white shadow-md shadow-blue-200/50'
                    : 'bg-white border-blue-100 text-gray-600 hover:border-blue-300'
                    }`}
                >
                  {cat}
                </button>
              ))}
              {isAddingCategory ? (
                <input
                  autoFocus
                  type="text"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddCategory(); } else if (e.key === 'Escape') setIsAddingCategory(false); }}
                  onBlur={() => { if(!newCategoryName.trim()) setIsAddingCategory(false); }}
                  placeholder="Type & Enter..."
                  className="w-full py-2 px-2 rounded-xl text-[11px] font-bold border border-blue-400 bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              ) : (
                <button
                  onClick={() => setIsAddingCategory(true)}
                  className="py-2 px-2 rounded-xl text-[11px] font-bold border border-dashed border-gray-300 text-gray-500 hover:border-blue-400 hover:text-[#1565C0] bg-gray-50 flex items-center justify-center gap-1 transition-all"
                >
                  <Plus className="w-3 h-3" /> Add New
                </button>
              )}
            </div>
          </div>

          {/* GST Tax */}
          <div>
            <label className="text-sm font-semibold text-gray-700 mb-1.5 block">GST Tax Rate (%)</label>
            <div className="flex gap-1.5 sm:gap-2">
              {[0, 5, 12, 18, 28].map(rate => (
                <button
                  key={rate}
                  onClick={() => set('tax', rate)}
                  className={`flex-1 py-1.5 sm:py-2 px-0 rounded-xl text-xs sm:text-sm font-bold border transition-all ${parseFloat(form.tax) === rate
                    ? 'bg-[#1565C0] border-[#1565C0] text-white shadow-md shadow-blue-200/50'
                    : 'bg-white border-blue-100 text-gray-600 hover:border-blue-300'
                    }`}
                >
                  {rate}%
                </button>
              ))}
              <input
                type="number"
                value={![0, 5, 12, 18, 28].includes(parseFloat(form.tax)) ? form.tax : ''}
                onChange={e => set('tax', e.target.value)}
                placeholder="Custom"
                className="flex-1 w-0 min-w-0 px-1 py-1.5 sm:py-2 border border-blue-100 rounded-xl text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-blue-400 text-center"
                min={0}
                max={100}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-blue-50 flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-sm font-medium transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-[#1565C0] to-[#1976D2] hover:from-[#0D47A1] hover:to-[#1565C0] text-white rounded-xl text-sm font-bold transition-all shadow-md shadow-blue-300/40 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {editProduct ? 'Save Changes' : 'Add Product'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── CSV/Excel Import Modal ────────────────────────────────────────────────────
function ImportModal({ onClose, onImported }) {
  const { addProduct, settings, updateSettings, products } = useBillingStore()
  const fileRef = useRef()
  const [preview, setPreview] = useState(null)
  const [importing, setImporting] = useState(false)
  const [folderLoading, setFolderLoading] = useState(false)
  const [importMode, setImportMode] = useState('file') // 'file' | 'folder'

  const categoriesList = settings?.custom_categories
    ? JSON.parse(settings.custom_categories)
    : DEFAULT_CATEGORIES

  // Build a Set of existing codes for duplicate detection
  const existingCodes = new Set((products || []).map(p => String(p.code || '').toUpperCase()))

  const parseRows = (rawRows, imageMap = {}) => {
    const rows = []
    const errors = []
    rawRows.forEach((row, i) => {
      const name     = String(row['Product Name'] || row['name'] || '').trim()
      const code     = String(row['Product Code'] || row['code'] || '').trim().toUpperCase()
      const price    = parseFloat(row['Price (\u20b9)'] || row['price'] || 0)
      const category = String(row['Category'] || row['category'] || 'Others').trim() || 'Others'
      const tax      = parseFloat(row['GST Tax (%)'] || row['tax_percent'] || row['tax'] || 0)

      if (!name)  { errors.push(`Row ${i + 2}: Product Name is missing`); return }
      if (!code)  { errors.push(`Row ${i + 2}: Product Code is missing`); return }
      if (!price || price <= 0) { errors.push(`Row ${i + 2}: Invalid Price`); return }
      if (existingCodes.has(code)) {
        errors.push(`Row ${i + 2}: "${code}" already exists — cannot upload`)
        return
      }
      const img = imageMap[code.toLowerCase()] || imageMap[name.toLowerCase()] || null
      rows.push({ name, code, price, category, tax, image: img })
    })
    return { rows, errors }
  }

  const handleFile = (file) => {
    if (!file) return
    setImportMode('file')
    const ext = file.name.split('.').pop().toLowerCase()
    if (ext === 'csv') {
      Papa.parse(file, {
        header: true, skipEmptyLines: true,
        complete: (result) => setPreview({ ...parseRows(result.data), hasImages: false }),
        error: () => toast.error('Failed to read CSV file')
      })
    } else if (ext === 'xlsx' || ext === 'xls') {
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const wb = XLSX.read(e.target.result, { type: 'array' })
          const ws = wb.Sheets[wb.SheetNames[0]]
          const data = XLSX.utils.sheet_to_json(ws, { defval: '' })
          setPreview({ ...parseRows(data), hasImages: false })
        } catch { toast.error('Failed to read Excel file') }
      }
      reader.readAsArrayBuffer(file)
    } else {
      toast.error('Only .csv, .xlsx or .xls files are supported')
    }
  }

  const handleFolderSelect = async () => {
    const folderPath = await window.electronAPI.selectImportFolder()
    if (!folderPath) return
    setFolderLoading(true)
    setImportMode('folder')
    try {
      const result = await window.electronAPI.readImportFolder(folderPath)
      if (result.error) { toast.error(result.error); setFolderLoading(false); return }
      const { rows, errors } = parseRows(result.rows, result.imageMap)
      setPreview({ rows, errors, hasImages: true, imageCount: Object.keys(result.imageMap || {}).length })
    } catch (e) {
      toast.error('Failed to read folder: ' + (e?.message || 'Unknown'))
    }
    setFolderLoading(false)
  }

  const handleImport = async () => {
    if (!preview?.rows?.length) return
    setImporting(true)
    try {
      const newCats = [...new Set(preview.rows.map(r => r.category))].filter(c => !categoriesList.includes(c))
      if (newCats.length > 0) {
        const merged = [...categoriesList, ...newCats]
        await updateSettings({ ...settings, custom_categories: JSON.stringify(merged) })
      }
      for (const row of preview.rows) {
        await addProduct({ name: row.name, code: row.code, price: row.price, category: row.category, tax: row.tax, image: row.image || null })
      }
      toast.success(`${preview.rows.length} products imported successfully!`)
      onImported()
      onClose()
    } catch (e) {
      toast.error('Import failed: ' + (e?.message || 'Unknown error'))
    }
    setImporting(false)
  }

  const handleDownloadTemplate = () => {
    const wb = XLSX.utils.book_new()
    const headers = ['Product Name', 'Product Code', 'Price (\u20b9)', 'Category', 'GST Tax (%)']
    const ws = XLSX.utils.aoa_to_sheet([headers])
    ws['!cols'] = [{ wch: 30 }, { wch: 18 }, { wch: 14 }, { wch: 22 }, { wch: 14 }]
    ws['!rows'] = [{ hpt: 28 }]
    const headerColors = [
      { bg: '1565C0', border: '0D47A1' },
      { bg: '2E7D32', border: '1B5E20' },
      { bg: 'E65100', border: 'BF360C' },
      { bg: '6A1B9A', border: '4A148C' },
      { bg: 'B71C1C', border: '7F0000' },
    ]
    headers.forEach((_, ci) => {
      const cellRef = XLSX.utils.encode_cell({ r: 0, c: ci })
      if (!ws[cellRef]) return
      const { bg, border } = headerColors[ci]
      ws[cellRef].s = {
        fill: { patternType: 'solid', fgColor: { rgb: bg } },
        font: { bold: true, color: { rgb: 'FFFFFF' }, sz: 13 },
        alignment: { horizontal: 'center', vertical: 'center', wrapText: false },
        border: {
          top:    { style: 'medium', color: { rgb: border } },
          bottom: { style: 'medium', color: { rgb: border } },
          left:   { style: 'medium', color: { rgb: border } },
          right:  { style: 'medium', color: { rgb: border } },
        }
      }
    })
    XLSX.utils.book_append_sheet(wb, ws, 'Products')
    XLSX.writeFile(wb, 'POS_Products_Template.xlsx')
    toast.success('Template downloaded!')
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col" style={{ maxHeight: '90vh' }}>

        {/* Header */}
        <div className="bg-gradient-to-r from-[#1565C0] to-[#1976D2] text-white px-6 py-4 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center">
              <FileSpreadsheet className="w-4.5 h-4.5" />
            </div>
            <div>
              <p className="font-bold text-base leading-tight">Bulk Import Products</p>
              <p className="text-blue-200 text-xs">Upload Excel or CSV to add products in bulk</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 bg-white/20 hover:bg-white/30 rounded-lg flex items-center justify-center transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto">
          <div className="p-5 space-y-3">

            {/* Step 1 */}
            <div className="rounded-xl border border-blue-200 bg-blue-50 overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-2.5 bg-blue-100/60 border-b border-blue-200">
                <div className="w-6 h-6 rounded-md bg-[#1565C0] text-white flex items-center justify-center text-xs font-black shrink-0">1</div>
                <p className="font-bold text-sm text-gray-800">Download Excel Template</p>
              </div>
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <p className="text-xs text-gray-500 flex-1">Fill in your products using this template. Do not rename or reorder column headers.</p>
                <button
                  onClick={handleDownloadTemplate}
                  className="shrink-0 flex items-center gap-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors shadow shadow-blue-300/40"
                >
                  <Download className="w-4 h-4" />
                  Download Template (.xlsx)
                </button>
              </div>
            </div>

            {/* Step 2 */}
            <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-2.5 bg-gray-100 border-b border-gray-200">
                <div className="w-6 h-6 rounded-md bg-gray-700 text-white flex items-center justify-center text-xs font-black shrink-0">2</div>
                <p className="font-bold text-sm text-gray-800">Upload File or Select Folder</p>
              </div>
              <div className="px-4 pt-3 pb-0">
                <p className="text-xs text-gray-500 mb-3">Choose a file (.xlsx / .csv) for data only, or select a folder to also import product images.</p>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <button
                    onClick={() => fileRef.current.click()}
                    className="flex items-center justify-center gap-2 border-2 border-dashed border-gray-300 hover:border-[#1565C0] hover:bg-blue-50 hover:text-[#1565C0] text-gray-500 py-3 rounded-xl text-sm font-bold transition-all"
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    Choose File (.xlsx / .csv)
                  </button>
                  <button
                    onClick={handleFolderSelect}
                    disabled={folderLoading}
                    className="flex items-center justify-center gap-2 border-2 border-dashed border-emerald-300 hover:border-emerald-500 hover:bg-emerald-50 text-emerald-600 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {folderLoading
                      ? <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin shrink-0" />
                      : <FolderOpen className="w-4 h-4 shrink-0" />
                    }
                    {folderLoading ? 'Reading Folder...' : 'Select Folder (with Images)'}
                  </button>
                </div>
                <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={e => { handleFile(e.target.files[0]); e.target.value = '' }} />
              </div>

              {/* Image Naming Guide */}
              <div className="mx-4 mb-4 mt-1 border border-amber-200 rounded-xl overflow-hidden">
                <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border-b border-amber-200">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="text-[11px] font-black text-amber-700 uppercase tracking-wider">Image Naming Guide — Folder Import Only</span>
                </div>
                <div className="bg-white px-3 py-2.5">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                    <div className="flex items-start gap-2 text-xs text-gray-600">
                      <Tag className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                      <span>Use <strong>Product Code</strong> as filename &mdash; <code className="bg-gray-100 text-gray-700 px-1 rounded font-bold">P001.jpg</code></span>
                    </div>
                    <div className="flex items-start gap-2 text-xs text-gray-600">
                      <Tag className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                      <span>Or use <strong>Product Name</strong> &mdash; <code className="bg-gray-100 text-gray-700 px-1 rounded font-bold">Apple Juice.png</code></span>
                    </div>
                    <div className="col-span-2 flex items-start gap-2 text-xs text-gray-400 pt-0.5 border-t border-gray-100 mt-0.5">
                      <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                      <span>Accepted: .jpg .jpeg .png .webp &mdash; max 700 KB per image. Larger images are skipped.</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Preview Section */}
            {preview && (
              <div className="border border-gray-200 rounded-xl overflow-hidden">
                {/* Stats Pills */}
                <div className="flex items-center gap-2 px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex-wrap">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wide mr-1">Preview</span>
                  <div className="flex items-center gap-1.5 bg-green-100 text-green-700 px-2.5 py-1 rounded-full">
                    <CheckCircle2 className="w-3 h-3" />
                    <span className="text-xs font-bold">{preview.rows.length} ready to import</span>
                  </div>
                  {preview.hasImages && (
                    <div className="flex items-center gap-1.5 bg-blue-100 text-blue-700 px-2.5 py-1 rounded-full">
                      <FolderOpen className="w-3 h-3" />
                      <span className="text-xs font-bold">{preview.imageCount} images matched</span>
                    </div>
                  )}
                  {preview.errors.length > 0 && (
                    <div className="flex items-center gap-1.5 bg-red-100 text-red-600 px-2.5 py-1 rounded-full">
                      <AlertTriangle className="w-3 h-3" />
                      <span className="text-xs font-bold">{preview.errors.length} skipped</span>
                    </div>
                  )}
                </div>
                {/* Error List */}
                {preview.errors.length > 0 && (
                  <div className="px-4 py-2 bg-red-50 border-b border-red-100 max-h-24 overflow-y-auto">
                    {preview.errors.map((e, i) => (
                      <div key={i} className="flex items-center gap-2 py-0.5">
                        <AlertTriangle className="w-3 h-3 text-red-400 shrink-0" />
                        <p className="text-xs text-red-600 font-medium">{e}</p>
                      </div>
                    ))}
                  </div>
                )}
                {/* Table */}
                <div className="max-h-52 overflow-y-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead className="sticky top-0 bg-[#1565C0] text-white">
                      <tr>
                        <th className="px-3 py-2.5 text-left font-bold text-[11px] uppercase tracking-wide w-8">#</th>
                        {preview.hasImages && <th className="px-3 py-2.5 text-left font-bold text-[11px] uppercase tracking-wide w-10">Img</th>}
                        <th className="px-3 py-2.5 text-left font-bold text-[11px] uppercase tracking-wide">Name</th>
                        <th className="px-3 py-2.5 text-left font-bold text-[11px] uppercase tracking-wide">Code</th>
                        <th className="px-3 py-2.5 text-right font-bold text-[11px] uppercase tracking-wide">Price</th>
                        <th className="px-3 py-2.5 text-left font-bold text-[11px] uppercase tracking-wide">Category</th>
                        <th className="px-3 py-2.5 text-right font-bold text-[11px] uppercase tracking-wide w-14">GST</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.rows.map((r, i) => (
                        <tr key={i} className={`border-b border-gray-100 transition-colors ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}`}>
                          <td className="px-3 py-2 text-gray-400 font-medium">{i + 1}</td>
                          {preview.hasImages && (
                            <td className="px-3 py-2">
                              {r.image
                                ? <img src={r.image} alt="" className="w-7 h-7 rounded-lg object-cover border border-gray-200" />
                                : <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center"><Package className="w-3.5 h-3.5 text-gray-300" /></div>
                              }
                            </td>
                          )}
                          <td className="px-3 py-2 font-semibold text-gray-800">{r.name}</td>
                          <td className="px-3 py-2 font-mono text-gray-500">{r.code}</td>
                          <td className="px-3 py-2 text-right font-bold text-[#1565C0]">&#8377;{r.price}</td>
                          <td className="px-3 py-2 text-gray-500">{r.category}</td>
                          <td className="px-3 py-2 text-right text-gray-400">{r.tax}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-gray-200 bg-white flex items-center gap-3 flex-shrink-0">
          <button onClick={onClose} className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-xl text-sm font-bold transition-colors">
            Cancel
          </button>
          <button
            onClick={handleImport}
            disabled={!preview?.rows?.length || importing}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-gradient-to-r from-[#1565C0] to-[#1976D2] hover:from-[#0D47A1] hover:to-[#1565C0] text-white rounded-xl text-sm font-bold transition-all shadow-md shadow-blue-300/40 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {importing
              ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /><span>Importing...</span></>
              : <><FileSpreadsheet className="w-4 h-4" /><span>Import {preview?.rows?.length || 0} Products</span></>
            }
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ProductsPage() {
  const { products, deleteProduct, settings, updateSettings } = useBillingStore()

  // Categories logic
  const categoriesList = settings?.custom_categories 
    ? JSON.parse(settings.custom_categories) 
    : DEFAULT_CATEGORIES

  const [activeCategory, setActiveCategory] = useState('All')
  const [showAddProduct, setShowAddProduct] = useState(false)
  const [editProduct, setEditProduct] = useState(null)
  
  const [deleteConfirmProduct, setDeleteConfirmProduct] = useState(null)
  const [deleteConfirmCategory, setDeleteConfirmCategory] = useState(null)
  const [showImport, setShowImport] = useState(false)

  // Category Add logic
  const [isAddingCategory, setIsAddingCategory] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return
    const name = newCategoryName.trim()
    if (categoriesList.includes(name)) {
      toast.error('Category already exists!')
      return
    }

    const updated = [...categoriesList, name]
    await updateSettings({ ...settings, custom_categories: JSON.stringify(updated) })
    setNewCategoryName('')
    setIsAddingCategory(false)
    toast.success('Category added!')
  }

  const handleDeleteCategory = async () => {
    if (!deleteConfirmCategory) return
    const updated = categoriesList.filter(c => c !== deleteConfirmCategory)
    await updateSettings({ ...settings, custom_categories: JSON.stringify(updated) })
    if (activeCategory === deleteConfirmCategory) setActiveCategory('All')
    setDeleteConfirmCategory(null)
    toast.success('Category deleted!')
  }

  const handleCreateProduct = () => {
    setEditProduct(null)
    setShowAddProduct(true)
  }

  const handleEditProduct = (p) => {
    setEditProduct(p)
    setShowAddProduct(true)
  }

  const handleDeleteProduct = () => {
    if (!deleteConfirmProduct) return
    deleteProduct(deleteConfirmProduct.id)
    setDeleteConfirmProduct(null)
    toast.success('Product deleted!')
  }

  // Filter products by active category
  const filteredProducts = activeCategory === 'All' 
    ? products 
    : products.filter(p => p.category === activeCategory)

  return (
    <div className="flex-1 flex overflow-hidden bg-[#EEF4FB] p-4 gap-4 min-w-0">
      {/* Modals */}
      {showAddProduct && (
        <AddProductModal 
          editProduct={editProduct} 
          onClose={() => { setShowAddProduct(false); setEditProduct(null); }} 
        />
      )}

      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onImported={() => {}}
        />
      )}

      {deleteConfirmCategory && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-gradient-to-r from-red-500 to-red-600 text-white px-4 py-3 flex items-center justify-between">
              <span className="font-bold">Delete Category?</span>
              <button onClick={() => setDeleteConfirmCategory(null)} className="text-white/80 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 bg-red-50/50">
              <p className="text-sm text-gray-700 font-medium mb-4">
                Delete category <strong>"{deleteConfirmCategory}"</strong>? Products in this category will keep the category text but won't show in the specific filter list.
              </p>
              <div className="flex gap-2">
                <button onClick={() => setDeleteConfirmCategory(null)} className="flex-1 py-2 bg-white text-gray-600 border border-gray-200 rounded-lg text-xs font-bold hover:bg-gray-50 transition-colors">Cancel</button>
                <button onClick={handleDeleteCategory} className="flex-1 py-2 bg-red-500 text-white rounded-lg text-xs font-bold hover:bg-red-600 transition-colors shadow-sm shadow-red-200">Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteConfirmProduct && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="bg-gradient-to-r from-red-500 to-red-600 text-white px-4 py-3 flex items-center justify-between">
              <span className="font-bold">Delete Product?</span>
              <button onClick={() => setDeleteConfirmProduct(null)} className="text-white/80 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 bg-red-50/50 text-center">
              <Trash2 className="w-10 h-10 text-red-400 mx-auto mb-3" />
              <p className="text-sm text-gray-700 font-bold mb-1">Are you sure you want to delete this product?</p>
              <p className="text-xs text-gray-500 mb-4">{deleteConfirmProduct.name}</p>
              <div className="flex gap-2">
                <button onClick={() => setDeleteConfirmProduct(null)} className="flex-1 py-2 bg-white text-gray-600 border border-gray-200 rounded-lg text-xs font-bold hover:bg-gray-50 transition-colors">Cancel</button>
                <button onClick={handleDeleteProduct} className="flex-1 py-2 bg-red-500 text-white rounded-lg text-xs font-bold hover:bg-red-600 transition-colors shadow-sm shadow-red-200">Yes, Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Left Sidebar: Categories */}
      <div className="w-64 flex flex-col bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm flex-shrink-0">
        <div className="p-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2 text-gray-800">
            <Tag className="w-4 h-4 text-[#1565C0]" />
            <h2 className="text-xs font-black tracking-widest uppercase">Categories</h2>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          <div 
            onClick={() => setActiveCategory('All')}
            className={`cursor-pointer px-3 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center justify-between ${
              activeCategory === 'All' 
                ? 'bg-[#1565C0] text-white shadow-md' 
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            <span>All Products</span>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeCategory === 'All' ? 'bg-white/20' : 'bg-gray-200 text-gray-500'}`}>
                {products.length}
              </span>
              <div className="w-6 h-6 flex shrink-0" />
            </div>
          </div>

          {categoriesList.map(cat => {
            const catCount = products.filter(p => p.category === cat).length;
            return (
            <div 
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`cursor-pointer group px-3 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center justify-between ${
                activeCategory === cat 
                  ? 'bg-[#1565C0] text-white shadow-md' 
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <span className="truncate pr-2">{cat}</span>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${activeCategory === cat ? 'bg-white/20' : 'bg-gray-200 text-gray-500'}`}>
                  {catCount}
                </span>
                <button 
                  onClick={(e) => { e.stopPropagation(); setDeleteConfirmCategory(cat); }}
                  className="w-6 h-6 flex shrink-0 items-center justify-center rounded-md bg-white hover:bg-red-50 text-red-500 border border-red-100 hover:border-red-200 opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                  title="Delete Category"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )})}

          {/* Add Category Input Block */}
          {isAddingCategory ? (
            <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-xl space-y-2">
              <input 
                autoFocus
                type="text" 
                value={newCategoryName} 
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddCategory()}
                placeholder="Category name..."
                className="w-full text-sm font-bold px-3 py-2 rounded-lg border border-blue-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex gap-2">
                <button 
                  onClick={() => setIsAddingCategory(false)}
                  className="flex-1 py-1.5 bg-white text-gray-500 border border-gray-200 rounded-lg text-xs font-bold hover:bg-gray-100"
                >
                  <X className="w-3.5 h-3.5 mx-auto" />
                </button>
                <button 
                  onClick={handleAddCategory}
                  className="flex-1 py-1.5 bg-[#1565C0] text-white rounded-lg text-xs font-bold shadow-sm hover:bg-[#0D47A1]"
                >
                  <Check className="w-3.5 h-3.5 mx-auto" />
                </button>
              </div>
            </div>
          ) : (
            <button 
              onClick={() => setIsAddingCategory(true)}
              className="w-full mt-2 py-2.5 flex items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-xl text-gray-500 font-bold text-xs uppercase tracking-widest hover:border-blue-400 hover:text-[#1565C0] hover:bg-blue-50 transition-all"
            >
              <Plus className="w-4 h-4" /> Add Category
            </button>
          )}

        </div>
      </div>

      {/* Right Content: Products */}
      <div className="flex-1 flex flex-col bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        {/* Toolbar */}
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-black text-gray-800 tracking-tight">
              {activeCategory === 'All' ? 'All Products' : activeCategory}
            </h2>
            <span className="bg-blue-100 text-[#1565C0] text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full">
              {filteredProducts.length} Items
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowImport(true)}
              className="h-10 flex items-center gap-2 bg-white border-2 border-[#1565C0] text-[#1565C0] hover:bg-[#1565C0] hover:text-white px-4 rounded-xl font-bold transition-all shadow-sm active:scale-95 text-sm whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              Import Excel / CSV
            </button>
            <button
              onClick={handleCreateProduct}
              className="h-10 flex items-center gap-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white px-4 rounded-xl font-bold transition-all shadow-md active:scale-95 text-sm whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              Add New Product
            </button>
          </div>
        </div>

        {/* Product Grid Layout */}
        <div className="flex-1 overflow-y-auto p-5">
          {filteredProducts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center opacity-60">
              <PackageSearch className="w-16 h-16 text-gray-400 mb-4" />
              <p className="text-gray-500 font-bold">No products found in this category.</p>
              <p className="text-gray-400 text-sm mt-1">Click "Add New Product" to create one.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
              {filteredProducts.map(p => {
                const initials = p.name.split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || '?'
                return (
                  <div 
                    key={p.id} 
                    onClick={() => handleEditProduct(p)}
                    className="group border border-gray-200 rounded-2xl overflow-hidden flex flex-col transition-all hover:shadow-[0_8px_25px_rgba(21,101,192,0.12)] hover:border-blue-300 relative bg-white cursor-pointer"
                  >
                    {/* Hover Actions */}
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10 flex flex-col gap-1.5">
                      <button 
                        onClick={(e) => { e.stopPropagation(); setDeleteConfirmProduct(p); }}
                        className="w-8 h-8 rounded-lg bg-white/90 backdrop-blur-sm border border-gray-200 flex items-center justify-center text-gray-600 hover:text-red-500 hover:border-red-400 hover:shadow-md transition-all shadow-sm"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="aspect-[4/3] w-full bg-slate-100 flex items-center justify-center relative overflow-hidden">
                      {p.image ? (
                        <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center">
                          <span className="text-white text-3xl font-black opacity-40">{initials}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="p-3 flex flex-col flex-1 bg-white">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h3 className="font-bold text-gray-800 text-[13px] leading-tight line-clamp-2">{p.name}</h3>
                      </div>
                      <div className="text-[10px] font-bold text-gray-400 tracking-wider mb-2">CODE: <span className="text-gray-600">{p.code}</span></div>
                      
                      <div className="mt-auto flex items-end justify-between pt-2 border-t border-gray-100">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Price</span>
                          <span className="font-black text-[#1565C0] text-[15px]">₹{p.price}</span>
                        </div>
                        {p.tax > 0 && (
                          <span className="bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded text-[9px] font-bold">
                            +{p.tax}% GST
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
