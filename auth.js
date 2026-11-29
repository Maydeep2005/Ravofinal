// ============================================================
// auth.js — Ravo Authentication & Session
// Depends on: data.js (AppData must be loaded first)
// ============================================================

const Auth = (() => {
  const SESSION_KEY  = 'ravo_session';
  const LANG_KEY     = 'ravo_lang';
  const INVITE_CODE  = 'RAVO2024';

  // ── Internal helpers ──────────────────────────────────────

  function _persist(session) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function _getSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  // ── Public API ────────────────────────────────────────────

  /**
   * Attempt login.
   * @param {string} username
   * @param {string} password
   * @param {'owner'|'worker'} expectedRole
   * @param {string} [inviteCode]  — required for worker sign-up (new accounts)
   * @returns {{ success: boolean, error?: string, user?: object }}
   */
  function login(username, password, expectedRole, inviteCode) {
    username = (username || '').trim().toLowerCase();
    password = (password || '').trim();

    if (!username || !password) {
      return { success: false, error: 'Username and password are required.' };
    }

    const user = AppData.users.find(
      u => u.username.toLowerCase() === username && u.password === password
    );

    if (!user) {
      return { success: false, error: 'Invalid username or password.' };
    }

    if (user.role !== expectedRole) {
      return {
        success: false,
        error: `This account is registered as a ${user.role}. Please use the ${user.role} login.`
      };
    }

    // Workers must supply the invite code on first login (if enforced)
    // For this demo we only validate if inviteCode is explicitly passed
    if (expectedRole === 'worker' && inviteCode !== undefined) {
      if ((inviteCode || '').trim().toUpperCase() !== INVITE_CODE) {
        return { success: false, error: 'Invalid worker invitation code.' };
      }
    }

    const session = {
      id:        user.id,
      userId:    user.id,
      username:  user.username,
      role:      user.role,
      name:      user.name,
      avatar:    user.avatar,
      loginAt:   new Date().toISOString()
    };

    _persist(session);
    try { sessionStorage.setItem('role', user.role); } catch (_) {}

    // Remember language preference
    if (user.lang) setLang(user.lang);

    console.log('[Ravo] Logged in as', user.name, '/', user.role);
    return { success: true, user: { ...session } };
  }

  /**
   * Register a new worker account.
   * @param {string} username
   * @param {string} password
   * @param {string} name  — display name
   * @param {string} inviteCode
   * @returns {{ success: boolean, error?: string }}
   */
  function registerWorker(username, password, name, inviteCode) {
    username  = (username || '').trim().toLowerCase();
    password  = (password || '').trim();
    name      = (name || '').trim();
    inviteCode = (inviteCode || '').trim().toUpperCase();

    if (!username || !password || !name) {
      return { success: false, error: 'All fields are required.' };
    }

    if (inviteCode !== INVITE_CODE) {
      return { success: false, error: 'Invalid invitation code. Ask your owner for the code.' };
    }

    if (password.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters.' };
    }

    const exists = AppData.users.find(u => u.username.toLowerCase() === username);
    if (exists) {
      return { success: false, error: 'Username already taken. Choose another.' };
    }

    const newUser = {
      id:         genId('u'),
      username,
      password,
      role:       'worker',
      name,
      avatar:     '👷',
      lang:       getLang(),
      inviteCode: INVITE_CODE,
      createdAt:  new Date().toISOString().slice(0, 10)
    };

    AppData.users.push(newUser);
    saveData();

    // Auto-login after registration
    return login(username, password, 'worker');
  }

  /**
   * Log out the current user and redirect to login page.
   * @param {boolean} [redirect=true]
   */
  function logout(redirect = true) {
    const session = _getSession();
    if (session) console.log('[Ravo] Logged out:', session.name);
    sessionStorage.removeItem(SESSION_KEY);
    try { sessionStorage.removeItem('role'); } catch (_) {}
    if (redirect) window.location.href = 'index.html';
  }

  /**
   * Get the currently logged-in user's session, or null.
   * @returns {object|null}
   */
  function getUser() {
    return _getSession();
  }

  /**
   * Check whether the user is authenticated.
   * @returns {boolean}
   */
  function isLoggedIn() {
    return _getSession() !== null;
  }

  /**
   * Check the user's role.
   * @param {'owner'|'worker'} role
   * @returns {boolean}
   */
  function hasRole(role) {
    const s = _getSession();
    return s ? s.role === role : false;
  }

  /**
   * Require authentication; redirect to login if not logged in.
   * Optionally restrict to a specific role.
   * @param {'owner'|'worker'|null} [requiredRole]
   */
  function requireAuth(requiredRole = null) {
    const session = _getSession();
    if (!session) {
      window.location.href = 'index.html';
      return false;
    }
    if (requiredRole && session.role !== requiredRole) {
      // Redirect workers away from owner-only pages
      if (session.role === 'worker') {
        window.location.href = 'worker-dashboard.html';
      } else {
        window.location.href = 'owner-dashboard.html';
      }
      return false;
    }
    return true;
  }

  // ── Language ──────────────────────────────────────────────

  /**
   * Set display language and persist preference.
   * @param {'en'|'hi'|'gu'} lang
   */
  function setLang(lang) {
    const allowed = ['en', 'hi', 'gu'];
    if (!allowed.includes(lang)) return;
    localStorage.setItem(LANG_KEY, lang);
    // Sync to current user record if logged in
    const session = _getSession();
    if (session) {
      const user = AppData.users.find(u => u.id === session.userId);
      if (user) { user.lang = lang; saveData(); }
    }
    // Dispatch custom event so pages can re-render labels
    window.dispatchEvent(new CustomEvent('ravo:langchange', { detail: { lang } }));
  }

  /**
   * Get current language (default: 'en').
   * @returns {'en'|'hi'|'gu'}
   */
  function getLang() {
    return localStorage.getItem(LANG_KEY) || 'en';
  }

  // ── Expose ────────────────────────────────────────────────
  return {
    login,
    logout,
    registerWorker,
    getUser,
    isLoggedIn,
    hasRole,
    requireAuth,
    setLang,
    getLang,
    INVITE_CODE
  };
})();
