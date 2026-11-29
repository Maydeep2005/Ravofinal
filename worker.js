// ============================================================
// worker.js — Ravo Worker Dashboard Logic
// Depends on: data.js, auth.js, voice.js
// ============================================================

// ── Security gate ─────────────────────────────────────────
(function guardRoute() {
  if (!Auth.requireAuth('worker')) {
    // requireAuth already redirects; belt-and-suspenders:
    window.location.href = 'index.html';
  }
})();

// ── Session info ──────────────────────────────────────────
const _session = Auth.getUser();

// ── Initialise on DOM ready ───────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  _applySession();
  _populateProductDropdown();
  _populateVendorList();
  _setDefaultDatetime();
  _renderTodayEntries();
  _setupLanguage();
});

// ── Apply session details to UI ───────────────────────────
function _applySession() {
  const nameEl = document.getElementById('worker-name-label');
  if (nameEl && _session) {
    nameEl.textContent = (_session.avatar || '👷') + ' ' + (_session.name || _session.username);
  }
}

// ── Populate product dropdown from inventory ──────────────
function _populateProductDropdown() {
  const sel = document.getElementById('f-product');
  if (!sel) return;
  // Keep placeholder
  while (sel.options.length > 1) sel.remove(1);

  const grouped = {};
  AppData.inventory.forEach(item => {
    if (!grouped[item.category]) grouped[item.category] = [];
    grouped[item.category].push(item);
  });

  Object.entries(grouped).forEach(([cat, items]) => {
    const og = document.createElement('optgroup');
    og.label = cat.charAt(0).toUpperCase() + cat.slice(1);
    items.forEach(item => {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.name + ' (' + item.unit + ')';
      og.appendChild(opt);
    });
    sel.appendChild(og);
  });
}

// ── Populate vendor datalist ──────────────────────────────
function _populateVendorList() {
  const dl = document.getElementById('vendor-list');
  if (!dl) return;
  AppData.vendors.forEach(v => {
    const opt = document.createElement('option');
    opt.value = v.name;
    dl.appendChild(opt);
  });
}

// ── Auto-set datetime to now ──────────────────────────────
function _setDefaultDatetime() {
  const dtInput = document.getElementById('f-datetime');
  if (!dtInput) return;
  const now = new Date();
  // Format: YYYY-MM-DDTHH:MM
  const pad = n => String(n).padStart(2, '0');
  const local = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate())
    + 'T' + pad(now.getHours()) + ':' + pad(now.getMinutes());
  dtInput.value = local;
}

// ── Mic button handler ────────────────────────────────────
function handleMicClick() {
  if (VoiceAI.isListening) {
    VoiceAI.stop();
    document.getElementById('mic-hint').textContent = 'Tap to record stock by voice';
    return;
  }

  document.getElementById('mic-hint').textContent = '🎙️ Listening… speak your stock entry';

  VoiceAI.start('stock', (extracted, transcript, isFinal) => {
    if (!isFinal) return; // interim: already shown by voice.js

    document.getElementById('mic-hint').textContent = 'Tap to record stock by voice';

    if (extracted && extracted._error) {
      showToast('❌ ' + extracted._error, 'error');
      return;
    }

    // Show confirmation modal
    VoiceAI.showConfirmation(extracted, 'stock',
      (confirmed) => {
        _fillFormFromVoice(confirmed);
        showToast('✅ Form filled from voice — review and submit', 'success');
      },
      () => {
        showToast('Voice entry cancelled', '');
      }
    );
  });
}

// ── Fill form fields from voice/confirmed data ────────────
function _fillFormFromVoice(data) {
  if (data.productId) {
    const sel = document.getElementById('f-product');
    if (sel) sel.value = data.productId;
  }
  if (data.qty != null) {
    const qtyEl = document.getElementById('f-qty');
    if (qtyEl) qtyEl.value = data.qty;
  }
  if (data.unit) {
    const unitEl = document.getElementById('f-unit');
    if (unitEl) unitEl.value = data.unit;
  }
  if (data.vendor) {
    const vendorEl = document.getElementById('f-vendor');
    if (vendorEl) vendorEl.value = data.vendor;
  }
  _setDefaultDatetime(); // refresh timestamp
}

// ── Form submit ───────────────────────────────────────────
function handleStockSubmit(event) {
  event.preventDefault();

  const productId = document.getElementById('f-product').value;
  const qty       = parseFloat(document.getElementById('f-qty').value);
  const unit      = document.getElementById('f-unit').value;
  const vendor    = document.getElementById('f-vendor').value.trim();
  const notes     = document.getElementById('f-notes').value.trim();
  const dtInput   = document.getElementById('f-datetime').value;

  if (!productId) { showToast('❌ Please select a product', 'error'); return; }
  if (!qty || qty <= 0) { showToast('❌ Please enter a valid quantity', 'error'); return; }

  const product = AppData.inventory.find(i => i.id === productId);
  if (!product) { showToast('❌ Product not found', 'error'); return; }

  const entryDate = dtInput ? dtInput.split('T')[0] : new Date().toISOString().slice(0, 10);
  const entryTime = dtInput || new Date().toISOString();

  // Build entry object
  const entry = {
    id: genId('ws'),
    date: entryDate,
    time: entryTime,
    workerId: _session ? _session.userId : 'unknown',
    workerName: _session ? _session.name : 'Unknown',
    type: 'stock_in',
    productId,
    productName: product.name,
    qty,
    unit,
    vendor: vendor || '',
    notes,
    createdAt: new Date().toISOString()
  };

  // Add to data store
  _addWorkerStock(entry);

  // Success feedback
  showToast(`✅ ${qty} ${unit} of ${product.name} added to stock`, 'success');

  // Reset form
  event.target.reset();
  _populateProductDropdown(); // re-select placeholder
  _setDefaultDatetime();

  // Refresh table
  _renderTodayEntries();
}

// ── AppData.addWorkerStock integration ────────────────────
function _addWorkerStock(entry) {
  if (typeof AppData !== 'undefined' && typeof AppData.addWorkerStock === 'function') {
    return AppData.addWorkerStock(entry);
  }
  // 1. Increase inventory quantity
  const invItem = AppData.inventory.find(i => i.id === entry.productId);
  if (invItem) {
    invItem.quantity = (invItem.quantity || 0) + entry.qty;
  }

  // 2. Create worker entry record
  const workerEntry = {
    id: entry.id,
    date: entry.date,
    workerId: entry.workerId,
    type: 'stock_in',
    description: `Stock in: ${entry.qty} ${entry.unit} ${entry.productName}${entry.vendor ? ' from ' + entry.vendor : ''}`,
    saleId: null,
    inventoryIds: [entry.productId],
    amountHandled: 0,
    // Extra worker-stock specific fields:
    productId: entry.productId,
    productName: entry.productName,
    qty: entry.qty,
    unit: entry.unit,
    vendor: entry.vendor,
    notes: entry.notes,
    createdAt: entry.createdAt
  };

  if (!AppData.workerEntries) AppData.workerEntries = [];
  AppData.workerEntries.push(workerEntry);

  saveData();
  return workerEntry;
}

// ── Render today's entries table ──────────────────────────
function _renderTodayEntries() {
  const container = document.getElementById('entries-container');
  if (!container) return;

  const today = new Date().toISOString().slice(0, 10);
  const userId = _session ? _session.userId : null;

  const todayEntries = (AppData.workerEntries || []).filter(e => {
    const isToday = e.date === today;
    const isMine  = !userId || e.workerId === userId;
    const isStockIn = e.type === 'stock_in';
    return isToday && isMine && isStockIn;
  });

  if (todayEntries.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="icon">📭</div>
        <div>No stock entries yet today</div>
        <small>Use the mic button or form above to add stock</small>
      </div>
    `;
    return;
  }

  const rows = todayEntries.map((e, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td>${e.productName || '—'}</td>
      <td>${e.qty || '—'} ${e.unit || ''}</td>
      <td>${e.vendor || '—'}</td>
      <td>${_fmtTime(e.createdAt)}</td>
      <td style="font-size:0.8rem;color:var(--gray-400);">${e.notes || '—'}</td>
    </tr>
  `).join('');

  container.innerHTML = `
    <div style="overflow-x:auto;">
      <table class="entries-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Product</th>
            <th>Qty</th>
            <th>Vendor</th>
            <th>Time</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p style="text-align:right;font-size:0.8rem;color:var(--gray-400);margin-top:0.5rem;">
      ${todayEntries.length} entr${todayEntries.length === 1 ? 'y' : 'ies'} today
    </p>
  `;
}

// ── Language Selector ─────────────────────────────────────
function _setupLanguage() {
  const langSel = document.getElementById('workerLangSelect');
  if (!langSel) return;
  const cur = (Auth.getLang ? Auth.getLang() : 'en') || 'en';
  langSel.value = cur;
  langSel.addEventListener('change', e => {
    if (Auth.setLang) Auth.setLang(e.target.value);
    showToast('Language preference saved: ' + e.target.value.toUpperCase(), 'info');
  });
}

// ── Preset voice trigger for workers ──────────────────────
function triggerWorkerPreset(idx) {
  const samples = [
    '50 kg Atta delivery aayi Rajdhani Flour Mills se',
    'Parle-G 20 box received from Amul vendor',
    '10 litre Oil aavyu Ruchi Oil thi'
  ];
  const text = samples[idx] || samples[0];

  if (typeof VoiceAI === 'undefined') {
    showToast('Voice AI module not loaded', 'error');
    return;
  }

  const extracted = VoiceAI.extractEntities(text, 'stock');
  extracted._transcript = text;
  extracted._simulated = true;

  VoiceAI.showConfirmation(extracted, 'stock',
    (confirmed) => {
      _fillFormFromVoice(confirmed);
      showToast('✅ Form populated from voice preset — click Add Stock Entry to confirm', 'success');
    },
    () => {
      showToast('Voice preset cancelled', '');
    }
  );
}

// ── Helpers ───────────────────────────────────────────────
function _fmtTime(isoStr) {
  if (!isoStr) return '—';
  try {
    const d = new Date(isoStr);
    return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  } catch (_) { return isoStr; }
}

function handleLogout() {
  Auth.logout(true);
}

// ── Toast notification ────────────────────────────────────
function showToast(msg, type = '') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.className = 'toast' + (type ? ' ' + type : '');
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}
