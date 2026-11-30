// ============================================================
// owner.js — Ravo Owner Dashboard Logic
// Complete business management for Indian shop owners
// Developed by Team Maydeep for Ravo
// ============================================================

(function () {
  'use strict';

  // ── Voice History Expiration Limit (Hours) ─────────────────
  const VOICE_HISTORY_HOURS = 24;

  // ── Route & Role Guard ────────────────────────────────────
  if (typeof Auth === 'undefined' || !Auth.requireAuth('owner')) {
    return;
  }

  const currentUser = Auth.getUser();

  // ── Utilities ─────────────────────────────────────────────
  function $(id) { return document.getElementById(id); }
  function qs(sel, ctx) { return (ctx || document).querySelector(sel); }
  function qsa(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }

  function showToast(msg, type = 'info', duration = 3000) {
    const c = $('toast-container');
    if (!c) return;
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.textContent = msg;
    c.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 350);
    }, duration);
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function fmtDateTime(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return isNaN(d) ? dateStr : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function inr(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  function genId(prefix) {
    return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  }

  function getCustomerName(id) {
    const c = (AppData.customers || []).find(x => x.id === id);
    return c ? c.name : (id || '—');
  }

  function getVendorName(id) {
    const v = (AppData.vendors || []).find(x => x.id === id || x.name === id);
    return v ? v.name : (id || '—');
  }

  function getInventoryItem(id) {
    return (AppData.inventory || []).find(x => x.id === id || x.name.toLowerCase() === (id || '').toLowerCase()) || null;
  }

  function getCurrentSection() {
    const active = qs('.section.active');
    return active ? active.id.replace('section-', '') : 'overview';
  }

  function getPaymentStatusBadge(sale) {
    const total = sale.total || 0;
    const paid = sale.paidAmount || 0;
    const outstanding = (sale.outstanding != null) ? sale.outstanding : Math.max(0, total - paid);

    if (outstanding <= 0 || paid >= total) {
      return '<span class="badge badge-green">Fully Paid</span>';
    }
    if (paid > 0 && outstanding > 0) {
      return '<span class="badge badge-orange">Partially Paid</span>';
    }
    return '<span class="badge badge-red">Unpaid</span>';
  }

  function confirmDialog(msg) {
    return window.confirm(msg);
  }

  // ===== SNIPPET 1: shared voice helpers (owner.js, near the other helpers at top) =====
  /** Turn spoken search text into a clean query: "Priya ka khata dikhao" → "Priya Mehta" */
  function cleanSearchSpeech(heard, allowProducts) {
    let t = (typeof VoiceAI !== 'undefined' && VoiceAI.normalizeTranscript) ? VoiceAI.normalizeTranscript(heard) : (heard || '');
    const known = (typeof VoiceAI !== 'undefined' && VoiceAI.findKnownCustomer) ? VoiceAI.findKnownCustomer(t) : null;
    if (known) return { query: known.name, customer: known };
    const filler = /\b(?:show|dikhao|dikhaao|dikha|batao|bata|search|find|open|history|khata|khaata|ledger|payment|payments|details|record|records|customer|grahak|ka|ki|ke|ko|nu|no|ni|of|for|the|please|mujhe|mera|meri|ji|bhai|sab|all|hai)\b/gi;
    const cleaned = t.replace(filler, ' ').replace(/[^\p{L}\p{N}\s&.-]/gu, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) return { query: '', customer: null };
    if (typeof VoiceAI !== 'undefined' && VoiceAI.fuzzyMatch) {
      const fz = VoiceAI.fuzzyMatch(cleaned, AppData.customers || [], c => c.name);
      if (fz.match) return { query: fz.match.name, customer: fz.match };
    }
    if (allowProducts && typeof VoiceAI !== 'undefined' && VoiceAI.matchProduct) {
      const p = VoiceAI.matchProduct(cleaned);
      if (p && p.id) return { query: p.name, customer: null };
    }
    return { query: cleaned, customer: null };
  }

  /**
   * Attach a one-shot mic to any button. onHeard(text) is called with the transcript.
   * Reuses VoiceAI.listenOnce (same engine as the "Speak a change" buttons).
   */
  function attachMic(btnId, onHeard, feedbackId) {
    const btn = $(btnId);
    if (!btn) return;
    const idleHtml = btn.innerHTML;
    const fb = feedbackId ? $(feedbackId) : null;
    const say = (html) => { if (fb) { fb.style.display = 'block'; fb.innerHTML = html; } };
    const reset = () => { btn.dataset.active = 'false'; btn.innerHTML = idleHtml; btn.classList.remove('listening'); };
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      if (typeof VoiceAI === 'undefined' || !VoiceAI.isSupported()) { showToast('Voice not supported in this browser. Use Chrome.', 'error'); return; }
      if (btn.dataset.active === 'true') { VoiceAI.stopOneShot(); reset(); return; }
      VoiceAI.stopOneShot();
      const lang = VoiceAI.getSpeechLang ? VoiceAI.getSpeechLang() : 'en-IN';
      VoiceAI.listenOnce({
        lang,
        onStart: () => { btn.dataset.active = 'true'; btn.innerHTML = '⏳'; btn.classList.add('listening'); say('<span style="color:#5426A8;font-weight:600;">🎙️ Listening…</span>'); },
        onResult: (heard) => { reset(); if (heard) { say(`<span style="color:#3A1878;font-weight:600;">Heard: "${heard}"</span>`); onHeard(heard); } },
        onError: (ev) => { reset(); const m = ev && ev.error === 'no-speech' ? 'No speech detected. Tap mic and speak.' : 'Mic error: ' + ((ev && ev.error) || 'unknown'); say(`<span style="color:#B45309;">${m}</span>`); showToast(m, 'warn'); },
        onEnd: reset
      }, lang);
    });
  }

  // ── Multilingual Translation Engine ────────────────────────
  function applyTranslations(lang) {
    const labels = (AppData.LABELS && (AppData.LABELS[lang] || AppData.LABELS.en)) || {};

    const navMap = {
      overview: labels.overview || 'Overview',
      customers: labels.customerHistory || 'Customer History',
      inventory: labels.inventory || 'Inventory',
      payments: labels.payments || 'Payments',
      feedback: labels.feedback || 'Customer Feedback',
      faq: labels.faq || 'FAQ',
      voiceHistory: labels.voiceHistory || 'Voice History',
      reports: labels.reports || 'Daily Reports',
      copilot: labels.copilot || 'Ask Ravo',
      team: labels.team || 'Staff & Invites'
    };

    qsa('.sidebar-nav a').forEach(a => {
      const sec = a.dataset.section;
      if (navMap[sec]) {
        const icon = a.querySelector('.nav-icon')?.outerHTML || '';
        a.innerHTML = `${icon} <span>${navMap[sec]}</span>`;
      }
    });

    if ($('addSaleBtn')) $('addSaleBtn').textContent = labels.newSale || '+ New Sale';
    if ($('addProductBtn')) $('addProductBtn').textContent = labels.addProduct || '+ Add Product';
    if ($('logoutBtn')) $('logoutBtn').textContent = labels.logout || 'Logout';
    if ($('globalSearchInput')) $('globalSearchInput').placeholder = '🔍 ' + (labels.searchPlaceholder || 'Search customers, products, sales…');
  }

  // ── Header Setup ──────────────────────────────────────────
  function setupHeader() {
    if (currentUser) {
      const avatar = currentUser.avatar || '👑';
      const name = currentUser.name || 'Owner';
      $('headerUsername').textContent = `${avatar} ${name}`;
    }
    const langSel = $('langSelect');
    if (langSel) {
      const curLang = (Auth.getLang ? Auth.getLang() : 'en') || 'en';
      langSel.value = curLang;
      applyTranslations(curLang);

      langSel.addEventListener('change', e => {
        const selected = e.target.value;
        if (Auth.setLang) Auth.setLang(selected);
        applyTranslations(selected);
        refreshSection(getCurrentSection());
        showToast('Display language: ' + (selected === 'hi' ? 'हिंदी' : (selected === 'gu' ? 'ગુજરાતી' : 'English')), 'info', 2000);
      });
    }

    window.addEventListener('ravo:langchange', e => {
      if (e.detail && e.detail.lang) {
        applyTranslations(e.detail.lang);
        refreshSection(getCurrentSection());
      }
    });

    const logoutBtn = $('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        if (Auth.logout) Auth.logout();
        window.location.href = 'index.html';
      });
    }
  }

  // ── Global Search ─────────────────────────────────────────
  function setupGlobalSearch() {
    const input = $('globalSearchInput');
    const resultsBox = $('globalSearchResults');
    if (!input || !resultsBox) return;

    input.addEventListener('input', () => {
      const q = input.value.trim().toLowerCase();
      if (!q || q.length < 2) {
        resultsBox.style.display = 'none';
        resultsBox.innerHTML = '';
        return;
      }

      const custMatches = (AppData.customers || []).filter(c =>
        c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q))
      ).slice(0, 4);

      const invMatches = (AppData.inventory || []).filter(i =>
        i.name.toLowerCase().includes(q) || (i.category && i.category.toLowerCase().includes(q))
      ).slice(0, 4);

      const saleMatches = (AppData.sales || []).filter(s =>
        getCustomerName(s.customerId).toLowerCase().includes(q) ||
        (s.items || []).some(it => it.name.toLowerCase().includes(q))
      ).slice(0, 4);

      let html = '';

      if (custMatches.length > 0) {
        html += `<div style="font-size:0.75rem;font-weight:700;color:#5426A8;padding:6px 14px;background:#FAF8FF;">👥 CUSTOMERS</div>`;
        html += custMatches.map(c => `
          <div class="search-result-item" style="padding:8px 14px;cursor:pointer;font-size:0.86rem;border-bottom:1px solid #F3EEFB;"
               onclick="OwnerDash.searchJump('customers', '${c.name.replace(/'/g, "\\'")}')">
            <strong>${c.name}</strong> <span style="font-size:0.78rem;color:#6B7280;">📞 ${c.phone} · Outstanding: ${inr(c.outstanding)}</span>
          </div>
        `).join('');
      }

      if (invMatches.length > 0) {
        html += `<div style="font-size:0.75rem;font-weight:700;color:#5426A8;padding:6px 14px;background:#FAF8FF;">📦 INVENTORY PRODUCTS</div>`;
        html += invMatches.map(i => `
          <div class="search-result-item" style="padding:8px 14px;cursor:pointer;font-size:0.86rem;border-bottom:1px solid #F3EEFB;"
               onclick="OwnerDash.searchJump('inventory', '${i.name.replace(/'/g, "\\'")}')">
            <strong>${i.name}</strong> <span style="font-size:0.78rem;color:#6B7280;">Stock: ${i.quantity} ${i.unit} · Sell: ${inr(i.sellPrice)}</span>
          </div>
        `).join('');
      }

      if (saleMatches.length > 0) {
        html += `<div style="font-size:0.75rem;font-weight:700;color:#5426A8;padding:6px 14px;background:#FAF8FF;">🧾 SALES &amp; INVOICES</div>`;
        html += saleMatches.map(s => `
          <div class="search-result-item" style="padding:8px 14px;cursor:pointer;font-size:0.86rem;border-bottom:1px solid #F3EEFB;"
               onclick="OwnerDash.searchJump('customers', '${getCustomerName(s.customerId).replace(/'/g, "\\'")}')">
            <strong>${getCustomerName(s.customerId)}</strong> <span style="font-size:0.78rem;color:#6B7280;">${fmtDateTime(s.date)} · ${inr(s.total)} (${s.paidAmount >= s.total ? 'Paid' : 'Due: ' + inr(s.outstanding)})</span>
          </div>
        `).join('');
      }

      if (!html) {
        html = `<div style="padding:14px;text-align:center;color:#9CA3AF;font-size:0.84rem;">No matching customers, products or sales found.</div>`;
      }

      resultsBox.innerHTML = html;
      resultsBox.style.display = 'block';
    });

    document.addEventListener('click', e => {
      if (!e.target.closest('.header-search-wrap')) {
        resultsBox.style.display = 'none';
      }
    });
  }

  function searchJump(section, query) {
    const link = qs(`.sidebar-nav a[data-section="${section}"]`);
    if (link) link.click();
    const input = section === 'customers' ? $('custSearch') : (section === 'inventory' ? $('invSearch') : null);
    if (input) {
      input.value = query;
      input.dispatchEvent(new Event('input'));
    }
    const resultsBox = $('globalSearchResults');
    if (resultsBox) resultsBox.style.display = 'none';
    $('globalSearchInput').value = '';
  }

  // ── Sidebar Navigation ────────────────────────────────────
  function setupNav() {
    const links = qsa('.sidebar-nav a');
    links.forEach(link => {
      link.addEventListener('click', () => {
        links.forEach(l => l.classList.remove('active'));
        link.classList.add('active');
        const sec = link.dataset.section;
        qsa('.section').forEach(s => s.classList.remove('active'));
        const target = $('section-' + sec);
        if (target) target.classList.add('active');
        closeSidebar();
        refreshSection(sec);
      });
    });

    $('hamburgerBtn').addEventListener('click', () => {
      $('sidebar').classList.toggle('open');
      $('sidebarOverlay').classList.toggle('open');
    });
    $('sidebarOverlay').addEventListener('click', closeSidebar);
  }

  function closeSidebar() {
    $('sidebar').classList.remove('open');
    $('sidebarOverlay').classList.remove('open');
  }

  function refreshSection(sec) {
    if (sec === 'overview') renderOverview();
    else if (sec === 'customers') renderCustomers();
    else if (sec === 'inventory') renderInventory();
    else if (sec === 'payments') renderPayments();
    else if (sec === 'feedback') renderFeedback();
    else if (sec === 'faq') { /* static accordion */ }
    else if (sec === 'voiceHistory') renderVoiceHistory();
    else if (sec === 'reports') renderReportsView();
    else if (sec === 'copilot') renderCopilotView();
    else if (sec === 'team') renderTeam();
  }

  // ══════════════════════════════════════════════════════════
  // SECTION 1: OVERVIEW
  // ══════════════════════════════════════════════════════════
  function renderOverview() {
    const todayStr = today();

    // Today's sales
    const todaySales = (AppData.sales || []).filter(s => s.date === todayStr);
    const totalSalesCount = todaySales.length;
    const totalRevenue = todaySales.reduce((sum, s) => sum + (s.total || 0), 0);
    const totalCollected = todaySales.reduce((sum, s) => sum + (s.paidAmount || 0), 0);
    const totalOutstanding = todaySales.reduce((sum, s) => sum + (s.outstanding || 0), 0);

    // Estimated profit (revenue - purchase costs for items sold today)
    let profit = 0;
    todaySales.forEach(sale => {
      (sale.items || []).forEach(item => {
        const inv = getInventoryItem(item.inventoryId);
        const buyCost = inv ? (inv.buyPrice || 0) : 0;
        const sellPrice = item.price || (inv ? inv.sellPrice : 0) || 0;
        const qty = item.qty || 0;
        profit += (sellPrice - buyCost) * qty;
      });
    });

    // Stat cards rendering
    const grid = $('overviewStats');
    grid.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Today's Sales Count</div>
        <div class="stat-value">${totalSalesCount}</div>
        <div class="stat-sub">transactions recorded today</div>
      </div>
      <div class="stat-card green">
        <div class="stat-label">Total Revenue</div>
        <div class="stat-value">${inr(totalRevenue)}</div>
        <div class="stat-sub">gross sales volume today</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Amount Collected</div>
        <div class="stat-value">${inr(totalCollected)}</div>
        <div class="stat-sub">cash + online received</div>
      </div>
      <div class="stat-card orange">
        <div class="stat-label">Outstanding Payments</div>
        <div class="stat-value">${inr(totalOutstanding)}</div>
        <div class="stat-sub">pending in customer khata</div>
      </div>
      <div class="stat-card ${profit >= 0 ? 'green' : 'red'}">
        <div class="stat-label">Estimated Profit</div>
        <div class="stat-value">${inr(profit)}</div>
        <div class="stat-sub">revenue minus recorded purchase cost</div>
      </div>
    `;

    // Low-stock alerts
    const lowStockItems = AppData.getLowStockItems ? AppData.getLowStockItems() : (AppData.inventory || []).filter(i => i.quantity <= i.minStock);
    const alertBox = $('lowStockAlert');
    if (lowStockItems && lowStockItems.length > 0) {
      alertBox.innerHTML = `
        <div class="alert alert-warn" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            ⚠️ <strong>Low Stock Alert (${lowStockItems.length} items below minimum threshold):</strong><br>
            ${lowStockItems.map(i => `<strong>${i.name}</strong>: ${i.quantity} ${i.unit} left (min: ${i.minStock})`).join(' &nbsp;•&nbsp; ')}
          </div>
          <button class="btn btn-secondary btn-sm" onclick="OwnerDash.searchJump('inventory', '')">View Inventory &amp; Restock →</button>
        </div>`;
    } else {
      alertBox.innerHTML = '';
    }

    // Recent transactions table (last 5)
    const recent = [...(AppData.sales || [])]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);

    const tbody = $('recentTableBody');
    if (recent.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#888;padding:24px;">No transactions recorded yet.</td></tr>';
    } else {
      tbody.innerHTML = recent.map((s, i) => {
        const itemsDesc = (s.items || []).map(it => `${it.name} (${it.qty} ${it.unit})`).join(', ');
        return `<tr>
          <td>${i + 1}</td>
          <td>${fmtDateTime(s.date)}</td>
          <td><strong>${getCustomerName(s.customerId)}</strong></td>
          <td style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${itemsDesc}">${itemsDesc}</td>
          <td><strong>${inr(s.total)}</strong></td>
          <td style="color:#059669;">${inr(s.paidAmount)}</td>
          <td style="color:${(s.outstanding || 0) > 0 ? '#DC2626' : '#6B7280'};">${inr(s.outstanding)}</td>
          <td>${getPaymentStatusBadge(s)}</td>
        </tr>`;
      }).join('');
    }

    // Audit Trail
    renderAuditTrail();
  }

  function renderAuditTrail() {
    const tbody = $('auditTableBody');
    if (!tbody) return;
    const logs = (AppData.auditLog || []).slice(0, 8);
    if (logs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:#888;padding:16px;">No activity logged yet.</td></tr>';
      return;
    }
    tbody.innerHTML = logs.map(l => `
      <tr>
        <td style="white-space:nowrap;font-size:0.8rem;color:#6B7280;">${l.date}</td>
        <td><strong>${l.user}</strong></td>
        <td><span class="badge badge-purple">${l.action}</span></td>
        <td style="font-size:0.85rem;">${l.details}</td>
      </tr>
    `).join('');
  }

  // ══════════════════════════════════════════════════════════
  // SECTION 2: CUSTOMER HISTORY (Billing & Khata)
  // ══════════════════════════════════════════════════════════
  let custFilter = '';
  let payFilter = '';

  function renderCustomers(filter) {
    if (filter !== undefined) custFilter = filter;

    let sales = [...(AppData.sales || [])].sort((a, b) => new Date(b.date) - new Date(a.date));

    if (custFilter) {
      const f = custFilter.toLowerCase().trim();
      sales = sales.filter(s => {
        const cname = getCustomerName(s.customerId).toLowerCase();
        const products = (s.items || []).map(it => it.name.toLowerCase()).join(' ');
        return cname.includes(f) || products.includes(f);
      });
    }

    const tbody = $('custTableBody');
    if (sales.length === 0) {
      tbody.innerHTML = '<tr><td colspan="11" style="text-align:center;color:#888;padding:24px;">No customer sales records found.</td></tr>';
      return;
    }

    tbody.innerHTML = sales.map((s, i) => {
      const items = s.items || [];
      const isOpening = s.openingBalance === true;
      const oldKhataBadge = isOpening ? '<span class="badge badge-purple" style="font-size:0.7rem;margin-left:4px;">Old khata</span>' : '';
      const prodNames = (items.map(it => it.name).join('<br>') || '—') + oldKhataBadge;
      const prodQtys = items.map(it => it.qty).join('<br>');
      const prodUnits = items.map(it => it.unit).join('<br>');

      const editBtn = isOpening ? '' : `<button class="btn btn-secondary btn-sm" onclick="OwnerDash.editSale('${s.id}')">✏️ Edit</button> `;

      return `<tr>
        <td><strong>${i + 1}</strong></td>
        <td style="white-space:nowrap;">${fmtDateTime(s.date)}</td>
        <td><strong>${getCustomerName(s.customerId)}</strong></td>
        <td>${prodNames}</td>
        <td>${prodQtys || '—'}</td>
        <td>${prodUnits || '—'}</td>
        <td><strong>${inr(s.total)}</strong></td>
        <td style="color:#059669;">${inr(s.paidAmount)}</td>
        <td style="color:${(s.outstanding || 0) > 0 ? '#DC2626' : '#6B7280'};font-weight:700;">${inr(s.outstanding)}</td>
        <td>${getPaymentStatusBadge(s)}</td>
        <td style="white-space:nowrap;">
          ${editBtn}<button class="btn btn-danger btn-sm" onclick="OwnerDash.deleteSale('${s.id}')">🗑️ Delete</button>
        </td>
      </tr>`;
    }).join('');
  }

  function setupCustomerSearch() {
    $('custSearch').addEventListener('input', e => renderCustomers(e.target.value));
    $('addSaleBtn').addEventListener('click', () => openSaleModal(null));
    attachMic('custSearchMic', (heard) => {
      const { query } = cleanSearchSpeech(heard, true);
      $('custSearch').value = query;
      renderCustomers(query);
      const empty = !!$('custTableBody').querySelector('td[colspan]');
      const fb = $('custSearchFeedback');
      if (fb) fb.innerHTML += empty
        ? `<div style="color:#B45309;">No sales found for "${query}".</div>`
        : `<div style="color:#15803D;font-weight:600;">Showing results for "${query}".</div>`;
    }, 'custSearchFeedback');
  }

  // ── Sale Modal (Add / Edit) ────────────────────────────────
  let saleItemCount = 0;

  function openSaleModal(saleId) {
    if (typeof VoiceAI !== 'undefined' && VoiceAI.stopOneShot) VoiceAI.stopOneShot();
    resetModalMicUI('saleModal');
    saleItemCount = 0;
    $('saleEditId').value = saleId || '';
    $('saleModalTitle').textContent = saleId ? 'Edit Sale Record' : 'Create New Customer Sale';
    $('saleDate').value = today();
    $('saleDiscount').value = 0;
    $('salePaid').value = 0;
    $('saleMode').value = 'cash';
    $('saleNote').value = '';
    $('saleTotal').value = '';
    $('saleStockWarning').innerHTML = '';

    const custSel = $('saleCustId');
    custSel.innerHTML = '<option value="">Select customer…</option>' +
      (AppData.customers || []).map(c => `<option value="${c.id}">${c.name} (${c.phone || 'No phone'})</option>`).join('');

    const builder = $('saleItemsBuilder');
    builder.innerHTML = '';

    if (saleId) {
      const sale = (AppData.sales || []).find(s => s.id === saleId);
      if (sale) {
        custSel.value = sale.customerId || '';
        $('saleDate').value = sale.date || today();
        $('saleDiscount').value = sale.discount || 0;
        $('salePaid').value = sale.paidAmount || 0;
        $('saleMode').value = sale.paymentMode || 'cash';
        $('saleNote').value = sale.note || '';
        (sale.items || []).forEach(item => addItemRow(item));
        recalcSaleTotal();
      }
    } else {
      addItemRow(null);
    }

    $('saleModal').classList.add('open');
  }

  function addItemRow(itemData) {
    saleItemCount++;
    const idx = saleItemCount;
    const builder = $('saleItemsBuilder');
    const row = document.createElement('div');
    row.className = 'item-row';
    row.dataset.itemIdx = idx;

    const invOptions = (AppData.inventory || []).map(i =>
      `<option value="${i.id}" data-price="${i.sellPrice}" data-unit="${i.unit}">${i.name} (Stock: ${i.quantity} ${i.unit} · ₹${i.sellPrice})</option>`
    ).join('');

    row.innerHTML = `
      <div class="form-group" style="flex:2;">
        <label class="form-label">Product</label>
        <select class="form-control item-product" data-idx="${idx}" onchange="OwnerDash._onItemProductChange(this)">
          <option value="">Select product…</option>${invOptions}
        </select>
      </div>
      <div class="form-group" style="max-width:85px;">
        <label class="form-label">Qty</label>
        <input type="number" class="form-control item-qty" data-idx="${idx}" value="${itemData ? itemData.qty : 1}" min="0.01" step="0.01" oninput="OwnerDash._onItemChange()" />
      </div>
      <div class="form-group" style="max-width:90px;">
        <label class="form-label">Unit</label>
        <select class="form-control item-unit" data-idx="${idx}" onchange="OwnerDash._onItemChange()">
          <option value="kg" ${itemData && itemData.unit === 'kg' ? 'selected' : ''}>kg</option>
          <option value="g" ${itemData && (itemData.unit === 'g' || itemData.unit === 'gram') ? 'selected' : ''}>gram</option>
          <option value="litre" ${itemData && (itemData.unit === 'litre' || itemData.unit === 'L') ? 'selected' : ''}>litre</option>
          <option value="ml" ${itemData && itemData.unit === 'ml' ? 'selected' : ''}>ml</option>
          <option value="pcs" ${itemData && itemData.unit === 'pcs' ? 'selected' : ''}>pcs</option>
          <option value="box" ${itemData && itemData.unit === 'box' ? 'selected' : ''}>box</option>
          <option value="packet" ${itemData && itemData.unit === 'packet' ? 'selected' : ''}>packet</option>
        </select>
      </div>
      <div class="form-group" style="max-width:110px;">
        <label class="form-label">Price ₹</label>
        <input type="number" class="form-control item-price" data-idx="${idx}" value="${itemData ? itemData.price : 0}" min="0" step="0.01" oninput="OwnerDash._onItemChange()" />
      </div>
      <div class="form-group" style="max-width:110px;">
        <label class="form-label">Total ₹</label>
        <input type="number" class="form-control item-total" data-idx="${idx}" readonly style="background:#F9FAFB;" value="${itemData ? itemData.total : 0}" />
      </div>
      <div class="form-group" style="max-width:38px;padding-top:22px;">
        <button type="button" class="btn btn-danger btn-sm" onclick="OwnerDash._removeItemRow(${idx})" title="Remove item">✕</button>
      </div>
    `;
    builder.appendChild(row);

    if (itemData && itemData.inventoryId) {
      const sel = row.querySelector('.item-product');
      sel.value = itemData.inventoryId;
    }
  }

  function _onItemProductChange(sel) {
    const opt = sel.options[sel.selectedIndex];
    const price = opt ? (opt.dataset.price || 0) : 0;
    const unit = opt ? (opt.dataset.unit || 'kg') : 'kg';
    const idx = sel.dataset.idx;
    const row = qs(`.item-row[data-item-idx="${idx}"]`);
    if (row) {
      row.querySelector('.item-price').value = price;
      const unitSel = row.querySelector('.item-unit');
      if (unitSel) unitSel.value = unit;
    }
    recalcSaleTotal();
  }

  function _onItemChange() {
    recalcSaleTotal();
  }

  function _removeItemRow(idx) {
    const row = qs(`.item-row[data-item-idx="${idx}"]`);
    if (row) row.remove();
    recalcSaleTotal();
  }

  function recalcSaleTotal() {
    const rows = qsa('.item-row');
    let subtotal = 0;
    rows.forEach(row => {
      const qty = parseFloat(row.querySelector('.item-qty').value) || 0;
      const price = parseFloat(row.querySelector('.item-price').value) || 0;
      const unit = row.querySelector('.item-unit').value;
      const invId = row.querySelector('.item-product').value;
      const inv = getInventoryItem(invId);

      let effectiveQty = qty;
      if (inv && typeof AppData.convertUnit === 'function') {
        effectiveQty = AppData.convertUnit(qty, unit === 'gram' ? 'g' : unit, inv.unit);
      }
      const total = Math.round(Math.round(price * 100) * effectiveQty) / 100;   // exact to the paisa
      row.querySelector('.item-total').value = total.toFixed(2);
      subtotal = Math.round((subtotal + total) * 100) / 100;
    });
    const disc = parseFloat($('saleDiscount').value) || 0;
    const grandTotal = Math.max(0, subtotal - disc);
    $('saleTotal').value = grandTotal.toFixed(2);
  }

  function collectSaleItems() {
    const rows = qsa('.item-row');
    const items = [];
    for (const row of rows) {
      const invId = row.querySelector('.item-product').value;
      if (!invId) continue;
      const inv = getInventoryItem(invId);
      const qty = parseFloat(row.querySelector('.item-qty').value) || 0;
      const price = parseFloat(row.querySelector('.item-price').value) || 0;
      const unit = row.querySelector('.item-unit').value;
      const total = parseFloat(row.querySelector('.item-total').value) || (qty * price);

      items.push({
        inventoryId: invId,
        name: inv ? inv.name : 'Item',
        qty,
        unit,
        price,
        total
      });
    }
    return items;
  }

  function saveSale() {
    const saleId = $('saleEditId').value;
    const custId = $('saleCustId').value;
    const dateVal = $('saleDate').value;

    if (!custId) { showToast('Please select a customer.', 'error'); return; }
    if (!dateVal) { showToast('Please select a date.', 'error'); return; }

    const items = collectSaleItems();
    if (items.length === 0) { showToast('Please add at least one product item.', 'error'); return; }

    const discount = parseFloat($('saleDiscount').value) || 0;
    const subtotal = items.reduce((s, i) => s + i.total, 0);
    const total = Math.max(0, subtotal - discount);
    const paid = parseFloat($('salePaid').value) || 0;
    const outstanding = Math.max(0, total - paid);
    const mode = $('saleMode').value;
    const note = $('saleNote').value.trim();

    // Check stock availability & warn clearly if insufficient
    const stockWarnings = [];
    items.forEach(item => {
      const inv = getInventoryItem(item.inventoryId);
      if (inv) {
        let available = inv.quantity;
        if (saleId) {
          const existing = (AppData.sales || []).find(s => s.id === saleId);
          const oldItem = existing && (existing.items || []).find(it => it.inventoryId === item.inventoryId);
          if (oldItem && existing.stockDeducted) {
            const convertedOld = AppData.convertUnit ? AppData.convertUnit(oldItem.qty, oldItem.unit, inv.unit) : oldItem.qty;
            available += convertedOld;
          }
        }
        const needed = AppData.convertUnit ? AppData.convertUnit(item.qty, item.unit, inv.unit) : item.qty;
        if (available < needed) {
          stockWarnings.push(`• ${inv.name}: Requested ${item.qty} ${item.unit} (${needed} ${inv.unit}), only ${available} ${inv.unit} in stock.`);
        }
      }
    });

    const warnEl = $('saleStockWarning');
    if (stockWarnings.length > 0) {
      warnEl.innerHTML = `<div class="alert alert-warn">⚠️ <strong>Insufficient Stock Warning:</strong><br>${stockWarnings.join('<br>')}<br><strong>Warning:</strong> Available inventory is lower than requested quantity.</div>`;
      const proceed = confirmDialog("⚠️ INSUFFICIENT STOCK WARNING:\n\n" + stockWarnings.join("\n") + "\n\nAvailable inventory is lower than requested. Do you want to proceed with this sale anyway?");
      if (!proceed) {
        showToast('Sale halted: Please adjust product quantity or restock.', 'warn', 4000);
        return;
      }
    } else {
      warnEl.innerHTML = '';
    }

    if (saleId) {
      // ── EDIT SALE: Reverse previous deduction first ──
      AppData.reverseStockDeduction(saleId);

      const existing = (AppData.sales || []).find(s => s.id === saleId);
      if (!existing) { showToast('Sale not found.', 'error'); return; }

      existing.customerId = custId;
      existing.date = dateVal;
      existing.items = items;
      existing.subtotal = subtotal;
      existing.discount = discount;
      existing.total = total;
      existing.paidAmount = paid;
      existing.outstanding = outstanding;
      existing.paymentMode = mode;
      existing.note = note;

      // Re-deduct stock for updated items with unit conversion
      items.forEach(item => {
        AppData.deductStock(item.inventoryId, item.qty, item, item.unit);
      });
      existing.stockDeducted = true;

      AppData.addAuditEntry('SALE_EDITED', `Sale ${saleId} edited. Customer: ${getCustomerName(custId)}, Total: ₹${total}, Stock adjusted.`);

    } else {
      // ── NEW SALE: Immediate stock deduction upon confirmation ──
      const newSale = {
        id: genId('s'),
        date: dateVal,
        customerId: custId,
        items,
        subtotal,
        discount,
        total,
        paidAmount: paid,
        paymentMode: mode,
        outstanding,
        stockDeducted: true,
        worker: currentUser ? currentUser.id : 'u1',
        note
      };

      items.forEach(item => {
        AppData.deductStock(item.inventoryId, item.qty, item, item.unit);
      });

      AppData.sales.push(newSale);

      // Record payment transaction if paid > 0
      if (paid > 0) {
        AppData.payments.push({
          id: genId('p'),
          date: dateVal,
          customerId: custId,
          saleId: newSale.id,
          amount: paid,
          mode,
          note: 'Sale upfront payment',
          collectedBy: currentUser ? currentUser.id : 'u1'
        });
      }

      AppData.addAuditEntry('SALE_CONFIRMED', `New sale confirmed for ${getCustomerName(custId)}: ₹${total} (${inr(paid)} paid, ${inr(outstanding)} due). Stock deducted.`);
    }

    // Update customer running outstanding
    const cust = (AppData.customers || []).find(c => c.id === custId);
    if (cust) {
      cust.outstanding = AppData.calculateOutstanding(custId);
    }

    AppData.saveData();

    closeSaleModal();
    renderCustomers();
    renderOverview();
    showToast(saleId ? 'Sale updated and inventory adjusted!' : 'Sale confirmed and inventory stock deducted!', 'success');
  }

  function closeSaleModal() {
    if (typeof VoiceAI !== 'undefined' && VoiceAI.stopOneShot) VoiceAI.stopOneShot();
    resetModalMicUI('saleModal');
    $('saleModal').classList.remove('open');
  }

  function editSale(id) {
    openSaleModal(id);
  }

  function deleteSale(id) {
    if (!confirmDialog('Are you sure you want to delete this sale? The deducted inventory stock will be reversed.')) return;
    const idx = (AppData.sales || []).findIndex(s => s.id === id);
    if (idx === -1) return;
    const sale = AppData.sales[idx];

    // Reverse stock deduction completely
    AppData.reverseStockDeduction(id);

    const custId = sale.customerId;
    AppData.sales.splice(idx, 1);

    // Update customer outstanding
    const cust = (AppData.customers || []).find(c => c.id === custId);
    if (cust) {
      cust.outstanding = AppData.calculateOutstanding(custId);
    }

    AppData.addAuditEntry('SALE_DELETED', `Sale ${id} deleted for ${getCustomerName(custId)}. Stock reversed.`);
    AppData.saveData();

    renderCustomers();
    renderOverview();
    showToast('Sale deleted and inventory stock restored.', 'warn');
  }

  function setupSaleModal() {
    $('addItemRowBtn').addEventListener('click', () => addItemRow(null));
    $('saleDiscount').addEventListener('input', recalcSaleTotal);
    $('saleSaveBtn').addEventListener('click', saveSale);
    $('saleCancelBtn').addEventListener('click', closeSaleModal);
    $('saleModal').addEventListener('click', e => { if (e.target === $('saleModal')) closeSaleModal(); });
  }

  // ══════════════════════════════════════════════════════════
  // SECTION 3: INVENTORY (Owner Controls)
  // ══════════════════════════════════════════════════════════
  let invFilter = '';

  function renderInventory(filter) {
    if (filter !== undefined) invFilter = filter;

    let items = [...(AppData.inventory || [])];
    if (invFilter) {
      const f = invFilter.toLowerCase().trim();
      items = items.filter(i => i.name.toLowerCase().includes(f) || (i.category || '').toLowerCase().includes(f));
    }
    items.sort((a, b) => a.name.localeCompare(b.name));

    const tbody = $('invTableBody');
    if (items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" style="text-align:center;color:#888;padding:24px;">No inventory items match your search.</td></tr>';
      return;
    }

    const curLang = (Auth.getLang ? Auth.getLang() : 'en') || 'en';

    tbody.innerHTML = items.map((item, i) => {
      const isLow = item.quantity <= item.minStock;
      const restock = AppData.getSuggestedRestock ? AppData.getSuggestedRestock(item) : { neededQty: 0, estCost: 0 };
      const vendorObj = (AppData.vendors || []).find(v => v.id === item.vendor || v.name === item.vendor);
      const vendorPhone = vendorObj ? vendorObj.phone : '';

      let vendorDisplay = getVendorName(item.vendor);
      if (vendorObj && vendorPhone) {
        const waMsg = encodeURIComponent(`Hello ${vendorObj.name}, need restocking of ${item.name} (${restock.neededQty > 0 ? restock.neededQty : 50} ${item.unit}) for Ravo store.`);
        vendorDisplay = `
          <div>
            <strong>${vendorObj.name}</strong><br>
            <small style="color:#6B7280;">📞 ${vendorPhone}</small>
            <a href="https://wa.me/91${vendorPhone}?text=${waMsg}" target="_blank"
               class="badge badge-green" style="text-decoration:none;font-size:0.7rem;margin-left:4px;" title="Chat with supplier">
               💬 WhatsApp
            </a>
          </div>`;
      }

      const restockDisplay = isLow
        ? `<span class="badge badge-red">⚠️ Low Stock (${item.quantity}/${item.minStock})</span><br><small style="color:#D97706;font-weight:700;">Suggest: +${restock.neededQty} ${item.unit} (Est. ${inr(restock.estCost)})</small>`
        : `<span class="badge badge-green">In Stock</span>`;

      let localizedTitle = item.name;
      if (curLang === 'hi' && item.nameHi) localizedTitle += ` <br><small style="color:#6B7280;font-weight:normal;">(${item.nameHi})</small>`;
      else if (curLang === 'gu' && item.nameGu) localizedTitle += ` <br><small style="color:#6B7280;font-weight:normal;">(${item.nameGu})</small>`;

      return `<tr class="${isLow ? 'low-stock' : ''}">
        <td><strong>${i + 1}</strong></td>
        <td><strong>${localizedTitle}</strong></td>
        <td><span class="badge badge-purple">${item.category || 'other'}</span></td>
        <td><strong style="color:${isLow ? '#DC2626' : '#1F2937'};font-size:0.95rem;">${item.quantity}</strong></td>
        <td>${item.unit}</td>
        <td>${inr(item.buyPrice)}</td>
        <td><strong>${inr(item.sellPrice)}</strong></td>
        <td>${vendorDisplay}</td>
        <td>${restockDisplay}</td>
        <td style="white-space:nowrap;">
          <button class="btn btn-secondary btn-sm" onclick="OwnerDash.editProduct('${item.id}')" title="Edit product">✏️ Edit</button>
          <button class="btn btn-success btn-sm" onclick="OwnerDash.openAddStock('${item.id}')" title="Add quantity">+📦 Stock</button>
          <button class="btn btn-danger btn-sm" onclick="OwnerDash.deleteProduct('${item.id}')" title="Delete product">🗑️</button>
        </td>
      </tr>`;
    }).join('');
  }

  function setupInventorySearch() {
    $('invSearch').addEventListener('input', e => renderInventory(e.target.value));
    $('addProductBtn').addEventListener('click', () => openProductModal(null));
  }

  // ── Product Modal (Add / Edit) ─────────────────────────────
  function openProductModal(id) {
    if (typeof VoiceAI !== 'undefined' && VoiceAI.stopOneShot) VoiceAI.stopOneShot();
    resetModalMicUI('productModal');
    $('productEditId').value = id || '';
    $('productModalTitle').textContent = id ? 'Edit Inventory Product' : 'Add New Inventory Product';

    const vendorSel = $('prodVendor');
    vendorSel.innerHTML = '<option value="">No vendor assigned</option>' +
      (AppData.vendors || []).map(v => `<option value="${v.id}">${v.name} (${v.phone || ''})</option>`).join('');

    if (id) {
      const item = getInventoryItem(id);
      if (item) {
        $('prodName').value = item.name || '';
        $('prodCategory').value = item.category || 'grain';
        $('prodQty').value = item.quantity != null ? item.quantity : 0;
        $('prodUnit').value = item.unit || 'kg';
        $('prodBuyPrice').value = item.buyPrice != null ? item.buyPrice : 0;
        $('prodSellPrice').value = item.sellPrice != null ? item.sellPrice : 0;
        $('prodMinStock').value = item.minStock != null ? item.minStock : 10;
        vendorSel.value = item.vendor || '';
      }
    } else {
      $('prodName').value = '';
      $('prodCategory').value = 'grain';
      $('prodQty').value = 0;
      $('prodUnit').value = 'kg';
      $('prodBuyPrice').value = 0;
      $('prodSellPrice').value = 0;
      $('prodMinStock').value = 10;
      vendorSel.value = '';
    }

    $('productModal').classList.add('open');
  }

  function saveProduct() {
    const name = $('prodName').value.trim();
    if (!name) { showToast('Product name is required.', 'error'); return; }

    const id = $('productEditId').value;
    const data = {
      name,
      category: $('prodCategory').value,
      quantity: parseFloat($('prodQty').value) || 0,
      unit: $('prodUnit').value,
      buyPrice: parseFloat($('prodBuyPrice').value) || 0,
      sellPrice: parseFloat($('prodSellPrice').value) || 0,
      minStock: parseFloat($('prodMinStock').value) || 0,
      vendor: $('prodVendor').value
    };

    if (id) {
      const item = getInventoryItem(id);
      if (item) Object.assign(item, data);
      AppData.addAuditEntry('PRODUCT_UPDATED', `Product ${name} updated. Price: ₹${data.sellPrice}, Buy: ₹${data.buyPrice}`);
      showToast('Product updated successfully!', 'success');
    } else {
      const newProd = {
        id: genId('i'),
        barcode: 'RAV' + Math.floor(100 + Math.random() * 900),
        expiryDays: 365,
        ...data
      };
      AppData.inventory.push(newProd);
      AppData.addAuditEntry('PRODUCT_ADDED', `New product ${name} (${data.quantity} ${data.unit}) added to store.`);
      showToast('New product added to inventory!', 'success');
    }

    AppData.saveData();

    closeProductModal();
    renderInventory();
    renderOverview();
  }

  function closeProductModal() {
    if (typeof VoiceAI !== 'undefined' && VoiceAI.stopOneShot) VoiceAI.stopOneShot();
    resetModalMicUI('productModal');
    $('productModal').classList.remove('open');
  }

  function editProduct(id) { openProductModal(id); }

  function deleteProduct(id) {
    if (!confirmDialog('Are you sure you want to delete this product from inventory?')) return;
    const idx = (AppData.inventory || []).findIndex(i => i.id === id);
    if (idx !== -1) {
      const name = AppData.inventory[idx].name;
      AppData.inventory.splice(idx, 1);
      AppData.addAuditEntry('PRODUCT_DELETED', `Product ${name} removed from inventory.`);
      AppData.saveData();
      renderInventory();
      renderOverview();
      showToast('Product removed from inventory.', 'warn');
    }
  }

  // ── Add Stock Modal ────────────────────────────────────────
  function openAddStock(id) {
    const item = getInventoryItem(id);
    if (!item) return;
    $('addStockItemId').value = id;
    $('addStockItemName').textContent = `${item.name} — Current stock: ${item.quantity} ${item.unit}`;
    $('addStockQty').value = '';
    $('addStockModal').classList.add('open');
  }

  function saveAddStock() {
    const id = $('addStockItemId').value;
    const qty = parseFloat($('addStockQty').value) || 0;
    if (qty <= 0) { showToast('Please enter a valid quantity greater than 0.', 'error'); return; }

    const item = getInventoryItem(id);
    if (!item) return;
    const prev = item.quantity;
    item.quantity = Math.round((item.quantity + qty) * 1000) / 1000;

    AppData.addAuditEntry('STOCK_ADDED', `Added ${qty} ${item.unit} to ${item.name}. Stock changed from ${prev} to ${item.quantity}`);
    AppData.saveData();

    closeAddStockModal();
    renderInventory();
    renderOverview();
    showToast(`Added ${qty} ${item.unit} to ${item.name}. New stock: ${item.quantity} ${item.unit}.`, 'success');
  }

  function closeAddStockModal() {
    $('addStockModal').classList.remove('open');
  }

  function setupProductModal() {
    $('productSaveBtn').addEventListener('click', saveProduct);
    $('productCancelBtn').addEventListener('click', closeProductModal);
    $('productModal').addEventListener('click', e => { if (e.target === $('productModal')) closeProductModal(); });

    $('addStockSaveBtn').addEventListener('click', saveAddStock);
    $('addStockCancelBtn').addEventListener('click', closeAddStockModal);
    $('addStockModal').addEventListener('click', e => { if (e.target === $('addStockModal')) closeAddStockModal(); });
  }

  // ══════════════════════════════════════════════════════════
  // SECTION 4: PAYMENTS & KHATA
  // ══════════════════════════════════════════════════════════
  function renderPayments(filter) {
    if (filter !== undefined) payFilter = (filter || '').trim();
    const f = payFilter.toLowerCase();
    const matchCustIds = f ? new Set((AppData.customers || []).filter(c => c.name.toLowerCase().includes(f)).map(c => c.id)) : null;

    const container = $('paymentsContent');

    const customerBalances = {};
    (AppData.sales || []).forEach(sale => {
      const out = (sale.outstanding != null) ? sale.outstanding : Math.max(0, (sale.total || 0) - (sale.paidAmount || 0));
      if (out > 0) {
        if (!customerBalances[sale.customerId]) {
          customerBalances[sale.customerId] = { sales: [], totalOutstanding: 0 };
        }
        customerBalances[sale.customerId].sales.push(sale);
        customerBalances[sale.customerId].totalOutstanding += out;
      }
    });

    const custIds = Object.keys(customerBalances);
    const shownCustIds = matchCustIds ? custIds.filter(id => matchCustIds.has(id)) : custIds;
    let noticeHtml = '';
    if (matchCustIds) {
      if (matchCustIds.size === 0) {
        noticeHtml = `<div class="alert alert-danger">❌ No customer named "<strong>${payFilter}</strong>" found.</div>`;
      } else {
        matchCustIds.forEach(id => {
          if (customerBalances[id]) return;
          const c = AppData.customers.find(x => x.id === id);
          const pays = (AppData.payments || []).filter(p => p.customerId === id);
          const paidTotal = pays.reduce((s, p) => s + (Number(p.amount) || 0), 0);
          noticeHtml += `<div class="alert alert-info">✅ <strong>${c.name}</strong> — Khata clear, no pending dues.` +
            (pays.length ? ` ${pays.length} payment(s) received, total ${inr(paidTotal)} — see table below.` : ' No payment records yet.') + `</div>`;
        });
      }
    }

    let html = noticeHtml;

    if (!matchCustIds) {
      if (custIds.length === 0) {
        html += '<div class="alert alert-info">✅ <strong>All Clear!</strong> No customers currently have outstanding balances.</div>';
      } else {
        const totalDue = Object.values(customerBalances).reduce((acc, c) => acc + c.totalOutstanding, 0);
        html += `<div class="alert alert-warn">
          ⚠️ <strong>${custIds.length} customer(s)</strong> have pending dues. Total outstanding across all customers: <strong>${inr(totalDue)}</strong>
        </div>`;
      }
    }

    shownCustIds.forEach(custId => {
      const cust = (AppData.customers || []).find(c => c.id === custId);
      const info = customerBalances[custId];
      const custName = cust ? cust.name : custId;
      const custPhone = cust && cust.phone ? `📞 ${cust.phone}` : '';
      const creditLimit = cust && cust.creditLimit ? `Credit limit: ${inr(cust.creditLimit)}` : '';

      html += `
        <div class="payment-customer-card">
          <div class="payment-customer-info">
            <div class="name">${custName}</div>
            <div class="phone">${custPhone} ${creditLimit ? ' &nbsp;•&nbsp; ' + creditLimit : ''}</div>
            <div style="font-size:0.82rem;color:#6B7280;margin-top:4px;">
              ${info.sales.length} unpaid / partially paid invoice(s)
            </div>
          </div>
          <div>
            <div class="payment-amount">${inr(info.totalOutstanding)} due</div>
          </div>
          <div>
            <button class="btn btn-primary btn-sm" onclick="OwnerDash.openPaymentForCustomer('${custId}')">💳 Record Payment</button>
          </div>
        </div>`;

      // Payment history for this specific customer
      const custPayments = (AppData.payments || [])
        .filter(p => p.customerId === custId)
        .sort((a, b) => new Date(b.date) - new Date(a.date));

      if (custPayments.length > 0) {
        html += `<div style="margin: -6px 0 16px 20px;">
          <div style="font-size:0.8rem;color:#6B7280;margin-bottom:6px;font-weight:700;">Customer Payment History</div>
          <div class="table-wrap" style="box-shadow:none;border:1px solid #E5E7EB;">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Amount ₹</th><th>Mode</th><th>Reference / Note</th><th>Actions</th></tr></thead>
              <tbody>
                ${custPayments.map(p => `<tr>
                  <td>${fmtDateTime(p.date)}</td>
                  <td><strong style="color:#059669;">${inr(p.amount)}</strong></td>
                  <td><span class="badge badge-purple">${p.mode}</span></td>
                  <td>${p.note || '—'}</td>
                  <td>
                    <button class="btn btn-secondary btn-sm" onclick="OwnerDash.openEditPayment('${p.id}')">✏️ Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="OwnerDash.deletePayment('${p.id}')">🗑️</button>
                  </td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
      }
    });

    // Master list of all payment transactions
    const filteredPayments = (AppData.payments || []).filter(p => !matchCustIds || matchCustIds.has(p.customerId));
    html += `<div class="section-title" style="font-size:1.05rem;margin-top:24px;">📜 All Recorded Payments &amp; Corrections</div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>#</th><th>Date</th><th>Customer</th><th>Sale ID</th><th>Amount ₹</th><th>Mode</th><th>Note</th><th>Actions</th></tr></thead>
          <tbody>
            ${filteredPayments.length === 0
              ? '<tr><td colspan="8" style="text-align:center;color:#888;padding:20px;">No payments recorded yet.</td></tr>'
              : [...filteredPayments].sort((a, b) => new Date(b.date) - new Date(a.date)).map((p, i) =>
                `<tr>
                  <td>${i + 1}</td>
                  <td>${fmtDateTime(p.date)}</td>
                  <td><strong>${getCustomerName(p.customerId)}</strong></td>
                  <td><span class="badge badge-gray">${p.saleId || '—'}</span></td>
                  <td><strong style="color:#059669;">${inr(p.amount)}</strong></td>
                  <td><span class="badge badge-purple">${p.mode}</span></td>
                  <td>${p.note || '—'}</td>
                  <td style="white-space:nowrap;">
                    <button class="btn btn-secondary btn-sm" onclick="OwnerDash.openEditPayment('${p.id}')" title="Edit payment">✏️ Edit</button>
                    <button class="btn btn-danger btn-sm" onclick="OwnerDash.deletePayment('${p.id}')" title="Delete payment">🗑️ Del</button>
                  </td>
                </tr>`).join('')
            }
          </tbody>
        </table>
      </div>`;

    container.innerHTML = html;
  }

  function openPaymentForCustomer(custId) {
    const sales = (AppData.sales || [])
      .filter(s => s.customerId === custId && (s.outstanding || 0) > 0)
      .sort((a, b) => (b.outstanding || 0) - (a.outstanding || 0));

    if (sales.length === 0) {
      showToast('No outstanding invoices found for this customer.', 'info');
      return;
    }

    const sale = sales[0];
    const cust = (AppData.customers || []).find(c => c.id === custId);

    $('paymentSaleId').value = sale.id;
    $('paymentCustomerName').textContent = cust ? cust.name : custId;
    $('paymentOutstanding').textContent = inr(sale.outstanding);
    $('paymentAmount').value = sale.outstanding;
    $('paymentMode').value = 'cash';
    $('paymentNote').value = '';
    $('paymentModal').classList.add('open');
  }

  function savePayment() {
    const saleId = $('paymentSaleId').value;
    const amount = parseFloat($('paymentAmount').value) || 0;
    const mode = $('paymentMode').value;
    const note = $('paymentNote').value.trim();

    if (amount <= 0) { showToast('Please enter an amount greater than 0.', 'error'); return; }

    const sale = (AppData.sales || []).find(s => s.id === saleId);
    if (!sale) { showToast('Sale record not found.', 'error'); return; }

    if (amount > sale.outstanding) {
      showToast(`Payment amount (${inr(amount)}) cannot exceed outstanding balance (${inr(sale.outstanding)}).`, 'error');
      return;
    }

    const recorded = AppData.recordPayment(saleId, amount, mode, currentUser ? currentUser.id : 'u1', note);
    if (!recorded) { showToast('Could not record payment.', 'error'); return; }

    closePaymentModal();
    renderPayments();
    renderOverview();
    showToast(`Payment of ${inr(amount)} recorded successfully!`, 'success');
  }

  function closePaymentModal() {
    $('paymentModal').classList.remove('open');
  }

  function setupPaymentModal() {
    $('paymentSaveBtn').addEventListener('click', savePayment);
    $('paymentCancelBtn').addEventListener('click', closePaymentModal);
    $('paymentModal').addEventListener('click', e => { if (e.target === $('paymentModal')) closePaymentModal(); });

    // Setup Edit Payment Modal
    $('editPaymentSaveBtn').addEventListener('click', saveEditPayment);
    $('editPaymentCancelBtn').addEventListener('click', closeEditPaymentModal);
    $('editPaymentModal').addEventListener('click', e => { if (e.target === $('editPaymentModal')) closeEditPaymentModal(); });
  }

  function setupPaymentSearch() {
    const input = $('paySearch');
    if (!input) return;
    input.addEventListener('input', e => renderPayments(e.target.value));
    attachMic('paySearchMic', (heard) => {
      const { query, customer } = cleanSearchSpeech(heard, false);
      input.value = query;
      renderPayments(query);
      let msg;
      const cust = customer || (AppData.customers || []).find(c => c.name.toLowerCase().includes(query.toLowerCase()));
      if (!query || !cust) msg = `Customer ${query || ''} not found.`;
      else {
        const due = AppData.calculateOutstanding(cust.id);
        msg = due > 0 ? `${cust.name} has ${inr(due)} pending.` : `${cust.name}'s khata is clear. No pending dues.`;
      }
      const fb = $('paySearchFeedback');
      if (fb) fb.innerHTML += `<div style="font-weight:600;color:#5426A8;">${msg}</div>`;
      if (VoiceAI.speakText) VoiceAI.speakText(msg.replace('₹', 'rupees '), VoiceAI.getSpeechLang ? VoiceAI.getSpeechLang() : 'en-IN');
    }, 'paySearchFeedback');
  }

  // ── Payment Editing & Deletion ────────────────────────────
  function openEditPayment(paymentId) {
    const p = (AppData.payments || []).find(x => x.id === paymentId);
    if (!p) { showToast('Payment record not found.', 'error'); return; }

    $('editPaymentId').value = p.id;
    $('editPaymentCustomerName').textContent = getCustomerName(p.customerId);
    $('editPaymentDate').value = p.date || today();
    $('editPaymentAmount').value = p.amount || 0;
    $('editPaymentMode').value = p.mode || 'cash';
    $('editPaymentNote').value = p.note || '';
    $('editPaymentModal').classList.add('open');
  }

  function saveEditPayment() {
    const paymentId = $('editPaymentId').value;
    const amount = parseFloat($('editPaymentAmount').value) || 0;
    if (amount <= 0) { showToast('Please enter an amount greater than 0.', 'error'); return; }

    const updated = AppData.editPayment(paymentId, {
      date: $('editPaymentDate').value,
      amount: amount,
      mode: $('editPaymentMode').value,
      note: $('editPaymentNote').value.trim()
    });

    if (!updated) { showToast('Failed to update payment.', 'error'); return; }

    closeEditPaymentModal();
    renderPayments();
    renderOverview();
    showToast(`Payment updated to ${inr(amount)} successfully!`, 'success');
  }

  function closeEditPaymentModal() {
    $('editPaymentModal').classList.remove('open');
  }

  function deletePayment(paymentId) {
    if (!confirmDialog('Are you sure you want to delete this payment record? The customer outstanding balance will be restored.')) return;
    const success = AppData.deletePayment(paymentId);
    if (success) {
      renderPayments();
      renderOverview();
      showToast('Payment record deleted and ledger updated.', 'warn');
    }
  }

  // ══════════════════════════════════════════════════════════
  // SECTION 5: CUSTOMER FEEDBACK
  // ══════════════════════════════════════════════════════════
  let fbFilter = '';
  let fbRatingVal = 5;

  function renderFeedback(filter) {
    if (filter !== undefined) fbFilter = filter;

    let feedbacks = [...(AppData.feedbacks || [])].sort((a, b) => new Date(b.date) - new Date(a.date));
    if (fbFilter) {
      const f = fbFilter.toLowerCase().trim();
      feedbacks = feedbacks.filter(fb => {
        const cname = getCustomerName(fb.customerId).toLowerCase();
        const p = (fb.product || '').toLowerCase();
        const t = (fb.text || '').toLowerCase();
        return cname.includes(f) || p.includes(f) || t.includes(f);
      });
    }

    const tbody = $('fbTableBody');
    if (feedbacks.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:#888;padding:24px;">No customer feedback records found.</td></tr>';
      return;
    }

    tbody.innerHTML = feedbacks.map((fb, i) => {
      const rating = fb.rating || 5;
      const stars = '★'.repeat(rating) + '☆'.repeat(5 - rating);
      return `<tr>
        <td><strong>${i + 1}</strong></td>
        <td>${fmtDateTime(fb.date)}</td>
        <td><strong>${getCustomerName(fb.customerId)}</strong></td>
        <td>${fb.product || '—'}</td>
        <td><span class="stars" title="${rating}/5 stars">${stars}</span></td>
        <td style="max-width:240px;">${fb.text || '—'}</td>
        <td>${fb.resolved ? '<span class="badge badge-green">✓ Resolved</span>' : '<span class="badge badge-orange">Pending</span>'}</td>
        <td style="white-space:nowrap;">
          <button class="btn btn-secondary btn-sm" onclick="OwnerDash.editFeedback('${fb.id}')">✏️ Edit</button>
          <button class="btn btn-danger btn-sm" onclick="OwnerDash.deleteFeedback('${fb.id}')">🗑️ Del</button>
        </td>
      </tr>`;
    }).join('');
  }

  function setupFeedbackSearch() {
    $('fbSearch').addEventListener('input', e => renderFeedback(e.target.value));
    $('addFeedbackBtn').addEventListener('click', () => openFeedbackModal(null));
  }

  function setupStarPicker() {
    const picker = $('starPicker');
    function renderStars(rating) {
      picker.innerHTML = [1, 2, 3, 4, 5].map(n =>
        `<span data-star="${n}" style="color:${n <= rating ? '#F59E0B' : '#D1D5DB'};cursor:pointer;" onclick="OwnerDash._setStar(${n})">${n <= rating ? '★' : '☆'}</span>`
      ).join('');
      $('fbRating').value = rating;
      fbRatingVal = rating;
    }
    renderStars(5);
    window._ravoRenderStars = renderStars;
  }

  function _setStar(n) {
    fbRatingVal = n;
    if (window._ravoRenderStars) window._ravoRenderStars(n);
  }

  function openFeedbackModal(id) {
    if (typeof VoiceAI !== 'undefined' && VoiceAI.stopOneShot) VoiceAI.stopOneShot();
    resetModalMicUI('feedbackModal');
    $('feedbackEditId').value = id || '';
    $('feedbackModalTitle').textContent = id ? 'Edit Customer Feedback' : 'Add Customer Feedback';
    $('fbDate').value = today();
    $('fbProduct').value = '';
    $('fbComment').value = '';
    $('fbResolved').checked = false;

    const custSel = $('fbCustId');
    custSel.innerHTML = '<option value="">Select customer…</option>' +
      (AppData.customers || []).map(c => `<option value="${c.id}">${c.name}</option>`).join('');

    if (id) {
      const fb = (AppData.feedbacks || []).find(f => f.id === id);
      if (fb) {
        custSel.value = fb.customerId || '';
        $('fbDate').value = fb.date || today();
        $('fbProduct').value = fb.product || '';
        $('fbComment').value = fb.text || '';
        $('fbResolved').checked = !!fb.resolved;
        _setStar(fb.rating || 5);
      }
    } else {
      _setStar(5);
    }

    $('feedbackModal').classList.add('open');
  }

  function saveFeedback() {
    const custId = $('fbCustId').value;
    if (!custId) { showToast('Please select a customer.', 'error'); return; }

    const id = $('feedbackEditId').value;
    const fbData = {
      customerId: custId,
      date: $('fbDate').value || today(),
      product: $('fbProduct').value.trim(),
      rating: fbRatingVal,
      text: $('fbComment').value.trim(),
      resolved: $('fbResolved').checked
    };

    if (id) {
      const fb = (AppData.feedbacks || []).find(f => f.id === id);
      if (fb) Object.assign(fb, fbData);
      AppData.addAuditEntry('FEEDBACK_EDITED', `Feedback updated for ${getCustomerName(custId)}.`);
      showToast('Feedback updated!', 'success');
    } else {
      AppData.feedbacks.push({ id: genId('f'), ...fbData });
      AppData.addAuditEntry('FEEDBACK_ADDED', `New feedback recorded for ${getCustomerName(custId)} (${fbRatingVal} stars).`);
      showToast('Customer feedback added!', 'success');
    }

    AppData.saveData();

    closeFeedbackModal();
    renderFeedback();
  }

  function closeFeedbackModal() {
    if (typeof VoiceAI !== 'undefined' && VoiceAI.stopOneShot) VoiceAI.stopOneShot();
    resetModalMicUI('feedbackModal');
    $('feedbackModal').classList.remove('open');
  }

  function editFeedback(id) { openFeedbackModal(id); }

  function deleteFeedback(id) {
    if (!confirmDialog('Delete this customer feedback?')) return;
    const idx = (AppData.feedbacks || []).findIndex(f => f.id === id);
    if (idx !== -1) {
      AppData.feedbacks.splice(idx, 1);
      AppData.addAuditEntry('FEEDBACK_DELETED', `Customer feedback removed.`);
      AppData.saveData();
      renderFeedback();
      showToast('Feedback deleted.', 'warn');
    }
  }

  function setupFeedbackModal() {
    $('feedbackSaveBtn').addEventListener('click', saveFeedback);
    $('feedbackCancelBtn').addEventListener('click', closeFeedbackModal);
    $('feedbackModal').addEventListener('click', e => { if (e.target === $('feedbackModal')) closeFeedbackModal(); });
  }

  // ── Modal Single Voice Speak Buttons ──────────────────────
  function resetModalMicUI(modalId) {
    const modal = $(modalId);
    if (!modal) return;
    const btn = modal.querySelector('.btn-speak-change');
    if (btn) {
      btn.dataset.active = 'false';
      btn.innerHTML = '<span>🎤 Speak a change</span>';
      btn.style.background = 'linear-gradient(135deg, #5426A8, #7B52D3)';
      btn.style.boxShadow = '0 2px 6px rgba(84,38,168,0.25)';
    }
    const feedback = modal.querySelector('[id$="SpeechFeedback"]');
    if (feedback) {
      feedback.style.display = 'none';
      feedback.innerHTML = '';
    }
  }

  function setupPanelSpeakButton(btnId, feedbackId, panelType) {
    const btn = $(btnId);
    const feedback = $(feedbackId);
    if (!btn) return;

    function resetBtn() {
      btn.dataset.active = 'false';
      btn.innerHTML = '<span>🎤 Speak a change</span>';
      btn.style.background = 'linear-gradient(135deg, #5426A8, #7B52D3)';
      btn.style.boxShadow = '0 2px 6px rgba(84,38,168,0.25)';
    }

    btn.addEventListener('click', (e) => {
      e.preventDefault();

      if (btn.dataset.active === 'true') {
        if (typeof VoiceAI !== 'undefined' && VoiceAI.stopOneShot) VoiceAI.stopOneShot();
        resetBtn();
        return;
      }

      if (typeof VoiceAI !== 'undefined' && VoiceAI.stopOneShot) VoiceAI.stopOneShot();

      if (typeof VoiceAI === 'undefined' || !VoiceAI.isSupported()) {
        if (feedback) {
          feedback.style.display = 'block';
          feedback.innerHTML = '<span style="color:#B45309;">Voice not supported in this browser.</span>';
        }
        return;
      }

      const activeSpeechLang = (typeof VoiceAI !== 'undefined' && VoiceAI.getSpeechLang)
        ? VoiceAI.getSpeechLang()
        : (localStorage.getItem('ravo_speech_lang') || 'en-IN');

      VoiceAI.listenOnce({
        lang: activeSpeechLang,
        onStart: () => {
          btn.dataset.active = 'true';
          btn.innerHTML = '<span>⏳ Listening…</span>';
          btn.style.background = '#7B52D3';
          btn.style.boxShadow = '0 0 10px #7B52D3';
          if (feedback) {
            feedback.style.display = 'block';
            feedback.innerHTML = '<span style="color:#5426A8;font-weight:600;">🎙️ Listening… Speak your changes</span>';
          }
        },
        onResult: (heard) => {
          resetBtn();
          const res = (typeof VoiceAI !== 'undefined' && VoiceAI.applySpokenChanges)
            ? VoiceAI.applySpokenChanges(panelType, heard)
            : { updated: [], skipped: [heard] };

          if (feedback) {
            feedback.style.display = 'block';
            let msgHtml = `<div style="color:#3A1878;font-weight:600;margin-bottom:2px;">Heard: "${heard}"</div>`;
            if (res.updated && res.updated.length > 0) {
              msgHtml += `<div style="color:#15803D;font-weight:700;">✓ Updated: ${res.updated.join(', ')}</div>`;
            }
            if (res.skipped && res.skipped.length > 0) {
              msgHtml += `<div style="color:#B45309;font-size:0.8rem;margin-top:2px;">Please clarify: ${res.skipped.join(' · ')}</div>`;
            }
            if ((!res.updated || res.updated.length === 0) && (!res.skipped || res.skipped.length === 0)) {
              msgHtml += `<div style="color:#B45309;font-weight:600;margin-top:2px;">Didn't catch that. Try: '500 diya, cash' or '2 kg atta'.</div>`;
            }
            feedback.innerHTML = msgHtml;
          }
        },
        onError: (event) => {
          resetBtn();
          if (feedback) {
            feedback.style.display = 'block';
            if (event.error === 'not-allowed' || event.error === 'network' || event.error === 'audio-capture') {
              feedback.innerHTML = `<span style="color:#B45309;">Mic ${event.error}.</span>`;
            } else if (event.error === 'no-speech') {
              feedback.innerHTML = '<span style="color:#B45309;">No speech detected. Tap mic to try again.</span>';
            } else {
              feedback.innerHTML = `<span style="color:#B45309;">Error: ${event.error || 'speech failed'}</span>`;
            }
          }
        },
        onEnd: () => {
          resetBtn();
        }
      }, activeSpeechLang);
    });
  }

  function setupModalMicButtons() {
    setupPanelSpeakButton('saleModalSpeakBtn', 'saleModalSpeechFeedback', 'saleModal');
    setupPanelSpeakButton('prodModalSpeakBtn', 'prodModalSpeechFeedback', 'productModal');
    setupPanelSpeakButton('fbModalSpeakBtn', 'fbModalSpeechFeedback', 'feedbackModal');
  }

  // ══════════════════════════════════════════════════════════
  // SECTION 6: DAILY BUSINESS REPORTS
  // ══════════════════════════════════════════════════════════
  function renderReportsView() {
    generateReport();
  }

  function generateReport() {
    const todayStr = today();
    const todaySales = (AppData.sales || []).filter(s => s.date === todayStr);

    const totalTransactions = todaySales.length;
    const totalRevenue = todaySales.reduce((sum, s) => sum + (s.total || 0), 0);
    const totalCollected = todaySales.reduce((sum, s) => sum + (s.paidAmount || 0), 0);
    const totalOutstanding = todaySales.reduce((sum, s) => sum + (s.outstanding || 0), 0);

    // Products sold aggregation (qty and category)
    const productSold = {};
    let estimatedProfit = 0;

    todaySales.forEach(sale => {
      (sale.items || []).forEach(item => {
        const inv = getInventoryItem(item.inventoryId);
        const cost = inv ? (inv.buyPrice || 0) : 0;
        const sell = item.price || (inv ? inv.sellPrice : 0) || 0;
        const qty = item.qty || 0;
        estimatedProfit += (sell - cost) * qty;

        const key = item.inventoryId || item.name;
        if (!productSold[key]) {
          productSold[key] = {
            name: item.name,
            qty: 0,
            unit: item.unit || (inv ? inv.unit : 'kg'),
            category: inv ? inv.category : 'General'
          };
        }
        productSold[key].qty += qty;
      });
    });

    const lowStock = (AppData.inventory || []).filter(i => i.quantity <= i.minStock);
    const dateFormatted = new Date().toLocaleDateString('en-IN', {
      weekday: 'long', day: '2-digit', month: 'long', year: 'numeric'
    });

    let html = `
      <div class="report-card">
        <h3>📅 Daily Business Summary — ${dateFormatted}</h3>
        <div class="report-item"><span>Total Number of Transactions</span><strong>${totalTransactions} bills</strong></div>
        <div class="report-item"><span>Total Sales Revenue</span><strong style="font-size:1.15rem;">${inr(totalRevenue)}</strong></div>
        <div class="report-item"><span>Amount Collected Today</span><strong style="color:#059669;font-size:1.15rem;">${inr(totalCollected)}</strong></div>
        <div class="report-item"><span>Outstanding Customer Dues</span><strong style="color:#DC2626;font-size:1.15rem;">${inr(totalOutstanding)}</strong></div>
        <div class="report-item"><span>Estimated Net Profit</span><strong style="color:${estimatedProfit >= 0 ? '#059669' : '#DC2626'};font-size:1.25rem;">${inr(estimatedProfit)}</strong></div>
        <div class="report-disclaimer">
          ⚠️ <strong>Financial Clarity Note:</strong> Revenue (${inr(totalRevenue)}) is total sales recorded. Collected (${inr(totalCollected)}) is money actually received today. Estimated Profit (${inr(estimatedProfit)}) is computed directly using recorded inventory purchase costs. Uncollected dues remain tracked in customer Khata.
        </div>
      </div>`;

    // Products Sold Table
    html += `<div class="report-card">
      <h3>🛒 Products Sold Today (Breakdown by Category &amp; Qty)</h3>`;
    const soldList = Object.values(productSold);
    if (soldList.length > 0) {
      html += `
        <div class="table-wrap" style="box-shadow:none;border:1px solid #E5E7EB;">
          <table class="data-table">
            <thead><tr><th>Product</th><th>Category</th><th>Qty Sold</th><th>Unit</th></tr></thead>
            <tbody>
              ${soldList.map(p => `<tr>
                <td><strong>${p.name}</strong></td>
                <td><span class="badge badge-purple">${p.category}</span></td>
                <td><strong>${p.qty}</strong></td>
                <td>${p.unit}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } else {
      html += '<p style="color:#888;font-size:0.9rem;">No products were sold today yet.</p>';
    }
    html += `</div>`;

    // Remaining Stock for All Products
    html += `<div class="report-card">
      <h3>📦 Remaining Stock for Every Product</h3>
      <div class="table-wrap" style="box-shadow:none;border:1px solid #E5E7EB;">
        <table class="data-table">
          <thead><tr><th>Product</th><th>Category</th><th>Available Stock</th><th>Unit</th><th>Purchase Cost ₹</th><th>Selling Price ₹</th><th>Status</th></tr></thead>
          <tbody>
            ${(AppData.inventory || []).map(i => {
              const isLow = i.quantity <= i.minStock;
              return `<tr class="${isLow ? 'low-stock' : ''}">
                <td><strong>${i.name}</strong></td>
                <td><span class="badge badge-purple">${i.category}</span></td>
                <td><strong style="color:${isLow ? '#DC2626' : '#1F2937'};">${i.quantity}</strong></td>
                <td>${i.unit}</td>
                <td>${inr(i.buyPrice)}</td>
                <td>${inr(i.sellPrice)}</td>
                <td>${isLow ? '<span class="badge badge-red">⚠️ Low Stock (' + i.quantity + '/' + i.minStock + ')</span>' : '<span class="badge badge-green">In Stock</span>'}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>`;

    // Low Stock Alerts & Suggested Restocking Needs
    if (lowStock.length > 0) {
      let totalRestockCost = 0;
      html += `<div class="report-card" style="border-top:4px solid #EF4444;">
        <h3>🚨 Low Stock Alerts &amp; Suggested Restocking Needs (${lowStock.length} items)</h3>
        <div class="table-wrap" style="box-shadow:none;border:1px solid #FCA5A5;margin-top:10px;">
          <table class="data-table">
            <thead><tr><th>Product</th><th>Current Stock</th><th>Minimum Alert Level</th><th>Suggested Restock Qty</th><th>Est. Cost ₹</th><th>Action</th></tr></thead>
            <tbody>
              ${lowStock.map(i => {
                const r = AppData.getSuggestedRestock ? AppData.getSuggestedRestock(i) : { neededQty: i.minStock * 2 - i.quantity, estCost: 0 };
                totalRestockCost += r.estCost;
                return `<tr>
                  <td><strong>${i.name}</strong></td>
                  <td><strong style="color:#DC2626;">${i.quantity} ${i.unit}</strong></td>
                  <td>${i.minStock} ${i.unit}</td>
                  <td><span class="badge badge-orange">+${r.neededQty} ${i.unit}</span></td>
                  <td><strong>${inr(r.estCost)}</strong></td>
                  <td><button class="btn btn-success btn-sm" onclick="OwnerDash.openAddStock('${i.id}')">+ Restock</button></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
        <div style="margin-top:14px;font-weight:700;color:#991B1B;display:flex;justify-content:space-between;font-size:1rem;">
          <span>Total Estimated Restock Investment Required:</span>
          <span>${inr(totalRestockCost)}</span>
        </div>
        <div class="report-disclaimer">Suggested restock quantity brings stock up to 2x safety buffer to prevent store stock-outs.</div>
      </div>`;
    }

    $('reportContent').innerHTML = html;
  }

  function shareReportWhatsApp() {
    const todayStr = today();
    const todaySales = (AppData.sales || []).filter(s => s.date === todayStr);
    const totalRevenue = todaySales.reduce((sum, s) => sum + (s.total || 0), 0);
    const totalCollected = todaySales.reduce((sum, s) => sum + (s.paidAmount || 0), 0);
    const totalOutstanding = todaySales.reduce((sum, s) => sum + (s.outstanding || 0), 0);
    const lowStock = (AppData.inventory || []).filter(i => i.quantity <= i.minStock);

    const text = `📊 *Ravo Daily Report (${fmtDateTime(todayStr)})*
🏪 *Maydeep Store*
• Transactions: ${todaySales.length}
• Total Sales: ₹${totalRevenue.toLocaleString('en-IN')}
• Collected: ₹${totalCollected.toLocaleString('en-IN')}
• Outstanding Dues: ₹${totalOutstanding.toLocaleString('en-IN')}
• Low Stock Alerts: ${lowStock.length} items
_Generated by Ravo Voice-First Business App_`;

    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  function setupReports() {
    $('generateReportBtn').addEventListener('click', generateReport);
  }

  // ══════════════════════════════════════════════════════════
  // SECTION 7: STAFF & WORKER INVITES
  // ══════════════════════════════════════════════════════════
  function renderTeam() {
    const code = AppData.inviteCode || 'RAVO2024';
    if ($('inviteCodeDisplay')) $('inviteCodeDisplay').textContent = code;

    const workers = (AppData.users || []).filter(u => u.role === 'worker');
    const tbody = $('workersTableBody');
    if (tbody) {
      tbody.innerHTML = workers.map((w, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${w.avatar || '👷'} ${w.name}</strong></td>
          <td><code>${w.username}</code></td>
          <td><span class="badge badge-purple">Worker Portal</span></td>
          <td><span class="badge badge-red">❌ Strictly Hidden (No Access)</span></td>
          <td><span class="badge badge-green">✓ Incoming Stock Entry Only</span></td>
          <td>${fmtDateTime(w.createdAt)}</td>
          <td><button class="btn btn-secondary btn-sm" onclick="OwnerDash.openWorkerModal('${w.id}')">✏️ Edit</button></td>
        </tr>
      `).join('');
    }

    const entriesTbody = $('workerStockTableBody');
    if (entriesTbody) {
      const workerEntries = (AppData.workerEntries || []).slice().reverse();
      if (workerEntries.length === 0) {
        entriesTbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#888;padding:20px;">No worker stock entries logged yet.</td></tr>';
      } else {
        entriesTbody.innerHTML = workerEntries.map(e => `
          <tr>
            <td>${e.time ? fmtDateTime(e.time) : (e.date || '—')}</td>
            <td><strong>${e.workerName || 'Worker'}</strong></td>
            <td><strong>${e.productName || 'Item'}</strong></td>
            <td><span class="badge badge-green">+${e.qty} ${e.unit}</span></td>
            <td>${e.vendor || '—'}</td>
            <td>${e.notes || '—'}</td>
          </tr>
        `).join('');
      }
    }
  }

  function copyInviteCode() {
    const code = AppData.inviteCode || 'RAVO2024';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => {
        showToast('Invite code copied to clipboard: ' + code, 'success');
      }).catch(() => {
        window.prompt('Worker Invitation Code:', code);
      });
    } else {
      window.prompt('Worker Invitation Code:', code);
    }
  }

  function shareInviteWhatsApp() {
    const code = AppData.inviteCode || 'RAVO2024';
    const url = window.location.origin + window.location.pathname.replace('owner-dashboard.html', 'index.html');
    const text = `Join Ravo business management! Use worker invitation code: *${code}* to record incoming stock at: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  }

  // ===== SNIPPET 2: worker speech parser (owner.js, Staff section) =====
  function parseWorkerSpeech(heard) {
    const t = (typeof VoiceAI !== 'undefined' && VoiceAI.normalizeTranscript) ? VoiceAI.normalizeTranscript(heard) : (heard || '');
    const out = {};
    const KEYS = '(?:naam|name|username|user\\s*name|user\\s*id|password|pass\\s*word|language|bhasha|bhasa)';
    const grab = (re) => { const m = t.match(re); return m ? m[1].trim() : ''; };
    const name = grab(new RegExp('\\b(?:naam|name)\\b\\s*(?:is|hai|=|:)?\\s*(.+?)(?=\\s*(?:,|\\b' + KEYS + '\\b|$))', 'i'));
    const user = grab(new RegExp('\\b(?:username|user\\s*name|user\\s*id)\\b\\s*(?:is|hai|=|:)?\\s*(.+?)(?=\\s*(?:,|\\b' + KEYS + '\\b|$))', 'i'));
    const pass = grab(new RegExp('\\b(?:password|pass\\s*word)\\b\\s*(?:is|hai|=|:)?\\s*(.+?)(?=\\s*(?:,|\\b' + KEYS + '\\b|$))', 'i'));
    if (name) out.name = name.replace(/\b\w/g, c => c.toUpperCase());
    if (user) out.username = user.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9_.]/g, '');
    if (pass) out.password = pass.replace(/\s+/g, '');
    if (/\b(?:hindi|हिंदी|हिन्दी)\b/i.test(t)) out.lang = 'hi';
    else if (/\b(?:gujarati|ગુજરાતી)\b/i.test(t)) out.lang = 'gu';
    else if (/\b(?:english|angrezi)\b/i.test(t)) out.lang = 'en';
    if (!name && !user && !pass && !out.lang) {
      const bare = t.replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
      if (bare && bare.split(' ').length <= 4) out.name = bare.replace(/\b\w/g, c => c.toUpperCase());
    }
    return out;
  }

  function openWorkerModal(userId) {
    if (typeof VoiceAI !== 'undefined' && VoiceAI.stopOneShot) VoiceAI.stopOneShot();
    const u = userId ? (AppData.users || []).find(x => x.id === userId && x.role === 'worker') : null;
    $('workerEditId').value = u ? u.id : '';
    $('workerModalTitle').textContent = u ? 'Edit Worker' : 'Add Worker';
    $('workerName').value = u ? u.name : '';
    $('workerUsername').value = u ? u.username : '';
    $('workerPassword').value = '';
    $('workerPasswordHint').textContent = u ? 'Leave blank to keep current password' : 'Min 6 characters';
    $('workerLang').value = (u && u.lang) || 'en';
    const fb = $('workerModalSpeechFeedback'); if (fb) { fb.style.display = 'none'; fb.innerHTML = ''; }
    $('workerModal').classList.add('open');
  }

  function closeWorkerModal() {
    if (typeof VoiceAI !== 'undefined' && VoiceAI.stopOneShot) VoiceAI.stopOneShot();
    $('workerModal').classList.remove('open');
  }

  function saveWorker() {
    const id = $('workerEditId').value;
    const name = $('workerName').value.trim();
    const username = $('workerUsername').value.trim().toLowerCase();
    const password = $('workerPassword').value.trim();
    const lang = $('workerLang').value;
    if (!name) { showToast('Worker name is required.', 'error'); return; }
    if (!/^[a-z0-9_.]{3,20}$/.test(username)) { showToast('Username: 3–20 letters/numbers, no spaces.', 'error'); return; }
    if ((AppData.users || []).some(u => u.username.toLowerCase() === username && u.id !== id)) { showToast('Username already taken.', 'error'); return; }
    if (!id && password.length < 6) { showToast('Password must be at least 6 characters.', 'error'); return; }
    if (id && password && password.length < 6) { showToast('New password must be at least 6 characters.', 'error'); return; }
    if (!['en', 'hi', 'gu'].includes(lang)) { showToast('Choose a language.', 'error'); return; }
    if (id) {
      const u = AppData.users.find(x => x.id === id && x.role === 'worker');
      if (!u) { showToast('Worker not found.', 'error'); return; }
      u.name = name; u.username = username; u.lang = lang;
      if (password) u.password = password;
      AppData.addAuditEntry('WORKER_EDITED', `Worker ${name} (${username}) updated.`);
    } else {
      AppData.users.push({ id: genId('u'), username, password, role: 'worker', name, avatar: '👷', lang,
        inviteCode: AppData.inviteCode || 'RAVO2024', createdAt: today() });
      AppData.addAuditEntry('WORKER_ADDED', `New worker ${name} (${username}) registered by owner.`);
    }
    AppData.saveData();
    closeWorkerModal();
    renderTeam();
    showToast(id ? `Worker ${name} updated.` : `Worker ${name} added. They can log in as "${username}".`, 'success');
  }

  function setupWorkerModal() {
    if (!$('workerModal')) return;
    $('workerCancelBtn').addEventListener('click', closeWorkerModal);
    $('workerSaveBtn').addEventListener('click', saveWorker);
    $('workerModal').addEventListener('click', e => { if (e.target === $('workerModal')) closeWorkerModal(); });
    attachMic('workerModalSpeakBtn', (heard) => {
      const w = parseWorkerSpeech(heard);
      const done = [];
      if (w.name) { $('workerName').value = w.name; done.push('Name ' + w.name); }
      if (w.username) { $('workerUsername').value = w.username; done.push('Username ' + w.username); }
      if (w.password) { $('workerPassword').value = w.password; done.push('Password (hidden)'); }
      if (w.lang) { $('workerLang').value = w.lang; done.push('Language ' + w.lang.toUpperCase()); }
      const fb = $('workerModalSpeechFeedback');
      if (fb) fb.innerHTML += done.length
        ? `<div style="color:#15803D;font-weight:700;">✓ Updated: ${done.join(', ')}</div>`
        : `<div style="color:#B45309;">Didn't catch that. Try: "naam Ravi Kumar, username ravi, language Hindi".</div>`;
    }, 'workerModalSpeechFeedback');
  }

  // ══════════════════════════════════════════════════════════
  // VOICE HISTORY (Text only, auto-deleted after 24 hours)
  // ══════════════════════════════════════════════════════════
  function cleanOldVoiceHistory() {
    if (!AppData.voiceHistory || !Array.isArray(AppData.voiceHistory)) {
      AppData.voiceHistory = [];
      return;
    }
    const cutoff = Date.now() - (VOICE_HISTORY_HOURS * 3600 * 1000);
    const initialLen = AppData.voiceHistory.length;
    AppData.voiceHistory = AppData.voiceHistory.filter(entry => {
      if (!entry || !entry.time) return false;
      const t = new Date(entry.time).getTime();
      return !isNaN(t) && t >= cutoff;
    });
    if (AppData.voiceHistory.length !== initialLen) {
      AppData.saveData();
    }
  }

  function isExtractedUsable(extracted, mode) {
    if (!extracted) return false;
    if (mode === 'sale') {
      return (extracted.total > 0 || extracted.paid > 0 || (extracted.product && extracted.product !== 'General Store Item') || (extracted.customer && extracted.customer !== 'Walk-in Customer'));
    }
    if (mode === 'stock') {
      return (extracted.qty > 0 || (extracted.product && extracted.product !== 'General'));
    }
    if (mode === 'payment') {
      return (extracted.paid > 0 || !!extracted.customer);
    }
    if (mode === 'feedback') {
      return (!!extracted.comment && extracted.comment.trim().length > 0);
    }
    return true;
  }

  function logVoiceHistory(mode, transcript, status, summary, lang) {
    if (!transcript || !transcript.trim()) return null;
    if (!AppData.voiceHistory || !Array.isArray(AppData.voiceHistory)) {
      AppData.voiceHistory = [];
    }
    cleanOldVoiceHistory();

    const entryLang = lang || (typeof VoiceAI !== 'undefined' && VoiceAI.getSpeechLang ? VoiceAI.getSpeechLang() : 'en-IN');
    const entry = {
      id: genId('vh'),
      time: new Date().toISOString(),
      mode: mode || 'sale',
      lang: entryLang,
      transcript: transcript.trim(),
      status: status || 'saved', // 'saved' | 'cancelled' | 'no-match'
      summary: summary || ''
    };

    AppData.voiceHistory.unshift(entry);
    AppData.saveData();
    return entry;
  }

  function clearVoiceHistory() {
    if (confirmDialog('Are you sure you want to clear your entire voice history? This cannot be undone.')) {
      AppData.voiceHistory = [];
      AppData.saveData();
      renderVoiceHistory();
      showToast('Voice history cleared.', 'info');
    }
  }

  function useVoiceHistoryAgain(id) {
    cleanOldVoiceHistory();
    const entry = (AppData.voiceHistory || []).find(e => e.id === id);
    if (!entry || !entry.transcript) {
      showToast('Voice history entry not found.', 'error');
      return;
    }

    if (entry.mode === 'copilot') {
      const copilotLink = qs('.sidebar-nav a[data-section="copilot"]');
      if (copilotLink) copilotLink.click();
      const input = $('copilotInput');
      if (input) input.value = entry.transcript;
      handleCopilotQuery(entry.transcript);
      return;
    }

    const mode = entry.mode || 'sale';
    const norm = (typeof VoiceAI !== 'undefined' && VoiceAI.normalizeTranscript)
      ? VoiceAI.normalizeTranscript(entry.transcript)
      : entry.transcript;
    const extracted = VoiceAI.extractEntities(norm, mode);
    extracted._transcript = entry.transcript;
    extracted._normalizedTranscript = norm;
    extracted._simulated = true;
    extracted._lang = entry.lang;

    VoiceAI.showConfirmation(extracted, mode, function (confirmedData) {
      handleVoiceConfirmed(mode, confirmedData);
    }, function () {
      logVoiceHistory(mode, entry.transcript, 'cancelled', 'Confirmation cancelled by user', entry.lang);
      showToast('Voice input cancelled.', 'info');
    });
  }

  function renderVoiceHistory() {
    cleanOldVoiceHistory();
    const tbody = $('voiceHistoryTableBody');
    if (!tbody) return;

    const list = AppData.voiceHistory || [];
    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center;color:#6B7280;padding:2rem;">
            <em>No voice history recorded in the last 24 hours. Speak into the mic to start!</em>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list.map(entry => {
      const modeLabels = {
        sale: '🛒 Sale',
        stock: '📥 Stock',
        payment: '💰 Payment',
        feedback: '⭐ Feedback',
        copilot: '🧠 Copilot'
      };
      const modeLabel = modeLabels[entry.mode] || entry.mode;

      let statusBadge = '<span class="badge badge-green">✓ Saved</span>';
      if (entry.status === 'cancelled') {
        statusBadge = '<span class="badge badge-orange">✕ Cancelled</span>';
      } else if (entry.status === 'no-match') {
        statusBadge = '<span class="badge badge-red">⚠️ No Match</span>';
      }

      const timeStr = entry.time ? new Date(entry.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—';
      const dateStr = entry.time ? new Date(entry.time).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '';

      return `
        <tr>
          <td>
            <div style="font-weight:600;color:#1F2937;">${timeStr}</div>
            <div style="font-size:0.72rem;color:#6B7280;">${dateStr}</div>
          </td>
          <td><span class="badge badge-purple">${modeLabel}</span></td>
          <td style="max-width:240px;word-break:break-word;">
            <div style="font-weight:600;color:#351573;">"${entry.transcript || '—'}"</div>
            <div style="font-size:0.72rem;color:#7B52D3;margin-top:2px;">Lang: ${entry.lang || 'en-IN'}</div>
          </td>
          <td>${statusBadge}</td>
          <td style="max-width:220px;word-break:break-word;font-size:0.86rem;color:#374151;">
            ${entry.summary || '—'}
          </td>
          <td>
            <button class="btn btn-secondary btn-sm" onclick="OwnerDash.useVoiceHistoryAgain('${entry.id}')" title="Re-run entity extraction on this transcript" style="font-size:0.78rem;padding:5px 10px;">
              🔄 Use again
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ══════════════════════════════════════════════════════════
  // VOICE AI INTEGRATION (Mic FAB & Confirmation Card)
  // ══════════════════════════════════════════════════════════
  function setupVoice() {
    const micFab = $('micFab');
    const voiceModal = $('voiceModal');
    const voiceStartBtn = $('voiceStartBtn');
    const voiceTranscript = $('voiceTranscript');
    const voiceStatus = $('voiceStatus');
    const voiceCancelBtn = $('voiceCancelBtn');
    const voiceMode = $('voiceMode');

    const voiceSpeechLang = $('voiceSpeechLang');
    if (voiceSpeechLang) {
      const savedLang = (typeof VoiceAI !== 'undefined' && VoiceAI.getSpeechLang)
        ? VoiceAI.getSpeechLang()
        : (localStorage.getItem('ravo_speech_lang') || 'en-IN');
      voiceSpeechLang.value = savedLang;
      voiceSpeechLang.addEventListener('change', () => {
        if (typeof VoiceAI !== 'undefined' && VoiceAI.setSpeechLang) {
          VoiceAI.setSpeechLang(voiceSpeechLang.value);
        } else {
          try { localStorage.setItem('ravo_speech_lang', voiceSpeechLang.value); } catch (_) {}
        }
      });
    }

    micFab.addEventListener('click', () => {
      voiceModal.classList.add('open');
      if (voiceSpeechLang) {
        voiceSpeechLang.value = (typeof VoiceAI !== 'undefined' && VoiceAI.getSpeechLang)
          ? VoiceAI.getSpeechLang()
          : (localStorage.getItem('ravo_speech_lang') || 'en-IN');
      }
      voiceStatus.textContent = 'Ready. Click mic or choose a preset speech sample.';
      renderVoicePresets(voiceMode.value);
    });

    voiceMode.addEventListener('change', () => {
      renderVoicePresets(voiceMode.value);
    });

    voiceCancelBtn.addEventListener('click', closeVoiceModal);
    voiceModal.addEventListener('click', e => { if (e.target === voiceModal) closeVoiceModal(); });

    function closeVoiceModal() {
      if (typeof VoiceAI !== 'undefined') VoiceAI.stop();
      voiceModal.classList.remove('open');
      micFab.classList.remove('listening');
      voiceStartBtn.classList.remove('listening');
    }

    voiceStartBtn.addEventListener('click', () => {
      if (typeof VoiceAI === 'undefined') {
        showToast('Voice AI module is not loaded.', 'error');
        return;
      }

      if (VoiceAI.isListening) {
        VoiceAI.stop();
        micFab.classList.remove('listening');
        voiceStartBtn.classList.remove('listening');
        voiceStatus.textContent = 'Voice recognition stopped.';
        return;
      }

      const mode = $('voiceMode').value;
      voiceTranscript.textContent = 'Listening… Speak naturally.';
      voiceStatus.textContent = '🎙️ Listening to your microphone…';
      micFab.classList.add('listening');
      voiceStartBtn.classList.add('listening');

      const chosenSpeechLang = voiceSpeechLang ? voiceSpeechLang.value : ((typeof VoiceAI !== 'undefined' && VoiceAI.getSpeechLang) ? VoiceAI.getSpeechLang() : 'en-IN');

      VoiceAI.start(mode, function (extracted, transcript, isFinal) {
        if (!isFinal) {
          if (transcript) voiceTranscript.textContent = `"${transcript}"`;
          return;
        }

        micFab.classList.remove('listening');
        voiceStartBtn.classList.remove('listening');
        voiceStatus.textContent = 'Processing completed.';

        if (transcript) {
          voiceTranscript.textContent = `"${transcript}"`;
        }

        if (extracted && !extracted._error) {
          closeVoiceModal();

          const usable = isExtractedUsable(extracted, mode);
          if (!usable) {
            logVoiceHistory(mode, transcript, 'no-match', 'Could not extract usable business details from speech', chosenSpeechLang);
          }

          VoiceAI.showConfirmation(extracted, mode, function (confirmedData) {
            handleVoiceConfirmed(mode, confirmedData);
          }, function () {
            logVoiceHistory(mode, transcript, 'cancelled', 'Confirmation cancelled by user', chosenSpeechLang);
            showToast('Voice input cancelled.', 'info');
          });
        } else if (extracted && extracted._error) {
          logVoiceHistory(mode, transcript, 'no-match', extracted._error, chosenSpeechLang);
          voiceStatus.textContent = '❌ ' + extracted._error;
          showToast(extracted._error, 'error');
        } else if (transcript) {
          logVoiceHistory(mode, transcript, 'no-match', 'No business details recognized', chosenSpeechLang);
        }
      }, chosenSpeechLang);
    });
  }

  function renderVoicePresets(mode) {
    const container = $('voiceModalPresets');
    if (!container || typeof VoiceAI === 'undefined') return;
    const presets = VoiceAI.PRESET_VOICE_SAMPLES[mode] || VoiceAI.PRESET_VOICE_SAMPLES.sale;

    container.innerHTML = presets.map((p, idx) => `
      <div style="background:#F5F3FF;border:1px solid #D4CAF5;border-radius:8px;padding:8px 10px;cursor:pointer;transition:background 0.15s;"
           onclick="OwnerDash.triggerVoicePreset('${mode}', ${idx})">
        <div style="font-size:0.83rem;font-weight:700;color:#5426A8;">🗣️ "${p.text}"</div>
        <div style="font-size:0.72rem;color:#6B7280;">${p.hint} · <span style="color:#7B52D3;">${p.lang}</span></div>
      </div>
    `).join('');
  }

  function triggerVoicePreset(mode, idx) {
    const presets = VoiceAI.PRESET_VOICE_SAMPLES[mode] || VoiceAI.PRESET_VOICE_SAMPLES.sale;
    const p = presets[idx];
    if (!p) return;

    $('voiceTranscript').textContent = `"${p.text}"`;
    $('voiceStatus').textContent = 'Processing speech preset…';

    setTimeout(() => {
      $('voiceModal').classList.remove('open');
      const normText = (typeof VoiceAI !== 'undefined' && VoiceAI.normalizeTranscript) ? VoiceAI.normalizeTranscript(p.text) : p.text;
      const extracted = VoiceAI.extractEntities(normText, mode);
      extracted._transcript = p.text;
      extracted._normalizedTranscript = normText;
      extracted._simulated = true;

      VoiceAI.showConfirmation(extracted, mode, function (confirmedData) {
        handleVoiceConfirmed(mode, confirmedData);
      }, function () {
        logVoiceHistory(mode, p.text, 'cancelled', 'Confirmation cancelled by user');
        showToast('Voice input cancelled.', 'info');
      });
    }, 300);
  }

  function handleVoiceConfirmed(mode, confirmed) {
    if (mode === 'sale') {
      const custName = (confirmed.customer || 'Walk-in Customer').trim();
      let cust = (AppData.customers || []).find(c => c.name.toLowerCase() === custName.toLowerCase());
      if (!cust) {
        cust = {
          id: genId('c'),
          name: custName,
          phone: '',
          address: '',
          type: 'retail',
          creditLimit: 3000,
          outstanding: 0,
          totalPurchases: 0,
          joinedAt: today()
        };
        AppData.customers.push(cust);
      }

      const inv = (AppData.inventory || []).find(i => i.id === confirmed.productId) ||
                  (AppData.inventory || []).find(i => i.name.toLowerCase() === (confirmed.product || '').toLowerCase());

      const qty = parseFloat(confirmed.qty) || 1;
      const unit = confirmed.unit || (inv ? inv.unit : 'kg');
      const autoCalc = (inv && VoiceAI.calcLineTotal) ? VoiceAI.calcLineTotal(inv, qty, unit) : { ok: false, total: 0 };
      const total = parseFloat(confirmed.total) || (autoCalc.ok ? autoCalc.total : 0);
      const paid = parseFloat(confirmed.paid) || 0;
      const outstanding = Math.max(0, total - paid);
      const price = inv ? inv.sellPrice : (qty > 0 ? (total / qty) : total);

      // Check stock availability
      if (inv) {
        const check = AppData.checkStockAvailability(inv.id, qty, unit);
        if (!check.ok) {
          const proceed = confirmDialog(`⚠️ INSUFFICIENT STOCK WARNING:\n\nRequested: ${qty} ${unit}\nAvailable in stock: ${check.current} ${inv.unit}\n\nDo you want to proceed with this voice sale anyway?`);
          if (!proceed) {
            showToast('Voice sale cancelled due to insufficient stock.', 'warn');
            return;
          }
        }
      }

      const saleItem = {
        inventoryId: inv ? inv.id : '',
        name: inv ? inv.name : (confirmed.product || 'Item'),
        qty,
        unit,
        price,
        total
      };

      const sale = {
        id: genId('s'),
        date: today(),
        customerId: cust.id,
        items: [saleItem],
        subtotal: total,
        discount: 0,
        total,
        paidAmount: paid,
        paymentMode: (paid === 0) ? 'credit' : confirmed.paymentMode,
        outstanding,
        stockDeducted: true,
        worker: currentUser ? currentUser.id : 'u1',
        note: confirmed._transcript ? `Voice AI: "${confirmed._transcript}"` : 'Voice Sale'
      };

      // Deduct stock with unit conversion
      const prodToDeduct = inv ? inv.id : (confirmed.productId || saleItem.inventoryId);
      if (prodToDeduct) {
        AppData.deductStock(prodToDeduct, qty, saleItem, unit);
      }

      AppData.sales.push(sale);

      if (paid > 0) {
        AppData.payments.push({
          id: genId('p'),
          date: today(),
          customerId: cust.id,
          saleId: sale.id,
          amount: paid,
          mode: sale.paymentMode,
          note: 'Voice sale upfront payment',
          collectedBy: currentUser ? currentUser.id : 'u1'
        });
      }

      cust.outstanding = AppData.calculateOutstanding(cust.id);
      AppData.addAuditEntry('VOICE_SALE', `Voice Sale recorded: ${cust.name}, ${qty} ${unit} of ${saleItem.name}. Total: ${inr(total)}, Paid: ${inr(paid)}`);

      const saleSummary = `Sale: ${cust.name}, ${qty} ${unit} ${saleItem.name}, ${inr(total)}${paid > 0 ? ' (Paid ' + inr(paid) + ')' : ''}`;
      logVoiceHistory('sale', confirmed._transcript || '', 'saved', saleSummary, confirmed._lang);

      AppData.saveData();

      // Readout confirmation aloud via TTS
      if (typeof VoiceAI !== 'undefined' && VoiceAI.speakText) {
        VoiceAI.speakText(`Sale confirmed for ${cust.name}: ${inr(total)}, ${inr(paid)} received.`);
      }

      renderOverview();
      renderCustomers();
      showToast(`Voice Sale confirmed for ${cust.name}! Inventory stock deducted.`, 'success');

    } else if (mode === 'stock') {
      const inv = (AppData.inventory || []).find(i => i.id === confirmed.productId) ||
                  (AppData.inventory || []).find(i => i.name.toLowerCase() === (confirmed.product || '').toLowerCase());
      const qty = parseFloat(confirmed.qty) || 0;
      const unit = confirmed.unit || (inv ? inv.unit : 'kg');

      if (inv && qty > 0) {
        const baseQty = AppData.convertUnit ? AppData.convertUnit(qty, unit, inv.unit) : qty;
        inv.quantity = Math.round((inv.quantity + baseQty) * 1000) / 1000;
        AppData.addAuditEntry('STOCK_IN_VOICE', `Voice Stock: Added ${qty} ${unit} to ${inv.name} from ${confirmed.vendor || 'Supplier'}`);

        const stockSummary = `Stock In: ${qty} ${unit} of ${inv.name} from ${confirmed.vendor || 'Supplier'}`;
        logVoiceHistory('stock', confirmed._transcript || '', 'saved', stockSummary, confirmed._lang);

        AppData.saveData();
        renderInventory();
        renderOverview();
        showToast(`Added ${qty} ${unit} stock to ${inv.name} via Voice AI.`, 'success');
      } else {
        showToast('Could not match product or quantity from voice input.', 'error');
      }

    } else if (mode === 'payment') {
      const name = (confirmed.customer || '').toLowerCase().trim();
      const cust = name ? ((AppData.customers || []).find(c => c.name.toLowerCase() === name) || (AppData.customers || []).find(c => c.name.toLowerCase().includes(name))) : null;
      const amount = parseFloat(confirmed.paid) || 0;
      const t = confirmed._transcript || '';
      if (!cust) { showToast(`Customer "${confirmed.customer || ''}" not found in database.`, 'error'); logVoiceHistory('payment', t, 'no-match', 'Customer not found', confirmed._lang); return; }
      if (amount <= 0) { showToast('Payment amount must be greater than 0.', 'error'); return; }
      if (!confirmed.mode) { showToast('Please select the payment method.', 'error'); return; }
      const res = AppData.recordCustomerPayment(cust.id, amount, confirmed.mode, currentUser ? currentUser.id : 'u1', t ? `Voice: "${t}"` : 'Voice payment');
      if (!res.ok) { showToast(res.error, 'error'); logVoiceHistory('payment', t, 'no-match', res.error, confirmed._lang); return; }
      AppData.addAuditEntry('VOICE_PAYMENT', `Voice payment ${inr(amount)} (${confirmed.mode}) from ${cust.name}. Remaining due ${inr(res.remainingDue)}`);
      logVoiceHistory('payment', t, 'saved', `Payment: ${cust.name}, ${inr(amount)} ${confirmed.mode.toUpperCase()} · Due left ${inr(res.remainingDue)}`, confirmed._lang);
      renderPayments(); renderOverview(); renderCustomers();
      if (VoiceAI.speakText) VoiceAI.speakText(`${cust.name} se ${amount} rupaye mile. Baaki ${res.remainingDue} rupaye.`, 'hi-IN');
      showToast(`✅ ${inr(amount)} (${confirmed.mode.toUpperCase()}) received from ${cust.name}. Due left: ${inr(res.remainingDue)}`, 'success');

    } else if (mode === 'feedback') {
      const custName = (confirmed.customer || '').toLowerCase().trim();
      const cust = (AppData.customers || []).find(c => c.name.toLowerCase().includes(custName)) || AppData.customers[0];

      if (cust) {
        AppData.feedbacks.push({
          id: genId('f'),
          customerId: cust.id,
          date: today(),
          product: confirmed.product || 'General',
          rating: confirmed.rating || 5,
          text: confirmed.comment || (confirmed._transcript ? `Voice: "${confirmed._transcript}"` : ''),
          resolved: false
        });
        AppData.addAuditEntry('FEEDBACK_VOICE', `Voice feedback recorded from ${cust.name}.`);

        const fbSummary = `Feedback: ${cust.name}, ${confirmed.rating || 5} Stars, "${confirmed.comment || ''}"`;
        logVoiceHistory('feedback', confirmed._transcript || '', 'saved', fbSummary, confirmed._lang);

        AppData.saveData();
        renderFeedback();
        showToast('Customer feedback recorded via voice!', 'success');
      }
    }
  }

  // ══════════════════════════════════════════════════════════
  // SECTION: ASK RAVO — BUSINESS COPILOT & SMART RESTOCK
  // ══════════════════════════════════════════════════════════
  let _copilotMuted = (typeof localStorage !== 'undefined' && localStorage.getItem('ravo_copilot_muted') === 'true');
  let _copilotLastSummary = '';

  function updateCopilotDemoUI() {
    const hasDemo = (AppData.sales || []).some(s => s.demo);
    const badge = $('copilotDemoBadge');
    const loadBtn = $('copilotLoadDemoBtn');
    const removeBtn = $('copilotRemoveDemoBtn');

    if (badge) badge.style.display = hasDemo ? 'inline-block' : 'none';
    if (loadBtn) loadBtn.style.display = hasDemo ? 'none' : 'inline-block';
    if (removeBtn) removeBtn.style.display = hasDemo ? 'inline-block' : 'none';
  }

  function getRestockInsights() {
    const now = new Date();
    const cutoffTime = now.getTime() - (14 * 24 * 60 * 60 * 1000);
    const cutoffStr = new Date(cutoffTime).toISOString().slice(0, 10);

    const salesLast14 = (AppData.sales || []).filter(s => {
      if (!s.date) return false;
      return s.date >= cutoffStr;
    });

    return (AppData.inventory || []).map(inv => {
      let totalSoldBase = 0;
      let salesCount = 0;

      salesLast14.forEach(sale => {
        (sale.items || []).forEach(it => {
          const itInvId = it.inventoryId || it.id;
          const itName = (it.name || '').toLowerCase().trim();
          const matches = (itInvId && itInvId === inv.id) || (itName && itName === inv.name.toLowerCase().trim());
          if (matches) {
            salesCount++;
            const qty = Number(it.qty) || 0;
            const itUnit = it.unit || inv.unit;
            const baseQty = (typeof AppData.convertUnit === 'function')
              ? AppData.convertUnit(qty, itUnit, inv.unit)
              : qty;
            totalSoldBase += baseQty;
          }
        });
      });

      const hasHistory = salesCount > 0 && totalSoldBase > 0;
      const averageDaily = hasHistory ? (Math.round((totalSoldBase / 14) * 100) / 100) : 0;
      const currentStock = Number(inv.quantity) || 0;
      let daysLeft = null;
      let suggestedQty = 0;
      let urgent = false;

      if (hasHistory && averageDaily > 0) {
        daysLeft = Math.round((currentStock / averageDaily) * 10) / 10;
        suggestedQty = Math.max(0, Math.ceil(averageDaily * 14 - currentStock));
        urgent = daysLeft < 7;
      } else if (currentStock <= (Number(inv.minStock) || 5)) {
        suggestedQty = Math.max(0, (Number(inv.minStock) || 10) * 2 - currentStock);
        urgent = currentStock <= 0 || currentStock <= (Number(inv.minStock) || 5);
      }

      const vendor = (AppData.vendors || []).find(v =>
        v.id === inv.vendor || v.id === inv.vendorId || v.name === inv.vendor || v.name === inv.vendorId || v.name === inv.supplier) || null;
      const vendorName = vendor ? vendor.name : 'Vendor not set';
      let vendorPhone = (vendor && vendor.phone) ? vendor.phone.replace(/[^0-9]/g, '') : '';
      if (vendorPhone.length === 10) vendorPhone = '91' + vendorPhone;   // wa.me needs country code
      const estimatedCost = Math.round(suggestedQty * (Number(inv.buyPrice) || 0));

      const msg = `Hi ${vendorName}, restock order for ${inv.name}: ${suggestedQty} ${inv.unit}. Current stock is ${currentStock} ${inv.unit}. Please confirm dispatch date.`;
      const waUrl = vendorPhone ? `https://wa.me/${vendorPhone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;

      return {
        id: inv.id,
        name: inv.name,
        currentStock,
        unit: inv.unit,
        minStock: inv.minStock || 5,
        buyPrice: inv.buyPrice || 0,
        sellPrice: inv.sellPrice || 0,
        totalSoldBase: Math.round(totalSoldBase * 100) / 100,
        salesCount,
        hasHistory,
        averageDaily,
        daysLeft,
        suggestedQty,
        urgent,
        vendorName,
        vendorPhone,
        estimatedCost,
        waUrl
      };
    });
  }

  function loadDemoSales() {
    if ((AppData.sales || []).some(s => s.demo)) {
      showToast('Demo sales are already loaded.', 'info');
      return;
    }

    const demoProducts = [
      { id: 'i1', name: 'Wheat Flour (Atta)', unit: 'kg', price: 38, cost: 30 },
      { id: 'i2', name: 'Basmati Rice', unit: 'kg', price: 100, cost: 78 },
      { id: 'i3', name: 'Sugar', unit: 'kg', price: 48, cost: 40 },
      { id: 'i4', name: 'Toor Dal (Arhar)', unit: 'kg', price: 140, cost: 115 },
      { id: 'i6', name: 'Groundnut Oil', unit: 'litre', price: 190, cost: 160 }
    ];

    const demoCusts = (AppData.customers && AppData.customers.length >= 2)
      ? AppData.customers.slice(0, 4)
      : [{ id: 'c1', name: 'Ramesh Sharma' }, { id: 'c2', name: 'Priya Patel' }];

    const now = Date.now();
    const createdSales = [];

    // Create 2 sales per day for each of the last 14 days (days 13 down to 0)
    for (let day = 13; day >= 0; day--) {
      const saleDate = new Date(now - day * 86400000).toISOString().slice(0, 10);

      // Sale 1 of the day
      const prod1 = demoProducts[day % demoProducts.length];
      const qty1 = 5 + (day % 4) * 2;
      const total1 = qty1 * prod1.price;
      const paid1 = (day % 3 === 0) ? Math.floor(total1 * 0.7) : total1;
      const cust1 = demoCusts[day % demoCusts.length];

      const s1 = {
        id: genId('demo_sale'),
        date: saleDate,
        customerId: cust1.id,
        items: [
          { inventoryId: prod1.id, name: prod1.name, qty: qty1, unit: prod1.unit, price: prod1.price, total: total1 }
        ],
        subtotal: total1,
        discount: 0,
        total: total1,
        paidAmount: paid1,
        paymentMode: (day % 2 === 0) ? 'upi' : 'cash',
        outstanding: Math.max(0, total1 - paid1),
        stockDeducted: true,
        demo: true,
        worker: 'u2',
        note: 'Simulated 14-day demo sale'
      };

      // Sale 2 of the day
      const prod2 = demoProducts[(day + 2) % demoProducts.length];
      const qty2 = 3 + (day % 3);
      const total2 = qty2 * prod2.price;
      const paid2 = total2;
      const cust2 = demoCusts[(day + 1) % demoCusts.length];

      const s2 = {
        id: genId('demo_sale'),
        date: saleDate,
        customerId: cust2.id,
        items: [
          { inventoryId: prod2.id, name: prod2.name, qty: qty2, unit: prod2.unit, price: prod2.price, total: total2 }
        ],
        subtotal: total2,
        discount: 0,
        total: total2,
        paidAmount: paid2,
        paymentMode: 'cash',
        outstanding: 0,
        stockDeducted: true,
        demo: true,
        worker: 'u1',
        note: 'Simulated 14-day demo sale'
      };

      createdSales.push(s1, s2);

      // Deduct stock from inventory
      [ { prod: prod1, qty: qty1 }, { prod: prod2, qty: qty2 } ].forEach(({ prod, qty }) => {
        const inv = (AppData.inventory || []).find(i => i.id === prod.id || i.name.toLowerCase() === prod.name.toLowerCase());
        if (inv) {
          const baseQty = (typeof AppData.convertUnit === 'function')
            ? AppData.convertUnit(qty, prod.unit, inv.unit)
            : qty;
          inv.quantity = Math.max(0, Math.round((inv.quantity - baseQty) * 100) / 100);
        }
      });
    }

    AppData.sales = (AppData.sales || []).concat(createdSales);
    AppData.addAuditEntry('DEMO_SALES_LOADED', `Loaded ${createdSales.length} realistic demo sales across the last 14 days.`);
    AppData.saveData();

    showToast(`Loaded ${createdSales.length} demo sales for the last 14 days!`, 'success');
    updateCopilotDemoUI();
    renderOverview();
    renderInventory();
    if (getCurrentSection() === 'copilot') {
      renderCopilotView();
    }
  }

  function removeDemoSales() {
    const demoSales = (AppData.sales || []).filter(s => s.demo);
    if (demoSales.length === 0) {
      showToast('No demo sales found to remove.', 'info');
      return;
    }

    // Restore inventory stock
    demoSales.forEach(sale => {
      (sale.items || []).forEach(it => {
        const inv = (AppData.inventory || []).find(i => i.id === it.inventoryId || i.name.toLowerCase() === (it.name || '').toLowerCase());
        if (inv) {
          const baseQty = (typeof AppData.convertUnit === 'function')
            ? AppData.convertUnit(it.qty, it.unit, inv.unit)
            : it.qty;
          inv.quantity = Math.round((inv.quantity + baseQty) * 100) / 100;
        }
      });
    });

    AppData.sales = (AppData.sales || []).filter(s => !s.demo);
    AppData.addAuditEntry('DEMO_SALES_REMOVED', `Removed ${demoSales.length} demo sales and restored inventory levels.`);
    AppData.saveData();

    showToast(`Removed ${demoSales.length} demo sales and restored inventory stock.`, 'success');
    updateCopilotDemoUI();
    renderOverview();
    renderInventory();
    if (getCurrentSection() === 'copilot') {
      renderCopilotView();
    }
  }

  function renderCopilotView() {
    updateCopilotDemoUI();
  }

  function handleCopilotQuery(rawQuery) {
    if (!rawQuery || !rawQuery.trim()) return;
    const query = rawQuery.trim();
    const q = query.toLowerCase();
    const norm = (typeof VoiceAI !== 'undefined' && VoiceAI.normalizeTranscript)
      ? VoiceAI.normalizeTranscript(query).toLowerCase()
      : q;

    const answerCard = $('copilotAnswerCard');
    const answerBody = $('copilotAnswerBody');
    if (!answerCard || !answerBody) return;

    let html = '';
    let spokenSummary = '';

    // Intent A: Top Seller
    const isTopSeller = /(top seller|best seller|best selling|most sold|highest selling|sabse [zj]yada kya bika|kya sabse [zj]yada bika|kya bika|sau thi vadhu|vadhare vechayelu|vadhu vechan)/i.test(q)
      || /(top seller|best seller|jyada bika|zyada bika)/i.test(norm);

    // Intent B: What to Reorder
    const isReorder = /(what to reorder|what should i reorder|reorder|smart restock|what to buy|purchase order|order karna|maal order|mangwana|maal mangvavo|shu order)/i.test(q)
      || /(reorder|restock)/i.test(norm);

    // Intent C: Stock-out Date (When will X run out)
    const isStockOut = /(khatam hoga|kab tak chalega|kitne din|run out|stock out|finish|last|patashe|puru thashe|kyare)/i.test(q)
      || /(khatam|run out)/i.test(norm);

    // Intent D: Low Stock List
    const isLowStock = /(low stock|out of stock|running low|items low|minimum stock|kam stock|stock kam|ochho stock)/i.test(q)
      || /(low stock|kam stock)/i.test(norm);

    // Intent E: Who Owes Money (Outstanding)
    const isWhoOwes = /(who owes|owes money|outstanding|due payment|pending payment|kisne paise dene|kiske paise baaki|kiska udhar|udhari|udhar|koni baaki|debtor)/i.test(q)
      || /(who owes|udhar|udhari)/i.test(norm);

    // Intent F: Today's Collection & Sales
    const isTodaySales = /(collection|bikri|today'?s sales|today sales|kitna bika|kitne paise aaye|aaj ka sale|aaj nu collection|aaje ketlu vechan)/i.test(q)
      || /(today'?s collection|today'?s sales)/i.test(norm);

    // Intent G: Profit Today
    const isProfit = /(profit|munafa|faydo|margin|profit today|today'?s profit|kamai)/i.test(q)
      || /(profit|munafa)/i.test(norm);

    if (isTopSeller) {
      // 1. Check today's sales
      const todayStr = today();
      let salesList = (AppData.sales || []).filter(s => s.date === todayStr);
      let periodLabel = "Today";

      if (salesList.length === 0) {
        // Fallback to last 7 days
        const sevenDaysAgoStr = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
        salesList = (AppData.sales || []).filter(s => s.date && s.date >= sevenDaysAgoStr);
        periodLabel = "Last 7 Days (None recorded today)";
      }

      if (salesList.length === 0) {
        html = `
          <div style="padding:10px 0;">
            <div style="font-weight:700;color:#5426A8;font-size:1.05rem;margin-bottom:6px;">🏆 Top Seller Analysis</div>
            <p style="color:#6B7280;margin:0;">No sales transactions found for today or the last 7 days.</p>
          </div>
        `;
        spokenSummary = "No sales recorded today or in the last 7 days.";
      } else {
        // Aggregate by product
        const prodMap = {};
        salesList.forEach(sale => {
          (sale.items || []).forEach(it => {
            const id = it.inventoryId || it.name;
            if (!prodMap[id]) {
              prodMap[id] = { name: it.name, qty: 0, unit: it.unit || 'units', revenue: 0, count: 0 };
            }
            prodMap[id].qty += Number(it.qty) || 0;
            prodMap[id].revenue += Number(it.total) || 0;
            prodMap[id].count++;
          });
        });

        const sortedProds = Object.values(prodMap).sort((a, b) => b.qty - a.qty);
        const top = sortedProds[0];

        html = `
          <div style="padding:4px 0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
              <div style="font-weight:700;color:#5426A8;font-size:1.1rem;">🏆 Top Selling Products</div>
              <span class="badge badge-purple">${periodLabel}</span>
            </div>
            <div style="background:#F8F6FD;border:1.5px solid #EDE8F7;border-radius:12px;padding:16px;margin-bottom:16px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
              <div>
                <div style="font-size:0.8rem;font-weight:700;color:#7B52D3;text-transform:uppercase;">#1 Best Seller</div>
                <div style="font-size:1.3rem;font-weight:800;color:#5426A8;margin:2px 0;">${top.name}</div>
                <div style="font-size:0.9rem;color:#4B5563;">Sold: <strong>${top.qty} ${top.unit}</strong> across ${top.count} transactions</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:0.8rem;color:#6B7280;">Total Revenue</div>
                <div style="font-size:1.35rem;font-weight:800;color:#059669;">${inr(top.revenue)}</div>
              </div>
            </div>
            ${sortedProds.length > 1 ? `
              <div style="font-size:0.88rem;font-weight:700;color:#374151;margin-bottom:8px;">Other Popular Items:</div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:10px;">
                ${sortedProds.slice(1, 4).map((p, idx) => `
                  <div style="background:#fff;border:1px solid #EDE8F7;border-radius:8px;padding:10px 14px;">
                    <div style="font-weight:600;color:#1F2937;">#${idx + 2} ${p.name}</div>
                    <div style="font-size:0.82rem;color:#6B7280;margin-top:2px;">${p.qty} ${p.unit} • ${inr(p.revenue)}</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        `;
        spokenSummary = `The top selling item for ${periodLabel.toLowerCase()} is ${top.name}, with ${top.qty} ${top.unit} sold generating ${inr(top.revenue)} in revenue.`;
      }

    } else if (isReorder) {
      const insights = getRestockInsights();
      const needsReorder = insights.filter(i => i.suggestedQty > 0 || i.urgent).sort((a, b) => (a.daysLeft || 0) - (b.daysLeft || 0));

      if (needsReorder.length === 0) {
        html = `
          <div style="padding:10px 0;">
            <div style="font-weight:700;color:#059669;font-size:1.1rem;margin-bottom:6px;">✅ Healthy Stock Levels</div>
            <p style="color:#4B5563;margin:0;">Based on sales over the last 14 days, all products have adequate stock to meet ongoing demand. No urgent reorders required.</p>
          </div>
        `;
        spokenSummary = "Your stock levels are healthy. No items require urgent reordering based on the last 14 days of sales.";
      } else {
        html = `
          <div style="padding:4px 0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
              <div style="font-weight:700;color:#5426A8;font-size:1.1rem;">📦 Smart Restock Recommendations</div>
              <span class="badge badge-purple">${needsReorder.length} Items to Reorder</span>
            </div>
            <p style="font-size:0.86rem;color:#6B7280;margin-bottom:14px;">
              Computed from 14-day average daily sales velocity and current inventory on hand.
            </p>
            <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(280px, 1fr));gap:14px;">
              ${needsReorder.map(item => `
                <div style="background:#fff;border:1.5px solid ${item.urgent ? '#FCA5A5' : '#EDE8F7'};border-radius:12px;padding:16px;box-shadow:0 2px 6px rgba(84,38,168,0.04);position:relative;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
                    <div>
                      <div style="font-weight:700;color:#5426A8;font-size:1rem;">${item.name}</div>
                      <div style="font-size:0.8rem;color:#6B7280;">Supplier: ${item.vendorName}</div>
                    </div>
                    ${item.urgent
                      ? `<span class="badge badge-red" style="font-weight:700;">⚠️ Urgent (${item.daysLeft != null ? item.daysLeft + ' days' : 'Low'})</span>`
                      : `<span class="badge badge-orange">${item.daysLeft != null ? item.daysLeft + ' days left' : 'Reorder'}</span>`}
                  </div>
                  <div style="background:#F8F6FD;border-radius:8px;padding:10px;margin:10px 0;font-size:0.85rem;display:grid;grid-template-columns:1fr 1fr;gap:6px;">
                    <div>Current Stock: <strong>${item.currentStock} ${item.unit}</strong></div>
                    <div>Daily Sales: <strong>${item.hasHistory ? item.averageDaily + ' ' + item.unit + '/day' : 'Not enough history'}</strong></div>
                    <div>Suggested Qty: <strong style="color:#5426A8;">+${item.suggestedQty} ${item.unit}</strong></div>
                    <div>Est. Cost: <strong>${inr(item.estimatedCost)}</strong></div>
                  </div>
                  <a href="${item.waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-success btn-sm" style="display:flex;align-items:center;justify-content:center;gap:6px;width:100%;margin-top:8px;text-decoration:none;">
                    💬 Message ${item.vendorName} on WhatsApp
                  </a>
                </div>
              `).join('')}
            </div>
          </div>
        `;
        spokenSummary = `Based on your sales, you should reorder ${needsReorder.length} items. Most urgent is ${needsReorder[0].name} with ${needsReorder[0].daysLeft != null ? needsReorder[0].daysLeft + ' days of stock remaining' : 'low stock'}.`;
      }

    } else if (isStockOut) {
      // Find product mentioned
      const insights = getRestockInsights();
      let matchedInv = null;

      if (typeof VoiceAI !== 'undefined' && VoiceAI.matchProduct) {
        const prodId = VoiceAI.matchProduct(query);
        if (prodId) {
          matchedInv = (AppData.inventory || []).find(i => i.id === prodId);
        }
      }

      if (!matchedInv) {
        // Search by keyword substring
        matchedInv = (AppData.inventory || []).find(i => {
          const iname = i.name.toLowerCase();
          return q.includes(iname) || norm.includes(iname);
        });
      }

      if (!matchedInv) {
        // Common staple words
        const stapleMap = { atta: 'Wheat Flour', flour: 'Wheat Flour', rice: 'Rice', chawal: 'Rice', sugar: 'Sugar', chini: 'Sugar', dal: 'Dal', oil: 'Oil', tel: 'Oil' };
        for (const [key, val] of Object.entries(stapleMap)) {
          if (q.includes(key) || norm.includes(key)) {
            matchedInv = (AppData.inventory || []).find(i => i.name.toLowerCase().includes(val.toLowerCase()));
            if (matchedInv) break;
          }
        }
      }

      if (!matchedInv) {
        // Show overview of all items days left
        html = `
          <div style="padding:4px 0;">
            <div style="font-weight:700;color:#5426A8;font-size:1.1rem;margin-bottom:12px;">⏳ Stock-Out Timeline for Inventory</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(240px, 1fr));gap:10px;">
              ${insights.map(item => `
                <div style="background:#fff;border:1px solid #EDE8F7;border-radius:10px;padding:12px;">
                  <div style="font-weight:700;color:#5426A8;">${item.name}</div>
                  <div style="font-size:0.84rem;color:#4B5563;margin-top:4px;">
                    Stock: <strong>${item.currentStock} ${item.unit}</strong> • Run rate: <strong>${item.hasHistory ? item.averageDaily + ' ' + item.unit + '/day' : 'No history'}</strong>
                  </div>
                  <div style="margin-top:8px;">
                    ${item.hasHistory && item.daysLeft != null
                      ? `<span class="badge ${item.daysLeft < 7 ? 'badge-red' : 'badge-purple'}">${item.daysLeft} days remaining</span>`
                      : `<span class="badge badge-gray">Not enough sales history</span>`}
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `;
        spokenSummary = "Here is the stock run-out forecast for all inventory items based on 14-day daily sales.";
      } else {
        const matchedVendor = (AppData.vendors || []).find(v => v.id === matchedInv.vendor || v.name === matchedInv.vendor) || null;
        const item = insights.find(i => i.id === matchedInv.id) || {
          currentStock: matchedInv.quantity,
          unit: matchedInv.unit,
          hasHistory: false,
          averageDaily: 0,
          daysLeft: null,
          vendorName: matchedVendor ? matchedVendor.name : 'Vendor not set',
          waUrl: '#'
        };

        if (!item.hasHistory || item.averageDaily <= 0) {
          html = `
            <div style="padding:6px 0;">
              <div style="font-weight:700;color:#5426A8;font-size:1.1rem;margin-bottom:6px;">⏳ Stock-Out Forecast: ${matchedInv.name}</div>
              <div style="background:#F8F6FD;border:1.5px solid #EDE8F7;border-radius:12px;padding:16px;">
                <p style="color:#4B5563;margin:0 0 8px;">
                  <strong>Not enough sales history</strong> in the last 14 days to estimate a reliable stock-out date for ${matchedInv.name}.
                </p>
                <div style="font-size:0.9rem;color:#6B7280;">Current stock on hand: <strong>${matchedInv.quantity} ${matchedInv.unit}</strong>.</div>
              </div>
            </div>
          `;
          spokenSummary = `Not enough sales history in the last 14 days to estimate a run out date for ${matchedInv.name}. Current stock is ${matchedInv.quantity} ${matchedInv.unit}.`;
        } else {
          const runOutDate = new Date(Date.now() + (item.daysLeft || 0) * 86400000).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
          html = `
            <div style="padding:6px 0;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
                <div style="font-weight:700;color:#5426A8;font-size:1.1rem;">⏳ Stock-Out Forecast: ${matchedInv.name}</div>
                <span class="badge ${item.urgent ? 'badge-red' : 'badge-purple'}">${item.daysLeft} Days Remaining</span>
              </div>
              <div style="background:#F8F6FD;border:1.5px solid #EDE8F7;border-radius:12px;padding:18px;">
                <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:12px;margin-bottom:14px;">
                  <div>
                    <div style="font-size:0.8rem;color:#6B7280;">Current Stock</div>
                    <div style="font-size:1.25rem;font-weight:800;color:#5426A8;">${item.currentStock} ${item.unit}</div>
                  </div>
                  <div>
                    <div style="font-size:0.8rem;color:#6B7280;">Average Daily Sales</div>
                    <div style="font-size:1.25rem;font-weight:800;color:#1F2937;">${item.averageDaily} ${item.unit}/day</div>
                  </div>
                  <div>
                    <div style="font-size:0.8rem;color:#6B7280;">Expected Run-Out Date</div>
                    <div style="font-size:1.25rem;font-weight:800;color:${item.urgent ? '#DC2626' : '#5426A8'};">${runOutDate}</div>
                  </div>
                </div>
                ${item.suggestedQty > 0 ? `
                  <a href="${item.waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-success btn-sm" style="display:inline-flex;align-items:center;gap:6px;text-decoration:none;">
                    💬 Order ${item.suggestedQty} ${item.unit} from ${item.vendorName}
                  </a>
                ` : ''}
              </div>
            </div>
          `;
          spokenSummary = `At an average daily sales rate of ${item.averageDaily} ${item.unit} per day, ${matchedInv.name} will run out in approximately ${Math.round(item.daysLeft)} days, around ${runOutDate}.`;
        }
      }

    } else if (isLowStock) {
      const lowItems = (AppData.inventory || []).filter(i => (Number(i.quantity) || 0) <= (Number(i.minStock) || 5));

      if (lowItems.length === 0) {
        html = `
          <div style="padding:10px 0;">
            <div style="font-weight:700;color:#059669;font-size:1.1rem;margin-bottom:6px;">✅ All Items Well Stocked</div>
            <p style="color:#4B5563;margin:0;">No items are currently below minimum safety stock levels.</p>
          </div>
        `;
        spokenSummary = "All items in your inventory are currently well stocked above minimum thresholds.";
      } else {
        html = `
          <div style="padding:4px 0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
              <div style="font-weight:700;color:#5426A8;font-size:1.1rem;">⚠️ Low Stock Alert</div>
              <span class="badge badge-red">${lowItems.length} Products Low / Out</span>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Current Stock</th>
                    <th>Min Safety Stock</th>
                    <th>Status</th>
                    <th>Restock Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${lowItems.map(i => {
                    const isOut = Number(i.quantity) <= 0;
                    const vendor = (AppData.vendors || []).find(v => v.id === i.vendorId || v.name === i.vendorId || v.name === i.supplier);
                    const vendorName = vendor ? vendor.name : (i.supplier || 'Vendor');
                    const vendorPhone = (vendor && vendor.phone) ? vendor.phone.replace(/[^0-9]/g, '') : '';
                    const reorderQty = Math.max(10, (Number(i.minStock) || 5) * 3);
                    const msg = `Hi ${vendorName}, restock order for ${i.name}: ${reorderQty} ${i.unit}. Stock is critically low (${i.quantity} ${i.unit}).`;
                    const waUrl = vendorPhone ? `https://wa.me/${vendorPhone}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`;
                    return `
                      <tr>
                        <td style="font-weight:700;color:#5426A8;">${i.name}</td>
                        <td style="font-weight:700;color:${isOut ? '#DC2626' : '#B45309'};">${i.quantity} ${i.unit}</td>
                        <td>${i.minStock || 5} ${i.unit}</td>
                        <td><span class="badge ${isOut ? 'badge-red' : 'badge-orange'}">${isOut ? 'Out of Stock' : 'Low Stock'}</span></td>
                        <td>
                          <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-success btn-sm" style="font-size:0.75rem;padding:4px 8px;text-decoration:none;">
                            💬 Order WhatsApp
                          </a>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
        spokenSummary = `You have ${lowItems.length} products running low or out of stock, including ${lowItems.slice(0, 3).map(i => i.name).join(', ')}.`;
      }

    } else if (isWhoOwes) {
      const customersWithDues = (AppData.customers || []).map(c => {
        const out = (typeof AppData.calculateOutstanding === 'function')
          ? AppData.calculateOutstanding(c.id)
          : (c.outstanding || 0);
        return {
          id: c.id,
          name: c.name,
          phone: c.phone || '',
          outstanding: Math.max(0, out)
        };
      }).filter(c => c.outstanding > 0).sort((a, b) => b.outstanding - a.outstanding);

      const top5 = customersWithDues.slice(0, 5);
      const totalOutstanding = customersWithDues.reduce((sum, c) => sum + c.outstanding, 0);

      if (top5.length === 0) {
        html = `
          <div style="padding:10px 0;">
            <div style="font-weight:700;color:#059669;font-size:1.1rem;margin-bottom:6px;">🎉 Zero Outstanding Balance!</div>
            <p style="color:#4B5563;margin:0;">No customers currently owe money to your store. All balances are fully cleared.</p>
          </div>
        `;
        spokenSummary = "All customer accounts are clear. There is no outstanding debt.";
      } else {
        html = `
          <div style="padding:4px 0;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
              <div>
                <div style="font-weight:700;color:#5426A8;font-size:1.1rem;">💸 Top Outstanding Customers (Dues)</div>
                <div style="font-size:0.84rem;color:#6B7280;">Total Pending across store: <strong style="color:#DC2626;">${inr(totalOutstanding)}</strong></div>
              </div>
              <span class="badge badge-purple">${top5.length} Highest Balances</span>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Customer Name</th>
                    <th>Phone</th>
                    <th>Outstanding Due</th>
                    <th>Payment Reminder</th>
                  </tr>
                </thead>
                <tbody>
                  ${top5.map(c => {
                    const phoneClean = (c.phone || '').replace(/[^0-9]/g, '');
                    const reminderMsg = `Namaste ${c.name}, your outstanding balance at Ravo Store is ${inr(c.outstanding)}. Kindly settle at your earliest convenience via UPI or cash. Thank you!`;
                    const waUrl = phoneClean ? `https://wa.me/${phoneClean}?text=${encodeURIComponent(reminderMsg)}` : `https://wa.me/?text=${encodeURIComponent(reminderMsg)}`;
                    return `
                      <tr>
                        <td style="font-weight:700;color:#1F2937;">${c.name}</td>
                        <td style="color:#4B5563;">${c.phone || '—'}</td>
                        <td style="font-weight:800;color:#DC2626;font-size:1.02rem;">${inr(c.outstanding)}</td>
                        <td>
                          <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-success btn-sm" style="font-size:0.75rem;padding:5px 10px;text-decoration:none;">
                            💬 Remind on WhatsApp
                          </a>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
        spokenSummary = `The top ${top5.length} customers with pending dues owe a total of ${inr(totalOutstanding)}. Highest is ${top5[0].name} with ${inr(top5[0].outstanding)}.`;
      }

    } else if (isTodaySales) {
      const todayStr = today();
      const todaySales = (AppData.sales || []).filter(s => s.date === todayStr);
      const totalSalesRevenue = todaySales.reduce((sum, s) => sum + (s.total || 0), 0);
      const totalSalesCollected = todaySales.reduce((sum, s) => sum + (s.paidAmount || 0), 0);
      const totalCreditGiven = todaySales.reduce((sum, s) => sum + (s.outstanding != null ? s.outstanding : Math.max(0, s.total - s.paidAmount)), 0);

      const todayPayments = (AppData.payments || []).filter(p => p.date === todayStr);
      const totalStandalonePayments = todayPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
      const netCollection = totalSalesCollected + totalStandalonePayments;

      html = `
        <div style="padding:4px 0;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
            <div style="font-weight:700;color:#5426A8;font-size:1.1rem;">💰 Today's Sales &amp; Collection Summary</div>
            <span class="badge badge-purple">${todayStr}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:12px;margin-bottom:14px;">
            <div style="background:#F8F6FD;border:1px solid #EDE8F7;border-radius:12px;padding:16px;">
              <div style="font-size:0.8rem;color:#6B7280;font-weight:600;">Total Sales Recorded</div>
              <div style="font-size:1.35rem;font-weight:800;color:#5426A8;margin-top:4px;">${inr(totalSalesRevenue)}</div>
              <div style="font-size:0.8rem;color:#4B5563;margin-top:2px;">${todaySales.length} Transactions</div>
            </div>
            <div style="background:#ECFDF5;border:1px solid #A7F3D0;border-radius:12px;padding:16px;">
              <div style="font-size:0.8rem;color:#065F46;font-weight:600;">Total Collected Cash &amp; Online</div>
              <div style="font-size:1.35rem;font-weight:800;color:#059669;margin-top:4px;">${inr(netCollection)}</div>
              <div style="font-size:0.8rem;color:#047857;margin-top:2px;">Sales + Dues Payments</div>
            </div>
            <div style="background:#FFF7ED;border:1px solid #FED7AA;border-radius:12px;padding:16px;">
              <div style="font-size:0.8rem;color:#9A3412;font-weight:600;">New Udhari / Credit</div>
              <div style="font-size:1.35rem;font-weight:800;color:#C2410C;margin-top:4px;">${inr(totalCreditGiven)}</div>
              <div style="font-size:0.8rem;color:#7C2D12;margin-top:2px;">To be collected</div>
            </div>
          </div>
        </div>
      `;
      spokenSummary = `Today you recorded ${inr(totalSalesRevenue)} in total sales across ${todaySales.length} transactions, and collected ${inr(netCollection)} in cash and digital payments, with ${inr(totalCreditGiven)} given on credit.`;

    } else if (isProfit) {
      const todayStr = today();
      const todaySales = (AppData.sales || []).filter(s => s.date === todayStr);

      let totalRevenue = 0;
      let totalCost = 0;
      let grossProfit = 0;

      todaySales.forEach(sale => {
        totalRevenue += (sale.total || 0);
        (sale.items || []).forEach(it => {
          const inv = getInventoryItem(it.inventoryId || it.id) || (AppData.inventory || []).find(i => i.name.toLowerCase() === (it.name || '').toLowerCase());
          const buyCost = inv ? (inv.buyPrice || 0) : 0;
          const sellPrice = it.price || (inv ? inv.sellPrice : 0) || 0;
          const qty = Number(it.qty) || 0;
          totalCost += (buyCost * qty);
          grossProfit += (sellPrice - buyCost) * qty;
        });
      });

      const marginPercent = totalRevenue > 0 ? (Math.round((grossProfit / totalRevenue) * 1000) / 10) : 0;

      html = `
        <div style="padding:4px 0;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:14px;flex-wrap:wrap;">
            <div style="font-weight:700;color:#5426A8;font-size:1.1rem;">📈 Estimated Gross Profit Today</div>
            <span class="badge badge-purple">${todayStr}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(180px, 1fr));gap:12px;margin-bottom:14px;">
            <div style="background:#F8F6FD;border:1px solid #EDE8F7;border-radius:12px;padding:16px;">
              <div style="font-size:0.8rem;color:#6B7280;font-weight:600;">Sales Revenue</div>
              <div style="font-size:1.35rem;font-weight:800;color:#5426A8;margin-top:4px;">${inr(totalRevenue)}</div>
            </div>
            <div style="background:#F9FAFB;border:1px solid #E5E7EB;border-radius:12px;padding:16px;">
              <div style="font-size:0.8rem;color:#4B5563;font-weight:600;">Cost of Goods Sold</div>
              <div style="font-size:1.35rem;font-weight:800;color:#374151;margin-top:4px;">${inr(totalCost)}</div>
            </div>
            <div style="background:#ECFDF5;border:1.5px solid #A7F3D0;border-radius:12px;padding:16px;">
              <div style="font-size:0.8rem;color:#065F46;font-weight:600;">Gross Profit (Margin: ${marginPercent}%)</div>
              <div style="font-size:1.35rem;font-weight:800;color:#059669;margin-top:4px;">${inr(grossProfit)}</div>
            </div>
          </div>
        </div>
      `;
      spokenSummary = `Today's estimated gross profit is ${inr(grossProfit)} from ${inr(totalRevenue)} in sales, giving an estimated profit margin of ${marginPercent} percent.`;

    } else {
      // Fallback: No matching intent
      html = `
        <div style="padding:8px 0;">
          <div style="font-weight:700;color:#5426A8;font-size:1.05rem;margin-bottom:8px;">💡 I can answer these questions about your shop:</div>
          <p style="color:#6B7280;font-size:0.9rem;margin-bottom:14px;">
            I could not match your question with certainty. Please click one of the preset business topics below:
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button type="button" class="copilot-chip" data-q="aaj sabse zyada kya bika" style="background:#F8F6FD;border:1px solid #D4CAF5;color:#5426A8;border-radius:20px;padding:6px 14px;font-size:0.85rem;cursor:pointer;font-weight:500;">
              🏆 Top Seller Today
            </button>
            <button type="button" class="copilot-chip" data-q="kaunsa maal order karna chahiye" style="background:#F8F6FD;border:1px solid #D4CAF5;color:#5426A8;border-radius:20px;padding:6px 14px;font-size:0.85rem;cursor:pointer;font-weight:500;">
              📦 What should I reorder?
            </button>
            <button type="button" class="copilot-chip" data-q="mera atta kab khatam hoga" style="background:#F8F6FD;border:1px solid #D4CAF5;color:#5426A8;border-radius:20px;padding:6px 14px;font-size:0.85rem;cursor:pointer;font-weight:500;">
              ⏳ When will Atta run out?
            </button>
            <button type="button" class="copilot-chip" data-q="low stock list" style="background:#F8F6FD;border:1px solid #D4CAF5;color:#5426A8;border-radius:20px;padding:6px 14px;font-size:0.85rem;cursor:pointer;font-weight:500;">
              ⚠️ Low Stock List
            </button>
            <button type="button" class="copilot-chip" data-q="kisne paise dene hain" style="background:#F8F6FD;border:1px solid #D4CAF5;color:#5426A8;border-radius:20px;padding:6px 14px;font-size:0.85rem;cursor:pointer;font-weight:500;">
              💸 Who owes money?
            </button>
            <button type="button" class="copilot-chip" data-q="aaj ki collection aur sales" style="background:#F8F6FD;border:1px solid #D4CAF5;color:#5426A8;border-radius:20px;padding:6px 14px;font-size:0.85rem;cursor:pointer;font-weight:500;">
              💰 Today's Sales &amp; Collection
            </button>
            <button type="button" class="copilot-chip" data-q="aaj ka profit" style="background:#F8F6FD;border:1px solid #D4CAF5;color:#5426A8;border-radius:20px;padding:6px 14px;font-size:0.85rem;cursor:pointer;font-weight:500;">
              📈 Today's Profit
            </button>
          </div>
        </div>
      `;
      spokenSummary = "I can answer questions about your top sellers, what to reorder, run-out dates, low stock items, outstanding dues, today's sales, and profit. Please choose one of the questions below.";
    }

    // Render in UI
    answerCard.style.display = 'block';
    answerBody.innerHTML = html;
    _copilotLastSummary = spokenSummary;

    // Attach click listeners to any newly rendered chips
    answerBody.querySelectorAll('.copilot-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const text = btn.dataset.q;
        const inp = $('copilotInput');
        if (inp) inp.value = text;
        handleCopilotQuery(text);
      });
    });

    // Voice Readout via TTS
    const speechLang = (typeof VoiceAI !== 'undefined' && VoiceAI.getSpeechLang) ? VoiceAI.getSpeechLang() : 'en-IN';
    if (!_copilotMuted && typeof VoiceAI !== 'undefined' && VoiceAI.speakText) {
      VoiceAI.speakText(spokenSummary, speechLang);
    }

    // Log query in Voice History
    logVoiceHistory('copilot', query, 'saved', spokenSummary, speechLang);
  }

  function setupCopilot() {
    const askBtn = $('copilotAskBtn');
    const input = $('copilotInput');
    const micBtn = $('copilotMicBtn');
    const muteToggle = $('copilotMuteToggle');
    const muteIcon = $('copilotMuteIcon');
    const speakBtn = $('copilotSpeakBtn');

    if (muteIcon) {
      muteIcon.textContent = _copilotMuted ? '🔇' : '🔊';
    }

    if (muteToggle) {
      muteToggle.addEventListener('click', () => {
        _copilotMuted = !_copilotMuted;
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('ravo_copilot_muted', String(_copilotMuted));
        }
        if (muteIcon) muteIcon.textContent = _copilotMuted ? '🔇' : '🔊';
        if (_copilotMuted && typeof window !== 'undefined' && window.speechSynthesis) {
          try { window.speechSynthesis.cancel(); } catch (_) {}
        }
        showToast(_copilotMuted ? 'Voice readout muted.' : 'Voice readout enabled.', 'info', 1800);
      });
    }

    if (speakBtn) {
      speakBtn.addEventListener('click', () => {
        if (_copilotLastSummary && typeof VoiceAI !== 'undefined' && VoiceAI.speakText) {
          const speechLang = VoiceAI.getSpeechLang ? VoiceAI.getSpeechLang() : 'en-IN';
          VoiceAI.speakText(_copilotLastSummary, speechLang);
        }
      });
    }

    if (askBtn && input) {
      askBtn.addEventListener('click', () => {
        handleCopilotQuery(input.value);
      });
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleCopilotQuery(input.value);
        }
      });
    }

    qsa('#copilotQuickChips .copilot-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const text = btn.dataset.q;
        if (input) input.value = text;
        handleCopilotQuery(text);
      });
    });

    if (micBtn) {
      micBtn.addEventListener('click', () => {
        if (typeof VoiceAI === 'undefined' || !VoiceAI.listenOnce) {
          showToast('Voice recognition not supported in this browser.', 'error');
          return;
        }

        micBtn.textContent = '👂';
        micBtn.style.boxShadow = '0 0 0 4px rgba(84,38,168,0.3)';
        if (input) input.placeholder = 'Listening... Speak your question now';

        const chosenSpeechLang = VoiceAI.getSpeechLang ? VoiceAI.getSpeechLang() : 'en-IN';

        VoiceAI.listenOnce({
          lang: chosenSpeechLang,
          onStart: () => {
            micBtn.textContent = '👂';
          },
          onResult: (heard) => {
            micBtn.textContent = '🎙️';
            micBtn.style.boxShadow = '0 2px 6px rgba(84,38,168,0.25)';
            if (input) {
              input.value = heard;
              input.placeholder = "Ask in English, Hindi, Hinglish, or Gujarati...";
            }
            if (heard && heard.trim()) {
              handleCopilotQuery(heard);
            }
          },
          onError: (err) => {
            micBtn.textContent = '🎙️';
            micBtn.style.boxShadow = '0 2px 6px rgba(84,38,168,0.25)';
            if (input) input.placeholder = "Ask in English, Hindi, Hinglish, or Gujarati...";
            showToast('Could not hear clearly. Please try again or type.', 'info');
          },
          onEnd: () => {
            micBtn.textContent = '🎙️';
            micBtn.style.boxShadow = '0 2px 6px rgba(84,38,168,0.25)';
            if (input) input.placeholder = "Ask in English, Hindi, Hinglish, or Gujarati...";
          }
        }, chosenSpeechLang);
      });
    }

    updateCopilotDemoUI();
  }

  // ══════════════════════════════════════════════════════════
  // PUBLIC API (Bound to window.OwnerDash for HTML handlers)
  // ══════════════════════════════════════════════════════════
  window.OwnerDash = {
    editSale,
    deleteSale,
    editProduct,
    deleteProduct,
    openAddStock,
    openPaymentForCustomer,
    openEditPayment,
    deletePayment,
    editFeedback,
    deleteFeedback,
    copyInviteCode,
    shareInviteWhatsApp,
    shareReportWhatsApp,
    openWorkerModal,
    searchJump,
    triggerVoicePreset,
    clearVoiceHistory,
    useVoiceHistoryAgain,
    loadDemoSales,
    removeDemoSales,
    getRestockInsights,
    handleCopilotQuery,
    _onItemProductChange,
    _onItemChange,
    _removeItemRow,
    _setStar
  };

  // ══════════════════════════════════════════════════════════
  // INITIALIZATION
  // ══════════════════════════════════════════════════════════
  function init() {
    cleanOldVoiceHistory();
    setupHeader();
    setupGlobalSearch();
    setupNav();
    setupSaleModal();
    setupProductModal();
    setupPaymentModal();
    setupPaymentSearch();
    setupFeedbackModal();
    setupFeedbackSearch();
    setupCustomerSearch();
    setupInventorySearch();
    setupReports();
    setupStarPicker();
    setupVoice();
    setupModalMicButtons();
    setupWorkerModal();
    setupCopilot();

    renderOverview();
    console.log('[Ravo] Owner dashboard initialized successfully.');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
