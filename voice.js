// ============================================================
// voice.js — Ravo Voice AI Module
// Web Speech API + Intelligent NLP entity extraction (English / Hindi / Hinglish / Gujarati)
// Developed by Team Maydeep for Ravo
// ============================================================

const VOICE_DEBUG = true;

const VoiceAI = (() => {
  // ── Diagnostics & State ─────────────────────────────────────
  let _recognition = null;
  let _activeMode = null;
  let _activeCallback = null;
  let _isListening = false;
  let _fallbackContainer = null;
  let _accumulatedFinal = '';
  let _silenceTimer = null;
  let _lastConfidence = 1.0;
  let _lastAlternatives = [];

  // ── Editable Mishearings Table ─────────────────────────────
  // Common speech recognition mishearings mapped to intended keywords
  const SPEECH_MISHEARINGS = [
    // rupee/rupees/rupye/ruppe -> rupaye
    { pattern: /\b(?:rupee|rupees|rupye|ruppe)\b/gi, replacement: 'rupaye' },
    // dear/diya/dia/diye -> diye ONLY when directly after a number
    { pattern: /(\b\d+(?:\.\d+)?)\s+(?:dear|diya|dia|diye)\b/gi, replacement: '$1 diye' }
  ];

  // ── Devanagari Keywords Transliteration ───────────────────
  // Limited list of common Devanagari keywords mapped to Roman transliteration
  const DEVANAGARI_KEYWORDS = [
    [/\u0928\u0947/g, 'ne'],                                               // ने -> ne
    [/\u0930\u0941\u092A\u092F\u0947|\u0930\u0941\u092A\u090F/g, 'rupaye'], // रुपये/रुपए -> rupaye
    [/\u0926\u093F\u090F|\u0926\u093F\u092F\u0947/g, 'diye'],             // दिए/दिये -> diye
    [/\u0926\u093F\u092F\u093E/g, 'diya'],                                 // दिया -> diya
    [/\u0932\u093F\u092F\u093E/g, 'liya'],                                 // लिया -> liya
    [/\u0915\u093E/g, 'ka'],                                               // का -> ka
    [/\u0915\u0948\u0936/g, 'cash'],                                       // कैश -> cash
    [/\u0915\u093F\u0932\u094B/g, 'kg'],                                   // किलो -> kg
    [/\u0932\u0940\u091F\u0930/g, 'litre']                                 // लीटर -> litre
  ];

  // ── Indic Digits Map (Devanagari ०-९ & Gujarati ૦-૯ to 0-9) ─
  const INDIC_DIGITS = {
    // Devanagari digits
    '\u0966': '0', '\u0967': '1', '\u0968': '2', '\u0969': '3', '\u096A': '4',
    '\u096B': '5', '\u096C': '6', '\u096D': '7', '\u096E': '8', '\u096F': '9',
    // Gujarati digits
    '\u0AE6': '0', '\u0AE7': '1', '\u0AE8': '2', '\u0AE9': '3', '\u0AEA': '4',
    '\u0AEB': '5', '\u0AEC': '6', '\u0AED': '7', '\u0AEE': '8', '\u0AEF': '9'
  };

  // ── Base Number Words (1-99) & Multipliers Map ─────────────
  const BASE_NUMBER_WORDS = {
    // English 1-19
    'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5,
    'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10,
    'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15,
    'sixteen': 16, 'seventeen': 17, 'eighteen': 18, 'nineteen': 19,
    // English tens
    'twenty': 20, 'thirty': 30, 'forty': 40, 'fifty': 50,
    'sixty': 60, 'seventy': 70, 'eighty': 80, 'ninety': 90,

    // Hindi / Hinglish 1-19
    'ek': 1, 'do': 2, 'teen': 3, 'char': 4, 'paanch': 5, 'panch': 5,
    'chhe': 6, 'che': 6, 'saat': 7, 'sat': 7, 'aath': 8, 'ath': 8, 'nau': 9, 'nav': 9,
    'das': 10, 'gyarah': 11, 'barah': 12, 'terah': 13, 'chaudah': 14,
    'pandrah': 15, 'pandra': 15, 'solah': 16, 'sola': 16,
    'satrah': 17, 'satra': 17, 'atharah': 18, 'athara': 18, 'unnees': 19, 'unnis': 19,
    // Hindi tens
    'bees': 20, 'bis': 20, 'tees': 30, 'chaalees': 40, 'chalis': 40,
    'pachaas': 50, 'pachas': 50, 'saath': 60, 'sath': 60,
    'sattar': 70, 'assi': 80, 'navve': 90,

    // Gujarati 1-19 & tens
    'be': 2, 'tran': 3, 'agiyar': 11, 'bar': 12, 'ter': 13,
    'chauda': 14, 'adhar': 18, 'ognis': 19, 'vees': 20, 'vis': 20,
    'tris': 30, 'enshi': 80, 'nevu': 90,

    // Hindi 21-99
    'ikkee': 21, 'ikkees': 21, 'ikkis': 21, 'baees': 22, 'bais': 22,
    'teees': 23, 'teis': 23, 'chaubees': 24, 'chaubis': 24,
    'pachchees': 25, 'pachees': 25, 'pachis': 25, 'chhabbees': 26, 'chabbis': 26,
    'sattaees': 27, 'sattais': 27, 'atthaees': 28, 'atthais': 28, 'untees': 29, 'untis': 29,
    'iktees': 31, 'battis': 32, 'tentees': 33, 'chauntees': 34,
    'paintees': 35, 'chhatees': 36, 'saintees': 37, 'adhtees': 38, 'untaalees': 39,
    'iktaalees': 41, 'bayaalees': 42, 'tentaalees': 43, 'chawalees': 44,
    'paintaalees': 45, 'chhiyaalees': 46, 'saintaalees': 47, 'adhtaalees': 48, 'unchaas': 49,
    'ikyaavan': 51, 'baavan': 52, 'tirepan': 53, 'chauvan': 54,
    'pachpan': 55, 'chhappan': 56, 'sattaavan': 57, 'atthaavan': 58, 'unsath': 59,
    'iksath': 61, 'baasath': 62, 'tirsath': 63, 'chaunsath': 64,
    'painsath': 65, 'chhiyaasath': 66, 'sarsath': 67, 'adsath': 68, 'unhattar': 69,
    'ikhattar': 71, 'bahattar': 72, 'tihattar': 73, 'chauhattar': 74,
    'pachhattar': 75, 'chhihattar': 76, 'sat-hattar': 77, 'ath-hattar': 78, 'unasi': 79,
    'ikyaasi': 81, 'bayaasi': 82, 'tiraasi': 83, 'chauraasi': 84,
    'pachaasi': 85, 'chhiyaasi': 86, 'sattaasi': 87, 'atthaasi': 88, 'navaasi': 89,
    'ikyaanve': 91, 'baanve': 92, 'tiraanve': 93, 'chauraanve': 94,
    'pachaanve': 95, 'chhiyaanve': 96, 'sattaanve': 97, 'atthaanve': 98, 'ninyaanve': 99
  };

  const SPECIAL_NUMBER_PHRASES = {
    // Dhai (2.5) compounds
    'dhai sau': 250, 'dhay sau': 250, 'dhaee sau': 250,
    'dhai hazaar': 2500, 'dhai hazar': 2500, 'dhai hajar': 2500,
    // Dedh (1.5) compounds
    'dedh sau': 150, 'derd sau': 150,
    'dedh hazaar': 1500, 'dedh hazar': 1500, 'dedh hajar': 1500,
    // Fractional roots
    'dhai': 2.5, 'dedh': 1.5, 'sawa': 1.25, 'aadha': 0.5, 'adho': 0.5,
    // Multipliers standalone
    'sau': 100, 'so': 100, 'sho': 100, 'hundred': 100,
    'hazaar': 1000, 'hazar': 1000, 'hajar': 1000, 'thousand': 1000,
    'lakh': 100000, 'lac': 100000
  };

  const MULTIPLIERS = {
    'sau': 100, 'so': 100, 'sho': 100, 'hundred': 100,
    'hazaar': 1000, 'hazar': 1000, 'hajar': 1000, 'thousand': 1000,
    'lakh': 100000, 'lac': 100000
  };

  // Pre-generate all compound phrases sorted longest first
  const ALL_COMPOUND_PHRASES = [];
  for (const [p, val] of Object.entries(SPECIAL_NUMBER_PHRASES)) {
    ALL_COMPOUND_PHRASES.push({ phrase: p, val });
  }
  for (const [word, num] of Object.entries(BASE_NUMBER_WORDS)) {
    for (const [multWord, multVal] of Object.entries(MULTIPLIERS)) {
      ALL_COMPOUND_PHRASES.push({
        phrase: `${word} ${multWord}`,
        val: num * multVal
      });
    }
  }
  for (const [word, num] of Object.entries(BASE_NUMBER_WORDS)) {
    ALL_COMPOUND_PHRASES.push({ phrase: word, val: num });
  }
  ALL_COMPOUND_PHRASES.sort((a, b) => b.phrase.length - a.phrase.length);

  // Backward compatibility object for legacy references
  const WORD_NUMBERS = BASE_NUMBER_WORDS;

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

  // ── Speech Language Configuration ─────────────────────────
  function getSpeechLang() {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem('ravo_speech_lang');
      if (saved) return saved;
    }
    const currentAppLang = (typeof Auth !== 'undefined' && Auth.getLang()) || 'en';
    return LANG_MAP[currentAppLang] || 'en-IN';
  }

  function setSpeechLang(lang) {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('ravo_speech_lang', lang);
      } catch (_) {}
    }
  }

  // ── Transcript Normalization (Used ONLY for entity extractors) ──
  function _normalizeTranscript(text) {
    if (!text || typeof text !== 'string') return '';
    let norm = text;

    // 1. Convert Devanagari and Gujarati digits to 0-9
    norm = norm.replace(/[\u0966-\u096F\u0AE6-\u0AEF]/g, ch => INDIC_DIGITS[ch] || ch);

    // 2. Map mishearings via table
    for (const item of SPEECH_MISHEARINGS) {
      norm = norm.replace(item.pattern, item.replacement);
    }

    // 3. Map Devanagari keywords to Roman (limited list)
    for (const [re, repl] of DEVANAGARI_KEYWORDS) {
      norm = norm.replace(re, repl);
    }

    return norm.replace(/\s+/g, ' ').trim();
  }

  // ── Levenshtein Distance & Fuzzy Entity Matcher ───────────
  function _levenshtein(a, b) {
    const al = a.length, bl = b.length;
    if (al === 0) return bl;
    if (bl === 0) return al;
    const matrix = [];
    for (let i = 0; i <= al; i++) matrix[i] = [i];
    for (let j = 0; j <= bl; j++) matrix[0][j] = j;

    for (let i = 1; i <= al; i++) {
      for (let j = 1; j <= bl; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }
    return matrix[al][bl];
  }

  function _fuzzyMatch(query, items, getName) {
    if (!query || typeof query !== 'string' || !items || !Array.isArray(items) || items.length === 0) {
      return { match: null, score: 0, candidates: [] };
    }

    const q = query.toLowerCase().trim();
    if (!q) return { match: null, score: 0, candidates: [] };

    const qWords = q.split(/\s+/).filter(Boolean);
    const nameFn = typeof getName === 'function' ? getName : (it => (it && typeof it === 'object' ? it.name : String(it)));

    const scored = [];

    for (const item of items) {
      const rawName = nameFn(item);
      if (!rawName) continue;
      const target = String(rawName).toLowerCase().trim();
      if (target === q) {
        scored.push({ item, name: rawName, score: 1.0 });
        continue;
      }

      const tWords = target.split(/\s+/).filter(Boolean);
      const maxLen = Math.max(q.length, target.length);
      const levDist = _levenshtein(q, target);
      const levSim = maxLen > 0 ? (1 - levDist / maxLen) : 0;

      let shared = 0;
      for (const qw of qWords) {
        if (tWords.some(tw => tw === qw || tw.includes(qw) || qw.includes(tw))) {
          shared++;
        }
      }
      const overlap = (qWords.length + tWords.length > 0) ? (2 * shared) / (qWords.length + tWords.length) : 0;

      let subScore = 0;
      if (target.includes(q) || q.includes(target)) {
        subScore = Math.min(q.length, target.length) / Math.max(q.length, target.length);
      }

      let wordContainBonus = 0;
      if (qWords.length > 0 && qWords.every(qw => tWords.includes(qw))) {
        wordContainBonus = 0.85;
      }

      const finalScore = Math.min(1.0, Math.max(
        levSim,
        0.4 * levSim + 0.6 * overlap,
        subScore * 0.9,
        wordContainBonus
      ));

      scored.push({ item, name: rawName, score: finalScore });
    }

    scored.sort((a, b) => b.score - a.score);

    const candidates = scored.slice(0, 3).map(s => s.name);
    if (scored.length === 0) {
      return { match: null, score: 0, candidates: [] };
    }

    const best = scored[0];
    const second = scored[1];
    const isUnique = !second || (best.score >= 0.8 && (best.score - second.score >= 0.05 || second.score < 0.8));

    if (best.score >= 0.8 && isUnique) {
      return { match: best.item, score: best.score, candidates };
    }

    return { match: null, score: best.score, candidates };
  }

  // Helper to score candidate alternative against database entities
  function _scoreTranscriptAgainstData(text) {
    if (!text || typeof AppData === 'undefined') return 0;
    const lower = text.toLowerCase();
    let score = 0;
    if (AppData.customers && Array.isArray(AppData.customers)) {
      for (const c of AppData.customers) {
        if (c.name && lower.includes(c.name.toLowerCase())) score += 3;
      }
    }
    if (AppData.inventory && Array.isArray(AppData.inventory)) {
      for (const item of AppData.inventory) {
        if (item.name && lower.includes(item.name.toLowerCase())) score += 3;
        if (item.nameHi && lower.includes(item.nameHi.toLowerCase())) score += 3;
        if (item.nameGu && lower.includes(item.nameGu.toLowerCase())) score += 3;
      }
    }
    if (AppData.vendors && Array.isArray(AppData.vendors)) {
      for (const v of AppData.vendors) {
        if (v.name && lower.includes(v.name.toLowerCase())) score += 3;
      }
    }
    return score;
  }

  // ── Finalize recognized speech buffer & trigger entity extraction ──
  function _finalizeSpeech(mode, callback) {
    if (_silenceTimer) {
      clearTimeout(_silenceTimer);
      _silenceTimer = null;
    }
    const rawText = (_accumulatedFinal || '').trim();
    _accumulatedFinal = '';
    if (rawText) {
      _showTranscriptBox('✅ Recognized: "' + rawText + '"', true);
      const normalizedText = _normalizeTranscript(rawText);
      const extracted = extractEntities(normalizedText, mode);
      extracted._transcript = rawText; // User recognized speech stays original
      extracted._normalizedTranscript = normalizedText;
      extracted._simulated = false;
      extracted._confidence = _lastConfidence;
      extracted._lang = getSpeechLang();

      // Low confidence notice
      if (_lastConfidence > 0 && _lastConfidence < 0.6) {
        if (!extracted._questions) extracted._questions = [];
        if (!extracted._questions.includes('Low confidence, please check the values.')) {
          extracted._questions.unshift('Low confidence, please check the values.');
        }
      }

      stop(false);
      if (callback) callback(extracted, rawText, true);
    } else {
      stop(false);
    }
  }

  // ── Public: start Voice Recognition ───────────────────────
  /**
   * Start voice recognition with Web Speech API or friendly simulated fallback.
   * @param {'sale'|'stock'|'payment'|'feedback'} mode
   * @param {Function} callback — called with (extracted, transcript, isFinal)
   * @param {string} [speechLang] — optional explicit speech language tag
   */
  function start(mode, callback, speechLang) {
    _activeMode = mode;
    _activeCallback = callback;
    _accumulatedFinal = '';
    _lastAlternatives = [];
    _lastConfidence = 1.0;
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

    const lang = speechLang || getSpeechLang();
    _recognition.lang = lang;
    _recognition.continuous = true;
    _recognition.interimResults = true;
    _recognition.maxAlternatives = 5;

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
          const alternativesList = [];
          for (let a = 0; a < result.length; a++) {
            alternativesList.push({
              transcript: result[a].transcript ? result[a].transcript.trim() : '',
              confidence: (typeof result[a].confidence === 'number') ? result[a].confidence : 0
            });
          }

          // Evaluate alternatives against database entities (customers, inventory, vendors)
          let bestAlt = alternativesList[0] || { transcript: '', confidence: 1.0 };
          let bestScore = _scoreTranscriptAgainstData(bestAlt.transcript);

          for (let a = 1; a < alternativesList.length; a++) {
            const alt = alternativesList[a];
            const sc = _scoreTranscriptAgainstData(alt.transcript);
            if (sc > bestScore) {
              bestScore = sc;
              bestAlt = alt;
            }
          }

          if (bestAlt && typeof bestAlt.confidence === 'number' && bestAlt.confidence > 0) {
            _lastConfidence = bestAlt.confidence;
          }
          _lastAlternatives = alternativesList;

          if (VOICE_DEBUG && typeof console !== 'undefined' && console.table) {
            const tableRows = alternativesList.map(alt => ({
              'Raw Alternative': alt.transcript,
              'Confidence': (typeof alt.confidence === 'number' ? alt.confidence.toFixed(2) : 'N/A'),
              'Chosen': alt === bestAlt,
              'Normalized': _normalizeTranscript(alt.transcript)
            }));
            console.table(tableRows);
          }

          const chosenChunk = (bestAlt && bestAlt.transcript) ? bestAlt.transcript : (result[0] ? result[0].transcript.trim() : '');
          newFinalChunk += (newFinalChunk ? ' ' : '') + chosenChunk;
        } else {
          interimText += result[0] ? result[0].transcript : '';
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
    if (!text || typeof text !== 'string') return [];
    const results = [];

    // 1. Plain digits and digits with multipliers (e.g. "500", "₹1200", "5 sau", "2 hazaar", "1 lakh")
    const digitCompoundRe = /(?:₹\s*)?(\d+(?:\.\d+)?)(?:\s*(sau|so|sho|hundred|hazaar|hazar|hajar|thousand|lakh|lac))?\b/gi;
    let dm;
    while ((dm = digitCompoundRe.exec(text)) !== null) {
      let val = parseFloat(dm[1]);
      if (dm[2]) {
        const mult = MULTIPLIERS[dm[2].toLowerCase()] || 1;
        val = val * mult;
      }
      if (!isNaN(val)) {
        results.push({ value: val, index: dm.index, raw: dm[0] });
      }
    }

    // 2. Word numbers & compound phrases (e.g. "paanch sau", "do hazaar", "dhai sau", "ek lakh", "pachaas")
    // Matched with \b word boundaries so "dozen" never matches "do", and sorted longest phrase first
    for (const item of ALL_COMPOUND_PHRASES) {
      const escaped = item.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp('\\b' + escaped + '\\b', 'gi');
      let m;
      while ((m = re.exec(text)) !== null) {
        const idx = m.index;
        const raw = m[0];
        const isCovered = results.some(r => {
          const rStart = r.index;
          const rEnd = r.index + r.raw.length;
          const mStart = idx;
          const mEnd = idx + raw.length;
          return (mStart < rEnd && mEnd > rStart);
        });

        if (!isCovered) {
          results.push({ value: item.val, index: idx, raw });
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

  // ── Payment Mode Detection Helper ────────────────────────
  function _detectPaymentMode(text) {
    if (!text || typeof text !== 'string') return '';
    const lower = text.toLowerCase().trim();

    // upi: upi, gpay, google pay, phonepe, paytm, bhim
    if (/\b(?:upi|gpay|google\s+pay|phonepe|paytm|bhim)\b/i.test(lower)) {
      return 'upi';
    }
    // bank: bank, online, neft, rtgs, imps, transfer
    if (/\b(?:bank|online|neft|rtgs|imps|transfer)\b/i.test(lower)) {
      return 'bank';
    }
    // cheque: cheque, check
    if (/\b(?:cheque|check)\b/i.test(lower)) {
      return 'cheque';
    }
    // credit: udhari, udhar, credit, baaki, baki, later, pay later, unpaid
    if (/\b(?:udhari|udhar|credit|baaki|baki|pay\s+later|later|unpaid)\b/i.test(lower)) {
      return 'credit';
    }
    // cash: cash, nakad, nagad, rokda, rokad
    if (/\b(?:cash|nakad|nagad|rokda|rokad)\b/i.test(lower)) {
      return 'cash';
    }
    // other: other, anya, bijo
    if (/\b(?:other|anya|bijo)\b/i.test(lower)) {
      return 'other';
    }

    return '';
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
      paymentMode: '',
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
      result._totalSpoken = true;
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

    // Try direct inventory match
    const matched = _matchProduct(text);
    if (matched) {
      result.product = matched.name;
      result.productId = matched.id;
      const invItem = (typeof AppData !== 'undefined' && AppData.inventory) ? AppData.inventory.find(i => i.id === matched.id) : null;
      if (invItem && !unitMatch) {
        result.unit = invItem.unit;
      }
      if (result.total === 0 && invItem) {
        { const c = calcLineTotal(invItem, result.qty || 1, result.unit); result.total = c.ok ? c.total : 0; }
      }
    }

    // Fallback product cleanup
    if (!result.product) {
      result.product = 'General Store Item';
    }

    // Resolve customer against AppData.customers using fuzzy match
    if (result.customer && result.customer !== 'Walk-in Customer' && typeof AppData !== 'undefined' && AppData.customers) {
      const fzCust = _fuzzyMatch(result.customer, AppData.customers, c => c.name);
      if (fzCust.match) {
        result.customer = fzCust.match.name;
      } else {
        const closest = (fzCust.candidates || []).filter(c => c.toLowerCase() !== result.customer.toLowerCase());
        const note = closest.length > 0
          ? `Customer '${result.customer}' not found. Closest: ${closest.join(', ')}.`
          : `Customer '${result.customer}' not found.`;
        result._questions.push(note);
      }
    }

    // Resolve product against AppData.inventory using fuzzy match
    if (result.product && result.product !== 'General Store Item' && typeof AppData !== 'undefined' && AppData.inventory) {
      const fzProd = _fuzzyMatch(result.product, AppData.inventory, i => i.name);
      if (fzProd.match) {
        result.product = fzProd.match.name;
        result.productId = fzProd.match.id;
        const invItem = fzProd.match;
        if (invItem && !unitMatch) {
          result.unit = invItem.unit;
        }
        if (result.total === 0 && invItem) {
          { const c = calcLineTotal(invItem, result.qty || 1, result.unit); result.total = c.ok ? c.total : 0; }
        }
      } else {
        const closest = (fzProd.candidates || []).filter(p => p.toLowerCase() !== result.product.toLowerCase());
        const note = closest.length > 0
          ? `Product '${result.product}' not found. Closest: ${closest.join(', ')}.`
          : `Product '${result.product}' not found.`;
        result._questions.push(note);
      }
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

    // Payment mode detection
    result.paymentMode = _detectPaymentMode(text);
    if (!result.paymentMode) {
      result._questions.push('Payment method not mentioned, please select.');
    }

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

    // Fuzzy resolve product against AppData.inventory
    if (result.product && typeof AppData !== 'undefined' && AppData.inventory) {
      const fzProd = _fuzzyMatch(result.product, AppData.inventory, i => i.name);
      if (fzProd.match) {
        result.product = fzProd.match.name;
        result.productId = fzProd.match.id;
        if (!unitMatch) result.unit = fzProd.match.unit;
      } else {
        const closest = (fzProd.candidates || []).filter(p => p.toLowerCase() !== result.product.toLowerCase());
        const note = closest.length > 0
          ? `Product '${result.product}' not found. Closest: ${closest.join(', ')}.`
          : `Product '${result.product}' not found.`;
        result._questions.push(note);
      }
    }

    // Fuzzy resolve vendor against AppData.vendors
    if (result.vendor && result.vendor !== 'General Supplier' && typeof AppData !== 'undefined' && AppData.vendors) {
      const fzVend = _fuzzyMatch(result.vendor, AppData.vendors, v => v.name);
      if (fzVend.match) {
        result.vendor = fzVend.match.name;
      } else {
        const closest = (fzVend.candidates || []).filter(v => v.toLowerCase() !== result.vendor.toLowerCase());
        const note = closest.length > 0
          ? `Vendor '${result.vendor}' not found. Closest: ${closest.join(', ')}.`
          : `Vendor '${result.vendor}' not found.`;
        result._questions.push(note);
      }
    }

    return result;
  }

  // ── Payment Extraction ────────────────────────────────────
  function _extractPayment(text) {
    const f = parseFreePanelSpeech(text, 'payment');
    const result = { customer: '', paid: 0, mode: (f.mode && f.mode !== 'credit') ? f.mode : '', _questions: [] };
    if (f.customer) result.customer = f.customer;
    else {
      const m = text.match(/^([A-Za-z\s]+?)\s+(?:ne|e|ko|paid)\b/i);
      const guess = m ? m[1].trim() : '';
      if (guess && typeof AppData !== 'undefined') {
        const fz = _fuzzyMatch(guess, AppData.customers || [], c => c.name);
        if (fz.match) result.customer = fz.match.name;
        else { result.customer = guess; result._questions.push(`Customer '${guess}' not found.` + (fz.candidates.length ? ` Closest: ${fz.candidates.join(', ')}.` : '')); }
      } else result._questions.push('Customer name not recognised. Please type or say the name.');
    }
    if (f.paid > 0) result.paid = f.paid; else result._questions.push('Payment amount was not detected. Enter amount.');
    if (!result.mode) result._questions.push('Payment method not mentioned — please select Cash / UPI / Bank / Cheque.');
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

    // Fuzzy resolve customer and product against AppData
    if (result.customer && result.customer !== 'Customer' && typeof AppData !== 'undefined' && AppData.customers) {
      const fzCust = _fuzzyMatch(result.customer, AppData.customers, c => c.name);
      if (fzCust.match) {
        result.customer = fzCust.match.name;
      }
    }

    if (result.product && result.product !== 'General' && typeof AppData !== 'undefined' && AppData.inventory) {
      const fzProd = _fuzzyMatch(result.product, AppData.inventory, i => i.name);
      if (fzProd.match) {
        result.product = fzProd.match.name;
        result.productId = fzProd.match.id;
      }
    }

    return result;
  }

  // ============================================================
  // NEW HELPERS FOR voice.js — paste inside the VoiceAI IIFE,
  // just ABOVE `function _applySpokenChanges(` .
  // They use existing private helpers: _normalizeTranscript, _findNumbers,
  // _findUnit, _matchProduct, _fuzzyMatch, _detectPaymentMode, UNIT_NORMALIZE.
  // ============================================================

  // Short words that are ALSO everyday Hindi/Gujarati words ("de do", "aapya che").
  // They only count as numbers when there are no digits in the sentence.
  const AMBIGUOUS_NUMBER_WORDS = new Set([
    'do', 'be', 'che', 'chhe', 'so', 'sho', 'sat', 'bar', 'ter', 'nav', 'ath', 'sath', 'saath', 'char'
  ]);

  /** _findNumbers + drop ambiguous words when real digits exist (or when standalone). */
  const UNIT_AFTER_RE = /^\s*(?:kilograms?|kilos?|kg|grams?|gms?|gm|litres?|liters?|ltr|ml|pieces?|pcs|pc|boxes|box|dabba|packets?|pkts?|pkt|bags?|bori|dozen)\b/i;

  function _findSafeNumbers(text) {
    const all = _findNumbers(text);
    const hasDigits = /\d/.test(text);
    return all.filter(n => {
      const raw = String(n.raw || '').toLowerCase().trim();
      if (/\d/.test(raw)) return true;                        // "500", "5 sau"
      const unitFollows = UNIT_AFTER_RE.test(text.slice(n.index + raw.length));
      if (AMBIGUOUS_NUMBER_WORDS.has(raw)) return unitFollows; // "do kilo" = 2, "de do" = not a number
      if (raw.includes(' ')) return !hasDigits || unitFollows; // "paanch sau"
      return !hasDigits || unitFollows;
    });
  }

  // ── Unit families for safe price calculation ─────────────
  const UNIT_FAMILY = {
    kg: 'weight', g: 'weight',
    litre: 'volume', l: 'volume', ml: 'volume',
    pcs: 'count', box: 'box', packet: 'packet', bag: 'bag', dozen: 'dozen'
  };

  function _normUnit(u) {
    const k = String(u || '').toLowerCase().trim();
    if (k === 'gram' || k === 'grams') return 'g';
    if (k === 'l') return 'litre';
    return UNIT_NORMALIZE[k] || k;
  }

  /**
   * Price-list total for one line, in rupees, exact to the paisa.
   * total = sellPrice (per inventory unit) × qty converted into the inventory unit.
   * Returns { ok, total, baseQty, reason }.
   */
  function calcLineTotal(invItem, qty, unit) {
    if (!invItem) return { ok: false, total: 0, reason: 'Product not selected.' };
    const q = Number(qty);
    if (!isFinite(q) || q <= 0) return { ok: false, total: 0, reason: 'Quantity must be more than 0.' };
    const price = Number(invItem.sellPrice);
    if (!isFinite(price) || price <= 0) return { ok: false, total: 0, reason: `No selling price set for ${invItem.name}.` };

    const fromU = _normUnit(unit || invItem.unit);
    const toU = _normUnit(invItem.unit);
    if (UNIT_FAMILY[fromU] && UNIT_FAMILY[toU] && UNIT_FAMILY[fromU] !== UNIT_FAMILY[toU]) {
      return { ok: false, total: 0, reason: `${invItem.name} is sold per ${invItem.unit}, cannot price it in ${fromU}.` };
    }
    let baseQty = q;
    if (fromU === 'g' && toU === 'kg') baseQty = q / 1000;
    else if (fromU === 'kg' && toU === 'g') baseQty = q * 1000;
    else if (fromU === 'ml' && toU === 'litre') baseQty = q / 1000;
    else if (fromU === 'litre' && toU === 'ml') baseQty = q * 1000;

    // Work in paise (integers) so 0.1 + 0.2 style float errors never reach the bill.
    const pricePaise = Math.round(price * 100);
    const totalPaise = Math.round(pricePaise * baseQty);
    return { ok: true, total: totalPaise / 100, baseQty, reason: '' };
  }

  /** Find a known customer named anywhere in the text (full name, or a unique first name). */
  function _findKnownCustomer(text) {
    if (typeof AppData === 'undefined' || !Array.isArray(AppData.customers)) return null;
    const lower = ' ' + String(text || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ') + ' ';
    const full = AppData.customers.find(c => c.name && lower.includes(' ' + c.name.toLowerCase() + ' '));
    if (full) return full;
    const words = lower.trim().split(/\s+/).filter(w => w.length >= 3);
    const hits = AppData.customers.filter(c => {
      const first = (c.name || '').toLowerCase().split(/\s+/)[0];
      return first && first.length >= 3 && words.includes(first);
    });
    return hits.length === 1 ? hits[0] : null;   // two "Ramesh"es → ask, don't guess
  }

  const PAID_WORDS = /\b(?:received|receive|recieved|paid|pay|diya|diye|dia|de\s+diya|de\s+diye|de\s+di|mila|mile|mili|jama|aapya|aapi|aapiya|aapi\s+didha|chukvya|chukaya|advance)\b/i;
  const TOTAL_WORDS = /\b(?:total|kul|bill|ka|ki|ke|nu|amount\s+is|price|keemat|kimat)\b/i;
  const FULL_PAID = /\b(?:full\s+(?:payment|paid)|fully\s+paid|pura\s+(?:payment|paisa|paid|diya|diye)|poora\s+(?:payment|paisa|diya)|pura\s+aapi|payment\s+done)\b/i;
  const NO_PAYMENT = /\b(?:kuch\s+nahi\s+diya|udhar|udhari|credit|baaki\s+(?:hai|rakho)|pay\s+later|unpaid)\b/i;

  /**
   * Free-speech understanding for a panel — NO field names needed.
   * "500 diya" → paid 500 · "cash" / "UPI se diya" → mode · "250 gram" → qty+unit
   * "total 600" / "600 ka" → total · "atta" → product · "Ramesh" → customer.
   * Anything it is not sure about goes into `unclear` instead of being guessed.
   */
  function parseFreePanelSpeech(rawText, panelType) {
    const out = { _unclear: [] };
    const text = _normalizeTranscript(rawText || '');
    if (!text) return out;
    const lower = text.toLowerCase();

    // Payment method
    const mode = _detectPaymentMode(text);
    if (mode) out.mode = mode;
    if (NO_PAYMENT.test(lower)) { out.mode = 'credit'; out.paid = 0; }
    if (FULL_PAID.test(lower)) out.fullPaid = true;

    // Product
    if (panelType !== 'payment') {
      const prod = _matchProduct(text);
      if (prod && prod.id) out.productId = prod.id;
    }

    // Customer (only names that exist in the customer list)
    const cust = _findKnownCustomer(text);
    if (cust) out.customer = cust.name;

    // Quantity + unit ("250 gram", "dedh kilo", "2 litre")
    const nums = _findSafeNumbers(text);
    let qtyNum = null;
    if (panelType !== 'payment') {
      const u = _findUnit(text);
      if (u) {
        const before = nums.filter(n => n.index < u.index);
        if (before.length) {
          qtyNum = before[before.length - 1];
          // only accept if the number is right before the unit (max 2 chars gap: "250 gram", "5kg")
          const gap = text.slice(qtyNum.index + qtyNum.raw.length, u.index).trim();
          if (gap.length <= 2) {
            out.qty = qtyNum.value;
            out.unit = _normUnit(u.normalised);
          } else {
            qtyNum = null;
          }
        }
      }
    }

    // Money: every remaining number is classified by the words around it
    const money = nums.filter(n => n !== qtyNum);
    money.forEach(n => {
      const after = text.slice(n.index + n.raw.length, n.index + n.raw.length + 30).toLowerCase();
      const before = text.slice(Math.max(0, n.index - 18), n.index).toLowerCase();
      const afterWords = after.replace(/^\s*(?:rupaye|rupaya|rupay|rs\.?|₹|inr)\s*/, ' ');
      const paidCtx = PAID_WORDS.test(afterWords.slice(0, 22)) || /\b(?:received|paid|jama|advance)\s*$/.test(before);
      const totalCtx = /^\s*(?:ka|ki|ke|nu)\b/.test(afterWords) || /\b(?:total|kul|bill|price|keemat|kimat)\s*(?:is|hai|=|:)?\s*$/.test(before);

      if (panelType === 'payment') {
        if (out.paid == null || paidCtx) out.paid = n.value;   // payment panel: any amount = amount paid
        return;
      }
      if (totalCtx && out.total == null) out.total = n.value;
      else if (paidCtx && (out.paid == null || out.paid === 0)) out.paid = n.value;
      else out._unclear.push(`₹${n.value} — say "${n.value} diya" (paid) or "total ${n.value}".`);
    });

    return out;
  }

  // ============================================================
  // PART B for voice.js — paste right AFTER parseFreePanelSpeech().
  // Applies free speech to the open panel and keeps the total auto-calculated.
  // Works for: 'sale' / 'payment' (voice confirmation card) and 'saleModal'
  // (the manual New Sale modal in Customer History).
  // ============================================================

  const _MODE_LABELS = { cash: 'Cash', upi: 'UPI', bank: 'Bank Transfer', cheque: 'Cheque', credit: 'Credit (Udhari)', other: 'Other' };

  function _flash(el) {
    if (!el) return;
    el.style.transition = 'background-color 0.25s ease';
    el.style.backgroundColor = '#EDE9FB';
    setTimeout(() => { el.style.backgroundColor = ''; }, 2000);
  }

  /**
   * Recalculate the voice SALE confirmation card:
   * total = price list × converted qty (unless the user typed/spoke a total),
   * outstanding = total − paid. Shows a small note under the total.
   */
  function recalcSalePanel() {
    const totalEl = document.getElementById('vc-total');
    const paidEl = document.getElementById('vc-paid');
    const outEl = document.getElementById('vc-outstanding');
    const prodEl = document.getElementById('vc-product');
    const qtyEl = document.getElementById('vc-qty');
    const unitEl = document.getElementById('vc-unit');
    if (!totalEl || !paidEl) return;

    let note = document.getElementById('vc-total-note');
    if (!note) {
      note = document.createElement('div');
      note.id = 'vc-total-note';
      note.style.cssText = 'font-size:0.75rem;color:#6B7280;margin:-0.4rem 0 0.6rem;';
      totalEl.parentNode.appendChild(note);
    }

    if (totalEl.dataset.manual !== 'true') {
      const inv = (typeof AppData !== 'undefined' && AppData.inventory || []).find(i => i.id === (prodEl && prodEl.value));
      const calc = calcLineTotal(inv, qtyEl && qtyEl.value, unitEl && unitEl.value);
      if (calc.ok) {
        totalEl.value = calc.total;
        note.innerHTML = `Auto: ${qtyEl.value} ${unitEl.value} × ₹${inv.sellPrice}/${inv.unit} = <strong>₹${calc.total}</strong>`;
        note.style.color = '#6B7280';
      } else {
        note.textContent = '⚠️ ' + calc.reason + ' Enter total manually.';
        note.style.color = '#B45309';
      }
    } else {
      note.textContent = 'Total entered manually (auto-calc off).';
      note.style.color = '#6B7280';
    }

    if (paidEl.dataset.fullPaid === 'true') paidEl.value = totalEl.value;
    if (outEl) outEl.value = Math.max(0, (parseFloat(totalEl.value) || 0) - (parseFloat(paidEl.value) || 0)).toFixed(2);
  }

  /** Wire auto-calc listeners on the sale card (call once after the card is in the DOM). */
  function wireSalePanelAutoCalc(totalWasSpoken) {
    const totalEl = document.getElementById('vc-total');
    if (!totalEl) return;
    totalEl.dataset.manual = totalWasSpoken ? 'true' : 'false';
    totalEl.addEventListener('input', () => { totalEl.dataset.manual = 'true'; recalcSalePanel(); });
    ['vc-product', 'vc-qty', 'vc-unit'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', recalcSalePanel);
    });
    const paidEl = document.getElementById('vc-paid');
    if (paidEl) paidEl.addEventListener('input', () => { paidEl.dataset.fullPaid = 'false'; recalcSalePanel(); });
    recalcSalePanel();
  }

  /**
   * Apply free speech ("500 diya, UPI", "250 gram", "total 600") to the panel.
   * `alreadySet` = field keys the old keyword engine already filled (they win).
   * Returns { updated: [], unclear: [] }.
   */
  function _applyFreeSpeech(panelType, rawText, alreadySet) {
    const res = { updated: [], unclear: [] };
    const f = parseFreePanelSpeech(rawText, panelType === 'payment' ? 'payment' : 'sale');
    res.unclear = f._unclear || [];
    const skip = alreadySet || new Set();
    const $ = id => document.getElementById(id);
    const set = (el, val) => { if (el) { el.value = val; _flash(el); return true; } return false; };

    if (panelType === 'sale' || panelType === 'payment') {
      if (f.customer && !skip.has('customer') && set($('vc-customer'), f.customer)) res.updated.push('Customer ' + f.customer);
      if (panelType === 'sale') {
        if (f.productId && !skip.has('product') && set($('vc-product'), f.productId)) res.updated.push('Product');
        if (f.qty != null && !skip.has('qty') && set($('vc-qty'), f.qty)) res.updated.push('Quantity ' + f.qty);
        if (f.unit && !skip.has('unit')) {
          const u = $('vc-unit');
          if (u && Array.from(u.options).some(o => o.value === f.unit)) { set(u, f.unit); res.updated.push('Unit ' + f.unit); }
        }
        if (f.total != null && !skip.has('total') && set($('vc-total'), f.total)) { $('vc-total').dataset.manual = 'true'; res.updated.push('Total ₹' + f.total); }
      }
      const paidEl = $('vc-paid');
      if (f.fullPaid && panelType === 'sale' && paidEl && !skip.has('paid')) { paidEl.dataset.fullPaid = 'true'; res.updated.push('Paid = full total'); }
      else if (f.paid != null && !skip.has('paid') && set(paidEl, f.paid)) { if (paidEl) paidEl.dataset.fullPaid = 'false'; res.updated.push('Paid ₹' + f.paid); }
      const modeEl = panelType === 'sale' ? $('vc-paymode') : $('vc-mode');
      if (f.mode && !skip.has('mode') && modeEl && Array.from(modeEl.options).some(o => o.value === f.mode)) {
        set(modeEl, f.mode); res.updated.push('Payment Method ' + (_MODE_LABELS[f.mode] || f.mode));
        if (f.mode === 'credit' && paidEl) { paidEl.value = 0; paidEl.dataset.fullPaid = 'false'; }
      }
      if (panelType === 'sale') recalcSalePanel();
      return res;
    }

    if (panelType === 'saleModal') {
      // Manual "New Sale" modal in Customer History (owner-dashboard.html ids)
      if (f.customer) {
        const sel = $('saleCustId');
        const c = (AppData.customers || []).find(x => x.name === f.customer);
        if (sel && c) { set(sel, c.id); res.updated.push('Customer ' + c.name); }
      }
      const row = document.querySelector('#saleItemsBuilder .item-row:last-child');
      if (row) {
        const pSel = row.querySelector('.item-product');
        if (f.productId && pSel) {
          set(pSel, f.productId);
          pSel.dispatchEvent(new Event('change', { bubbles: true }));   // fills price via existing handler
          res.updated.push('Product');
        }
        const qEl = row.querySelector('.item-qty');
        if (f.qty != null && qEl) { set(qEl, f.qty); res.updated.push('Quantity ' + f.qty); }
        const uEl = row.querySelector('.item-unit');
        if (f.unit && uEl) {
          const want = f.unit === 'g' ? ['g', 'gram'] : f.unit === 'litre' ? ['litre', 'L', 'l'] : [f.unit];
          const opt = Array.from(uEl.options).find(o => want.includes(o.value));
          if (opt) { set(uEl, opt.value); res.updated.push('Unit ' + opt.value); }
        }
        if (qEl) qEl.dispatchEvent(new Event('input', { bubbles: true }));  // triggers recalcSaleTotal
      }
      const paidEl = $('salePaid');
      if (f.fullPaid && paidEl) {
        setTimeout(() => { set(paidEl, parseFloat(($('saleTotal') || {}).value) || 0); }, 50);
        res.updated.push('Paid = full total');
      } else if (f.paid != null && set(paidEl, f.paid)) res.updated.push('Paid ₹' + f.paid);
      const modeEl = $('saleMode');
      if (f.mode && modeEl && Array.from(modeEl.options).some(o => o.value === f.mode)) {
        set(modeEl, f.mode); res.updated.push('Payment Method ' + (_MODE_LABELS[f.mode] || f.mode));
      }
      if (f.total != null) res.unclear.push(`Total is calculated from items. Heard ₹${f.total} — use Discount if the price was different.`);
      return res;
    }
    return res;
  }

  // ── Unified Spoken Changes Engine ────────────────────────
  /**
   * Parse spoken changes and apply them to fields in a panel.
   * Shared by Confirmation Panels (sale, payment, stock, feedback),
   * Customer Feedback Modal, and Product Modal.
   * @param {'sale'|'payment'|'stock'|'feedback'|'feedbackModal'|'productModal'} panelType
   * @param {string} rawText
   * @returns {{ success: boolean, updated: string[], skipped: string[], message?: string }}
   */
  function _applyKeywordChanges(panelType, rawText) {
    if (!rawText || !rawText.trim()) {
      return {
        success: false,
        updated: [],
        skipped: [],
        message: 'No speech recognized. Say the field name, e.g. "total 600".'
      };
    }

    const normalized = (typeof _normalizeTranscript === 'function')
      ? _normalizeTranscript(rawText)
      : rawText;

    // Split into fragments by commas, "and", "aur", "ane", semicolons, newlines
    const rawFragments = normalized.split(/[,;\n]+|\b(?:and|aur|ane)\b/i);
    const fragments = rawFragments.map(f => f.trim()).filter(Boolean);

    if (fragments.length === 0) {
      return {
        success: false,
        updated: [],
        skipped: [],
        message: 'No fragments found. Say the field name, e.g. "total 600".'
      };
    }

    let container = null;
    if (panelType === 'productModal') {
      container = document.getElementById('productModal');
    } else if (panelType === 'feedbackModal') {
      container = document.getElementById('feedbackModal');
    } else {
      container = document.getElementById('voice-confirm-card') || document;
    }

    if (!container) {
      return { success: false, updated: [], skipped: fragments, message: 'Panel container not found.' };
    }

    const updated = [];
    const skipped = [];

    function highlightEl(el) {
      if (!el) return;
      el.style.transition = 'background-color 0.25s ease';
      el.style.backgroundColor = '#EDE9FB';
      setTimeout(() => {
        el.style.backgroundColor = '';
      }, 2000);
    }

    fragments.forEach(fragment => {
      let matchedInFrag = false;
      const fragLower = fragment.toLowerCase();

      // Check bare payment mode (e.g. "UPI", "cash", "credit") in sale or payment panel
      if (panelType === 'sale' || panelType === 'payment') {
        const bareMode = _detectPaymentMode(fragment);
        if (bareMode && (/\b(?:cash|upi|gpay|phonepe|paytm|bhim|bank|online|neft|cheque|check|udhari|udhar|credit|baaki)\b/i.test(fragLower))) {
          const targetEl = (panelType === 'sale') ? container.querySelector('#vc-paymode') : container.querySelector('#vc-mode');
          if (targetEl) {
            targetEl.value = bareMode;
            highlightEl(targetEl);
            const modeLabels = { cash: 'Cash', upi: 'UPI', bank: 'Bank Transfer', cheque: 'Cheque', credit: 'Credit (Udhari)', other: 'Other' };
            updated.push(`Payment Method ${modeLabels[bareMode] || bareMode}`);
            matchedInFrag = true;

            if (panelType === 'sale' && bareMode === 'credit') {
              const paidEl = container.querySelector('#vc-paid');
              if (paidEl) {
                paidEl.value = '0';
                highlightEl(paidEl);
              }
            }
            return;
          }
        }
      }

      // 1. Comment / Remark: comment, remark
      const commentMatch = fragment.match(/\b(?:comment|remark)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
      if (commentMatch && commentMatch[1] && commentMatch[1].trim()) {
        const valStr = commentMatch[1].trim();
        const targetId = (panelType === 'feedbackModal') ? '#fbComment' : '#vc-comment';
        const el = container.querySelector(targetId);
        if (el) {
          const cur = el.value.trim();
          el.value = cur ? cur + ' ' + valStr : valStr;
          highlightEl(el);
          updated.push(`Comment "${valStr}"`);
          matchedInFrag = true;
          return;
        }
      }

      // 2. Customer: customer, naam, name, grahak
      const custMatch = fragment.match(/\b(?:customer|naam|name|grahak)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
      if (custMatch && custMatch[1] && custMatch[1].trim() && panelType !== 'productModal') {
        const valStr = custMatch[1].trim();
        const customers = (typeof AppData !== 'undefined' && AppData.customers) || [];
        let matchedCust = null;
        if (typeof _fuzzyMatch === 'function') {
          const fz = _fuzzyMatch(valStr, customers, c => c.name);
          if (fz && fz.match) {
            matchedCust = fz.match;
          }
        }
        if (!matchedCust) {
          const lower = valStr.toLowerCase();
          matchedCust = customers.find(c => c.name.toLowerCase().includes(lower) || lower.includes(c.name.toLowerCase()));
        }

        if (panelType === 'feedbackModal') {
          const el = container.querySelector('#fbCustId');
          if (el && matchedCust) {
            el.value = matchedCust.id;
            highlightEl(el);
            updated.push(`Customer ${matchedCust.name}`);
            matchedInFrag = true;
          }
        } else {
          const el = container.querySelector('#vc-customer');
          if (el) {
            const finalName = matchedCust ? matchedCust.name : valStr;
            el.value = finalName;
            highlightEl(el);
            updated.push(`Customer ${finalName}`);
            matchedInFrag = true;
          }
        }
        if (matchedInFrag) return;
      }

      // In product modal: name / naam
      if (panelType === 'productModal') {
        const nameMatch = fragment.match(/\b(?:name|naam|product|item)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
        if (nameMatch && nameMatch[1] && nameMatch[1].trim()) {
          const valStr = nameMatch[1].trim();
          const titleCase = valStr.split(/\s+/).map(w => w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : '').join(' ');
          const el = container.querySelector('#prodName');
          if (el) {
            el.value = titleCase;
            highlightEl(el);
            updated.push(`Name ${titleCase}`);
            matchedInFrag = true;
            return;
          }
        }
      }

      // 2. Product: product, maal, item, saman (for panels other than productModal)
      if (panelType !== 'productModal') {
        const prodMatch = fragment.match(/\b(?:product|maal|item|saman)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
        if (prodMatch && prodMatch[1] && prodMatch[1].trim()) {
          const valStr = prodMatch[1].trim();
          const matchedProd = (typeof _matchProduct === 'function') ? _matchProduct(valStr) : null;

          if (panelType === 'feedbackModal') {
            const el = container.querySelector('#fbProduct');
            if (el) {
              const finalProdName = matchedProd ? matchedProd.name : valStr;
              el.value = finalProdName;
              highlightEl(el);
              updated.push(`Product ${finalProdName}`);
              matchedInFrag = true;
              return;
            }
          } else {
            const el = container.querySelector('#vc-product');
            if (el) {
              if (el.tagName === 'SELECT') {
                if (matchedProd && matchedProd.id) {
                  el.value = matchedProd.id;
                  highlightEl(el);
                  updated.push(`Product ${matchedProd.name}`);
                  matchedInFrag = true;
                  return;
                } else {
                  for (let opt of el.options) {
                    if (opt.text.toLowerCase().includes(valStr.toLowerCase()) || valStr.toLowerCase().includes(opt.text.toLowerCase())) {
                      el.value = opt.value;
                      highlightEl(el);
                      updated.push(`Product ${opt.text}`);
                      matchedInFrag = true;
                      return;
                    }
                  }
                }
              } else {
                const finalProdName = matchedProd ? matchedProd.name : valStr;
                el.value = finalProdName;
                highlightEl(el);
                updated.push(`Product ${finalProdName}`);
                matchedInFrag = true;
                return;
              }
            }
          }
        }
      }

      // 3. Quantity: quantity, qty, matra
      const qtyMatch = fragment.match(/\b(?:quantity|qty|matra)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
      if (qtyMatch && qtyMatch[1]) {
        const valStr = qtyMatch[1];
        const nums = _findNumbers(valStr);
        if (nums.length > 0) {
          const qtyVal = nums[0].value;
          const targetId = (panelType === 'productModal') ? '#prodQty' : '#vc-qty';
          const el = container.querySelector(targetId);
          if (el) {
            el.value = qtyVal;
            highlightEl(el);
            updated.push(`Quantity ${qtyVal}`);
            matchedInFrag = true;
          }
          const u = _findUnit(valStr);
          if (u) {
            const unitId = (panelType === 'productModal') ? '#prodUnit' : '#vc-unit';
            const unitEl = container.querySelector(unitId);
            if (unitEl) {
              unitEl.value = u.normalised;
              highlightEl(unitEl);
              updated.push(`Unit ${u.normalised}`);
            }
          }
          if (matchedInFrag) return;
        }
      }

      // 4. Unit: unit
      const unitMatch = fragment.match(/\b(?:unit)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
      if (unitMatch && unitMatch[1]) {
        const u = _findUnit(unitMatch[1]);
        if (u) {
          const targetId = (panelType === 'productModal') ? '#prodUnit' : '#vc-unit';
          const el = container.querySelector(targetId);
          if (el) {
            el.value = u.normalised;
            highlightEl(el);
            updated.push(`Unit ${u.normalised}`);
            matchedInFrag = true;
            return;
          }
        }
      }

      // 5. Total / Kul / Bill: total, kul, bill
      const totalMatch = fragment.match(/\b(?:total|kul|bill)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
      if (totalMatch && totalMatch[1]) {
        const nums = _findNumbers(totalMatch[1]);
        if (nums.length > 0) {
          const val = nums[0].value;
          const targetId = (panelType === 'payment') ? '#vc-paid' : '#vc-total';
          const el = container.querySelector(targetId);
          if (el) {
            el.value = val;
            highlightEl(el);
            updated.push(`Total ₹${val}`);
            matchedInFrag = true;
            return;
          }
        }
      }

      // 6. Paid / Received / Diye / Jama: paid, received, diye, jama
      const paidMatch = fragment.match(/\b(?:paid|received|diye|jama)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
      if (paidMatch && paidMatch[1]) {
        const nums = _findNumbers(paidMatch[1]);
        if (nums.length > 0) {
          const val = nums[0].value;
          const el = container.querySelector('#vc-paid');
          if (el) {
            el.value = val;
            highlightEl(el);
            updated.push(`Paid ₹${val}`);
            matchedInFrag = true;
            return;
          }
        }
      }

      // 7. Method / Payment / Mode: method, payment, mode
      const methodMatch = fragment.match(/\b(?:method|payment|mode)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
      if (methodMatch && methodMatch[1]) {
        const detectedMode = _detectPaymentMode(methodMatch[1]);
        if (detectedMode) {
          const targetEl = (panelType === 'payment') ? container.querySelector('#vc-mode') : container.querySelector('#vc-paymode');
          if (targetEl) {
            targetEl.value = detectedMode;
            highlightEl(targetEl);
            const modeLabels = { cash: 'Cash', upi: 'UPI', bank: 'Bank Transfer', cheque: 'Cheque', credit: 'Credit (Udhari)', other: 'Other' };
            updated.push(`Payment Method ${modeLabels[detectedMode] || detectedMode}`);
            matchedInFrag = true;
            if (panelType === 'sale' && detectedMode === 'credit') {
              const paidEl = container.querySelector('#vc-paid');
              if (paidEl) {
                paidEl.value = '0';
                highlightEl(paidEl);
              }
            }
            return;
          }
        }
      }

      // 8. Vendor / Supplier: vendor, supplier
      const vendorMatch = fragment.match(/\b(?:vendor|supplier)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
      if (vendorMatch && vendorMatch[1]) {
        const valStr = vendorMatch[1].trim();
        const vendors = (typeof AppData !== 'undefined' && AppData.vendors) || [];
        const vLower = valStr.toLowerCase();
        const vMatch = vendors.find(v => v.name.toLowerCase().includes(vLower) || vLower.includes(v.name.toLowerCase()));
        if (panelType === 'productModal') {
          const el = container.querySelector('#prodVendor');
          if (el && vMatch) {
            el.value = vMatch.id;
            highlightEl(el);
            updated.push(`Vendor ${vMatch.name}`);
            matchedInFrag = true;
            return;
          }
        } else {
          const el = container.querySelector('#vc-vendor');
          if (el) {
            const vName = vMatch ? vMatch.name : valStr;
            el.value = vName;
            highlightEl(el);
            updated.push(`Vendor ${vName}`);
            matchedInFrag = true;
            return;
          }
        }
      }

      // 9. Rating / Stars: rating, stars, star
      const ratingMatch = fragment.match(/\b(?:rating|stars?)\b(?:\s*(?:is|ko|ka|ki|=|:))?\s*(.+)$/i);
      if (ratingMatch && ratingMatch[1]) {
        const nums = _findNumbers(ratingMatch[1]);
        if (nums.length > 0) {
          const rVal = Math.round(nums[0].value);
          if (rVal >= 1 && rVal <= 5) {
            if (panelType === 'feedbackModal') {
              const el = container.querySelector('#fbRating');
              if (el) el.value = rVal;
              if (typeof window._setStar === 'function') {
                window._setStar(rVal);
              } else if (typeof OwnerDash !== 'undefined' && OwnerDash._setStar) {
                OwnerDash._setStar(rVal);
              }
              const picker = container.querySelector('#starPicker');
              if (picker) highlightEl(picker);
              updated.push(`Rating ${rVal} Star${rVal > 1 ? 's' : ''}`);
              matchedInFrag = true;
              return;
            } else {
              const el = container.querySelector('#vc-rating');
              if (el) {
                el.value = rVal;
                highlightEl(el);
                updated.push(`Rating ${rVal} Star${rVal > 1 ? 's' : ''}`);
                matchedInFrag = true;
                return;
              }
            }
          }
        }
      }


      // 11. Product Modal Specific:
      if (panelType === 'productModal') {
        // Buy price: buy / purchase / cost
        const buyMatch = fragment.match(/\b(?:buy|purchase|cost)\b(?:\s*(?:price|rate|is|=|:))?\s*(.+)$/i);
        if (buyMatch && buyMatch[1]) {
          const nums = _findNumbers(buyMatch[1]);
          if (nums.length > 0) {
            const val = nums[0].value;
            const el = container.querySelector('#prodBuyPrice');
            if (el) {
              el.value = val;
              highlightEl(el);
              updated.push(`Buy Price ₹${val}`);
              matchedInFrag = true;
              return;
            }
          }
        }

        // Sell price: sell / selling / price
        const sellMatch = fragment.match(/\b(?:sell|selling|price)\b(?:\s*(?:rate|is|=|:))?\s*(.+)$/i);
        if (sellMatch && sellMatch[1]) {
          const nums = _findNumbers(sellMatch[1]);
          if (nums.length > 0) {
            const val = nums[0].value;
            const el = container.querySelector('#prodSellPrice');
            if (el) {
              el.value = val;
              highlightEl(el);
              updated.push(`Selling Price ₹${val}`);
              matchedInFrag = true;
              return;
            }
          }
        }

        // Min stock: min / minimum / alert
        const minMatch = fragment.match(/\b(?:min|minimum|alert)\b(?:\s*(?:stock|is|=|:))?\s*(.+)$/i);
        if (minMatch && minMatch[1]) {
          const nums = _findNumbers(minMatch[1]);
          if (nums.length > 0) {
            const val = nums[0].value;
            const el = container.querySelector('#prodMinStock');
            if (el) {
              el.value = val;
              highlightEl(el);
              updated.push(`Min Stock ${val}`);
              matchedInFrag = true;
              return;
            }
          }
        }

        // Category: category
        const catMatch = fragment.match(/\b(?:category)\b(?:\s*(?:is|=|:))?\s*(.+)$/i);
        if (catMatch && catMatch[1]) {
          const lower = catMatch[1].toLowerCase();
          let cat = null;
          if (/\b(?:atta|flour|rice|chawal|poha|besan|grain)\b/i.test(lower)) cat = 'grain';
          else if (/\b(?:dal|pulses)\b/i.test(lower)) cat = 'dal';
          else if (/\b(?:tel|oil)\b/i.test(lower)) cat = 'oil';
          else if (/\b(?:masala|mirchi|haldi|spices)\b/i.test(lower)) cat = 'spices';
          else if (/\b(?:doodh|ghee|dairy|paneer)\b/i.test(lower)) cat = 'dairy';
          else if (/\b(?:sugar|namak|salt|grocery)\b/i.test(lower)) cat = 'grocery';
          else if (/\b(?:mithai|ladoo|sweets)\b/i.test(lower)) cat = 'mithai';
          else if (/\b(?:other)\b/i.test(lower)) cat = 'other';

          if (cat) {
            const el = container.querySelector('#prodCategory');
            if (el) {
              el.value = cat;
              highlightEl(el);
              const optText = el.options[el.selectedIndex]?.text || cat;
              updated.push(`Category ${optText}`);
              matchedInFrag = true;
              return;
            }
          }
        }
      }

      if (!matchedInFrag) {
        skipped.push(fragment);
      }
    });

    // Auto-recalculate outstanding for sale panel
    if (panelType === 'sale') {
      const totEl = container.querySelector('#vc-total');
      const paidEl = container.querySelector('#vc-paid');
      const outEl = container.querySelector('#vc-outstanding');
      if (totEl && paidEl && outEl) {
        const tot = parseFloat(totEl.value) || 0;
        const paid = parseFloat(paidEl.value) || 0;
        outEl.value = Math.max(0, tot - paid).toFixed(2);
      }
    }

    return {
      success: updated.length > 0,
      updated,
      skipped
    };
  }

  function _applySpokenChanges(panelType, rawText) {
    if (panelType === 'sale' || panelType === 'payment' || panelType === 'saleModal') {
      const kw = (panelType === 'saleModal') ? { updated: [], skipped: [] } : _applyKeywordChanges(panelType, rawText);
      const already = new Set();
      (kw.updated || []).forEach(u => {
        if (/^Customer/.test(u)) already.add('customer');
        else if (/^Product/.test(u)) already.add('product');
        else if (/^Quantity/.test(u)) already.add('qty');
        else if (/^Unit/.test(u)) already.add('unit');
        else if (/^Total/.test(u)) already.add(panelType === 'payment' ? 'paid' : 'total');
        else if (/^Paid/.test(u)) already.add('paid');
        else if (/^Payment Method/.test(u)) already.add('mode');
      });
      if (panelType === 'sale' && already.has('total')) {
        const t = document.getElementById('vc-total'); if (t) t.dataset.manual = 'true';
      }
      const free = _applyFreeSpeech(panelType, rawText, already);
      const updated = [...(kw.updated || []), ...free.updated];
      return {
        success: updated.length > 0,
        updated,
        skipped: free.updated.length ? free.unclear : [...(kw.skipped || []), ...free.unclear]
      };
    }
    return _applyKeywordChanges(panelType, rawText);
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
          ${(extracted._normalizedTranscript && extracted._normalizedTranscript !== transcript) ? `
            <div style="font-size:0.75rem;color:#6B7280;margin-top:4px;">
              <strong>Normalized:</strong> "${extracted._normalizedTranscript}"
            </div>
          ` : ''}
        </div>
      ` : ''}

      ${questionsHtml}

      <form id="voice-confirm-form">
        <div style="margin-bottom:14px;background:#F8F6FD;border:1.5px solid #D4CAF5;border-radius:10px;padding:12px;text-align:center;">
          <button type="button" class="btn-speak-change" id="vc-speak-change-btn"
            style="background:linear-gradient(135deg, #5426A8, #7B52D3);color:#fff;border:none;border-radius:20px;padding:8px 18px;font-size:0.92rem;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(84,38,168,0.25);transition:all 0.15s;">
            <span>🎤 Speak a change</span>
          </button>
          <div style="font-size:0.78rem;color:#6B7280;margin-top:6px;">
            Just speak naturally — e.g. '500 diya, UPI' · '250 gram' · 'total 600' · 'udhar'
          </div>
          <div id="vc-speech-feedback" style="display:none;margin-top:8px;font-size:0.85rem;line-height:1.4;"></div>
        </div>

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
    if (mode === 'sale') wireSalePanelAutoCalc(!!extracted._totalSpoken);

    // Dynamic auto-calculate for sale mode
    const totalInput = card.querySelector('#vc-total');
    const paidInput = card.querySelector('#vc-paid');
    const outInput = card.querySelector('#vc-outstanding');
    const paymodeSelect = card.querySelector('#vc-paymode');

    function recalc() {
      const t = parseFloat(totalInput?.value) || 0;
      const p = parseFloat(paidInput?.value) || 0;
      if (outInput) outInput.value = Math.max(0, t - p).toFixed(2);
      if (p === 0) {
        const feedbackEl = card.querySelector('#vc-paymode-feedback');
        if (feedbackEl && feedbackEl.textContent.includes('Select how the payment was received')) {
          feedbackEl.style.display = 'none';
        }
        if (paymodeSelect) paymodeSelect.style.borderColor = '#D4CAF5';
      }
    }
    if (mode === 'sale') {
      totalInput?.addEventListener('input', recalc);
      paidInput?.addEventListener('input', recalc);
      if (paymodeSelect) {
        paymodeSelect.addEventListener('change', () => {
          const feedbackEl = card.querySelector('#vc-paymode-feedback');
          if (feedbackEl && feedbackEl.textContent.includes('Select how the payment was received')) {
            feedbackEl.style.display = 'none';
          }
          paymodeSelect.style.borderColor = '#D4CAF5';
          if (paymodeSelect.value === 'credit') {
            if (paidInput) {
              paidInput.value = '0';
              recalc();
            }
          }
        });
      }
    }

    // Panel-level Speak a change button wiring
    const speakChangeBtn = card.querySelector('#vc-speak-change-btn');
    const speechFeedback = card.querySelector('#vc-speech-feedback');

    function resetSpeakChangeBtn() {
      if (!speakChangeBtn) return;
      speakChangeBtn.dataset.active = 'false';
      speakChangeBtn.innerHTML = '<span>🎤 Speak a change</span>';
      speakChangeBtn.style.background = 'linear-gradient(135deg, #5426A8, #7B52D3)';
      speakChangeBtn.style.boxShadow = '0 2px 6px rgba(84,38,168,0.25)';
    }

    if (speakChangeBtn) {
      speakChangeBtn.addEventListener('click', (e) => {
        e.preventDefault();

        if (speakChangeBtn.dataset.active === 'true') {
          stopOneShot();
          resetSpeakChangeBtn();
          return;
        }

        stopOneShot();

        if (!isSupported()) {
          if (speechFeedback) {
            speechFeedback.style.display = 'block';
            speechFeedback.innerHTML = '<span style="color:#B45309;">Voice not supported in this browser.</span>';
          }
          return;
        }

        const chosenSpeechLang = getSpeechLang();

        listenOnce({
          lang: chosenSpeechLang,
          onStart: () => {
            speakChangeBtn.dataset.active = 'true';
            speakChangeBtn.innerHTML = '<span>⏳ Listening…</span>';
            speakChangeBtn.style.background = '#7B52D3';
            speakChangeBtn.style.boxShadow = '0 0 10px #7B52D3';
            if (speechFeedback) {
              speechFeedback.style.display = 'block';
              speechFeedback.innerHTML = '<span style="color:#5426A8;font-weight:600;">🎙️ Listening… Speak your changes</span>';
            }
          },
          onResult: (heard) => {
            resetSpeakChangeBtn();
            const res = _applySpokenChanges(mode, heard);

            if (speechFeedback) {
              speechFeedback.style.display = 'block';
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
              speechFeedback.innerHTML = msgHtml;
            }
          },
          onError: (event) => {
            resetSpeakChangeBtn();
            if (speechFeedback) {
              speechFeedback.style.display = 'block';
              if (event.error === 'not-allowed' || event.error === 'network' || event.error === 'audio-capture') {
                speechFeedback.innerHTML = `<span style="color:#B45309;">Mic ${event.error}.</span>`;
              } else if (event.error === 'no-speech') {
                speechFeedback.innerHTML = '<span style="color:#B45309;">No speech detected. Tap mic to try again.</span>';
              } else {
                speechFeedback.innerHTML = `<span style="color:#B45309;">Error: ${event.error || 'speech failed'}</span>`;
              }
            }
          },
          onEnd: () => {
            resetSpeakChangeBtn();
          }
        }, chosenSpeechLang);
      });
    }

    // Close handlers
    const cancelAction = () => {
      stopOneShot();
      overlay.remove();
      if (onCancel) onCancel();
    };
    document.getElementById('voice-cancel-btn').onclick = cancelAction;
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cancelAction(); });

    // Submit handler
    document.getElementById('voice-confirm-form').onsubmit = (e) => {
      e.preventDefault();

      if (mode === 'sale') {
        const paidVal = parseFloat(card.querySelector('#vc-paid')?.value) || 0;
        const paymodeVal = card.querySelector('#vc-paymode')?.value || '';
        if (paidVal > 0 && (!paymodeVal || paymodeVal === 'credit')) {
          const feedbackEl = card.querySelector('#vc-paymode-feedback');
          if (feedbackEl) {
            feedbackEl.style.display = 'block';
            feedbackEl.innerHTML = '<span style="color:#DC2626;font-weight:600;">Select how the payment was received.</span>';
          }
          const pSelect = card.querySelector('#vc-paymode');
          if (pSelect) {
            pSelect.style.borderColor = '#DC2626';
          }
          return;
        }
      }

      if (mode === 'payment') {
        const modeEl = card.querySelector('#vc-mode');
        if (modeEl && !modeEl.value) {
          modeEl.style.borderColor = '#DC2626';
          let err = card.querySelector('#vc-mode-error');
          if (!err) {
            err = document.createElement('div');
            err.id = 'vc-mode-error';
            err.style.cssText = 'color:#DC2626;font-size:0.8rem;margin-top:4px;font-weight:600;';
            modeEl.parentNode.appendChild(err);
          }
          err.textContent = 'Select how the payment was received.';
          modeEl.addEventListener('change', () => {
            if (modeEl.value) {
              modeEl.style.borderColor = '#D4CAF5';
              if (err) err.remove();
            }
          }, { once: true });
          return;
        }
      }

      stopOneShot();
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

    const paymodeOptions = [
      { val: '', label: 'Select method' },
      { val: 'cash', label: 'Cash' },
      { val: 'upi', label: 'UPI' },
      { val: 'bank', label: 'Bank Transfer (Online)' },
      { val: 'cheque', label: 'Cheque' },
      { val: 'credit', label: 'Credit (Udhari / Pay Later)' },
      { val: 'other', label: 'Other' }
    ].map(opt => `<option value="${opt.val}" ${data.paymentMode === opt.val ? 'selected' : ''}>${opt.label}</option>`).join('');

    const field = (id, labelText, value, type = 'text', extra = '') => {
      const isAuto = id === 'vc-outstanding';
      const bgStyle = isAuto ? 'background:#F9FAFB;color:#DC2626;font-weight:700;' : 'background:#FFFFFF;color:#1F2937;';
      return `
      <div style="margin-bottom:0.75rem;">
        <label style="display:block;font-size:0.83rem;font-weight:700;color:#374151;margin-bottom:0.25rem;">${labelText}</label>
        <input id="${id}" type="${type}" value="${value != null ? value : ''}" ${isAuto ? 'readonly' : ''} ${extra}
          style="width:100%;padding:0.6rem 0.8rem;border:1.5px solid #D4CAF5;border-radius:8px;font-size:0.92rem;outline:none;box-sizing:border-box;${bgStyle}"
          onfocus="this.style.borderColor='#5426A8'" onblur="this.style.borderColor='#D4CAF5'">
      </div>`;
    };

    const selectField = (id, labelText, options) => `
      <div style="margin-bottom:0.75rem;">
        <label style="display:block;font-size:0.83rem;font-weight:700;color:#374151;margin-bottom:0.25rem;">${labelText}</label>
        <select id="${id}"
          style="width:100%;padding:0.6rem 0.8rem;border:1.5px solid #D4CAF5;border-radius:8px;font-size:0.92rem;outline:none;box-sizing:border-box;background:#FFFFFF;color:#1F2937;">
          ${options}
        </select>
      </div>`;

    if (mode === 'sale') {
      return `
        ${field('vc-customer', 'Customer Name *', data.customer || '', 'text')}
        ${selectField('vc-product', 'Product *', inventoryOptions || `<option value="">${data.product || 'Select product'}</option>`)}
        <div style="display:flex;gap:10px;">
          <div style="flex:1;">${field('vc-qty', 'Quantity *', data.qty != null ? data.qty : 1, 'number', 'min="0.01" step="0.01"')}</div>
          <div style="width:140px;">${selectField('vc-unit', 'Unit *', unitOptions)}</div>
        </div>
        <div style="display:flex;gap:10px;">
          <div style="flex:1;">${field('vc-total', 'Total Amount ₹ *', data.total || 0, 'number', 'min="0" step="0.01"')}</div>
          <div style="flex:1;">${field('vc-paid', 'Amount Paid ₹ *', data.paid || 0, 'number', 'min="0" step="0.01"')}</div>
        </div>
        ${selectField('vc-paymode', 'Payment Method', paymodeOptions)}
        ${field('vc-outstanding', 'Outstanding Balance ₹ (Auto-calculated)', data.outstanding != null ? data.outstanding : 0, 'number', 'style="background:#F9FAFB;color:#DC2626;font-weight:700;"')}
      `;
    }

    if (mode === 'stock') {
      return `
        ${selectField('vc-product', 'Product *', inventoryOptions || `<option value="">${data.product || 'Select product'}</option>`)}
        <div style="display:flex;gap:10px;">
          <div style="flex:1;">${field('vc-qty', 'Quantity *', data.qty || 1, 'number', 'min="0.01" step="0.01"')}</div>
          <div style="width:140px;">${selectField('vc-unit', 'Unit *', unitOptions)}</div>
        </div>
        ${field('vc-vendor', 'Vendor / Company Name', data.vendor || '', 'text')}
      `;
    }

    if (mode === 'payment') {
      return `
        ${field('vc-customer', 'Customer Name *', data.customer || '', 'text')}
        ${field('vc-paid', 'Amount Paid ₹ *', data.paid || '', 'number', 'min="0.01" step="0.01"')}
        ${selectField('vc-mode', 'Payment Mode', `
          <option value="">Select method</option>
          <option value="cash" ${data.mode === 'cash' ? 'selected' : ''}>Cash</option>
          <option value="upi" ${data.mode === 'upi' ? 'selected' : ''}>UPI / GPay / PhonePe</option>
          <option value="bank" ${data.mode === 'bank' ? 'selected' : ''}>Bank Transfer</option>
          <option value="cheque" ${data.mode === 'cheque' ? 'selected' : ''}>Cheque</option>
        `)}
      `;
    }

    if (mode === 'feedback') {
      const stars = [5, 4, 3, 2, 1].map(n =>
        `<option value="${n}" ${data.rating === n ? 'selected' : ''}>${'★'.repeat(n)}${'☆'.repeat(5-n)} (${n} Star${n > 1 ? 's' : ''})</option>`
      ).join('');
      return `
        ${field('vc-customer', 'Customer Name *', data.customer || '', 'text')}
        ${selectField('vc-product', 'Product or Service', inventoryOptions || `<option value="">General</option>`)}
        ${selectField('vc-rating', 'Rating', stars)}
        <div style="margin-bottom:0.75rem;">
          <label style="display:block;font-size:0.83rem;font-weight:700;color:#374151;margin-bottom:0.25rem;">Feedback Remark</label>
          <textarea id="vc-comment" rows="3" style="width:100%;padding:0.6rem 0.8rem;border:1.5px solid #D4CAF5;border-radius:8px;font-size:0.92rem;box-sizing:border-box;background:#FFFFFF;color:#1F2937;">${data.comment || ''}</textarea>
        </div>
      `;
    }

    return field('vc-raw', 'Raw Text', data._raw || '', 'text');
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
        outstanding: Math.max(0, total - paid),
        paymentMode: val('vc-paymode')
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
        mode: val('vc-mode')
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

  // ── One-shot speech recognition helper ─────────────────────
  let _activeOneShot = null;
  let _oneShotSilenceTimer = null;

  function clearSilenceTimer() {
    if (_oneShotSilenceTimer) {
      clearTimeout(_oneShotSilenceTimer);
      _oneShotSilenceTimer = null;
    }
  }

  function startSilenceTimer(ms = 2500) {
    clearSilenceTimer();
    _oneShotSilenceTimer = setTimeout(() => {
      if (_activeOneShot) {
        try { _activeOneShot.stop(); } catch (_) {}
      }
    }, ms);
  }

  function stopOneShot() {
    clearSilenceTimer();
    if (_activeOneShot) {
      try { _activeOneShot.abort(); } catch (_) {}
      _activeOneShot = null;
    }
  }

  function listenOnce(callbacks = {}, speechLang) {
    stopOneShot();

    if (!isSupported()) {
      const err = { error: 'not-supported' };
      if (typeof callbacks === 'function') callbacks(null, err);
      else if (callbacks && callbacks.onError) callbacks.onError(err);
      return null;
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    let rec;
    try {
      rec = new SpeechRec();
    } catch (e) {
      const err = { error: 'init-failed' };
      if (typeof callbacks === 'function') callbacks(null, err);
      else if (callbacks && callbacks.onError) callbacks.onError(err);
      return null;
    }

    const lang = speechLang || (callbacks && callbacks.lang) || getSpeechLang();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 5;

    _activeOneShot = rec;

    rec.onstart = () => {
      startSilenceTimer(4000);
      if (callbacks && typeof callbacks.onStart === 'function') callbacks.onStart();
    };

    rec.onsoundstart = () => {
      clearSilenceTimer();
    };

    rec.onspeechstart = () => {
      clearSilenceTimer();
    };

    rec.onspeechend = () => {
      startSilenceTimer(2500);
    };

    rec.onsoundend = () => {
      startSilenceTimer(2500);
    };

    rec.onresult = (event) => {
      clearSilenceTimer();
      const heard = event.results && event.results[0] && event.results[0][0] ? event.results[0][0].transcript.trim() : '';
      if (callbacks && typeof callbacks.onResult === 'function') callbacks.onResult(heard, event);
      if (typeof callbacks === 'function') callbacks(heard, null);
    };

    rec.onerror = (event) => {
      clearSilenceTimer();
      if (callbacks && typeof callbacks.onError === 'function') callbacks.onError(event);
      if (typeof callbacks === 'function') callbacks(null, event);
    };

    rec.onend = () => {
      clearSilenceTimer();
      if (_activeOneShot === rec) _activeOneShot = null;
      if (callbacks && typeof callbacks.onEnd === 'function') callbacks.onEnd();
    };

    try {
      rec.start();
    } catch (err) {
      clearSilenceTimer();
      if (callbacks && typeof callbacks.onError === 'function') callbacks.onError(err);
      if (typeof callbacks === 'function') callbacks(null, err);
      return null;
    }

    return rec;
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
    get isListening() { return _isListening; },
    listenOnce,
    stopOneShot,
    parseFreePanelSpeech,
    calcLineTotal,
    findKnownCustomer: _findKnownCustomer,
    applySpokenChanges: _applySpokenChanges,
    _applySpokenChanges,
    matchProduct: _matchProduct,
    findNumbers: _findNumbers,
    findUnit: _findUnit,
    normalizeTranscript: _normalizeTranscript,
    fuzzyMatch: _fuzzyMatch,
    getSpeechLang,
    setSpeechLang
  };

  if (typeof window !== 'undefined') {
    window.VoiceAI = publicApi;
  }

  return publicApi;
})();
