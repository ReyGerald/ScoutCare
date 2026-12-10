// ScoutCare PH v1.4.0 — Offline-First Multi-Account Authentication & PIN Gate Service
// Stores salted SHA-256 credential hashes locally via CryptoService + StorageService.
// Cleanly decoupled so v1.7.0 cloud sync adapters (Supabase/Firebase) can attach without rewriting ViewModels.
const AuthService = {
  PIN_UNLOCK_TTL_MS: 15 * 60 * 1000, // 15 minutes unlocked per verification
  _authState: null,

  init() {
    this._authState = this._loadOrSeed();
    this.checkSessionTimeout();
    return this._authState;
  },

  _buildSeedAccounts() {
    const hashSync = (secret, salt) =>
      window.CryptoService ? window.CryptoService.hashSecretSync(secret, salt) : '';

    return [
      {
        id: 'scout-1',
        name: 'Rey Gerald Timaan',
        username: 'timaanrg_bsp',
        email: 'timaanrg@scoutph.org',
        phone: '09957749782',
        role: 'scout',
        troop: 'Troop 101-BSP',
        troopCode: 'TROOP101-BOHOL',
        council: 'Tagbilaran City Council',
        patrol: 'Kalayaan Patrol',
        rank: 'Scout Candidate',
        guardianId: 'guardian-1',
        guardianName: 'Mary Grace Timaan',
        guardianPhone: '09655433',
        guardianCode: 'BSP-1014',
        emergencyContactPhone: '09655433',
        medOfficerName: 'Dr. Elena Reyes (Camp Medical Officer)',
        allergies: 'Sulfa drugs, Shellfish',
        medicalConditions: 'Mild Asthma, carries rescue inhaler',
        bloodType: 'B+',
        avatar: '⚜️',
        isDemo: true,
        credentialSalt: 'demo_salt_scout_1',
        passwordHash: hashSync('scout101', 'demo_salt_scout_1'),
        pinHash: hashSync('1014', 'demo_salt_scout_1'),
        createdAt: '2026-01-01T00:00:00.000Z'
      },
      {
        id: 'guardian-1',
        name: 'Mary Grace Timaan',
        username: 'marygracetimaan',
        email: 'mgtimaan@gmail.com',
        phone: '09655433',
        role: 'guardian',
        troop: 'Troop 101-BSP Parents Committee',
        troopCode: 'TROOP101-BOHOL',
        council: 'Tagbilaran City Council',
        patrol: 'Parent / Legal Guardian',
        rank: 'Authorized Caregiver',
        allergies: '',
        bloodType: '',
        guardianCode: 'BSP-1014',
        linkedScouts: ['scout-1'],
        avatar: '🛡️',
        isDemo: true,
        credentialSalt: 'demo_salt_guardian_1',
        passwordHash: hashSync('guardian101', 'demo_salt_guardian_1'),
        pinHash: hashSync('2468', 'demo_salt_guardian_1'),
        createdAt: '2026-01-01T00:00:00.000Z'
      },
      {
        id: 'leader-1',
        name: 'Rochel Agad',
        username: 'rochelagad_sm',
        email: 'rochel.agad@scoutph.org',
        phone: '09281234567',
        role: 'leader',
        troop: 'Troop 101-BSP',
        troopCode: 'TROOP101-BOHOL',
        council: 'Jagna Bohol Council',
        patrol: 'Troop Committee',
        rank: 'Senior Scoutmaster',
        avatar: '🧭',
        isDemo: true,
        credentialSalt: 'demo_salt_leader_1',
        passwordHash: hashSync('leader101', 'demo_salt_leader_1'),
        pinHash: hashSync('1936', 'demo_salt_leader_1'),
        createdAt: '2026-01-01T00:00:00.000Z'
      }
    ];
  },

  _loadOrSeed() {
    const saved = window.StorageService ? window.StorageService.loadAuth() : null;
    if (saved && Array.isArray(saved.accounts) && saved.accounts.length > 0) {
      return {
        accounts: saved.accounts,
        session: saved.session || null,
        auditLog: Array.isArray(saved.auditLog) ? saved.auditLog : []
      };
    }
    const fresh = {
      accounts: this._buildSeedAccounts(),
      session: null,
      auditLog: []
    };
    if (window.StorageService) window.StorageService.saveAuth(fresh);
    return fresh;
  },

  _save() {
    if (window.StorageService && this._authState) {
      window.StorageService.saveAuth(this._authState);
    }
  },

  logAuditEvent(type, details) {
    if (!this._authState) this.init();
    this._authState.auditLog = this._authState.auditLog || [];
    const current = this.getCurrentAccount();
    this._authState.auditLog.unshift({
      id: 'aud-' + Date.now(),
      type: String(type || 'EVENT'),
      actor: current ? `${current.name} (${current.role})` : 'System',
      details: String(details || ''),
      timestamp: new Date().toISOString()
    });
    this._authState.auditLog = this._authState.auditLog.slice(0, 40);
    this._save();
  },

  getAuditLog() {
    if (!this._authState) this.init();
    return this._authState.auditLog || [];
  },

  getAccounts() {
    if (!this._authState) this.init();
    return this._authState.accounts || [];
  },

  getPublicAccountsForTroop(scopeAccountOrTroop) {
    const scopeAcct = scopeAccountOrTroop && typeof scopeAccountOrTroop === 'object'
      ? scopeAccountOrTroop
      : this.getCurrentAccount();

    return this.getAccounts()
      .filter(a => {
        if (!scopeAcct) return Boolean(a.isDemo);
        // Never allow Demo Roster & Private Registered Troops to leak across each other
        if (Boolean(a.isDemo) !== Boolean(scopeAcct.isDemo)) return false;
        if (scopeAcct.troopCode && a.troopCode) {
          return a.troopCode.toUpperCase() === scopeAcct.troopCode.toUpperCase();
        }
        return !scopeAcct.troop || (a.troop || '').toLowerCase().includes(scopeAcct.troop.toLowerCase());
      })
      .map(a => ({
        id: a.id,
        name: a.name,
        username: a.username,
        role: a.role,
        troop: a.troop,
        troopCode: a.troopCode || '',
        council: a.council,
        patrol: a.patrol,
        rank: a.rank,
        phone: a.phone,
        allergies: a.role === 'scout' ? (a.allergies || 'None reported') : '',
        bloodType: a.role === 'scout' ? (a.bloodType || 'Unknown') : '',
        guardianId: a.guardianId || null,
        guardianCode: a.guardianCode || '',
        guardianName: a.guardianName || '',
        guardianPhone: a.guardianPhone || '',
        avatar: a.avatar || '⚜️'
      }));
  },

  getLinkedScoutsForGuardian(guardianAcct = null) {
    const g = guardianAcct || this.getCurrentAccount();
    if (!g || g.role !== 'guardian') return [];
    return this.getAccounts().filter(a =>
      a.role === 'scout' &&
      Boolean(a.isDemo) === Boolean(g.isDemo) &&
      ((Array.isArray(g.linkedScouts) && g.linkedScouts.includes(a.id)) ||
       a.guardianId === g.id ||
       (g.guardianCode && a.guardianCode && a.guardianCode.toUpperCase() === g.guardianCode.toUpperCase()))
    );
  },

  getScoutVaultSnapshot(scoutId) {
    if (!scoutId || !window.StorageService) return null;
    const saved = window.StorageService.loadVault(scoutId);
    const current = window.scoutState?.getState();
    const vault = saved || (current && current.currentUser?.id === scoutId ? current : null);
    if (!vault) return null;
    return vault;
  },

  getSession() {
    if (!this._authState) this.init();
    return this._authState.session;
  },

  getCurrentAccount() {
    const sess = this.getSession();
    if (!sess || !sess.activeUserId) return null;
    return this.getAccounts().find(a => a.id === sess.activeUserId) || null;
  },

  isAuthenticated() {
    return Boolean(this.getCurrentAccount());
  },

  isDemoSession() {
    const acct = this.getCurrentAccount();
    return Boolean(acct && acct.isDemo);
  },

  touchActivity() {
    const sess = this.getSession();
    if (!sess) return;
    sess.lastActiveAt = Date.now();
    this._save();
  },

  checkSessionTimeout() {
    const sess = this.getSession();
    if (!sess || !sess.activeUserId) return false;
    const vault = window.StorageService ? window.StorageService.loadVault(sess.activeUserId) : null;
    const timeoutMins = Number(vault?.settings?.sessionTimeoutMins || 0);
    if (timeoutMins > 0 && sess.lastActiveAt) {
      if (Date.now() - sess.lastActiveAt > timeoutMins * 60 * 1000) {
        this._authState.session = null;
        this._save();
        return true;
      }
    }
    return false;
  },

  async registerAccount(input) {
    if (!this._authState) this.init();
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());

    const role = ['scout', 'guardian', 'leader'].includes(input.role) ? input.role : 'scout';
    const name = clean(input.name, 80);
    const username = clean(input.username, 40).toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    const email = clean(input.email || '', 100).toLowerCase();
    const phone = clean(input.phone || '', 30);
    const troop = clean(input.troop || 'Troop 101-BSP', 80);
    const troopCodeInput = clean(input.troopCode || '', 30).toUpperCase().replace(/\s+/g, '');
    const council = clean(input.council || 'Bohol Council', 80);
    const password = String(input.password || '').trim();
    const rolePin = String(input.rolePin || '').trim();
    const recoveryPin = String(input.recoveryPin || '').trim();
    const guardianCodeInput = clean(input.guardianCode || '', 24).toUpperCase();

    if (name.length < 2) throw new Error('Full Name is required (at least 2 characters).');
    if (username.length < 3) throw new Error('Username must be at least 3 letters/numbers.');

    const existing = this.getAccounts().find(a =>
      a.username.toLowerCase() === username ||
      (email && a.email && a.email.toLowerCase() === email)
    );
    if (existing) throw new Error('An account with that username or email already exists on this device.');

    const primarySecret = password || rolePin;
    if (primarySecret.length < 4) {
      throw new Error('Provide a password or 4–6 digit PIN (minimum 4 characters).');
    }

    if ((role === 'guardian' || role === 'leader') && !/^\d{4,6}$/.test(rolePin)) {
      throw new Error(`${role === 'guardian' ? 'Guardian' : 'Leader'} PIN must be 4–6 digits.`);
    }
    if (role === 'scout' && recoveryPin && !/^\d{4,6}$/.test(recoveryPin)) {
      throw new Error('Recovery PIN must be 4–6 numeric digits.');
    }

    const salt = window.CryptoService.generateSalt();
    const passwordHash = password
      ? await window.CryptoService.hashSecret(password, salt)
      : await window.CryptoService.hashSecret(rolePin, salt);

    let pinHash = '';
    if (role === 'guardian' || role === 'leader') {
      pinHash = await window.CryptoService.hashSecret(rolePin, salt);
    } else if (recoveryPin && /^\d{4,6}$/.test(recoveryPin)) {
      pinHash = await window.CryptoService.hashSecret(recoveryPin, salt);
    }

    // Match Troop Join Code (non-demo Leader troops preferred; falls back gracefully)
    let matchedTroopLeader = null;
    if (troopCodeInput) {
      matchedTroopLeader = this.getAccounts().find(
        a => a.role === 'leader' && !a.isDemo && (a.troopCode || '').toUpperCase() === troopCodeInput
      );
    }

    let linkedGuardian = null;
    if (role === 'scout' && guardianCodeInput) {
      linkedGuardian = this.getAccounts().find(
        a => a.role === 'guardian' && !a.isDemo && (a.guardianCode || '').toUpperCase() === guardianCodeInput
      ) || this.getAccounts().find(
        a => a.role === 'guardian' && (a.guardianCode || '').toUpperCase() === guardianCodeInput
      );
    }

    const generatedGuardianCode = role === 'guardian'
      ? `BSP-${Math.floor(1000 + Math.random() * 9000)}`
      : (guardianCodeInput || '');

    const resolvedTroopCode = role === 'leader'
      ? (troopCodeInput || `TROOP-${Math.floor(1000 + Math.random() * 9000)}`)
      : (matchedTroopLeader ? matchedTroopLeader.troopCode : troopCodeInput);

    const accountId = `acct-${role}-${Date.now()}`;
    const newAccount = {
      id: accountId,
      name,
      username,
      email,
      phone,
      role,
      troop: matchedTroopLeader ? matchedTroopLeader.troop : troop,
      troopCode: resolvedTroopCode,
      council: matchedTroopLeader ? matchedTroopLeader.council : council,
      patrol: role === 'leader' ? 'Troop Committee' : role === 'guardian' ? 'Parents Committee' : 'Kalayaan Patrol',
      rank: role === 'leader' ? 'Scout Leader' : role === 'guardian' ? 'Parent / Guardian' : 'Scout Candidate',
      avatar: role === 'leader' ? '🧭' : role === 'guardian' ? '🛡️' : '⚜️',
      guardianId: linkedGuardian ? linkedGuardian.id : null,
      guardianName: linkedGuardian ? linkedGuardian.name : clean(input.guardianName || '', 80),
      guardianPhone: linkedGuardian ? linkedGuardian.phone : clean(input.guardianPhone || '', 30),
      guardianCode: generatedGuardianCode,
      emergencyContactPhone: linkedGuardian ? linkedGuardian.phone : clean(input.guardianPhone || phone, 30),
      bloodType: clean(input.bloodType || '', 12),
      allergies: clean(input.allergies || '', 140),
      medicalConditions: clean(input.medicalConditions || '', 160),
      linkedScouts: role === 'guardian' ? [] : undefined,
      isDemo: false,
      credentialSalt: salt,
      passwordHash,
      pinHash: pinHash || passwordHash,
      hasNumericPin: Boolean(pinHash),
      createdAt: new Date().toISOString()
    };

    if (linkedGuardian) {
      linkedGuardian.linkedScouts = Array.isArray(linkedGuardian.linkedScouts) ? linkedGuardian.linkedScouts : [];
      if (!linkedGuardian.linkedScouts.includes(accountId)) {
        linkedGuardian.linkedScouts.push(accountId);
      }
    }

    this._authState.accounts.push(newAccount);
    this._authState.session = {
      activeUserId: accountId,
      loginAt: Date.now(),
      lastActiveAt: Date.now(),
      isDemo: false,
      pinUnlocks: {}
    };
    this._save();
    this.logAuditEvent('REGISTER', `Created ${role} account (@${username})`);

    if (window.scoutState) {
      window.scoutState.activateUserAccount(newAccount, { createFresh: true });
    }
    return newAccount;
  },

  async login(identifierRaw, secretRaw) {
    if (!this._authState) this.init();
    const idQuery = String(identifierRaw || '').trim().toLowerCase();
    const secret = String(secretRaw || '').trim();
    if (!idQuery || !secret) {
      throw new Error('Enter your username/email and password or PIN.');
    }

    const acct = this.getAccounts().find(a =>
      (a.username && a.username.toLowerCase() === idQuery) ||
      (a.email && a.email.toLowerCase() === idQuery)
    );
    if (!acct) {
      throw new Error('Account not found on this device. Register first or try Sample Troop 101 Demo.');
    }

    const passOk = await window.CryptoService.verifySecret(secret, acct.credentialSalt, acct.passwordHash);
    const pinOk = acct.pinHash
      ? await window.CryptoService.verifySecret(secret, acct.credentialSalt, acct.pinHash)
      : false;

    if (!passOk && !pinOk) {
      throw new Error('Incorrect password or PIN.');
    }

    this._authState.session = {
      activeUserId: acct.id,
      loginAt: Date.now(),
      lastActiveAt: Date.now(),
      isDemo: Boolean(acct.isDemo),
      pinUnlocks: {}
    };
    this._save();

    if (window.scoutState) {
      window.scoutState.activateUserAccount(acct);
    }
    return acct;
  },

  loginDemo(userId = 'scout-1') {
    if (!this._authState) this.init();
    const demo = this.getAccounts().find(a => a.id === userId) || this.getAccounts().find(a => a.isDemo);
    if (!demo) return null;

    this._authState.session = {
      activeUserId: demo.id,
      loginAt: Date.now(),
      lastActiveAt: Date.now(),
      isDemo: true,
      pinUnlocks: {}
    };
    this._save();

    if (window.scoutState) {
      window.scoutState.activateUserAccount(demo);
    }
    return demo;
  },

  logout() {
    if (!this._authState) this.init();
    if (window.scoutState) {
      window.scoutState.saveState();
    }
    this._authState.session = null;
    this._save();
  },

  syncCurrentAccountProfile(profilePatch) {
    const acct = this.getCurrentAccount();
    if (!acct) return;
    const allowed = ['name', 'username', 'email', 'phone', 'troop', 'troopCode', 'council', 'patrol', 'rank', 'avatar', 'bloodType', 'allergies', 'medicalConditions', 'guardianName', 'guardianPhone', 'guardianCode', 'emergencyContactPhone', 'medOfficerName'];
    allowed.forEach(k => {
      if (profilePatch[k] !== undefined) acct[k] = profilePatch[k];
    });
    this._save();
  },

  async updateCurrentPin(newPinRaw) {
    const acct = this.getCurrentAccount();
    if (!acct) return false;
    const cleanPin = String(newPinRaw || '').trim();
    if (!/^\d{4,6}$/.test(cleanPin)) {
      throw new Error('Security PIN must be 4–6 numeric digits.');
    }
    const salt = acct.credentialSalt || window.CryptoService.generateSalt();
    acct.credentialSalt = salt;
    acct.pinHash = await window.CryptoService.hashSecret(cleanPin, salt);
    this._save();
    return true;
  },

  deleteCurrentAccount() {
    const acct = this.getCurrentAccount();
    if (!acct) return false;
    if (acct.isDemo) {
      // Demo accounts reset their vault and log out rather than deleting sample roster entries
      if (window.StorageService) window.StorageService.deleteVault(acct.id);
      this.logout();
      return true;
    }
    if (window.StorageService) window.StorageService.deleteVault(acct.id);
    this._authState.accounts = this._authState.accounts.filter(a => a.id !== acct.id);
    this._authState.session = null;
    this._save();
    return true;
  },

  // ==================== PIN VERIFICATION GATES ====================

  isPinUnlocked(roleRequired) {
    const sess = this.getSession();
    if (!sess || !sess.pinUnlocks) return false;
    const until = sess.pinUnlocks[roleRequired] || 0;
    return Date.now() < until;
  },

  lockPins() {
    const sess = this.getSession();
    if (!sess) return;
    sess.pinUnlocks = {};
    this._save();
  },

  _pinAttempts: 0,
  _pinCooldownUntil: 0,

  getPinCooldownRemainingSec() {
    if (!this._pinCooldownUntil || Date.now() >= this._pinCooldownUntil) return 0;
    return Math.ceil((this._pinCooldownUntil - Date.now()) / 1000);
  },

  resetPinRateLimit() {
    this._pinAttempts = 0;
    this._pinCooldownUntil = 0;
  },

  async verifyPinForRole(roleRequired, enteredPinRaw) {
    const cooldown = this.getPinCooldownRemainingSec();
    if (cooldown > 0) {
      return { ok: false, lockedSec: cooldown };
    }
    const pin = String(enteredPinRaw || '').trim();
    if (!pin) return false;
    const current = this.getCurrentAccount();
    if (!current) return false;

    const candidates = [];
    if (roleRequired === 'guardian') {
      // Check linked Guardian first (matching demo isolation boundary!), then user's own Recovery/Account PIN
      if (current.guardianId) {
        const g = this.getAccounts().find(a => a.id === current.guardianId && Boolean(a.isDemo) === Boolean(current.isDemo));
        if (g) candidates.push(g);
      }
      if (current.guardianCode) {
        this.getAccounts()
          .filter(a => a.role === 'guardian' && Boolean(a.isDemo) === Boolean(current.isDemo) && a.guardianCode === current.guardianCode)
          .forEach(g => candidates.push(g));
      }
      candidates.push(current);
    } else if (roleRequired === 'leader') {
      if (current.isDemo) {
        // Demo session allows Demo Leaders
        this.getAccounts()
          .filter(a => a.role === 'leader' && Boolean(a.isDemo))
          .forEach(l => candidates.push(l));
      } else if (current.role === 'leader') {
        candidates.push(current);
      } else {
        // BUG 1 FIXED: Non-demo custom accounts ONLY validate non-demo Leaders in their own troop (NEVER Demo PIN 1936!)
        this.getAccounts()
          .filter(a => {
            if (a.role !== 'leader' || a.isDemo) return false;
            if (current.troopCode && a.troopCode) return a.troopCode.toUpperCase() === current.troopCode.toUpperCase();
            return !current.troop || (a.troop || '').toLowerCase() === current.troop.toLowerCase();
          })
          .forEach(l => candidates.push(l));
      }
    }

    const seen = new Set();
    for (const candidate of candidates) {
      if (!candidate || seen.has(candidate.id)) continue;
      seen.add(candidate.id);
      const ok = await window.CryptoService.verifySecret(pin, candidate.credentialSalt, candidate.pinHash);
      if (ok) {
        this.resetPinRateLimit();
        const sess = this.getSession();
        if (sess) {
          sess.pinUnlocks = sess.pinUnlocks || {};
          sess.pinUnlocks[roleRequired] = Date.now() + this.PIN_UNLOCK_TTL_MS;
          sess.lastActiveAt = Date.now();
          this._save();
        }
        this.logAuditEvent('PIN_UNLOCKED', `Verified ${roleRequired} PIN`);
        return true;
      }
    }

    this._pinAttempts = (this._pinAttempts || 0) + 1;
    if (this._pinAttempts >= 5) {
      this._pinCooldownUntil = Date.now() + 60 * 1000;
      this.logAuditEvent('PIN_LOCKOUT', `5 failed ${roleRequired} PIN tries; locked for 60s`);
    } else {
      this.logAuditEvent('PIN_FAILED', `Incorrect ${roleRequired} PIN attempt #${this._pinAttempts}`);
    }
    return false;
  },

  requirePin(roleRequired, actionLabel, onVerified) {
    if (this.isPinUnlocked(roleRequired)) {
      if (typeof onVerified === 'function') onVerified();
      return;
    }
    if (window.AuthVM && typeof window.AuthVM.openPinGateModal === 'function') {
      window.AuthVM.openPinGateModal(roleRequired, actionLabel, onVerified);
      return;
    }
    // Headless fallback only if no UI present
    console.warn('AuthVM PIN modal unavailable.');
  }
};

window.AuthService = AuthService;
