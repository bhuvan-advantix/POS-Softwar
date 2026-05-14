/**
 * electron/database.js
 * Single entry point for all SQLite database logic.
 * Rollup bundles this as one unit — no subfolder resolution needed.
 *
 * Internal structure (for reference):
 *   schema   → CREATE TABLE statements + indexes
 *   seeds    → default users, products, settings
 *   handlers → settings, users, shifts, products, bills, holdBills, reports, backup
 */

const Database = require('better-sqlite3');
const { ipcMain } = require('electron');

let db = null;

// ═══════════════════════════════════════════════════════════════════════════════
// SCHEMA — All CREATE TABLE statements
// ═══════════════════════════════════════════════════════════════════════════════
function runSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id            INTEGER PRIMARY KEY CHECK (id = 1),
      shop_name     TEXT    NOT NULL DEFAULT 'My Shop',
      shop_address  TEXT             DEFAULT '123 Main Street, City - 600001',
      shop_phone    TEXT             DEFAULT '+91 9876543210',
      gstin         TEXT             DEFAULT '33ABCDE1234F1Z5',
      thank_you_msg TEXT             DEFAULT 'Thank you for shopping with us! Visit Again.',
      currency      TEXT             DEFAULT '₹',
      custom_categories TEXT,
      tax_inclusive TEXT             DEFAULT 'false',
      loyalty_enabled TEXT           DEFAULT 'false',
      loyalty_earn_rate REAL         DEFAULT 100,
      loyalty_earn_points REAL       DEFAULT 1,
      loyalty_redeem_value REAL      DEFAULT 1,
      updated_at    TEXT             DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      name         TEXT NOT NULL UNIQUE,
      password     TEXT NOT NULL,
      role         TEXT NOT NULL DEFAULT 'cashier',
      shift_start  TEXT,
      shift_end    TEXT,
      created_at   TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS shifts (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER REFERENCES users(id),
      user_name   TEXT NOT NULL,
      login_time  TEXT DEFAULT (datetime('now','localtime')),
      logout_time TEXT,
      date        TEXT DEFAULT (date('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL,
      code        TEXT NOT NULL UNIQUE,
      price       REAL NOT NULL DEFAULT 0,
      category    TEXT          DEFAULT 'Others',
      tax_percent REAL          DEFAULT 0,
      image       TEXT,
      created_at  TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS customers (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT,
      phone      TEXT,
      address    TEXT,
      landmark   TEXT,
      pincode    TEXT,
      points     REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS bills (
      id                 INTEGER PRIMARY KEY AUTOINCREMENT,
      bill_number        INTEGER NOT NULL,
      date               TEXT    DEFAULT (date('now','localtime')),
      time               TEXT    DEFAULT (time('now','localtime')),
      order_type         TEXT    DEFAULT 'retail',
      table_no           TEXT,
      staff_name         TEXT,
      customer_name      TEXT,
      customer_phone     TEXT,
      customer_address   TEXT,
      customer_landmark  TEXT,
      customer_pincode   TEXT,
      delivery_partner   TEXT,
      scheduled_date     TEXT,
      scheduled_time     TEXT,
      payment_mode       TEXT    DEFAULT 'cash',
      subtotal           REAL    DEFAULT 0,
      item_discount      REAL    DEFAULT 0,
      bill_discount      REAL    DEFAULT 0,
      bill_discount_type TEXT    DEFAULT 'flat',
      packing_charge     REAL    DEFAULT 0,
      delivery_fee       REAL    DEFAULT 0,
      tax_total          REAL    DEFAULT 0,
      grand_total        REAL    DEFAULT 0,
      cash_given         REAL    DEFAULT 0,
      change_returned    REAL    DEFAULT 0,
      token_no           TEXT,
      shift_user         TEXT,
      gst_enabled        INTEGER DEFAULT 0,
      points_earned      REAL    DEFAULT 0,
      points_redeemed    REAL    DEFAULT 0,
      created_at         TEXT    DEFAULT (datetime('now','localtime'))
    );

    CREATE TABLE IF NOT EXISTS bill_items (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      bill_id       INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
      product_id    INTEGER,
      product_name  TEXT NOT NULL,
      product_code  TEXT,
      category      TEXT,
      price         REAL NOT NULL,
      qty           INTEGER NOT NULL DEFAULT 1,
      item_discount REAL DEFAULT 0,
      discount_type TEXT DEFAULT 'flat',
      tax_percent   REAL DEFAULT 0,
      tax_amount    REAL DEFAULT 0,
      row_total     REAL NOT NULL,
      kitchen_note  TEXT
    );

    CREATE TABLE IF NOT EXISTS hold_bills (
      id                 INTEGER PRIMARY KEY AUTOINCREMENT,
      held_at            TEXT DEFAULT (datetime('now','localtime')),
      order_type         TEXT DEFAULT 'retail',
      table_no           TEXT,
      staff_name         TEXT,
      customer_name      TEXT,
      customer_phone     TEXT,
      payment_mode       TEXT DEFAULT 'cash',
      bill_discount      REAL DEFAULT 0,
      bill_discount_type TEXT DEFAULT 'flat',
      delivery_partner   TEXT,
      scheduled_date     TEXT,
      scheduled_time     TEXT,
      delivery_fee       REAL DEFAULT 0,
      packing_charge     REAL DEFAULT 0,
      items_json         TEXT NOT NULL,
      created_by         TEXT
    );

    CREATE TABLE IF NOT EXISTS bill_counter (
      id          INTEGER PRIMARY KEY CHECK (id = 1),
      last_number INTEGER DEFAULT 1000
    );

    CREATE TABLE IF NOT EXISTS backup_log (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      exported_at   TEXT DEFAULT (datetime('now','localtime')),
      exported_by   TEXT,
      file_name     TEXT,
      records_count INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS kots (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      token_no   TEXT    NOT NULL,
      order_type TEXT    DEFAULT 'retail',
      table_no   TEXT,
      items_json TEXT    NOT NULL,
      status     TEXT    DEFAULT 'pending',
      is_urgent  INTEGER DEFAULT 0,
      created_at TEXT    DEFAULT (datetime('now','localtime'))
    );

    CREATE INDEX IF NOT EXISTS idx_bills_date      ON bills(date);
    CREATE INDEX IF NOT EXISTS idx_bills_number    ON bills(bill_number);
    CREATE INDEX IF NOT EXISTS idx_bill_items_bill ON bill_items(bill_id);
    CREATE INDEX IF NOT EXISTS idx_shifts_date     ON shifts(date);
    CREATE INDEX IF NOT EXISTS idx_products_code   ON products(code);
    CREATE INDEX IF NOT EXISTS idx_products_cat    ON products(category);
    CREATE INDEX IF NOT EXISTS idx_kots_status     ON kots(status);
  `);
}

// Fallback for better-sqlite3 alternative schema upgrade
function upgradeSchema() {
  try {
    const kotsInfo = db.pragma('table_info(kots)');
    if (!kotsInfo.some(col => col.name === 'ready_at')) {
      db.prepare('ALTER TABLE kots ADD COLUMN ready_at TEXT').run();
    }
    if (!kotsInfo.some(col => col.name === 'is_urgent')) {
      db.prepare('ALTER TABLE kots ADD COLUMN is_urgent INTEGER DEFAULT 0').run();
    }
  } catch (err) {
    console.error('[DB] Schema upgrade error for kots:', err);
  }

  try {
    const settingsInfo = db.pragma('table_info(settings)');
    if (!settingsInfo.some(col => col.name === 'custom_categories')) {
      db.prepare('ALTER TABLE settings ADD COLUMN custom_categories TEXT').run();
    }
    if (!settingsInfo.some(col => col.name === 'tax_inclusive')) {
      db.prepare('ALTER TABLE settings ADD COLUMN tax_inclusive TEXT DEFAULT \'false\'').run();
    }
    if (!settingsInfo.some(col => col.name === 'loyalty_enabled')) {
      db.prepare('ALTER TABLE settings ADD COLUMN loyalty_enabled TEXT DEFAULT \'false\'').run();
      db.prepare('ALTER TABLE settings ADD COLUMN loyalty_earn_rate REAL DEFAULT 100').run();
      db.prepare('ALTER TABLE settings ADD COLUMN loyalty_redeem_value REAL DEFAULT 1').run();
    }
    if (!settingsInfo.some(col => col.name === 'print_template')) {
      db.prepare('ALTER TABLE settings ADD COLUMN print_template TEXT DEFAULT \'thermal\'').run();
    }
  } catch (err) {
    console.error('[DB] Schema upgrade error for settings:', err);
  }

  try {
    const usersInfo = db.pragma('table_info(users)');
    if (!usersInfo.some(col => col.name === 'allowed_pages')) {
      db.prepare('ALTER TABLE users ADD COLUMN allowed_pages TEXT DEFAULT \'billing,kot,products,customers,reports,settings\'').run();
    }
    if (!usersInfo.some(col => col.name === 'shift_start')) {
      db.prepare('ALTER TABLE users ADD COLUMN shift_start TEXT').run();
    }
    if (!usersInfo.some(col => col.name === 'shift_end')) {
      db.prepare('ALTER TABLE users ADD COLUMN shift_end TEXT').run();
    }
  } catch (err) {
    console.error('[DB] Schema upgrade error for users:', err);
  }

  try {
    const settingsInfo2 = db.pragma('table_info(settings)');
    if (!settingsInfo2.some(col => col.name === 'loyalty_earn_points')) {
      db.prepare('ALTER TABLE settings ADD COLUMN loyalty_earn_points REAL DEFAULT 1').run();
    }
  } catch (err) {
    console.error('[DB] Schema upgrade error for loyalty_earn_points:', err);
  }

  try {
    const customersInfo = db.pragma('table_info(customers)');
    if (!customersInfo.some(col => col.name === 'points')) {
      db.prepare('ALTER TABLE customers ADD COLUMN points REAL DEFAULT 0').run();
    }
  } catch (err) {
    console.error('[DB] Schema upgrade error for customers:', err);
  }

  try {
    const billsInfo = db.pragma('table_info(bills)');
    if (!billsInfo.some(col => col.name === 'points_earned')) {
      db.prepare('ALTER TABLE bills ADD COLUMN points_earned REAL DEFAULT 0').run();
      db.prepare('ALTER TABLE bills ADD COLUMN points_redeemed REAL DEFAULT 0').run();
    }
  } catch (err) {
    console.error('[DB] Schema upgrade error for bills:', err);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// SEEDS — Default data (runs only if rows don't exist)
// ═══════════════════════════════════════════════════════════════════════════════
function runSeeds() {
  db.prepare(`INSERT OR IGNORE INTO settings (id) VALUES (1)`).run();
  db.prepare(`INSERT OR IGNORE INTO bill_counter (id, last_number) VALUES (1, 1000)`).run();

  const u = db.prepare(`INSERT OR IGNORE INTO users (name, password, role) VALUES (?, ?, ?)`);
  u.run('Admin',     '1234', 'admin');
  u.run('Cashier 1', '0000', 'cashier');
  u.run('Cashier 2', '1111', 'cashier');
}

// ═══════════════════════════════════════════════════════════════════════════════
// INIT — Open connection, run schema + seeds
// ═══════════════════════════════════════════════════════════════════════════════
function initDb(dbPath) {
  if (db) return db;
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  runSchema();
  upgradeSchema();
  runSeeds();
  console.log('[DB] SQLite ready:', dbPath);
  return db;
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDLERS — Settings
// ═══════════════════════════════════════════════════════════════════════════════
function registerSettingsHandlers() {
  ipcMain.handle('db:getSettings', () =>
    db.prepare('SELECT * FROM settings WHERE id = 1').get()
  );
  ipcMain.handle('db:updateSettings', (_, d) => {
    db.prepare(`UPDATE settings SET shop_name=?,shop_address=?,shop_phone=?,gstin=?,thank_you_msg=?,currency=?,custom_categories=?,tax_inclusive=?,loyalty_enabled=?,loyalty_earn_rate=?,loyalty_earn_points=?,loyalty_redeem_value=?,print_template=?,updated_at=datetime('now','localtime') WHERE id=1`)
      .run(d.shop_name, d.shop_address, d.shop_phone, d.gstin, d.thank_you_msg, d.currency, d.custom_categories || null, d.tax_inclusive || 'false', d.loyalty_enabled || 'false', d.loyalty_earn_rate || 100, d.loyalty_earn_points || 1, d.loyalty_redeem_value || 1, d.print_template || 'thermal');
    return db.prepare('SELECT * FROM settings WHERE id = 1').get();
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDLERS — Users
// ═══════════════════════════════════════════════════════════════════════════════
function registerUsersHandlers() {
  ipcMain.handle('db:getUsers', () =>
    db.prepare('SELECT id,name,role,allowed_pages,shift_start,shift_end,created_at FROM users ORDER BY id').all()
  );
  ipcMain.handle('db:verifyUser', (_, { name, password }) => {
    const user = db.prepare('SELECT * FROM users WHERE name=? AND password=?').get(name, password);
    return user ? { success: true, user: { id: user.id, name: user.name, role: user.role, allowed_pages: user.allowed_pages, shift_start: user.shift_start, shift_end: user.shift_end } } : { success: false };
  });
  ipcMain.handle('db:addUser', (_, { name, password, role, allowed_pages, shift_start, shift_end }) => {
    const r = db.prepare(`INSERT INTO users (name,password,role,allowed_pages,shift_start,shift_end) VALUES (?,?,?,?,?,?)`)
      .run(name, password, role||'cashier', allowed_pages||'billing,kot,products,customers,reports,settings', shift_start||null, shift_end||null);
    return db.prepare('SELECT id,name,role,allowed_pages,shift_start,shift_end FROM users WHERE id=?').get(r.lastInsertRowid);
  });
  ipcMain.handle('db:updateUserPassword', (_, { id, name, password, allowed_pages, shift_start, shift_end }) => {
    if (password) {
      db.prepare('UPDATE users SET name=?, password=?, allowed_pages=?, shift_start=?, shift_end=? WHERE id=?').run(name, password, allowed_pages, shift_start||null, shift_end||null, id);
    } else {
      db.prepare('UPDATE users SET name=?, allowed_pages=?, shift_start=?, shift_end=? WHERE id=?').run(name, allowed_pages, shift_start||null, shift_end||null, id);
    }
    return db.prepare('SELECT id,name,role,allowed_pages,shift_start,shift_end FROM users WHERE id=?').get(id);
  });
  ipcMain.handle('db:deleteUser', (_, { id }) => {
    db.prepare('DELETE FROM users WHERE id=?').run(id);
    return { success: true };
  });
  ipcMain.handle('db:getShiftLogs', (_, { date } = {}) => {
    const d = date || new Date().toISOString().slice(0,10);
    return db.prepare('SELECT * FROM shifts WHERE date=? ORDER BY login_time DESC').all(d);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDLERS — Customers
// ═══════════════════════════════════════════════════════════════════════════════
function registerCustomersHandlers() {
  ipcMain.handle('db:getCustomerByPhone', (_, { phone }) => {
    return db.prepare('SELECT * FROM customers WHERE phone=?').get(phone) || null;
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDLERS — Shifts
// ═══════════════════════════════════════════════════════════════════════════════
function registerShiftsHandlers() {
  ipcMain.handle('db:loginShift', (_, { user_id, user_name }) => {
    const r = db.prepare(`INSERT INTO shifts (user_id,user_name) VALUES (?,?)`).run(user_id, user_name);
    return { shift_id: r.lastInsertRowid };
  });
  ipcMain.handle('db:logoutShift', (_, { shift_id }) => {
    db.prepare(`UPDATE shifts SET logout_time=datetime('now','localtime') WHERE id=?`).run(shift_id);
    return { success: true };
  });
  ipcMain.handle('db:getShifts', (_, { date } = {}) =>
    date
      ? db.prepare('SELECT * FROM shifts WHERE date=? ORDER BY login_time DESC').all(date)
      : db.prepare('SELECT * FROM shifts ORDER BY login_time DESC LIMIT 100').all()
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDLERS — Products
// ═══════════════════════════════════════════════════════════════════════════════
function registerProductsHandlers() {
  ipcMain.handle('db:getProducts', () =>
    db.prepare('SELECT * FROM products ORDER BY category,name').all()
  );
  ipcMain.handle('db:addProduct', (_, d) => {
    const r = db.prepare(`INSERT INTO products (name,code,price,category,tax_percent,image) VALUES (?,?,?,?,?,?)`)
      .run(d.name, d.code, d.price, d.category, d.tax_percent||0, d.image||null);
    return db.prepare('SELECT * FROM products WHERE id=?').get(r.lastInsertRowid);
  });
  ipcMain.handle('db:updateProduct', (_, d) => {
    db.prepare(`UPDATE products SET name=?,code=?,price=?,category=?,tax_percent=?,image=? WHERE id=?`)
      .run(d.name, d.code, d.price, d.category, d.tax_percent||0, d.image||null, d.id);
    return db.prepare('SELECT * FROM products WHERE id=?').get(d.id);
  });
  ipcMain.handle('db:deleteProduct', (_, { id }) => {
    db.prepare('DELETE FROM products WHERE id=?').run(id);
    return { success: true };
  });
  ipcMain.handle('db:searchProducts', (_, { query }) => {
    const q = `%${query}%`;
    return db.prepare(`SELECT * FROM products WHERE name LIKE ? OR code LIKE ? OR category LIKE ? ORDER BY name LIMIT 50`).all(q,q,q);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDLERS — Bills (atomic transaction)
// ═══════════════════════════════════════════════════════════════════════════════
function registerBillsHandlers() {
  ipcMain.handle('db:getNextBillNumber', () =>
    db.prepare('SELECT last_number FROM bill_counter WHERE id=1').get().last_number + 1
  );

  ipcMain.handle('db:saveBill', (_, { bill, items, cashGiven, changeReturned }) => {
    const billId = db.transaction(() => {
      const nextNum = db.prepare('SELECT last_number FROM bill_counter WHERE id=1').get().last_number + 1;
      const tokenNo = String(nextNum % 100 === 0 ? 100 : nextNum % 100).padStart(2, '0');

      const r = db.prepare(`
        INSERT INTO bills (bill_number,order_type,table_no,staff_name,
          customer_name,customer_phone,customer_address,customer_landmark,customer_pincode,
          delivery_partner,scheduled_date,scheduled_time,
          payment_mode,subtotal,item_discount,bill_discount,bill_discount_type,
          packing_charge,delivery_fee,tax_total,grand_total,
          cash_given,change_returned,token_no,shift_user,gst_enabled,points_earned,points_redeemed)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      `).run(
        nextNum,
        bill.orderType, bill.tableNo||null, bill.waiterName||null,
        bill.customer?.name||null, bill.customer?.phone||null,
        bill.customer?.address||null, bill.customer?.landmark||null, bill.customer?.pincode||null,
        bill.deliveryPartner||null, bill.scheduledDate||null, bill.scheduledTime||null,
        bill.paymentMode,
        bill.totals.rawTotal, bill.totals.itemDiscounts, bill.totals.billDiscAmt, bill.billDiscountType||'flat',
        bill.totals.packingCharge, bill.totals.deliveryFee, bill.totals.totalTax, bill.totals.grandTotal,
        cashGiven||0, changeReturned||0, tokenNo, bill.shiftUser||null, bill.gstEnabled?1:0,
        bill.pointsEarned||0, bill.pointsRedeemed||0
      );

      // Upsert customer points if there's a phone number
      if (bill.customer?.phone) {
        let cust = db.prepare('SELECT id, points FROM customers WHERE phone=?').get(bill.customer.phone);
        if (!cust) {
          db.prepare('INSERT INTO customers (name,phone,address,landmark,pincode,points) VALUES (?,?,?,?,?,?)')
            .run(bill.customer.name||'', bill.customer.phone, bill.customer.address||'', bill.customer.landmark||'', bill.customer.pincode||'', (bill.pointsEarned||0) - (bill.pointsRedeemed||0));
        } else {
          db.prepare('UPDATE customers SET name=?, address=?, landmark=?, pincode=?, points=points+?-? WHERE id=?')
            .run(bill.customer.name||'', bill.customer.address||'', bill.customer.landmark||'', bill.customer.pincode||'', bill.pointsEarned||0, bill.pointsRedeemed||0, cust.id);
        }
      }

      const insertItem = db.prepare(`
        INSERT INTO bill_items (bill_id,product_id,product_name,product_code,category,
          price,qty,item_discount,discount_type,tax_percent,tax_amount,row_total,kitchen_note)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
      `);

      for (const item of items) {
        const base   = item.price * item.qty;
        const disc   = item.itemDiscount > 0
          ? (item.itemDiscountType==='percent' ? (base*item.itemDiscount)/100 : Math.min(item.itemDiscount,base))
          : 0;
        const after  = base - disc;
        const taxAmt = bill.gstEnabled && item.tax > 0 ? (after*item.tax)/100 : 0;
        insertItem.run(r.lastInsertRowid, item.id||null, item.name, item.code||null, item.category||null,
          item.price, item.qty, item.itemDiscount||0, item.itemDiscountType||'flat',
          item.tax||0, taxAmt, after, item.note||null);
      }

      db.prepare('UPDATE bill_counter SET last_number=? WHERE id=1').run(nextNum);
      return r.lastInsertRowid;
    })();

    const saved = db.prepare('SELECT * FROM bills WHERE id=?').get(billId);
    return { ...saved, items: db.prepare('SELECT * FROM bill_items WHERE bill_id=?').all(billId) };
  });

  ipcMain.handle('db:getBills', (_, { date, startDate, endDate, limit } = {}) => {
    let bills;
    if (startDate && endDate) {
      bills = db.prepare('SELECT * FROM bills WHERE date>=? AND date<=? ORDER BY id DESC').all(startDate, endDate);
    } else if (date) {
      bills = db.prepare('SELECT * FROM bills WHERE date=? ORDER BY id DESC').all(date);
    } else {
      bills = db.prepare('SELECT * FROM bills ORDER BY id DESC LIMIT ?').all(limit||100);
    }
    return bills.map(b => ({ ...b, items: db.prepare('SELECT * FROM bill_items WHERE bill_id=?').all(b.id) }));
  });

  ipcMain.handle('db:getBillById', (_, { id }) => {
    const bill = db.prepare('SELECT * FROM bills WHERE id=?').get(id);
    if (!bill) return null;
    return { ...bill, items: db.prepare('SELECT * FROM bill_items WHERE bill_id=?').all(id) };
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDLERS — Hold Bills (Drafts)
// ═══════════════════════════════════════════════════════════════════════════════
function registerHoldBillsHandlers() {
  ipcMain.handle('db:getHoldBills', () =>
    db.prepare('SELECT * FROM hold_bills ORDER BY held_at DESC').all()
      .map(h => ({ ...h, items: JSON.parse(h.items_json) }))
  );
  ipcMain.handle('db:saveHoldBill', (_, d) => {
    const r = db.prepare(`
      INSERT INTO hold_bills (order_type,table_no,staff_name,customer_name,customer_phone,
        payment_mode,bill_discount,bill_discount_type,delivery_partner,scheduled_date,
        scheduled_time,delivery_fee,packing_charge,items_json,created_by)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    `).run(d.orderType, d.tableNo||null, d.waiterName||null,
        d.customer?.name||null, d.customer?.phone||null,
        d.paymentMode, d.billDiscount||0, d.billDiscountType||'flat',
        d.deliveryPartner||null, d.scheduledDate||null, d.scheduledTime||null,
        d.deliveryFee||0, d.packingCharge||0,
        JSON.stringify(d.items), d.shiftUser||null);
    return { id: r.lastInsertRowid };
  });
  ipcMain.handle('db:deleteHoldBill', (_, { id }) => {
    db.prepare('DELETE FROM hold_bills WHERE id=?').run(id);
    return { success: true };
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDLERS — Reports
// ═══════════════════════════════════════════════════════════════════════════════
function registerReportsHandlers() {
  ipcMain.handle('db:getDailySummary', (_, { date } = {}) => {
    const d = date || new Date().toISOString().slice(0,10);
    return db.prepare(`
      SELECT COUNT(*) AS total_bills,
        COALESCE(SUM(grand_total),0)                   AS total_revenue,
        COALESCE(SUM(item_discount+bill_discount),0)   AS total_discounts,
        COALESCE(SUM(tax_total),0)                     AS total_tax,
        COUNT(CASE WHEN order_type='retail'   THEN 1 END) AS retail_count,
        COUNT(CASE WHEN order_type='dine_in'  THEN 1 END) AS dinein_count,
        COUNT(CASE WHEN order_type='parcel'   THEN 1 END) AS parcel_count,
        COUNT(CASE WHEN order_type='delivery' THEN 1 END) AS delivery_count,
        COALESCE(SUM(CASE WHEN payment_mode='cash'   THEN grand_total END),0) AS cash_total,
        COALESCE(SUM(CASE WHEN payment_mode='upi'    THEN grand_total END),0) AS upi_total,
        COALESCE(SUM(CASE WHEN payment_mode='card'   THEN grand_total END),0) AS card_total,
        COALESCE(SUM(CASE WHEN payment_mode='credit' THEN grand_total END),0) AS credit_total
      FROM bills WHERE date=?
    `).get(d);
  });

  ipcMain.handle('db:getMonthlySummary', (_, { year, month } = {}) => {
    const now = new Date();
    const prefix = `${year||now.getFullYear()}-${String(month||now.getMonth()+1).padStart(2,'0')}%`;
    return db.prepare(`SELECT COUNT(*) AS total_bills, COALESCE(SUM(grand_total),0) AS total_revenue, date AS day FROM bills WHERE date LIKE ? GROUP BY date ORDER BY date`).all(prefix);
  });

  ipcMain.handle('db:getTopProducts', (_, { days } = {}) =>
    db.prepare(`SELECT bi.product_name,bi.product_code,bi.category,SUM(bi.qty) AS total_qty,SUM(bi.row_total) AS total_revenue FROM bill_items bi JOIN bills b ON b.id=bi.bill_id WHERE b.date>=date('now',?) GROUP BY bi.product_name,bi.product_code ORDER BY total_qty DESC LIMIT 20`).all(`-${days||30} days`)
  );

  ipcMain.handle('db:getShiftSummary', (_, { date } = {}) => {
    const d = date || new Date().toISOString().slice(0,10);
    return db.prepare(`SELECT shift_user,COUNT(*) AS total_bills,COALESCE(SUM(grand_total),0) AS total_revenue FROM bills WHERE date=? GROUP BY shift_user`).all(d);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDLERS — KOT (Kitchen Order Tickets)
// ═══════════════════════════════════════════════════════════════════════════════
function registerKotHandlers() {
  ipcMain.handle('db:getKots', () => {
    const rows = db.prepare('SELECT * FROM kots WHERE status=? ORDER BY id ASC').all('pending');
    return rows.map(k => ({ ...k, items: JSON.parse(k.items_json) }));
  });

  ipcMain.handle('db:getKotHistory', (_, { date, startDate, endDate } = {}) => {
    let rows;
    if (startDate && endDate) {
      rows = db.prepare('SELECT * FROM kots WHERE datetime(created_at)>=datetime(?) AND datetime(created_at)<=datetime(?) ORDER BY id DESC').all(`${startDate} 00:00:00`, `${endDate} 23:59:59`);
    } else {
      const d = date || new Date().toISOString().slice(0,10);
      rows = db.prepare('SELECT * FROM kots WHERE created_at LIKE ? ORDER BY id DESC').all(`${d}%`);
    }
    return rows.map(k => ({ ...k, items: JSON.parse(k.items_json) }));
  });

  ipcMain.handle('db:saveKot', (_, { tokenNo, orderType, tableNo, isUrgent, items }) => {
    const r = db.prepare(`
      INSERT INTO kots (token_no, order_type, table_no, items_json, status, is_urgent)
      VALUES (?, ?, ?, ?, 'pending', ?)
    `).run(tokenNo, orderType || 'retail', tableNo || null, JSON.stringify(items || []), isUrgent ? 1 : 0);
    return { id: r.lastInsertRowid };
  });

  ipcMain.handle('db:completeKot', (_, { id }) => {
    db.prepare(`UPDATE kots SET status='completed', ready_at=datetime('now','localtime') WHERE id=?`).run(id);
    return { success: true };
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// HANDLERS — Backup Log
// ═══════════════════════════════════════════════════════════════════════════════
function registerBackupHandlers() {
  ipcMain.handle('db:logBackup', (_, { exported_by, file_name, records_count }) => {
    db.prepare(`INSERT INTO backup_log (exported_by,file_name,records_count) VALUES (?,?,?)`).run(exported_by, file_name, records_count||0);
    return { success: true };
  });
  ipcMain.handle('db:getBackupLogs', () =>
    db.prepare('SELECT * FROM backup_log ORDER BY exported_at DESC LIMIT 20').all()
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// REGISTER ALL — Called once from main.js
// ═══════════════════════════════════════════════════════════════════════════════
function registerAllHandlers() {
  registerSettingsHandlers();
  registerUsersHandlers();
  registerCustomersHandlers();
  registerShiftsHandlers();
  registerProductsHandlers();
  registerBillsHandlers();
  registerHoldBillsHandlers();
  registerReportsHandlers();
  registerKotHandlers();
  registerBackupHandlers();
}

module.exports = { initDb, registerAllHandlers };
