const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Window controls
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close:    () => ipcRenderer.send('window-close'),

  // Settings
  getSettings:    ()     => ipcRenderer.invoke('db:getSettings'),
  updateSettings: (data) => ipcRenderer.invoke('db:updateSettings', data),

  // Users
  // Users
  getUsers:           ()     => ipcRenderer.invoke('db:getUsers'),
  verifyUser:         (data) => ipcRenderer.invoke('db:verifyUser', data),
  addUser:            (data) => ipcRenderer.invoke('db:addUser', data),
  updateUserPassword: (data) => ipcRenderer.invoke('db:updateUserPassword', data),
  deleteUser:         (data) => ipcRenderer.invoke('db:deleteUser', data),

  // Shifts
  loginShift:   (data) => ipcRenderer.invoke('db:loginShift', data),
  logoutShift:  (data) => ipcRenderer.invoke('db:logoutShift', data),
  getShifts:    (data) => ipcRenderer.invoke('db:getShifts', data),
  getShiftLogs: (data) => ipcRenderer.invoke('db:getShiftLogs', data),

  // Customers
  getCustomerByPhone: (data) => ipcRenderer.invoke('db:getCustomerByPhone', data),

  // Products
  getProducts:   ()     => ipcRenderer.invoke('db:getProducts'),
  addProduct:    (data) => ipcRenderer.invoke('db:addProduct', data),
  updateProduct: (data) => ipcRenderer.invoke('db:updateProduct', data),
  deleteProduct: (data) => ipcRenderer.invoke('db:deleteProduct', data),

  // Bills
  getNextBillNumber: ()     => ipcRenderer.invoke('db:getNextBillNumber'),
  saveBill:          (data) => ipcRenderer.invoke('db:saveBill', data),
  getBills:          (data) => ipcRenderer.invoke('db:getBills', data),
  getBillById:       (data) => ipcRenderer.invoke('db:getBillById', data),

  // Hold Bills (Drafts)
  getHoldBills:   ()     => ipcRenderer.invoke('db:getHoldBills'),
  saveHoldBill:   (data) => ipcRenderer.invoke('db:saveHoldBill', data),
  deleteHoldBill: (data) => ipcRenderer.invoke('db:deleteHoldBill', data),

  // Reports
  getDailySummary:   (data) => ipcRenderer.invoke('db:getDailySummary', data),
  getMonthlySummary: (data) => ipcRenderer.invoke('db:getMonthlySummary', data),
  getTopProducts:    (data) => ipcRenderer.invoke('db:getTopProducts', data),
  getShiftSummary:   (data) => ipcRenderer.invoke('db:getShiftSummary', data),
  getKotHistory:     (data) => ipcRenderer.invoke('db:getKotHistory', data),

  // KOT (Kitchen Order Tickets)
  getKots:     ()     => ipcRenderer.invoke('db:getKots'),
  saveKot:     (data) => ipcRenderer.invoke('db:saveKot', data),
  completeKot: (data) => ipcRenderer.invoke('db:completeKot', data),

  // Backup log
  logBackup:    (data) => ipcRenderer.invoke('db:logBackup', data),
  getBackupLogs: ()    => ipcRenderer.invoke('db:getBackupLogs'),

  // Folder-based Import
  selectImportFolder: ()           => ipcRenderer.invoke('folder:select'),
  readImportFolder:   (folderPath) => ipcRenderer.invoke('folder:read', folderPath),
});
