// ============================================================
// data.js — Ravo Shared Data Store
// Plain JS, no framework. Uses localStorage for persistence.
// All amounts in INR (₹). Do NOT import any module here.
// ============================================================

const AppData = {
  // ── Users ──────────────────────────────────────────────────
  users: [
    {
      id: 'u1',
      username: 'owner',
      password: 'owner123',
      role: 'owner',
      name: 'Maydeep (Owner)',
      avatar: '👑',
      lang: 'en',
      createdAt: '2024-01-01'
    },
    {
      id: 'u2',
      username: 'worker',
      password: 'worker123',
      role: 'worker',
      name: 'Ravi Kumar',
      avatar: '👷',
      lang: 'en',
      inviteCode: 'RAVO2024',
      createdAt: '2024-01-15'
    },
    {
      id: 'u3',
      username: 'suresh',
      password: 'suresh123',
      role: 'worker',
      name: 'Suresh Patel',
      avatar: '👷',
      lang: 'hi',
      inviteCode: 'RAVO2024',
      createdAt: '2024-02-01'
    }
  ],

  // ── Customers ───────────────────────────────────────────────
  customers: [
    {
      id: 'c1',
      name: 'Ramesh Sharma',
      phone: '9876543210',
      address: '12, Laxmi Nagar, Ahmedabad',
      type: 'retail',
      creditLimit: 5000,
      outstanding: 1200,
      totalPurchases: 42500,
      joinedAt: '2024-01-10',
      notes: 'Regular customer, pays on 1st of month'
    },
    {
      id: 'c2',
      name: 'Priya Mehta',
      phone: '9988776655',
      address: '7, Shanti Society, Surat',
      type: 'retail',
      creditLimit: 3000,
      outstanding: 0,
      totalPurchases: 18900,
      joinedAt: '2024-01-15',
      notes: 'Always pays cash'
    },
    {
      id: 'c3',
      name: 'Dhanraj Grocers',
      phone: '9112233445',
      address: '45, Main Bazar, Rajkot',
      type: 'wholesale',
      creditLimit: 25000,
      outstanding: 8700,
      totalPurchases: 185000,
      joinedAt: '2023-12-01',
      notes: 'Bulk buyer, weekly delivery'
    },
    {
      id: 'c4',
      name: 'Sunita Verma',
      phone: '9765432100',
      address: '3, Green Park, Vadodara',
      type: 'retail',
      creditLimit: 2000,
      outstanding: 450,
      totalPurchases: 9800,
      joinedAt: '2024-02-20',
      notes: ''
    },
    {
      id: 'c5',
      name: 'Bhavesh Sweets & Snacks',
      phone: '9321456780',
      address: '89, Station Road, Anand',
      type: 'wholesale',
      creditLimit: 15000,
      outstanding: 3200,
      totalPurchases: 76000,
      joinedAt: '2024-01-05',
      notes: 'Buys mithai ingredients in bulk'
    },
    {
      id: 'c6',
      name: 'Kamla Bai',
      phone: '9654321098',
      address: '22, Gomti Nagar, Lucknow',
      type: 'retail',
      creditLimit: 1500,
      outstanding: 0,
      totalPurchases: 5600,
      joinedAt: '2024-03-01',
      notes: ''
    },
    {
      id: 'c7',
      name: 'Shyam Kirana Store',
      phone: '9871234560',
      address: '56, Nehru Chowk, Gandhinagar',
      type: 'wholesale',
      creditLimit: 20000,
      outstanding: 11500,
      totalPurchases: 134000,
      joinedAt: '2023-11-15',
      notes: 'Net 15 days payment terms'
    },
    {
      id: 'c8',
      name: 'Anjali Patel',
      phone: '9900112233',
      address: '10, Ambawadi, Ahmedabad',
      type: 'retail',
      creditLimit: 2500,
      outstanding: 750,
      totalPurchases: 12300,
      joinedAt: '2024-02-10',
      notes: ''
    },
    {
      id: 'c9',
      name: 'Mohan General Store',
      phone: '9456781230',
      address: '33, Civil Lines, Bharuch',
      type: 'wholesale',
      creditLimit: 10000,
      outstanding: 0,
      totalPurchases: 58900,
      joinedAt: '2024-01-20',
      notes: 'Cash and carry only'
    },
    {
      id: 'c10',
      name: 'Fatima Shaikh',
      phone: '9345678901',
      address: '8, Behrampura, Ahmedabad',
      type: 'retail',
      creditLimit: 1000,
      outstanding: 300,
      totalPurchases: 4200,
      joinedAt: '2024-03-10',
      notes: ''
    }
  ],

  // ── Vendors / Suppliers ─────────────────────────────────────
  vendors: [
    {
      id: 'v1',
      name: 'Amul Dairy Supplies',
      phone: '9111222333',
      category: 'dairy',
      outstanding: 12000,
      totalPurchased: 320000
    },
    {
      id: 'v2',
      name: 'Rajdhani Flour Mills',
      phone: '9222333444',
      category: 'grain',
      outstanding: 5500,
      totalPurchased: 185000
    },
    {
      id: 'v3',
      name: 'Gujarat Spice Traders',
      phone: '9333444555',
      category: 'spices',
      outstanding: 0,
      totalPurchased: 42000
    },
    {
      id: 'v4',
      name: 'Ruchi Oil Industries',
      phone: '9444555666',
      category: 'oil',
      outstanding: 8000,
      totalPurchased: 96000
    },
    {
      id: 'v5',
      name: 'Mithai Bazaar Wholesale',
      phone: '9555666777',
      category: 'sweets',
      outstanding: 2500,
      totalPurchased: 67000
    }
  ],

  // ── Inventory ───────────────────────────────────────────────
  inventory: [
    // Grains & Flours
    {
      id: 'i1',
      name: 'Wheat Flour (Atta)',
      nameHi: 'गेहूं का आटा',
      nameGu: 'ઘઉંનો લોટ',
      category: 'grain',
      unit: 'kg',
      quantity: 450,
      minStock: 100,
      buyPrice: 32,
      sellPrice: 38,
      vendor: 'v2',
      barcode: 'RAV001',
      expiryDays: 180
    },
    {
      id: 'i2',
      name: 'Basmati Rice',
      nameHi: 'बासमती चावल',
      nameGu: 'બાસમતી ચોખા',
      category: 'grain',
      unit: 'kg',
      quantity: 280,
      minStock: 80,
      buyPrice: 85,
      sellPrice: 100,
      vendor: 'v2',
      barcode: 'RAV002',
      expiryDays: 365
    },
    {
      id: 'i3',
      name: 'Sugar',
      nameHi: 'चीनी',
      nameGu: 'ખાંડ',
      category: 'grocery',
      unit: 'kg',
      quantity: 320,
      minStock: 100,
      buyPrice: 42,
      sellPrice: 48,
      vendor: 'v2',
      barcode: 'RAV003',
      expiryDays: 730
    },
    {
      id: 'i4',
      name: 'Toor Dal (Arhar)',
      nameHi: 'तूर दाल',
      nameGu: 'તુવેરની દાળ',
      category: 'dal',
      unit: 'kg',
      quantity: 160,
      minStock: 50,
      buyPrice: 120,
      sellPrice: 140,
      vendor: 'v2',
      barcode: 'RAV004',
      expiryDays: 365
    },
    {
      id: 'i5',
      name: 'Chana Dal',
      nameHi: 'चना दाल',
      nameGu: 'ચણાની દાળ',
      category: 'dal',
      unit: 'kg',
      quantity: 95,
      minStock: 40,
      buyPrice: 88,
      sellPrice: 105,
      vendor: 'v2',
      barcode: 'RAV005',
      expiryDays: 365
    },
    {
      id: 'i6',
      name: 'Groundnut Oil',
      nameHi: 'मूंगफली का तेल',
      nameGu: 'મગફળીનું તેલ',
      category: 'oil',
      unit: 'litre',
      quantity: 120,
      minStock: 30,
      buyPrice: 165,
      sellPrice: 190,
      vendor: 'v4',
      barcode: 'RAV006',
      expiryDays: 540
    },
    {
      id: 'i7',
      name: 'Sunflower Oil',
      nameHi: 'सूरजमुखी तेल',
      nameGu: 'સૂર્યમુખી તેલ',
      category: 'oil',
      unit: 'litre',
      quantity: 85,
      minStock: 25,
      buyPrice: 140,
      sellPrice: 160,
      vendor: 'v4',
      barcode: 'RAV007',
      expiryDays: 540
    },
    {
      id: 'i8',
      name: 'Red Chilli Powder',
      nameHi: 'लाल मिर्च पाउडर',
      nameGu: 'લાલ મરચું પાવડર',
      category: 'spices',
      unit: 'kg',
      quantity: 45,
      minStock: 15,
      buyPrice: 220,
      sellPrice: 270,
      vendor: 'v3',
      barcode: 'RAV008',
      expiryDays: 365
    },
    {
      id: 'i9',
      name: 'Turmeric Powder (Haldi)',
      nameHi: 'हल्दी पाउडर',
      nameGu: 'હળદર પાવડર',
      category: 'spices',
      unit: 'kg',
      quantity: 38,
      minStock: 10,
      buyPrice: 180,
      sellPrice: 220,
      vendor: 'v3',
      barcode: 'RAV009',
      expiryDays: 365
    },
    {
      id: 'i10',
      name: 'Coriander Powder (Dhania)',
      nameHi: 'धनिया पाउडर',
      nameGu: 'ધાણા પાવડર',
      category: 'spices',
      unit: 'kg',
      quantity: 30,
      minStock: 10,
      buyPrice: 130,
      sellPrice: 160,
      vendor: 'v3',
      barcode: 'RAV010',
      expiryDays: 365
    },
    {
      id: 'i11',
      name: 'Ghee (Desi)',
      nameHi: 'देसी घी',
      nameGu: 'દેશી ઘી',
      category: 'dairy',
      unit: 'kg',
      quantity: 60,
      minStock: 20,
      buyPrice: 480,
      sellPrice: 560,
      vendor: 'v1',
      barcode: 'RAV011',
      expiryDays: 270
    },
    {
      id: 'i12',
      name: 'Besan (Chickpea Flour)',
      nameHi: 'बेसन',
      nameGu: 'બેસન',
      category: 'grain',
      unit: 'kg',
      quantity: 110,
      minStock: 30,
      buyPrice: 65,
      sellPrice: 80,
      vendor: 'v2',
      barcode: 'RAV012',
      expiryDays: 180
    },
    {
      id: 'i13',
      name: 'Jaggery (Gur)',
      nameHi: 'गुड़',
      nameGu: 'ગોળ',
      category: 'grocery',
      unit: 'kg',
      quantity: 75,
      minStock: 20,
      buyPrice: 55,
      sellPrice: 70,
      vendor: 'v2',
      barcode: 'RAV013',
      expiryDays: 365
    },
    {
      id: 'i14',
      name: 'Ladoo (Motichur)',
      nameHi: 'मोतीचूर लड्डू',
      nameGu: 'મોતીચૂર લાડુ',
      category: 'mithai',
      unit: 'kg',
      quantity: 25,
      minStock: 5,
      buyPrice: 320,
      sellPrice: 420,
      vendor: 'v5',
      barcode: 'RAV014',
      expiryDays: 15
    },
    {
      id: 'i15',
      name: 'Kaju Katli',
      nameHi: 'काजू कतली',
      nameGu: 'કાજુ કતરી',
      category: 'mithai',
      unit: 'kg',
      quantity: 18,
      minStock: 5,
      buyPrice: 650,
      sellPrice: 800,
      vendor: 'v5',
      barcode: 'RAV015',
      expiryDays: 20
    },
    {
      id: 'i16',
      name: 'Salt (Iodised)',
      nameHi: 'आयोडीन नमक',
      nameGu: 'આયોડીન મીઠું',
      category: 'grocery',
      unit: 'kg',
      quantity: 200,
      minStock: 50,
      buyPrice: 18,
      sellPrice: 25,
      vendor: 'v2',
      barcode: 'RAV016',
      expiryDays: 1825
    },
    {
      id: 'i17',
      name: 'Moong Dal',
      nameHi: 'मूंग दाल',
      nameGu: 'મગની દાળ',
      category: 'dal',
      unit: 'kg',
      quantity: 80,
      minStock: 25,
      buyPrice: 95,
      sellPrice: 115,
      vendor: 'v2',
      barcode: 'RAV017',
      expiryDays: 365
    },
    {
      id: 'i18',
      name: 'Poha (Flattened Rice)',
      nameHi: 'पोहा',
      nameGu: 'પૌંઆ',
      category: 'grain',
      unit: 'kg',
      quantity: 55,
      minStock: 15,
      buyPrice: 45,
      sellPrice: 58,
      vendor: 'v2',
      barcode: 'RAV018',
      expiryDays: 180
    }
  ],

  // ── Sales ───────────────────────────────────────────────────
  sales: [
    {
      id: 's1',
      date: '2024-11-01',
      customerId: 'c1',
      items: [
        { inventoryId: 'i1', name: 'Wheat Flour (Atta)', qty: 10, unit: 'kg', price: 38, total: 380 },
        { inventoryId: 'i3', name: 'Sugar', qty: 5, unit: 'kg', price: 48, total: 240 }
      ],
      subtotal: 620,
      discount: 0,
      total: 620,
      paidAmount: 620,
      paymentMode: 'cash',
      outstanding: 0,
      stockDeducted: true,
      worker: 'u2',
      note: ''
    },
    {
      id: 's2',
      date: '2024-11-02',
      customerId: 'c3',
      items: [
        { inventoryId: 'i2', name: 'Basmati Rice', qty: 50, unit: 'kg', price: 100, total: 5000 },
        { inventoryId: 'i4', name: 'Toor Dal (Arhar)', qty: 20, unit: 'kg', price: 140, total: 2800 },
        { inventoryId: 'i6', name: 'Groundnut Oil', qty: 10, unit: 'litre', price: 190, total: 1900 }
      ],
      subtotal: 9700,
      discount: 200,
      total: 9500,
      paidAmount: 5000,
      paymentMode: 'upi',
      outstanding: 4500,
      stockDeducted: true,
      worker: 'u3',
      note: 'Weekly bulk order'
    },
    {
      id: 's3',
      date: '2024-11-03',
      customerId: 'c5',
      items: [
        { inventoryId: 'i14', name: 'Ladoo (Motichur)', qty: 5, unit: 'kg', price: 420, total: 2100 },
        { inventoryId: 'i15', name: 'Kaju Katli', qty: 3, unit: 'kg', price: 800, total: 2400 },
        { inventoryId: 'i11', name: 'Ghee (Desi)', qty: 2, unit: 'kg', price: 560, total: 1120 }
      ],
      subtotal: 5620,
      discount: 120,
      total: 5500,
      paidAmount: 5500,
      paymentMode: 'cash',
      outstanding: 0,
      stockDeducted: true,
      worker: 'u2',
      note: 'Festival stock'
    },
    {
      id: 's4',
      date: '2024-11-05',
      customerId: 'c7',
      items: [
        { inventoryId: 'i1', name: 'Wheat Flour (Atta)', qty: 100, unit: 'kg', price: 36, total: 3600 },
        { inventoryId: 'i3', name: 'Sugar', qty: 50, unit: 'kg', price: 46, total: 2300 },
        { inventoryId: 'i16', name: 'Salt (Iodised)', qty: 20, unit: 'kg', price: 25, total: 500 }
      ],
      subtotal: 6400,
      discount: 400,
      total: 6000,
      paidAmount: 0,
      paymentMode: 'credit',
      outstanding: 6000,
      stockDeducted: true,
      worker: 'u3',
      note: 'Net 15 days'
    },
    {
      id: 's5',
      date: '2024-11-07',
      customerId: 'c2',
      items: [
        { inventoryId: 'i8', name: 'Red Chilli Powder', qty: 2, unit: 'kg', price: 270, total: 540 },
        { inventoryId: 'i9', name: 'Turmeric Powder (Haldi)', qty: 1, unit: 'kg', price: 220, total: 220 },
        { inventoryId: 'i10', name: 'Coriander Powder (Dhania)', qty: 1, unit: 'kg', price: 160, total: 160 }
      ],
      subtotal: 920,
      discount: 0,
      total: 920,
      paidAmount: 920,
      paymentMode: 'cash',
      outstanding: 0,
      stockDeducted: true,
      worker: 'u2',
      note: ''
    }
  ],

  // ── Payments ────────────────────────────────────────────────
  payments: [
    {
      id: 'p1',
      date: '2024-11-01',
      customerId: 'c1',
      saleId: 's1',
      amount: 620,
      mode: 'cash',
      note: 'Full payment',
      collectedBy: 'u2'
    },
    {
      id: 'p2',
      date: '2024-11-02',
      customerId: 'c3',
      saleId: 's2',
      amount: 5000,
      mode: 'upi',
      note: 'Partial advance via GPay',
      collectedBy: 'u3'
    },
    {
      id: 'p3',
      date: '2024-11-03',
      customerId: 'c5',
      saleId: 's3',
      amount: 5500,
      mode: 'cash',
      note: '',
      collectedBy: 'u2'
    },
    {
      id: 'p4',
      date: '2024-11-07',
      customerId: 'c2',
      saleId: 's5',
      amount: 920,
      mode: 'cash',
      note: '',
      collectedBy: 'u2'
    }
  ],

  // ── Worker Entries (attendance / task log) ──────────────────
  workerEntries: [
    {
      id: 'we1',
      date: '2024-11-01',
      workerId: 'u2',
      type: 'sale',
      description: 'Served Ramesh Sharma',
      saleId: 's1',
      inventoryIds: ['i1', 'i3'],
      amountHandled: 620
    },
    {
      id: 'we2',
      date: '2024-11-02',
      workerId: 'u3',
      type: 'sale',
      description: 'Bulk delivery to Dhanraj Grocers',
      saleId: 's2',
      inventoryIds: ['i2', 'i4', 'i6'],
      amountHandled: 5000
    },
    {
      id: 'we3',
      date: '2024-11-03',
      workerId: 'u2',
      type: 'stock_check',
      description: 'Weekly stock count — spices & dairy',
      saleId: null,
      inventoryIds: ['i8', 'i9', 'i10', 'i11'],
      amountHandled: 0
    },
    {
      id: 'we4',
      date: '2024-11-05',
      workerId: 'u3',
      type: 'sale',
      description: 'Wholesale order for Shyam Kirana',
      saleId: 's4',
      inventoryIds: ['i1', 'i3', 'i16'],
      amountHandled: 0
    },
    {
      id: 'we5',
      date: '2024-11-07',
      workerId: 'u2',
      type: 'sale',
      description: 'Spice pack sale to Priya Mehta',
      saleId: 's5',
      inventoryIds: ['i8', 'i9', 'i10'],
      amountHandled: 920
    }
  ],

  // ── Feedbacks ───────────────────────────────────────────────
  feedbacks: [
    {
      id: 'f1',
      date: '2024-11-04',
      customerId: 'c1',
      rating: 5,
      text: 'Atta bahut accha hai, fresh delivery mili',
      resolved: true
    },
    {
      id: 'f2',
      date: '2024-11-06',
      customerId: 'c3',
      rating: 3,
      text: 'Delivery thodi late thi, baaki sab theek',
      resolved: false
    },
    {
      id: 'f3',
      date: '2024-11-08',
      customerId: 'c5',
      rating: 5,
      text: 'Kaju Katli was excellent, will order again for Diwali',
      resolved: true
    }
  ],

  // ── Worker Invitation Code ──────────────────────────────────
  inviteCode: 'RAVO2024',

  // ── Audit Log / Transaction History ─────────────────────────
  auditLog: [
    {
      id: 'al_init',
      date: '2024-11-01 09:00:00',
      user: 'Maydeep (Owner)',
      action: 'SYSTEM_INIT',
      details: 'Ravo Voice-First Business Store Initialized'
    },
    {
      id: 'al_sample_1',
      date: '2024-11-02 11:30:00',
      user: 'Maydeep (Owner)',
      action: 'SALE_CONFIRMED',
      details: 'Sale s2 of ₹9,500 recorded for Dhanraj Grocers. Stock deducted.'
    },
    {
      id: 'al_sample_2',
      date: '2024-11-03 14:15:00',
      user: 'Ravi Kumar (Worker)',
      action: 'STOCK_IN',
      details: 'Incoming stock: 50 kg Wheat Flour added from Rajdhani Flour Mills'
    }
  ]
};

// ── Persistence ─────────────────────────────────────────────
const STORAGE_KEY = 'ravo_app_data';

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(AppData));
  } catch (e) {
    console.error('[Ravo] saveData failed:', e);
  }
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const stored = JSON.parse(raw);
    // Merge top-level keys so new keys added in code survive
    Object.keys(stored).forEach(key => {
      AppData[key] = stored[key];
    });
    return true;
  } catch (e) {
    console.error('[Ravo] loadData failed:', e);
    return false;
  }
}

function clearData() {
  localStorage.removeItem(STORAGE_KEY);
}

// ── ID Generator ─────────────────────────────────────────────
function genId(prefix) {
  return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
}

// ── Inventory & Unit Helpers ─────────────────────────────────

/**
 * Convert quantity between units (e.g. grams <-> kg, ml <-> litre).
 * @param {number} qty
 * @param {string} fromUnit
 * @param {string} toUnit
 * @returns {number}
 */
function convertUnit(qty, fromUnit, toUnit) {
  if (!qty || isNaN(qty)) return 0;
  const num = parseFloat(qty);
  const f = (fromUnit || '').toLowerCase().trim();
  const t = (toUnit || '').toLowerCase().trim();
  if (f === t || !f || !t) return num;

  // Weight: grams <-> kg
  const isFromGram = (f === 'g' || f === 'gram' || f === 'grams');
  const isToGram = (t === 'g' || t === 'gram' || t === 'grams');
  const isFromKg = (f === 'kg' || f === 'kilogram' || f === 'kilograms' || f === 'kilo');
  const isToKg = (t === 'kg' || t === 'kilogram' || t === 'kilograms' || t === 'kilo');

  if (isFromGram && isToKg) return Math.round((num / 1000) * 10000) / 10000;
  if (isFromKg && isToGram) return Math.round((num * 1000) * 10000) / 10000;

  // Volume: ml <-> litre
  const isFromMl = (f === 'ml' || f === 'millilitre' || f === 'milliliter');
  const isToMl = (t === 'ml' || t === 'millilitre' || t === 'milliliter');
  const isFromL = (f === 'l' || f === 'litre' || f === 'litres' || f === 'liter' || f === 'liters');
  const isToL = (t === 'l' || t === 'litre' || t === 'litres' || t === 'liter' || t === 'liters');

  if (isFromMl && isToL) return Math.round((num / 1000) * 10000) / 10000;
  if (isFromL && isToMl) return Math.round((num * 1000) * 10000) / 10000;

  return num;
}

/**
 * Check whether enough stock exists before a sale, accounting for unit conversion.
 * @param {string} inventoryId
 * @param {number} qtyRequired
 * @param {string} [unit]
 * @returns {{ ok: boolean, available: boolean, current: number, neededInBaseUnit: number, item: object|null }}
 */
function checkStockAvailability(inventoryId, qtyRequired, unit) {
  const item = AppData.inventory.find(i => i.id === inventoryId || i.name.toLowerCase() === (inventoryId || '').toLowerCase());
  if (!item) return { ok: false, available: false, current: 0, neededInBaseUnit: 0, item: null };
  const neededInItemUnit = unit ? convertUnit(qtyRequired, unit, item.unit) : (Number(qtyRequired) || 0);
  const ok = (item.quantity >= neededInItemUnit);
  return {
    ok: ok,
    available: ok,
    current: item.quantity,
    neededInBaseUnit: neededInItemUnit,
    item: item
  };
}

/**
 * Deduct stock after a confirmed sale.
 * Supports unit conversion between sale item unit and inventory base unit.
 * @param {string} inventoryId
 * @param {number} qty
 * @param {object} [saleItemRef]  – the item object inside sale.items
 * @param {string} [unit]
 * @returns {boolean}
 */
function deductStock(inventoryId, qty, saleItemRef, unit) {
  const item = AppData.inventory.find(i => i.id === inventoryId || i.name.toLowerCase() === (inventoryId || '').toLowerCase());
  if (!item) return false;
  const numQty = Number(qty) || 0;
  const itemUnit = item.unit || 'kg';
  const saleUnit = unit || (saleItemRef && saleItemRef.unit) || itemUnit;
  const baseQty = convertUnit(numQty, saleUnit, itemUnit);

  if (saleItemRef) {
    saleItemRef.previousQuantity = item.quantity;
    saleItemRef.previousQty = numQty;
    saleItemRef.previousUnit = saleUnit;
    saleItemRef.deductedBaseQty = baseQty;
  }
  const prev = item.quantity;
  item.quantity = Math.max(0, Math.round((item.quantity - baseQty) * 1000) / 1000);
  addAuditEntry('STOCK_DEDUCTED', `Deducted ${numQty} ${saleUnit} (${baseQty} ${itemUnit}) of ${item.name}. Stock changed from ${prev} to ${item.quantity}`);
  saveData();
  return true;
}

/**
 * Reverse a previous stock deduction.
 * Supports being called with either a saleId (string) OR (inventoryId, qty, saleItemRef, unit).
 * @param {string} saleIdOrInvId
 * @param {number} [qty]
 * @param {object} [saleItemRef]
 * @param {string} [unit]
 * @returns {boolean}
 */
function reverseStockDeduction(saleIdOrInvId, qty, saleItemRef, unit) {
  // Case A: Passed a saleId
  if (typeof saleIdOrInvId === 'string' && AppData.sales && AppData.sales.some(s => s.id === saleIdOrInvId)) {
    const sale = AppData.sales.find(s => s.id === saleIdOrInvId);
    if (sale && sale.stockDeducted) {
      (sale.items || []).forEach(it => {
        const invId = it.inventoryId || it.id;
        const inv = AppData.inventory.find(i => i.id === invId || i.name.toLowerCase() === (it.name || '').toLowerCase());
        if (inv) {
          const restoreBaseQty = it.deductedBaseQty != null
            ? it.deductedBaseQty
            : convertUnit(Number(it.qty != null ? it.qty : (it.previousQty || 0)) || 0, it.unit || inv.unit, inv.unit);
          const prev = inv.quantity;
          inv.quantity = Math.round((inv.quantity + restoreBaseQty) * 1000) / 1000;
          addAuditEntry('STOCK_REVERSED', `Restored ${restoreBaseQty} ${inv.unit} of ${inv.name} from sale ${sale.id}. Stock changed from ${prev} to ${inv.quantity}`);
        }
        delete it.previousQuantity;
        delete it.previousQty;
        delete it.deductedBaseQty;
      });
      sale.stockDeducted = false;
      saveData();
    }
    return true;
  }

  // Case B: Passed (inventoryId, qty, saleItemRef, unit)
  const item = AppData.inventory.find(i => i.id === saleIdOrInvId || i.name.toLowerCase() === (saleIdOrInvId || '').toLowerCase());
  if (!item) return false;
  const numQty = Number(qty) || 0;
  const itemUnit = item.unit || 'kg';
  const saleUnit = unit || (saleItemRef && saleItemRef.unit) || itemUnit;
  const baseQty = (saleItemRef && saleItemRef.deductedBaseQty != null)
    ? saleItemRef.deductedBaseQty
    : convertUnit(numQty, saleUnit, itemUnit);

  const prev = item.quantity;
  item.quantity = Math.round((item.quantity + baseQty) * 1000) / 1000;
  addAuditEntry('STOCK_REVERSED', `Restored ${numQty} ${saleUnit} (${baseQty} ${itemUnit}) of ${item.name}. Stock changed from ${prev} to ${item.quantity}`);
  if (saleItemRef) {
    delete saleItemRef.previousQuantity;
    delete saleItemRef.previousQty;
    delete saleItemRef.deductedBaseQty;
  }
  saveData();
  return true;
}

/**
 * Deduct stock for all items in a sale at once.
 * Sets sale.stockDeducted = true when successful.
 * @param {object} sale
 * @returns {{ success: boolean, failed: Array }}
 */
function deductStockForSale(sale) {
  const failed = [];
  for (const item of sale.items) {
    const { ok } = checkStockAvailability(item.inventoryId, item.qty, item.unit);
    if (!ok) { failed.push(item); }
  }
  if (failed.length > 0) return { success: false, failed };

  for (const item of sale.items) {
    deductStock(item.inventoryId, item.qty, item, item.unit);
  }
  sale.stockDeducted = true;
  saveData();
  return { success: true, failed: [] };
}

/**
 * Reverse all stock deductions for a sale.
 * @param {object} sale
 */
function reverseStockForSale(sale) {
  if (!sale || !sale.stockDeducted) return;
  for (const item of sale.items) {
    reverseStockDeduction(item.inventoryId, item.qty, item, item.unit);
  }
  sale.stockDeducted = false;
  saveData();
}

/**
 * Add stock recorded by worker to inventory and save workerEntry.
 * Handles unit conversion properly.
 * @param {object} entry
 * @returns {object|null}
 */
function addWorkerStock(entry) {
  if (!entry) return null;
  const productId = entry.productId || entry.inventoryId;
  const qty = parseFloat(entry.qty != null ? entry.qty : entry.quantity) || 0;

  // 1. Add qty to inventory
  const invItem = AppData.inventory.find(i => i.id === productId || i.name.toLowerCase() === (entry.productName || entry.product || '').toLowerCase());
  let addedBaseQty = qty;
  if (invItem) {
    addedBaseQty = convertUnit(qty, entry.unit || invItem.unit, invItem.unit);
    const prev = invItem.quantity;
    invItem.quantity = Math.round(((Number(invItem.quantity) || 0) + addedBaseQty) * 1000) / 1000;
    addAuditEntry('WORKER_STOCK_IN', `Worker added ${qty} ${entry.unit || invItem.unit} (${addedBaseQty} ${invItem.unit}) to ${invItem.name}. Stock changed from ${prev} to ${invItem.quantity}`, entry.workerName || 'Worker');
  }

  // 2. Save workerEntry
  const workerEntry = {
    id: entry.id || genId('we'),
    date: entry.date || new Date().toISOString().slice(0, 10),
    time: entry.time || new Date().toISOString(),
    workerId: entry.workerId || 'u2',
    workerName: entry.workerName || 'Worker',
    type: 'stock_in',
    description: entry.description || `Stock in: ${qty} ${entry.unit || (invItem ? invItem.unit : 'kg')} of ${invItem ? invItem.name : (entry.productName || 'product')}${entry.vendor ? ' from ' + entry.vendor : ''}`,
    saleId: null,
    inventoryIds: invItem ? [invItem.id] : (productId ? [productId] : []),
    amountHandled: 0,
    productId: invItem ? invItem.id : (productId || ''),
    productName: invItem ? invItem.name : (entry.productName || ''),
    qty: qty,
    unit: entry.unit || (invItem ? invItem.unit : 'kg'),
    vendor: entry.vendor || '',
    notes: entry.notes || '',
    createdAt: entry.createdAt || new Date().toISOString()
  };

  if (!Array.isArray(AppData.workerEntries)) {
    AppData.workerEntries = [];
  }
  AppData.workerEntries.push(workerEntry);
  saveData();
  return workerEntry;
}

// ── Payment / Outstanding Helpers ────────────────────────────

/**
 * Calculate total outstanding for a customer across all sales.
 * @param {string} customerId
 * @returns {number}
 */
function calculateOutstanding(customerId) {
  return AppData.sales
    .filter(s => s.customerId === customerId)
    .reduce((sum, s) => sum + (s.outstanding || 0), 0);
}

/**
 * Returns payment status label for a sale.
 * @param {object} sale
 * @returns {'paid'|'partial'|'unpaid'|'credit'}
 */
function getPaymentStatus(sale) {
  if (sale.paymentMode === 'credit' && sale.paidAmount === 0) return 'credit';
  if (sale.outstanding === 0) return 'paid';
  if (sale.paidAmount > 0 && sale.outstanding > 0) return 'partial';
  return 'unpaid';
}

/**
 * Record a payment against a sale and update outstanding.
 * @param {string} saleId
 * @param {number} amount
 * @param {string} mode
 * @param {string} collectedBy - user id
 * @param {string} note
 * @returns {object|null} new payment record
 */
function recordPayment(saleId, amount, mode, collectedBy, note = '') {
  const sale = AppData.sales.find(s => s.id === saleId);
  if (!sale) return null;
  if (amount <= 0 || amount > sale.outstanding) return null;

  const payment = {
    id: genId('p'),
    date: new Date().toISOString().slice(0, 10),
    customerId: sale.customerId,
    saleId,
    amount,
    mode,
    note,
    collectedBy
  };

  AppData.payments.push(payment);
  sale.paidAmount += amount;
  sale.outstanding -= amount;

  // Keep customer outstanding in sync
  const customer = AppData.customers.find(c => c.id === sale.customerId);
  if (customer) customer.outstanding = calculateOutstanding(sale.customerId);

  addAuditEntry('PAYMENT_RECORDED', `Payment of ₹${amount} (${mode}) recorded for sale ${saleId} (${customer ? customer.name : sale.customerId})`);
  saveData();
  return payment;
}

/**
 * Edit an existing payment record and update associated sale & customer ledger.
 * @param {string} paymentId
 * @param {object} updatedData
 * @returns {object|null}
 */
function editPayment(paymentId, updatedData) {
  const pIndex = (AppData.payments || []).findIndex(p => p.id === paymentId);
  if (pIndex === -1) return null;
  const oldPayment = AppData.payments[pIndex];
  const oldAmount = oldPayment.amount || 0;
  const newAmount = updatedData.amount != null ? parseFloat(updatedData.amount) : oldAmount;
  const diff = newAmount - oldAmount;

  const sale = (AppData.sales || []).find(s => s.id === oldPayment.saleId);
  if (sale) {
    sale.paidAmount = Math.max(0, (sale.paidAmount || 0) + diff);
    sale.outstanding = Math.max(0, (sale.total || 0) - sale.paidAmount);
  }

  const cust = (AppData.customers || []).find(c => c.id === oldPayment.customerId);
  if (cust) {
    cust.outstanding = calculateOutstanding(cust.id);
  }

  oldPayment.amount = newAmount;
  if (updatedData.mode) oldPayment.mode = updatedData.mode;
  if (updatedData.note !== undefined) oldPayment.note = updatedData.note;
  if (updatedData.date) oldPayment.date = updatedData.date;

  addAuditEntry('PAYMENT_EDITED', `Payment ${paymentId} updated from ₹${oldAmount} to ₹${newAmount} for customer ${cust ? cust.name : oldPayment.customerId}`);
  saveData();
  return oldPayment;
}

/**
 * Delete an existing payment record and reverse its effect on sale & customer ledger.
 * @param {string} paymentId
 * @returns {boolean}
 */
function deletePayment(paymentId) {
  const pIndex = (AppData.payments || []).findIndex(p => p.id === paymentId);
  if (pIndex === -1) return false;
  const p = AppData.payments[pIndex];

  const sale = (AppData.sales || []).find(s => s.id === p.saleId);
  if (sale) {
    sale.paidAmount = Math.max(0, (sale.paidAmount || 0) - (p.amount || 0));
    sale.outstanding = Math.max(0, (sale.total || 0) - sale.paidAmount);
  }

  const custId = p.customerId;
  AppData.payments.splice(pIndex, 1);

  const cust = (AppData.customers || []).find(c => c.id === custId);
  if (cust) {
    cust.outstanding = calculateOutstanding(custId);
  }

  addAuditEntry('PAYMENT_DELETED', `Payment ${paymentId} of ₹${p.amount} deleted. Outstanding balance restored.`);
  saveData();
  return true;
}

// ── Customer-level payment (oldest unpaid invoice first) ─────
/**
 * Record a payment against a CUSTOMER (not one invoice).
 * Pays oldest unpaid sales first, reusing recordPayment() for each part.
 * @returns {{ ok: boolean, error?: string, payments?: object[], remainingDue?: number }}
 */
function recordCustomerPayment(customerId, amount, mode, collectedBy, note = '') {
  const amt = Math.round((Number(amount) || 0) * 100) / 100;
  if (!customerId || amt <= 0) return { ok: false, error: 'Invalid customer or amount.' };
  if (!mode) return { ok: false, error: 'Payment method is required.' };
  const due = (AppData.sales || [])
    .filter(s => s.customerId === customerId && (Number(s.outstanding) || 0) > 0)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const totalDue = Math.round(due.reduce((s, x) => s + (Number(x.outstanding) || 0), 0) * 100) / 100;
  if (totalDue <= 0) return { ok: false, error: 'This customer has no pending dues (khata clear).' };
  if (amt > totalDue) return { ok: false, error: `Amount ₹${amt} is more than total due ₹${totalDue}.` };

  let left = amt;
  const payments = [];
  for (const sale of due) {
    if (left <= 0) break;
    const part = Math.round(Math.min(left, sale.outstanding) * 100) / 100;
    const p = recordPayment(sale.id, part, mode, collectedBy, note);
    if (p) { payments.push(p); left = Math.round((left - part) * 100) / 100; }
  }
  return { ok: payments.length > 0, payments, remainingDue: calculateOutstanding(customerId) };
}

/**
 * One-time fix: some seed customers have `outstanding` (old khata) with no unpaid sale behind it
 * (e.g. Ramesh Sharma: ₹1200 due, but all his sales are paid). Create a visible
 * "Opening Balance" sale for the difference so dues and payments always match.
 */
function migrateOpeningBalances() {
  if (AppData._openingBalanceMigrated) return;
  (AppData.customers || []).forEach(c => {
    const fromSales = calculateOutstanding(c.id);
    const diff = Math.round(((Number(c.outstanding) || 0) - fromSales) * 100) / 100;
    if (diff > 0) {
      AppData.sales.push({
        id: genId('s'), date: c.joinedAt || '2024-01-01', customerId: c.id,
        items: [{ inventoryId: '', name: 'Opening Balance (old khata)', qty: 1, unit: 'pcs', price: diff, total: diff }],
        subtotal: diff, discount: 0, total: diff, paidAmount: 0, paymentMode: 'credit',
        outstanding: diff, stockDeducted: false, openingBalance: true, worker: 'u1',
        note: 'Opening balance carried from old khata'
      });
    }
  });
  AppData._openingBalanceMigrated = true;
  saveData();
}

// ── Low-Stock & Restocking Helpers ───────────────────────────
function getLowStockItems() {
  return AppData.inventory.filter(i => i.quantity <= i.minStock);
}

function getSuggestedRestock(item) {
  const min = item.minStock || 0;
  const qty = item.quantity || 0;
  const target = min * 2;
  const needed = Math.max(0, target - qty);
  const estCost = Math.round(needed * (item.buyPrice || 0));
  return {
    neededQty: needed,
    unit: item.unit || 'kg',
    estCost: estCost,
    urgency: qty <= 0 ? 'critical' : (qty <= min ? 'high' : 'normal')
  };
}

// ── Audit Log Helper ─────────────────────────────────────────
function addAuditEntry(action, details, user) {
  if (!Array.isArray(AppData.auditLog)) AppData.auditLog = [];
  const entry = {
    id: genId('al'),
    date: new Date().toISOString().replace('T', ' ').slice(0, 19),
    user: user || (typeof Auth !== 'undefined' && Auth.getUser() ? Auth.getUser().name : 'Owner'),
    action,
    details
  };
  AppData.auditLog.unshift(entry);
  if (AppData.auditLog.length > 100) AppData.auditLog.pop(); // keep last 100
  return entry;
}

// ── Localisation labels (display-only) ──────────────────────
const LABELS = {
  en: {
    appName: 'Ravo',
    tagline: 'Voice-First Business · by Maydeep',
    overview: 'Overview',
    customerHistory: 'Customer History',
    inventory: 'Inventory Management',
    payments: 'Payments & Khata',
    feedback: 'Customer Feedback',
    reports: 'Daily Reports',
    team: 'Staff & Invites',
    newSale: '+ New Sale',
    addProduct: '+ Add Product',
    recordPayment: 'Record Payment',
    addStock: 'Add Stock',
    todayOverview: "Today's Overview",
    todaySales: "Today's Sales Count",
    totalRevenue: 'Total Revenue',
    amountCollected: 'Amount Collected',
    outstandingPayments: 'Outstanding Payments',
    estimatedProfit: 'Estimated Profit',
    lowStockAlert: 'Low Stock Alert',
    recentTransactions: 'Recent Transactions',
    searchPlaceholder: 'Search customer, product or invoice…',
    searchCust: 'Search by customer name or product…',
    searchInv: 'Search products or category…',
    searchFb: 'Search feedback by customer or comments…',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    actions: 'Actions',
    status: 'Status',
    fullyPaid: 'Fully Paid',
    partiallyPaid: 'Partially Paid',
    unpaid: 'Unpaid',
    logout: 'Logout',
    workerDashboard: 'Worker View',
    incomingStock: 'Record Incoming Stock',
    myEntriesToday: 'My Entries Today'
  },
  hi: {
    appName: 'रावो',
    tagline: 'वॉयस-फर्स्ट व्यापार · टीम मेदीप द्वारा',
    overview: 'डैशबोर्ड (Overview)',
    customerHistory: 'ग्राहक बिक्री इतिहास',
    inventory: 'स्टॉक प्रबंधन (Inventory)',
    payments: 'भुगतान व खाता (Payments)',
    feedback: 'ग्राहक समीक्षा (Feedback)',
    reports: 'दैनिक व्यापार रिपोर्ट',
    team: 'कर्मचारी व कोड (Staff)',
    newSale: '+ नई बिक्री दर्ज करें',
    addProduct: '+ नया उत्पाद जोड़ें',
    recordPayment: 'भुगतान जमा करें',
    addStock: 'नया माल जोड़ें',
    todayOverview: 'आज का व्यापार सारांश',
    todaySales: 'आज की कुल बिक्री संख्या',
    totalRevenue: 'कुल बिक्री राशि (Revenue)',
    amountCollected: 'नकद व ऑनलाइन वसूली (Collected)',
    outstandingPayments: 'कुल बकाया राशि (Outstanding)',
    estimatedProfit: 'अनुमानित मुनाफा (Profit)',
    lowStockAlert: 'कम स्टॉक चेतावनी (Low Stock)',
    recentTransactions: 'हाल के लेन-देन',
    searchPlaceholder: 'ग्राहक, उत्पाद या बिल खोजें…',
    searchCust: 'ग्राहक का नाम या सामान खोजें…',
    searchInv: 'उत्पाद या श्रेणी खोजें…',
    searchFb: 'ग्राहक समीक्षा खोजें…',
    save: 'सुरक्षित करें',
    cancel: 'रद्द करें',
    delete: 'हटाएं',
    edit: 'बदलें',
    actions: 'कार्य',
    status: 'स्थिति',
    fullyPaid: 'पूर्ण भुगतान',
    partiallyPaid: 'आंशिक भुगतान',
    unpaid: 'बकाया (Unpaid)',
    logout: 'लॉगआउट',
    workerDashboard: 'कर्मचारी पोर्टल (Worker)',
    incomingStock: 'आवक माल दर्ज करें (Stock In)',
    myEntriesToday: 'आज की मेरी प्रविष्टियां'
  },
  gu: {
    appName: 'રાવો',
    tagline: 'વૉઇસ-પ્રથમ બિઝનેસ · ટીમ મેદીપ દ્વારા',
    overview: 'ડૅશબૉર્ડ (Overview)',
    customerHistory: 'ગ્રાહક વેચાણ ઇતિહાસ',
    inventory: 'સ્ટૉક સંચાલન (Inventory)',
    payments: 'ચૂકવણી અને ખાતાવહી (Payments)',
    feedback: 'ગ્રાહક પ્રતિભાવ (Feedback)',
    reports: 'દૈનિક અહેવાલ (Daily Reports)',
    team: 'કામદારો અને ઇન્વાઇટ કોડ',
    newSale: '+ નવું વેચાણ નોંધો',
    addProduct: '+ નવી પ્રોડક્ટ ઉમેરો',
    recordPayment: 'ચૂકવણી જમા કરો',
    addStock: 'સ્ટૉક ઉમેરો',
    todayOverview: 'આજનો વેપાર સારાંશ',
    todaySales: 'આજના કુલ વેચાણ',
    totalRevenue: 'કુલ આવક (Revenue)',
    amountCollected: 'જમા થયેલી રકમ (Collected)',
    outstandingPayments: 'કુલ બાકી ઉઘરાણી (Outstanding)',
    estimatedProfit: 'અંદાજિત નફો (Profit)',
    lowStockAlert: 'ઓછો સ્ટૉક ચેતવણી (Low Stock)',
    recentTransactions: 'તાજેતરના વ્યવહારો',
    searchPlaceholder: 'ગ્રાહક, માલ અથવા બિલ શોધો…',
    searchCust: 'ગ્રાહકનું નામ અથવા માલ શોધો…',
    searchInv: 'પ્રોડક્ટ અથવા વર્ગ શોધો…',
    searchFb: 'ગ્રાહક પ્રતિભાવ શોધો…',
    save: 'સાચવો',
    cancel: 'રદ કરો',
    delete: 'કાઢો',
    edit: 'ફેરફાર કરો',
    actions: 'ક્રિયા',
    status: 'સ્થિતિ',
    fullyPaid: 'સંપૂર્ણ ચૂકવ્યું',
    partiallyPaid: 'અડધું ચૂકવ્યું',
    unpaid: 'બાકી (Unpaid)',
    logout: 'લૉગ આઉટ',
    workerDashboard: 'કામદાર પોર્ટલ (Worker)',
    incomingStock: 'આવક માલ નોંધો (Stock In)',
    myEntriesToday: 'આજની મારી એન્ટ્રીઓ'
  }
};

/** Get label for key in current language */
function label(key) {
  const lang = (typeof Auth !== 'undefined' && Auth.getLang()) || 'en';
  return (LABELS[lang] && LABELS[lang][key]) || LABELS.en[key] || key;
}

// Format INR currency
function inr(amount) {
  return '₹' + Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

// Format date as DD MMM YYYY
function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ── Bind API Methods to AppData ──────────────────────────────
AppData.saveData = saveData;
AppData.loadData = loadData;
AppData.clearData = clearData;
AppData.genId = genId;
AppData.convertUnit = convertUnit;
AppData.checkStockAvailability = checkStockAvailability;
AppData.deductStock = deductStock;
AppData.reverseStockDeduction = reverseStockDeduction;
AppData.deductStockForSale = deductStockForSale;
AppData.reverseStockForSale = reverseStockForSale;
AppData.addWorkerStock = addWorkerStock;
AppData.calculateOutstanding = calculateOutstanding;
AppData.getPaymentStatus = getPaymentStatus;
AppData.recordPayment = recordPayment;
AppData.recordCustomerPayment = recordCustomerPayment;
AppData.editPayment = editPayment;
AppData.deletePayment = deletePayment;
AppData.getLowStockItems = getLowStockItems;
AppData.getSuggestedRestock = getSuggestedRestock;
AppData.addAuditEntry = addAuditEntry;
AppData.inr = inr;
AppData.fmtDate = fmtDate;
AppData.label = label;
AppData.LABELS = LABELS;

// Bootstrap — load persisted data on startup
(function init() {
  const loaded = loadData();
  if (!loaded) saveData(); // first run: persist defaults
  // Ensure methods remain attached even after loadData
  AppData.saveData = saveData;
  AppData.loadData = loadData;
  AppData.clearData = clearData;
  AppData.genId = genId;
  AppData.convertUnit = convertUnit;
  AppData.checkStockAvailability = checkStockAvailability;
  AppData.deductStock = deductStock;
  AppData.reverseStockDeduction = reverseStockDeduction;
  AppData.deductStockForSale = deductStockForSale;
  AppData.reverseStockForSale = reverseStockForSale;
  AppData.addWorkerStock = addWorkerStock;
  AppData.calculateOutstanding = calculateOutstanding;
  AppData.getPaymentStatus = getPaymentStatus;
  AppData.recordPayment = recordPayment;
  AppData.recordCustomerPayment = recordCustomerPayment;
  AppData.editPayment = editPayment;
  AppData.deletePayment = deletePayment;
  AppData.getLowStockItems = getLowStockItems;
  AppData.getSuggestedRestock = getSuggestedRestock;
  AppData.addAuditEntry = addAuditEntry;
  AppData.inr = inr;
  AppData.fmtDate = fmtDate;
  AppData.label = label;
  AppData.LABELS = LABELS;

  if (!Array.isArray(AppData.auditLog)) AppData.auditLog = [];
  if (!AppData.inviteCode) AppData.inviteCode = 'RAVO2024';
  migrateOpeningBalances();

  if (typeof window !== 'undefined') {
    window.AppData = AppData;
  }

  console.log('[Ravo] Data store ready. Items:', AppData.inventory.length,
    '| Customers:', AppData.customers.length,
    '| Sales:', AppData.sales.length);
})();
