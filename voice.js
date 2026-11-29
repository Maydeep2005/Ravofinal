// ============================================================
// voice.js — Ravo Voice AI Module
// Web Speech API + Intelligent NLP entity extraction (English / Hindi / Hinglish / Gujarati)
// Developed by Team Maydeep for Ravo
// ============================================================

const VoiceAI = (() => {
  // ── State ──────────────────────────────────────────────────
  let _recognition = null;
  let _activeMode = null;
  let _activeCallback = null;
  let _isListening = false;
  let _fallbackContainer = null;
  let _accumulatedFinal = '';
  let _silenceTimer = null;

  // ── Hindi/Gujarati number words map ───────────────────────
  const WORD_NUMBERS = {
    'ek': 1, 'do': 2, 'teen': 3, 'char': 4, 'paanch': 5, 'panch': 5,
    'chhe': 6, 'che': 6, 'saat': 7, 'sat': 7, 'aath': 8, 'ath': 8, 'nau': 9, 'nav': 9, 'das': 10,
    'gyarah': 11, 'barah': 12, 'terah': 13, 'chaudah': 14,
    'pandrah': 15, 'solah': 16, 'satrah': 17, 'atharah': 18,
    'unnees': 19, 'bees': 20, 'vis': 20, 'tees': 30, 'tris': 30, 'chaalees': 40, 'chalis': 40,
    'pachaas': 50, 'pachas': 50, 'saath': 60, 'sattar': 70, 'assi': 80,
    'navve': 90, 'sau': 100, 'so': 100, 'ek sau': 100, 'do sau': 200, 'teen sau': 300,
    'char sau': 400, 'paanch sau': 500,
    'hazaar': 1000, 'hazar': 1000, 'ek hazaar': 1000, 'do hazaar': 2000, 'teen hazaar': 3000,
    'char hazaar': 4000, 'paanch hazaar': 5000, 'das hazaar': 10000
  };

  // ── Measurement units ─────────────────────────────────────
  const UNITS_LIST = [
    'kilograms', 'kilogram', 'kilos', 'kilo', 'kg',
    'grams', 'gram', 'gms', 'gm', 'g',
    'litres', 'litres', 'liters', 'liter', 'litre', 'ltr', 'l',
    'millilitres', 'millilitre', 'milliliters', 'milliliter', 'ml',
    'pieces', 'piece', 'pcs', 'pc',
    'boxes', 'box', 'dabba', 'dabbaa',
    'packets', 'packet', 'pkts', 'pkt',
    'bags', 'bag', 'bori', 'dozen'
  ];

  const UNIT_NORMALIZE = {
    'kilograms': 'kg', 'kilogram': 'kg', 'kilos': 'kg', 'kilo': 'kg', 'kg': 'kg',
    'grams': 'g', 'gram': 'g', 'gms': 'g', 'gm': 'g', 'g': 'g',
    'litres': 'litre', 'liters': 'litre', 'liter': 'litre', 'litre': 'litre', 'ltr': 'litre', 'l': 'litre',
    'millilitres': 'ml', 'millilitre': 'ml', 'milliliters': 'ml', 'milliliter': 'ml', 'ml': 'ml',
    'pieces': 'pcs', 'piece': 'pcs', 'pcs': 'pcs', 'pc': 'pcs',
    'boxes': 'box', 'box': 'box', 'dabba': 'box', 'dabbaa': 'box',
    'packets': 'packet', 'packet': 'packet', 'pkts': 'packet', 'pkt': 'packet',
    'bags': 'bag', 'bag': 'bag', 'bori': 'bag', 'dozen': 'dozen'
  };

  // ── Language → BCP-47 tag ─────────────────────────────────
  const LANG_MAP = { en: 'en-IN', hi: 'hi-IN', gu: 'gu-IN' };

  // ── Presets for instant demonstration ─────────────────────
  const PRESET_VOICE_SAMPLES = {
    sale: [
      {
        lang: 'Hinglish / Hindi',
        text: 'Ramesh ne 2000 ka mithai liya, 1200 de diye',
        hint: 'Customer: Ramesh · Total: ₹2000 · Paid: ₹1200 · Outstanding: ₹800'
      },
      {
        lang: 'English / Hinglish',
        text: 'Priya ne 5 kg Basmati Rice liya 500 rupees me, full payment kiya',
        hint: 'Customer: Priya · Product: Basmati Rice · 5 kg · Paid: ₹500'
      },
      {
        lang: 'Gujarati',
        text: 'Suresh bhai e 500 nu tel lidhu, 300 aapi didha',
        hint: 'Customer: Suresh bhai · Product: Tel (Oil) · Total: ₹500 · Paid: ₹300'
      },
      {
        lang: 'Hinglish',
        text: 'Sunita Verma ne 2 kg Toor Dal liya 280 ka, 200 de diye',
        hint: 'Customer: Sunita · Product: Toor Dal · 2 kg · Outstanding: ₹80'
      }
    ],
    stock: [
      {
        lang: 'Hinglish',
        text: '50 kg Atta delivery aayi Rajdhani Flour Mills se',
        hint: 'Product: Wheat Flour (Atta) · Qty: 50 kg · Vendor: Rajdhani'
      },
      {
        lang: 'English',
        text: 'Parle-G 20 box received from Amul vendor',
        hint: 'Product: Parle-G · Qty: 20 box · Vendor: Amul'
      },
      {
        lang: 'Gujarati',
        text: '10 litre Groundnut Oil aavyu Ruchi Oil Industries thi',
        hint: 'Product: Groundnut Oil · Qty: 10 L · Vendor: Ruchi Oil'
      }
    ],
    payment: [
      {
        lang: 'Hinglish',
        text: 'Ramesh Sharma ne 800 rupaye cash de diye',
        hint: 'Customer: Ramesh · Amount: ₹800'
      },
      {
        lang: 'Gujarati / English',
        text: 'Dhanraj Grocers paid 4500 via UPI GPay',
        hint: 'Customer: Dhanraj Grocers · Amount: ₹4500'
      }
    ],
    feedback: [
      {
        lang: 'Hinglish',
        text: 'Ramesh Sharma says Atta quality is very fresh and excellent, 5 stars',
        hint: 'Customer: Ramesh · Rating: 5 Stars · Positive feedback'
      },
      {
        lang: 'English',
        text: 'Dhanraj Grocers gave 3 stars delivery was delayed by one hour',
        hint: 'Customer: Dhanraj Grocers · Rating: 3 Stars · Needs follow-up'
      }
    ]
  };

  // ── Check Browser Speech API Support ───────────────────────
  function isSupported() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  // ── Speech Synthesis (TTS Voice Readout) ───────────────────
  function speakText(text, lang = 'hi-IN') {
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang || 'en-IN';
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch (_) {}
  }

  // ── Finalize recognized speech buffer & trigger entity extraction ──
  function _finalizeSpeech(mode, callback) {
    if (_silenceTimer) {
      clearTimeout(_silenceTimer);
      _silenceTimer = null;
    }
    const finalText = (_accumulatedFinal || '').trim();
    _accumulatedFinal = '';
    if (finalText) {
      _showTranscriptBox('✅ Recognized: "' + finalText + '"', true);
      const extracted = extractEntities(finalText, mode);
      extracted._transcript = finalText;
      extracted._simulated = false;
      stop(false);
      if (callback) callback(extracted, finalText, true);
    } else {
      stop(false);
    }
  }

  // ── Public: start Voice Recognition ───────────────────────
  /**
   * Start voice recognition with Web Speech API or friendly simulated fallback.
   * @param {'sale'|'stock'|'payment'|'feedback'} mode
   * @param {Function} callback — called with (extracted, transcript, isFinal)
   */
  function start(mode, callback) {
    _activeMode = mode;
    _activeCallback = callback;
    _accumulatedFinal = '';
    if (_silenceTimer) {
      clearTimeout(_silenceTimer);
      _silenceTimer = null;
    }

    _removeFallback();

    if (!isSupported()) {
      _showFallback(mode, callback, 'Browser microphone API not supported in this browser. You can use speech simulation or presets below.');
      return;
    }

    // Safely abort and reset any existing or stale recognition instance
    if (_recognition) {
      try {
        _recognition.abort();
      } catch (e) {}
      _recognition = null;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    try {
      _recognition = new SpeechRec();
    } catch (e) {
      _showFallback(mode, callback, 'Could not initialize speech recognition. Using simulation.');
      return;
    }

    const currentAppLang = (typeof Auth !== 'undefined' && Auth.getLang()) || 'en';
    const lang = LANG_MAP[currentAppLang] || 'en-IN';
    _recognition.lang = lang;
    _recognition.continuous = true;
    _recognition.interimResults = true;
    _recognition.maxAlternatives = 3;

    _recognition.onstart = () => {
      _isListening = true;
      _updateMicUI(true);
      _showTranscriptBox('🎤 Listening… Speak naturally in Hindi, English or Gujarati.');
    };

    _recognition.onresult = (event) => {
      let interimText = '';
      let newFinalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          newFinalChunk += (newFinalChunk ? ' ' : '') + result[0].transcript.trim();
        } else {
          interimText += result[0].transcript;
        }
      }

      if (newFinalChunk) {
        _accumulatedFinal = (_accumulatedFinal ? _accumulatedFinal + ' ' + newFinalChunk : newFinalChunk).trim();
      }

      const streamDisplay = (_accumulatedFinal + (interimText ? ' ' + interimText : '')).trim();

      if (streamDisplay) {
        _showTranscriptBox('🎤 ' + streamDisplay + '…', false);
        callback(null, streamDisplay, false);
      }

      // Allow natural speech pauses: 3.5s of silence before automatic finalization
      if (_silenceTimer) {
        clearTimeout(_silenceTimer);
        _silenceTimer = null;
      }

      if (_accumulatedFinal) {
        _silenceTimer = setTimeout(() => {
          _finalizeSpeech(mode, callback);
        }, 3500);
      }
    };

    _recognition.onerror = (event) => {
      if (event.error === 'aborted') {
        _showTranscriptBox('ℹ️ Speech recognition stopped.', false);
        return;
      }

      // If browser fires no-speech while we have accumulated words, finalize gracefully
      if (event.error === 'no-speech' && _accumulatedFinal.trim()) {
        _finalizeSpeech(mode, callback);
        return;
      }

      _isListening = false;
      _updateMicUI(false);
      _recognition = null;

      const msg = {
        'no-speech': 'No speech was detected. Please try again or use the presets.',
        'audio-capture': 'Microphone not detected. Please verify your audio hardware.',
        'not-allowed': 'Microphone permission denied by browser. Simulated voice input is enabled below.',
        'network': 'Network error during speech recognition. You can type or use simulated presets.'
      }[event.error] || ('Voice note: ' + event.error);

      _showTranscriptBox('ℹ️ ' + msg, true);
      _showFallback(mode, callback, msg);
    };

    _recognition.onend = () => {
      // If browser terminates session while speech was accumulated, finalize it
      if (_accumulatedFinal && _accumulatedFinal.trim()) {
        _finalizeSpeech(mode, callback);
        return;
      }
      _isListening = false;
      _updateMicUI(false);
      _recognition = null;
    };

    try {
      _recognition.start();
    } catch (e) {
      _isListening = false;
      _updateMicUI(false);
      _recognition = null;
      _showFallback(mode, callback, 'Microphone start error. Simulated voice enabled.');
    }
  }

  // ── Public: stop Voice Recognition ────────────────────────
  function stop(commit = true) {
    if (_silenceTimer) {
      clearTimeout(_silenceTimer);
      _silenceTimer = null;
    }
    if (commit && _accumulatedFinal.trim() && _activeMode && _activeCallback) {
      const mode = _activeMode;
      const callback = _activeCallback;
      _finalizeSpeech(mode, callback);
      return;
    }
    _accumulatedFinal = '';
    if (_recognition) {
      try { _recognition.stop(); } catch (_) {}
      _recognition = null;
    }
    _isListening = false;
    _updateMicUI(false);
  }

  // ── Entity Extraction ─────────────────────────────────────
  /**
   * Extract structured business entities from speech transcript.
   * @param {string} text
   * @param {'sale'|'stock'|'payment'|'feedback'} mode
   * @returns {object}
   */
  function extractEntities(text, mode) {
    if (!text) return {};
    const t = text.trim();

    switch (mode) {
      case 'sale':     return _extractSale(t);
      case 'stock':    return _extractStock(t);
      case 'payment':  return _extractPayment(t);
      case 'feedback': return _extractFeedback(t);
      default:         return { _raw: t };
    }
  }

  // ── Number & Quantity Parsing ─────────────────────────────
  function _findNumbers(text) {
    const results = [];
    const digitRe = /(?:₹\s*)?(\d+(?:\.\d+)?)/g;
    let m;
    while ((m = digitRe.exec(text)) !== null) {
      const val = parseFloat(m[1]);
      if (!isNaN(val)) results.push({ value: val, index: m.index, raw: m[0] });
    }
    for (const [word, val] of Object.entries(WORD_NUMBERS)) {
      const idx = text.toLowerCase().indexOf(word);
      if (idx !== -1) {
        const alreadyCovered = results.some(r => idx >= r.index && idx < r.index + r.raw.length);
        if (!alreadyCovered) {
          results.push({ value: val, index: idx, raw: word });
        }
      }
    }
    return results.sort((a, b) => a.index - b.index);
  }

  /**
   * Word-boundary unit detection so words like "liya" do not match unit 'l'!
   */
  function _findUnit(text) {
    const lower = text.toLowerCase();
    for (const u of UNITS_LIST) {
      // Must match standalone word or immediately following a number (e.g. "5kg" or "5 kg")
      const pattern = new RegExp('(?:^|\\s|\\d)(' + u + ')(?:$|\\s|[.,;])', 'i');
      const match = pattern.exec(lower);
      if (match) {
        const idx = match.index + match[0].indexOf(match[1]);
        return { unit: match[1], normalised: UNIT_NORMALIZE[match[1]] || match[1], index: idx };
      }
    }
    return null;
  }

  /**
   * Strip trailing action verbs from extracted product names
   */
  function _cleanProduct(name) {
    if (!name) return '';
    const stopVerbs = [
      'liya', 'liye', 'li', 'le liya', 'leliya', 'diya', 'diye', 'de diye', 'dediye',
      'aaya', 'aayi', 'aaye', 'aavyu', 'lidhu', 'lidho', 'aapiya', 'aapi didha', 'chukvya',
      'kharidya', 'khareeda', 'bought', 'took', 'purchased', 'packet', 'packets',
      'dabba', 'dabbaa', 'ka', 'ke', 'ki', 'nu', 'no', 'ne'
    ];
    let cleaned = name.trim();
    for (const verb of stopVerbs) {
      const re = new RegExp('\\b' + verb + '\\b', 'gi');
      cleaned = cleaned.replace(re, '').trim();
    }
    return cleaned.replace(/\s+/g, ' ').trim();
  }

  /**
   * Match product against known AppData inventory
   */
  function _matchProduct(text) {
    if (typeof AppData === 'undefined' || !AppData.inventory) return null;
    const lower = text.toLowerCase();

    const aliases = {
      'atta': 'i1', 'aata': 'i1', 'wheat flour': 'i1', 'flour': 'i1', 'gehun': 'i1', 'ghau': 'i1',
      'rice': 'i2', 'chawal': 'i2', 'basmati': 'i2', 'chokha': 'i2',
      'sugar': 'i3', 'cheeni': 'i3', 'chini': 'i3', 'shakkar': 'i3', 'khand': 'i3',
      'toor dal': 'i4', 'toor': 'i4', 'arhar': 'i4', 'tuver': 'i4',
      'chana dal': 'i5', 'chana': 'i5',
      'groundnut oil': 'i6', 'moongfali tel': 'i6', 'tel': 'i6', 'sing tel': 'i6', 'oil': 'i6',
      'sunflower oil': 'i7',
      'chilli powder': 'i8', 'mirchi': 'i8', 'red chilli': 'i8', 'marchu': 'i8', 'lal mirch': 'i8',
      'haldi': 'i9', 'turmeric': 'i9', 'haldar': 'i9',
      'dhania': 'i10', 'coriander': 'i10', 'dhana': 'i10',
      'ghee': 'i11', 'desi ghee': 'i11',
      'besan': 'i12', 'chickpea flour': 'i12',
      'gur': 'i13', 'jaggery': 'i13', 'gud': 'i13', 'gol': 'i13',
      'ladoo': 'i14', 'laddoo': 'i14', 'motichur': 'i14',
      'kaju katli': 'i15', 'kaju': 'i15',
      'salt': 'i16', 'namak': 'i16', 'meetha': 'i16',
      'moong dal': 'i17', 'moong': 'i17',
      'poha': 'i18', 'flattened rice': 'i18', 'pauva': 'i18',
      'mithai': 'i14' // map generic sweets to Ladoo or sweets category
    };

    for (const [alias, id] of Object.entries(aliases)) {
      const wordMatch = new RegExp('\\b' + alias + '\\b', 'i');
      if (wordMatch.test(lower)) {
        if (id) {
          const item = AppData.inventory.find(i => i.id === id);
          if (item) return { name: item.name, id: item.id };
        }
        return { name: alias, id: null };
      }
    }

    for (const item of AppData.inventory) {
      if (lower.includes(item.name.toLowerCase())) {
        return { name: item.name, id: item.id };
      }
      if (item.nameHi && lower.includes(item.nameHi.toLowerCase())) {
        return { name: item.name, id: item.id };
      }
      if (item.nameGu && lower.includes(item.nameGu.toLowerCase())) {
        return { name: item.name, id: item.id };
      }
    }
    return null;
  }

  // ── Sale Entity Extraction ────────────────────────────────
  function _extractSale(text) {
    const result = {
      customer: '',
      product: '',
      productId: '',
      qty: 1,
      unit: 'kg',
      total: 0,
      paid: 0,
      outstanding: 0,
      _questions: []
    };

    const lower = text.toLowerCase();

    // 1. Customer Name extraction
    // Hinglish: "Ramesh ne"
    let cMatch = text.match(/^([A-Za-z\s\u0900-\u097F\u0A80-\u0AFF]+?)\s+ne\b/i);
    // Gujarati: "Suresh bhai e"
    if (!cMatch) cMatch = text.match(/^([A-Za-z\s\u0900-\u097F\u0A80-\u0AFF]+?)\s+e\b/i);
    // English: "Ramesh bought"
    if (!cMatch) cMatch = text.match(/^([A-Za-z\s]+?)\s+bought\b/i);
    if (cMatch) {
      result.customer = cMatch[1].trim();
    } else {
      const firstCap = text.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
      if (firstCap) result.customer = firstCap[1].trim();
      else result.customer = 'Walk-in Customer';
    }

    // 2. Quantity & Unit
    const unitMatch = _findUnit(text);
    if (unitMatch) {
      result.unit = unitMatch.normalised;
      const beforeUnit = text.slice(0, unitMatch.index).trim();
      const numMatch = beforeUnit.match(/(\d+(?:\.\d+)?)\s*$/);
      if (numMatch) {
        result.qty = parseFloat(numMatch[1]);
      } else {
        const nums = _findNumbers(beforeUnit);
        if (nums.length > 0) result.qty = nums[nums.length - 1].value;
      }
    } else {
      // Check for standalone quantity (e.g., "2 packet", "5 dabba", or direct digit before product)
      const qtyDirect = text.match(/\b(\d+(?:\.\d+)?)\s+(?:packet|box|pcs|dabba|nag)\b/i);
      if (qtyDirect) {
        result.qty = parseFloat(qtyDirect[1]);
        result.unit = 'pcs';
      }
    }

    // 3. Total Sale Amount
    // "ne 2000 ka", "500 nu", "for 500 rupees", "2000 ka mithai"
    const neKaMatch = text.match(/(?:ne|e)?\s*([\d,]+)\s*(?:ka|nu|rupaye|rupees|rs\.?|inr)\b/i);
    if (neKaMatch) {
      result.total = parseFloat(neKaMatch[1].replace(/,/g, ''));
    }

    // 4. Paid Amount
    // "1200 de diye", "1200 diya", "300 aapi didha", "paid 1200", "1200 cash"
    const paidMatch = text.match(/([\d,]+)\s*(?:de\s+di(?:ye|ya)|diya|diye|aapi(?:ya|\s+didha)|chukvya|cash)/i);
    if (paidMatch) {
      result.paid = parseFloat(paidMatch[1].replace(/,/g, ''));
    } else {
      const paidEng = text.match(/paid\s*([\d,]+)/i);
      if (paidEng) result.paid = parseFloat(paidEng[1].replace(/,/g, ''));
    }

    // Check full payment phrases
    if (/pura\s+(?:payment|paisa|aapi|chukvi)|full\s+(?:payment|paid)|fully\s+paid|pura\s+paid/i.test(lower)) {
      if (result.total > 0) result.paid = result.total;
    }
    // Check zero payment / credit phrases
    if (/kuch\s+nahi|baaki\s+hai|baki\s+chhe|udhari|credit|unpaid/i.test(lower)) {
      result.paid = 0;
    }

    // 5. Product Identification
    // Try after "ka" or "nu": "2000 ka mithai liya"
    const prodRegex = /(?:ka|nu)\s+([a-zA-Z\u0900-\u097F\u0A80-\u0AFF\s]+?)(?:liya|lidhu|le\s+liya|diya|$|,)/i;
    const prodAfterKa = text.match(prodRegex);
    if (prodAfterKa) {
      const cleaned = _cleanProduct(prodAfterKa[1]);
      if (cleaned && cleaned.length > 1) result.product = cleaned;
    }

    // Try inventory match
    const matched = _matchProduct(text);
    if (matched) {
      result.product = matched.name;
      result.productId = matched.id;
      const invItem = (typeof AppData !== 'undefined' && AppData.inventory) ? AppData.inventory.find(i => i.id === matched.id) : null;
      if (invItem && !unitMatch) {
        result.unit = invItem.unit;
      }
      if (result.total === 0 && invItem) {
        result.total = (invItem.sellPrice || 0) * (result.qty || 1);
      }
    }

    // Fallback product cleanup
    if (!result.product) {
      result.product = 'General Store Item';
    }

    // If total still 0 and paid was given as only amount
    if (result.total === 0 && result.paid > 0) {
      result.total = result.paid;
    }

    // Fallback amount distribution if only 2 numbers were mentioned
    if (result.total === 0 && result.paid === 0) {
      const nums = _findNumbers(text).filter(n => n.value !== result.qty);
      if (nums.length >= 2) {
        result.total = nums[0].value;
        result.paid = nums[1].value;
      } else if (nums.length === 1) {
        result.total = nums[0].value;
        result.paid = nums[0].value;
      }
    }

    // Calculate outstanding
    result.outstanding = Math.max(0, result.total - result.paid);

    // 6. Clarification questions if unclear
    if (result.total === 0) {
      result._questions.push('Total sale amount was not detected. Please verify total ₹.');
    }
    if (!result.productId) {
      result._questions.push(`Product "${result.product}" is not linked to inventory. Please select inventory product.`);
    }
    if (!unitMatch) {
      result._questions.push(`Unit defaulted to ${result.unit}. Please check if kg, litre or pieces.`);
    }
    if (result.outstanding > 0) {
      result._questions.push(`Outstanding balance of ₹${result.outstanding} will be recorded in customer Khata.`);
    }

    return result;
  }

  // ── Stock Extraction (Incoming Delivery) ───────────────────
  function _extractStock(text) {
    const result = {
      product: '',
      productId: '',
      qty: 10,
      unit: 'kg',
      vendor: '',
      _questions: []
    };

    // 1. Unit & Qty
    const unitMatch = _findUnit(text);
    if (unitMatch) {
      result.unit = unitMatch.normalised;
      const beforeUnit = text.slice(0, unitMatch.index).trim();
      const numMatch = beforeUnit.match(/(\d+(?:\.\d+)?)\s*$/);
      if (numMatch) result.qty = parseFloat(numMatch[1]);
      else {
        const nums = _findNumbers(beforeUnit);
        if (nums.length > 0) result.qty = nums[nums.length - 1].value;
      }
    } else {
      const nums = _findNumbers(text);
      if (nums.length > 0) result.qty = nums[0].value;
    }

    // 2. Vendor ("X se", "from X", "vendor X")
    const seMatch = text.match(/([A-Za-z\s&]+?)\s+(?:se|thi|from|vendor)\b/i);
    if (seMatch) {
      result.vendor = seMatch[1].replace(/\b(?:delivery|aayi|aaya|stock|received)\b/gi, '').trim();
    } else {
      const fromMatch = text.match(/(?:from|vendor)\s+([A-Za-z\s&]+)/i);
      if (fromMatch) result.vendor = fromMatch[1].trim();
    }

    // 3. Product
    const matched = _matchProduct(text);
    if (matched) {
      result.product = matched.name;
      result.productId = matched.id;
      const invItem = (typeof AppData !== 'undefined' && AppData.inventory) ? AppData.inventory.find(i => i.id === matched.id) : null;
      if (invItem && !unitMatch) result.unit = invItem.unit;
    } else {
      // General match
      const pMatch = text.match(/(?:\d+\s*\w+\s+)?([A-Za-z]+)\s+(?:delivery|aaya|aayi|received)/i);
      if (pMatch) result.product = _cleanProduct(pMatch[1]);
    }

    if (!result.vendor) {
      result.vendor = 'General Supplier';
      result._questions.push('Vendor name not specified. Defaulted to General Supplier.');
    }
    if (!result.productId) {
      result._questions.push('Please confirm which inventory item this incoming stock belongs to.');
    }

    return result;
  }

  // ── Payment Extraction ────────────────────────────────────
  function _extractPayment(text) {
    const result = {
      customer: '',
      paid: 0,
      mode: 'cash',
      _questions: []
    };

    // Customer
    const neMatch = text.match(/^([A-Za-z\s]+?)\s+(?:ne|e|paid)\b/i);
    if (neMatch) result.customer = neMatch[1].trim();
    else {
      const firstCap = text.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
      if (firstCap) result.customer = firstCap[1].trim();
    }

    // Amount
    const nums = _findNumbers(text);
    if (nums.length > 0) {
      result.paid = nums[nums.length - 1].value;
    }

    // Mode
    if (/upi|gpay|phonepe|paytm|online/i.test(text)) result.mode = 'upi';
    else if (/cheque|check/i.test(text)) result.mode = 'cheque';
    else result.mode = 'cash';

    if (!result.customer) result._questions.push('Please verify customer name.');
    if (result.paid === 0) result._questions.push('Payment amount was not detected. Enter amount.');

    return result;
  }

  // ── Feedback Extraction ───────────────────────────────────
  function _extractFeedback(text) {
    const result = {
      customer: 'Customer',
      product: 'General',
      rating: 5,
      comment: text,
      _questions: []
    };

    const firstWord = text.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/);
    if (firstWord) result.customer = firstWord[1].trim();

    const starMatch = text.match(/(\d)\s*(?:stars?|star|\/5|out of 5)/i);
    if (starMatch) result.rating = Math.min(5, Math.max(1, parseInt(starMatch[1])));
    else if (/bad|worst|poor|late|damaged|kharab/i.test(text)) result.rating = 2;
    else if (/excellent|great|good|accha|fresh|best|super/i.test(text)) result.rating = 5;

    const matched = _matchProduct(text);
    if (matched) {
      result.product = matched.name;
      result.productId = matched.id;
    }

    return result;
  }

  // ── Editable Confirmation Card ────────────────────────────
  /**
   * Display an editable confirmation card before saving voice record.
   * @param {object} extracted
   * @param {'sale'|'stock'|'payment'|'feedback'} mode
   * @param {Function} onConfirm
   * @param {Function} onCancel
   */
  function showConfirmation(extracted, mode, onConfirm, onCancel) {
    const existing = document.getElementById('voice-confirm-modal');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'voice-confirm-modal';
    overlay.style.cssText = `
      position:fixed;inset:0;background:rgba(30,15,60,0.65);z-index:9999;
      display:flex;align-items:center;justify-content:center;padding:1rem;
      backdrop-filter:blur(3px);animation:fadeIn 0.2s ease;
    `;

    const card = document.createElement('div');
    card.style.cssText = `
      background:#ffffff;border-radius:18px;padding:1.6rem 1.8rem;width:100%;max-width:520px;
      box-shadow:0 12px 40px rgba(84,38,168,0.28);max-height:92vh;overflow-y:auto;
      border-top:6px solid #5426A8;
    `;

    const transcript = extracted._transcript || '';
    const isSimulated = !!extracted._simulated;
    const modeTitles = {
      sale: '🛒 Confirm Customer Sale',
      stock: '📥 Confirm Incoming Stock',
      payment: '💰 Confirm Payment Record',
      feedback: '⭐ Confirm Customer Feedback'
    };

    const questionsHtml = (extracted._questions && extracted._questions.length > 0)
      ? `<div style="background:#FFFBEB;border:1px solid #FCD34D;border-radius:10px;padding:10px 14px;margin-bottom:14px;font-size:0.83rem;color:#92400E;">
          <strong>💬 Voice Assistant Note:</strong><br>
          ${extracted._questions.map(q => `• ${q}`).join('<br>')}
         </div>`
      : '';

    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1rem;">
        <h3 style="color:#5426A8;font-size:1.18rem;margin:0;font-weight:700;">
          ${modeTitles[mode] || 'Confirm Details'}
        </h3>
        <span style="font-size:0.75rem;padding:3px 10px;border-radius:999px;font-weight:700;background:${isSimulated ? '#FEF3C7' : '#DCFCE7'};color:${isSimulated ? '#B45309' : '#15803D'};">
          ${isSimulated ? '⌨️ Simulated Voice' : '🎙️ Microphone Input'}
        </span>
      </div>

      ${transcript ? `
        <div style="background:#EDE9FB;border-radius:10px;padding:10px 14px;margin-bottom:12px;font-size:0.86rem;color:#351573;border-left:4px solid #5426A8;">
          <strong>Recognized Speech:</strong> "${transcript}"
        </div>
      ` : ''}

      ${questionsHtml}

      <div style="font-size:0.78rem;color:#6B7280;margin-bottom:0.75rem;display:flex;align-items:center;justify-content:space-between;">
        <span>🎙️ Tap any field's mic to update it by voice</span>
        <span id="vc-fallback-note" style="display:none;color:#B45309;font-weight:600;">Manual typing enabled</span>
      </div>

      <form id="voice-confirm-form">
        ${_buildFormFields(extracted, mode)}

        <div style="display:flex;gap:12px;margin-top:1.4rem;">
          <button type="submit" id="voice-confirm-submit" style="
            flex:1;padding:11px 16px;background:linear-gradient(135deg, #5426A8, #7B52D3);color:#fff;
            border:none;border-radius:10px;font-size:0.96rem;font-weight:700;cursor:pointer;box-shadow:0 4px 14px rgba(84,38,168,0.3);">
            ✓ Confirm & Save
          </button>
          <button type="button" id="voice-cancel-btn" style="
            padding:11px 20px;background:#F3F4F6;color:#4B5563;border:1px solid #E5E7EB;
            border-radius:10px;font-size:0.96rem;font-weight:600;cursor:pointer;">
            ✕ Cancel
          </button>
        </div>
      </form>
    `;

    overlay.appendChild(card);
    document.body.appendChild(overlay);

    // Dynamic auto-calculate for sale mode
    const totalInput = card.querySelector('#vc-total');
    const paidInput = card.querySelector('#vc-paid');
    const outInput = card.querySelector('#vc-outstanding');
    function recalc() {
      const t = parseFloat(totalInput?.value) || 0;
      const p = parseFloat(paidInput?.value) || 0;
      if (outInput) outInput.value = Math.max(0, t - p).toFixed(2);
    }
    if (mode === 'sale') {
      totalInput?.addEventListener('input', recalc);
      paidInput?.addEventListener('input', recalc);
    }

    // Active recognition instance for individual field edits
    let _fieldRec = null;

    function stopFieldRec() {
      if (_fieldRec) {
        try { _fieldRec.abort(); } catch (_) {}
        _fieldRec = null;
      }
      card.querySelectorAll('.vc-field-mic-btn').forEach(b => {
        b.dataset.active = 'false';
        b.innerHTML = '🎙️';
        b.style.background = 'linear-gradient(135deg, #5426A8, #7B52D3)';
        b.style.boxShadow = '0 2px 6px rgba(84,38,168,0.25)';
      });
    }

    function enableManualFallback() {
      card.querySelectorAll('input:not(#vc-outstanding), textarea').forEach(el => {
        el.removeAttribute('readonly');
        el.style.background = '#FFFFFF';
        el.style.cursor = 'text';
      });
      card.querySelectorAll('select').forEach(el => {
        el.style.pointerEvents = 'auto';
        el.style.background = '#FFFFFF';
      });
      const note = card.querySelector('#vc-fallback-note');
      if (note) note.style.display = 'inline-block';
    }

    if (!isSupported()) {
      enableManualFallback();
    }

    // Attach click events to field mic buttons
    card.querySelectorAll('.vc-field-mic-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const targetId = btn.dataset.target;
        const targetType = btn.dataset.type;
        const targetEl = card.querySelector('#' + targetId);
        const feedbackEl = card.querySelector('#' + targetId + '-feedback');

        if (!targetEl) return;

        // Toggle: if this field mic is already active, stop it
        if (_fieldRec && btn.dataset.active === 'true') {
          stopFieldRec();
          if (feedbackEl) feedbackEl.style.display = 'none';
          return;
        }

        stopFieldRec();

        if (!isSupported()) {
          enableManualFallback();
          if (feedbackEl) {
            feedbackEl.style.display = 'block';
            feedbackEl.innerHTML = '<span style="color:#B45309;">Voice not supported. Keyboard editing enabled.</span>';
          }
          return;
        }

        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        try {
          _fieldRec = new SpeechRec();
        } catch (_) {
          enableManualFallback();
          return;
        }

        const currentAppLang = (typeof Auth !== 'undefined' && Auth.getLang()) || 'en';
        _fieldRec.lang = LANG_MAP[currentAppLang] || 'en-IN';
        _fieldRec.continuous = false;
        _fieldRec.interimResults = false;
        _fieldRec.maxAlternatives = 3;

        _fieldRec.onstart = () => {
          btn.dataset.active = 'true';
          btn.innerHTML = '⏳';
          btn.style.background = '#7B52D3';
          btn.style.boxShadow = '0 0 10px #7B52D3';
          if (feedbackEl) {
            feedbackEl.style.display = 'block';
            feedbackEl.innerHTML = '<span style="color:#5426A8;font-weight:600;">🎙️ Listening… Speak value</span>';
          }
        };

        _fieldRec.onresult = (event) => {
          const heard = event.results[0][0].transcript.trim();
          btn.dataset.active = 'false';
          btn.innerHTML = '🎙️';
          btn.style.background = 'linear-gradient(135deg, #5426A8, #7B52D3)';
          btn.style.boxShadow = '0 2px 6px rgba(84,38,168,0.25)';

          if (feedbackEl) {
            feedbackEl.style.display = 'block';
            feedbackEl.innerHTML = `<span style="color:#3A1878;font-weight:600;">Heard: "${heard}"</span>`;
          }

          let matched = false;

          if (targetType === 'number') {
            const nums = _findNumbers(heard);
            if (nums.length > 0) {
              targetEl.value = nums[0].value;
              matched = true;
              if (mode === 'sale') recalc();
            }
          } else if (targetType === 'unit') {
            const u = _findUnit(heard);
            if (u) {
              targetEl.value = u.normalised;
              matched = true;
            }
          } else if (targetType === 'product') {
            const p = _matchProduct(heard);
            if (p) {
              targetEl.value = p.id;
              matched = true;
            } else {
              for (let opt of targetEl.options) {
                if (opt.text.toLowerCase().includes(heard.toLowerCase()) || heard.toLowerCase().includes(opt.text.toLowerCase())) {
                  targetEl.value = opt.value;
                  matched = true;
                  break;
                }
              }
            }
          } else if (targetType === 'customer' || targetType === 'vendor' || targetType === 'text') {
            if (heard.length > 0) {
              targetEl.value = heard;
              matched = true;
            }
          } else if (targetType === 'rating') {
            const nums = _findNumbers(heard);
            if (nums.length > 0 && nums[0].value >= 1 && nums[0].value <= 5) {
              targetEl.value = Math.round(nums[0].value);
              matched = true;
            }
          } else if (targetType === 'payment-mode') {
            const h = heard.toLowerCase();
            if (h.includes('cash') || h.includes('nagad') || h.includes('rokad')) {
              targetEl.value = 'cash'; matched = true;
            } else if (h.includes('upi') || h.includes('gpay') || h.includes('paytm') || h.includes('phonepe') || h.includes('online')) {
              targetEl.value = 'upi'; matched = true;
            } else if (h.includes('cheque') || h.includes('check')) {
              targetEl.value = 'cheque'; matched = true;
            }
          }

          if (matched) {
            setTimeout(() => {
              if (feedbackEl) {
                feedbackEl.innerHTML = `<span style="color:#15803D;font-weight:600;">✓ Updated: "${heard}"</span>`;
                setTimeout(() => { if (feedbackEl) feedbackEl.style.display = 'none'; }, 2500);
              }
            }, 400);
          } else {
            setTimeout(() => {
              if (feedbackEl) {
                feedbackEl.innerHTML = '<span style="color:#B45309;font-weight:600;">Didn\'t catch that, tap the mic and try again.</span>';
              }
            }, 400);
          }
        };

        _fieldRec.onerror = (event) => {
          btn.dataset.active = 'false';
          btn.innerHTML = '🎙️';
          btn.style.background = 'linear-gradient(135deg, #5426A8, #7B52D3)';
          btn.style.boxShadow = '0 2px 6px rgba(84,38,168,0.25)';

          if (event.error === 'not-allowed' || event.error === 'network' || event.error === 'audio-capture') {
            enableManualFallback();
            if (feedbackEl) {
              feedbackEl.style.display = 'block';
              feedbackEl.innerHTML = `<span style="color:#B45309;">Mic ${event.error}. Keyboard editing enabled.</span>`;
            }
          } else if (event.error === 'no-speech') {
            if (feedbackEl) {
              feedbackEl.style.display = 'block';
              feedbackEl.innerHTML = '<span style="color:#B45309;">No speech detected. Tap mic to try again.</span>';
            }
          }
        };

        _fieldRec.onend = () => {
          btn.dataset.active = 'false';
          btn.innerHTML = '🎙️';
          btn.style.background = 'linear-gradient(135deg, #5426A8, #7B52D3)';
          btn.style.boxShadow = '0 2px 6px rgba(84,38,168,0.25)';
          _fieldRec = null;
        };

        try {
          _fieldRec.start();
        } catch (_) {
          enableManualFallback();
        }
      });
    });

    // Close handlers
    const cancelAction = () => {
      stopFieldRec();
      overlay.remove();
      if (onCancel) onCancel();
    };
    document.getElementById('voice-cancel-btn').onclick = cancelAction;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cancelAction(); });

    // Submit handler
    document.getElementById('voice-confirm-form').onsubmit = (e) => {
      e.preventDefault();
      stopFieldRec();
      const finalData = _collectFormData(card, mode, transcript);
      overlay.remove();
      if (onConfirm) onConfirm(finalData);
    };
  }

  function _buildFormFields(data, mode) {
    const inventoryOptions = (typeof AppData !== 'undefined' && AppData.inventory)
      ? AppData.inventory.map(i => {
          const isSelected = (data.productId === i.id) ||
            (data.product && (i.name.toLowerCase() === data.product.toLowerCase() || i.name.toLowerCase().includes(data.product.toLowerCase())));
          return `<option value="${i.id}" ${isSelected ? 'selected' : ''}>${i.name} (${i.unit} · ₹${i.sellPrice})</option>`;
        }).join('')
      : '';

    const unitOptions = ['kg', 'g', 'litre', 'ml', 'pcs', 'box', 'packet', 'bag', 'dozen']
      .map(u => `<option value="${u}" ${data.unit === u ? 'selected' : ''}>${u}</option>`).join('');

    const field = (id, labelText, value, type = 'text', extra = '', fieldType = 'text') => {
      const isAuto = id === 'vc-outstanding';
      const bgStyle = isAuto ? 'background:#F9FAFB;color:#DC2626;font-weight:700;' : 'background:#FAF8FF;color:#1F2937;';
      return `
      <div style="margin-bottom:0.75rem;">
        <label style="display:block;font-size:0.83rem;font-weight:700;color:#374151;margin-bottom:0.25rem;">${labelText}</label>
        <div style="display:flex;align-items:center;gap:8px;">
          <input id="${id}" type="${type}" value="${value != null ? value : ''}" readonly ${extra}
            style="flex:1;width:100%;padding:0.6rem 0.8rem;border:1.5px solid #D4CAF5;border-radius:8px;font-size:0.92rem;outline:none;box-sizing:border-box;${bgStyle}"
            onfocus="this.style.borderColor='#5426A8'" onblur="this.style.borderColor='#D4CAF5'">
          ${!isAuto ? `
            <button type="button" class="vc-field-mic-btn" data-target="${id}" data-type="${fieldType}" title="Tap to speak and edit"
              style="width:36px;height:36px;min-width:36px;border-radius:50%;border:none;background:linear-gradient(135deg, #5426A8, #7B52D3);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:0.95rem;box-shadow:0 2px 6px rgba(84,38,168,0.25);transition:transform 0.15s,box-shadow 0.15s;">
              🎙️
            </button>
          ` : ''}
        </div>
        <div id="${id}-feedback" style="font-size:0.75rem;margin-top:3px;display:none;min-height:16px;"></div>
      </div>`;
    };

    const selectField = (id, labelText, options, fieldType = 'select') => `
      <div style="margin-bottom:0.75rem;">
        <label style="display:block;font-size:0.83rem;font-weight:700;color:#374151;margin-bottom:0.25rem;">${labelText}</label>
        <div style="display:flex;align-items:center;gap:8px;">
          <select id="${id}"
            style="flex:1;width:100%;padding:0.6rem 0.8rem;border:1.5px solid #D4CAF5;border-radius:8px;font-size:0.92rem;outline:none;box-sizing:border-box;background:#FAF8FF;color:#1F2937;pointer-events:none;">
            ${options}
          </select>
          <button type="button" class="vc-field-mic-btn" data-target="${id}" data-type="${fieldType}" title="Tap to speak and edit"
            style="width:36px;height:36px;min-width:36px;border-radius:50%;border:none;background:linear-gradient(135deg, #5426A8, #7B52D3);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:0.95rem;box-shadow:0 2px 6px rgba(84,38,168,0.25);transition:transform 0.15s,box-shadow 0.15s;">
            🎙️
          </button>
        </div>
        <div id="${id}-feedback" style="font-size:0.75rem;margin-top:3px;display:none;min-height:16px;"></div>
      </div>`;

    if (mode === 'sale') {
      return `
        ${field('vc-customer', 'Customer Name *', data.customer || '', 'text', '', 'customer')}
        ${selectField('vc-product', 'Product *', inventoryOptions || `<option value="">${data.product || 'Select product'}</option>`, 'product')}
        <div style="display:flex;gap:10px;">
          <div style="flex:1;">${field('vc-qty', 'Quantity *', data.qty != null ? data.qty : 1, 'number', 'min="0.01" step="0.01"', 'number')}</div>
          <div style="width:140px;">${selectField('vc-unit', 'Unit *', unitOptions, 'unit')}</div>
        </div>
        <div style="display:flex;gap:10px;">
          <div style="flex:1;">${field('vc-total', 'Total Amount ₹ *', data.total || 0, 'number', 'min="0" step="0.01"', 'number')}</div>
          <div style="flex:1;">${field('vc-paid', 'Amount Paid ₹ *', data.paid || 0, 'number', 'min="0" step="0.01"', 'number')}</div>
        </div>
        ${field('vc-outstanding', 'Outstanding Balance ₹ (Auto-calculated)', data.outstanding != null ? data.outstanding : 0, 'number', 'style="background:#F9FAFB;color:#DC2626;font-weight:700;"')}
      `;
    }

    if (mode === 'stock') {
      return `
        ${selectField('vc-product', 'Product *', inventoryOptions || `<option value="">${data.product || 'Select product'}</option>`, 'product')}
        <div style="display:flex;gap:10px;">
          <div style="flex:1;">${field('vc-qty', 'Quantity *', data.qty || 1, 'number', 'min="0.01" step="0.01"', 'number')}</div>
          <div style="width:140px;">${selectField('vc-unit', 'Unit *', unitOptions, 'unit')}</div>
        </div>
        ${field('vc-vendor', 'Vendor / Company Name', data.vendor || '', 'text', '', 'vendor')}
      `;
    }

    if (mode === 'payment') {
      return `
        ${field('vc-customer', 'Customer Name *', data.customer || '', 'text', '', 'customer')}
        ${field('vc-paid', 'Amount Paid ₹ *', data.paid || '', 'number', 'min="0.01" step="0.01"', 'number')}
        ${selectField('vc-mode', 'Payment Mode', `
          <option value="cash" ${data.mode === 'cash' ? 'selected' : ''}>Cash</option>
          <option value="upi" ${data.mode === 'upi' ? 'selected' : ''}>UPI / GPay / PhonePe</option>
          <option value="cheque" ${data.mode === 'cheque' ? 'selected' : ''}>Cheque</option>
        `, 'payment-mode')}
      `;
    }

    if (mode === 'feedback') {
      const stars = [5, 4, 3, 2, 1].map(n =>
        `<option value="${n}" ${data.rating === n ? 'selected' : ''}>${'★'.repeat(n)}${'☆'.repeat(5-n)} (${n} Star${n > 1 ? 's' : ''})</option>`
      ).join('');
      return `
        ${field('vc-customer', 'Customer Name *', data.customer || '', 'text', '', 'customer')}
        ${selectField('vc-product', 'Product or Service', inventoryOptions || `<option value="">General</option>`, 'product')}
        ${selectField('vc-rating', 'Rating', stars, 'rating')}
        <div style="margin-bottom:0.75rem;">
          <label style="display:block;font-size:0.83rem;font-weight:700;color:#374151;margin-bottom:0.25rem;">Feedback Remark</label>
          <div style="display:flex;align-items:flex-start;gap:8px;">
            <textarea id="vc-comment" rows="3" readonly style="flex:1;width:100%;padding:0.6rem 0.8rem;border:1.5px solid #D4CAF5;border-radius:8px;font-size:0.92rem;box-sizing:border-box;background:#FAF8FF;color:#1F2937;">${data.comment || ''}</textarea>
            <button type="button" class="vc-field-mic-btn" data-target="vc-comment" data-type="text" title="Tap to speak and edit"
              style="width:36px;height:36px;min-width:36px;border-radius:50%;border:none;background:linear-gradient(135deg, #5426A8, #7B52D3);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:0.95rem;box-shadow:0 2px 6px rgba(84,38,168,0.25);margin-top:2px;">
              🎙️
            </button>
          </div>
          <div id="vc-comment-feedback" style="font-size:0.75rem;margin-top:3px;display:none;min-height:16px;"></div>
        </div>
      `;
    }

    return field('vc-raw', 'Raw Text', data._raw || '', 'text', '', 'text');
  }

  function _collectFormData(card, mode, transcript) {
    const val = id => { const el = card.querySelector('#' + id); return el ? el.value.trim() : ''; };
    const num = id => { const v = parseFloat(val(id)); return isNaN(v) ? 0 : v; };

    const base = {
      _transcript: transcript,
      _confirmedAt: new Date().toISOString()
    };

    if (mode === 'sale') {
      const productId = val('vc-product');
      const invItem = (typeof AppData !== 'undefined' && AppData.inventory) ? AppData.inventory.find(i => i.id === productId) : null;
      const product = invItem ? invItem.name : val('vc-product');
      const total = num('vc-total');
      const paid = num('vc-paid');
      return {
        ...base,
        customer: val('vc-customer') || 'Walk-in Customer',
        productId,
        product,
        qty: num('vc-qty') || 1,
        unit: val('vc-unit') || 'kg',
        total,
        paid,
        outstanding: Math.max(0, total - paid)
      };
    }

    if (mode === 'stock') {
      const productId = val('vc-product');
      const invItem = (typeof AppData !== 'undefined' && AppData.inventory) ? AppData.inventory.find(i => i.id === productId) : null;
      const product = invItem ? invItem.name : val('vc-product');
      return {
        ...base,
        productId,
        product,
        qty: num('vc-qty') || 1,
        unit: val('vc-unit') || 'kg',
        vendor: val('vc-vendor') || 'Supplier'
      };
    }

    if (mode === 'payment') {
      return {
        ...base,
        customer: val('vc-customer') || 'Customer',
        paid: num('vc-paid'),
        mode: val('vc-mode') || 'cash'
      };
    }

    if (mode === 'feedback') {
      const productId = val('vc-product');
      const invItem = (typeof AppData !== 'undefined' && AppData.inventory) ? AppData.inventory.find(i => i.id === productId) : null;
      return {
        ...base,
        customer: val('vc-customer') || 'Customer',
        productId,
        product: invItem ? invItem.name : 'General',
        rating: parseInt(val('vc-rating')) || 5,
        comment: card.querySelector('#vc-comment')?.value.trim() || ''
      };
    }

    return { ...base, raw: val('vc-raw') };
  }

  // ── Transcript UI Notification ────────────────────────────
  function _showTranscriptBox(msg, isFinal = false) {
    let box = document.getElementById('voice-transcript-box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'voice-transcript-box';
      box.style.cssText = `
        position:fixed;bottom:90px;left:50%;transform:translateX(-50%);
        background:linear-gradient(135deg, #3A1878, #5426A8);color:#fff;
        padding:12px 22px;border-radius:14px;font-size:0.92rem;font-weight:500;
        max-width:92vw;z-index:9000;box-shadow:0 6px 25px rgba(84,38,168,0.4);
        transition:opacity 0.25s, transform 0.25s;border:1px solid rgba(255,255,255,0.2);
      `;
      document.body.appendChild(box);
    }
    box.style.opacity = '1';
    box.textContent = msg;
    if (isFinal) {
      setTimeout(() => {
        box.style.opacity = '0';
        setTimeout(() => box.remove(), 300);
      }, 3500);
    }
  }

  function _updateMicUI(listening) {
    document.querySelectorAll('.mic-btn, .mic-fab').forEach(btn => {
      if (listening) {
        btn.classList.add('listening');
        btn.setAttribute('title', 'Listening… Click to finish');
      } else {
        btn.classList.remove('listening');
        btn.setAttribute('title', 'Voice AI Input');
      }
    });
  }

  // ── Simulated Voice Fallback with Presets ───────────────────
  function _showFallback(mode, callback, notice = '') {
    _removeFallback();

    const presets = PRESET_VOICE_SAMPLES[mode] || PRESET_VOICE_SAMPLES.sale;
    const container = document.createElement('div');
    container.id = 'voice-fallback-container';
    container.style.cssText = `
      position:fixed;inset:0;background:rgba(30,15,60,0.65);z-index:9998;
      display:flex;align-items:center;justify-content:center;padding:1rem;
      backdrop-filter:blur(3px);
    `;

    const presetsHtml = presets.map((p, idx) => `
      <div class="preset-chip" data-idx="${idx}" style="
        background:#F5F3FF;border:1px solid #D4CAF5;border-radius:10px;padding:10px 14px;
        margin-bottom:8px;cursor:pointer;transition:all 0.15s ease;">
        <div style="font-weight:700;color:#5426A8;font-size:0.86rem;margin-bottom:2px;">
          🗣️ "${p.text}"
        </div>
        <div style="font-size:0.76rem;color:#6B7280;">${p.hint} · <span style="color:#7B52D3;">${p.lang}</span></div>
      </div>
    `).join('');

    container.innerHTML = `
      <div style="
        background:#fff;border-radius:18px;padding:1.6rem;max-width:520px;width:100%;
        box-shadow:0 12px 40px rgba(84,38,168,0.3);border-top:5px solid #5426A8;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <h3 style="color:#5426A8;font-size:1.15rem;margin:0;font-weight:700;">
            🎙️ Voice Input Simulation & Presets
          </h3>
          <button id="close-sim-btn" style="background:none;border:none;font-size:1.4rem;cursor:pointer;color:#9CA3AF;">✕</button>
        </div>

        <div style="background:#EDE9FB;border-radius:8px;padding:8px 12px;margin-bottom:14px;font-size:0.8rem;color:#4B5563;">
          ⚠️ <strong>Notice:</strong> ${notice || 'Testing in browser environment. You can type natural speech or click realistic voice presets below.'}
        </div>

        <div style="margin-bottom:14px;">
          <label style="display:block;font-size:0.83rem;font-weight:700;color:#374151;margin-bottom:5px;">
            Type natural sentence (Hindi, English, Gujarati or Hinglish):
          </label>
          <div style="display:flex;gap:8px;">
            <input id="voice-fallback-input" type="text"
              placeholder='e.g. "Ramesh ne 2000 ka mithai liya, 1200 de diye"'
              style="flex:1;padding:0.65rem 0.8rem;border:1.5px solid #D4CAF5;border-radius:8px;font-size:0.9rem;outline:none;">
            <button id="voice-fallback-submit" style="
              padding:0.65rem 1rem;background:#5426A8;color:#fff;border:none;border-radius:8px;
              font-size:0.88rem;font-weight:700;cursor:pointer;white-space:nowrap;">
              Parse →
            </button>
          </div>
        </div>

        <div style="font-size:0.82rem;font-weight:700;color:#5426A8;margin-bottom:8px;">
          ✨ Or click a quick voice speech preset:
        </div>
        <div id="presets-wrap" style="max-height:220px;overflow-y:auto;">
          ${presetsHtml}
        </div>
      </div>
    `;

    document.body.appendChild(container);
    _fallbackContainer = container;

    // Handlers
    const closeSim = () => { _removeFallback(); };
    document.getElementById('close-sim-btn').onclick = closeSim;
    container.addEventListener('click', e => { if (e.target === container) closeSim(); });

    const runExtraction = (text) => {
      _removeFallback();
      const extracted = extractEntities(text, mode);
      extracted._transcript = text;
      extracted._simulated = true;
      callback(extracted, text, true);
    };

    document.getElementById('voice-fallback-submit').onclick = () => {
      const val = (document.getElementById('voice-fallback-input')?.value || '').trim();
      if (val) runExtraction(val);
    };

    document.getElementById('voice-fallback-input')?.addEventListener('keydown', e => {
      if (e.key === 'Enter') document.getElementById('voice-fallback-submit')?.click();
    });

    container.querySelectorAll('.preset-chip').forEach(chip => {
      chip.onclick = () => {
        const idx = parseInt(chip.dataset.idx);
        const p = presets[idx];
        if (p) runExtraction(p.text);
      };
    });
  }

  function _removeFallback() {
    if (_fallbackContainer) {
      _fallbackContainer.remove();
      _fallbackContainer = null;
    }
    const stale = document.getElementById('voice-fallback-container');
    if (stale) stale.remove();
  }

  // ── Public API ────────────────────────────────────────────
  const publicApi = {
    start,
    stop,
    isSupported,
    extractEntities,
    showConfirmation,
    speakText,
    PRESET_VOICE_SAMPLES,
    get isListening() { return _isListening; }
  };

  if (typeof window !== 'undefined') {
    window.VoiceAI = publicApi;
  }

  return publicApi;
})();
