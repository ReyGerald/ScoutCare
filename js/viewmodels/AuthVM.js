// ScoutCare PH v1.4.0 — Offline Authentication & PIN Gate ViewModel
const AuthVM = {
  mode: 'login', // 'login' | 'register'
  registerRole: 'scout', // 'scout' | 'guardian' | 'leader'
  errorMessage: '',
  _pendingPinCallback: null,

  init() {
    this.render();
  },

  setMode(m) {
    this.mode = m;
    this.errorMessage = '';
    this.render();
  },

  setRegisterRole(r) {
    this.registerRole = r;
    this.errorMessage = '';
    this.render();
  },

  prefillIdentifier(username) {
    const el = document.getElementById('auth-login-id');
    if (el) {
      el.value = username;
      const pw = document.getElementById('auth-login-secret');
      if (pw) pw.focus();
    }
  },

  render() {
    const container = document.getElementById('auth-view');
    if (!container) return;

    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const allAccounts = window.AuthService ? window.AuthService.getAccounts() : [];
    const customAccounts = allAccounts.filter(a => !a.isDemo);

    container.innerHTML = `
      <div class="auth-portal-shell">
        <div class="glass-card auth-hero-card">
          <div class="auth-hero-emblem" aria-hidden="true">⚜️</div>
          <h1 class="auth-title">ScoutCare PH <span class="badge-tag">v1.6.0</span></h1>
          <p class="text-muted">Offline First • Privacy First • Scout Safety First</p>
        </div>

        <div class="pill-group auth-mode-pills">
          <button class="pill-btn ${this.mode === 'login' ? 'active' : ''}" onclick="AuthVM.setMode('login')">🔐 Sign In</button>
          <button class="pill-btn ${this.mode === 'register' ? 'active' : ''}" onclick="AuthVM.setMode('register')">📝 Register Account</button>
        </div>

        ${this.errorMessage ? `
          <div class="alert-box alert-emergency" role="alert" style="margin-bottom:0.85rem;">
            <span>⚠️</span>
            <div>${esc(this.errorMessage)}</div>
          </div>
        ` : ''}

        ${this.mode === 'login' ? this.renderLoginCard(customAccounts, esc) : this.renderRegisterCard(esc)}

        <!-- Sample Troop 101 Demo CTA & Immediate Offline Emergency Access -->
        <div class="glass-card auth-demo-card">
          <div class="auth-demo-header">
            <div>
              <strong>⛺ Exploring or Testing?</strong>
              <p class="text-muted"><small>Load Sample Troop 101 Data immediately with pre-populated PH First-Aid Kit, Bohol campouts & sample trails.</small></p>
            </div>
          </div>
          <button class="btn btn-primary w-100" onclick="AuthVM.handleDemoLogin('scout-1')">
            ⚜️ Try Sample Troop 101 Demo
          </button>
          <div class="demo-role-mini-row">
            <button class="btn btn-sm btn-outline" onclick="AuthVM.handleDemoLogin('scout-1')">⚜️ Scout</button>
            <button class="btn btn-sm btn-outline" onclick="AuthVM.handleDemoLogin('guardian-1')">🛡️ Guardian</button>
            <button class="btn btn-sm btn-outline" onclick="AuthVM.handleDemoLogin('leader-1')">🧭 Leader</button>
          </div>
        </div>

        <div class="glass-card auth-offline-emergency-bar">
          <p class="text-muted" style="font-size:0.8rem; margin-bottom:0.45rem;">No login or internet required for urgent first-aid emergencies:</p>
          <div class="form-row-2">
            <button class="btn btn-danger" onclick="App.navigateTo('emergency')">🚨 Emergency SOS</button>
            <button class="btn btn-outline-light" onclick="App.navigateTo('firstaid')">📖 First-Aid Guides</button>
          </div>
        </div>
      </div>
    `;
  },

  renderLoginCard(customAccounts, esc) {
    return `
      <div class="glass-card auth-form-card">
        <h2 style="margin-bottom:0.65rem;">🔐 Sign In Offline</h2>

        ${customAccounts.length > 0 ? `
          <div style="margin-bottom:0.85rem;">
            <small class="text-muted" style="display:block; margin-bottom:0.35rem;">Registered Accounts on This Phone:</small>
            <div class="auth-quick-chips">
              ${customAccounts.map(a => `
                <button type="button" class="auth-account-chip" onclick="AuthVM.prefillIdentifier('${esc(a.username)}')">
                  <span>${esc(a.avatar || '⚜️')}</span>
                  <span>${esc(a.name)} <small>(${esc(a.role)})</small></span>
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <form onsubmit="AuthVM.handleLogin(event)">
          <div class="form-group">
            <label class="form-label" for="auth-login-id">Username or Email *</label>
            <input type="text" id="auth-login-id" class="input-field" required autocomplete="username" placeholder="e.g. juandelacruz or email">
          </div>
          <div class="form-group">
            <label class="form-label" for="auth-login-secret">Password or 4–6 Digit PIN *</label>
            <input type="password" id="auth-login-secret" class="input-field" required autocomplete="current-password" placeholder="Enter password or PIN">
          </div>
          <button type="submit" class="btn btn-primary btn-lg w-100">🔓 Sign In</button>
        </form>
      </div>
    `;
  },

  renderRegisterCard(esc) {
    const r = this.registerRole;
    return `
      <div class="glass-card auth-form-card">
        <h2 style="margin-bottom:0.35rem;">📝 Create Private Account</h2>
        <p class="text-muted" style="font-size:0.8rem; margin-bottom:0.75rem;">
          All passwords & PINs are hashed via SHA-256 and stored in your private offline vault. Data stays strictly separated per account.
        </p>

        <div class="form-group">
          <label class="form-label">Select Your Role *</label>
          <div class="auth-role-picker">
            <button type="button" class="auth-role-opt ${r === 'scout' ? 'selected' : ''}" onclick="AuthVM.setRegisterRole('scout')">
              <span>⚜️</span><strong>Scout</strong>
            </button>
            <button type="button" class="auth-role-opt ${r === 'guardian' ? 'selected' : ''}" onclick="AuthVM.setRegisterRole('guardian')">
              <span>🛡️</span><strong>Guardian</strong>
            </button>
            <button type="button" class="auth-role-opt ${r === 'leader' ? 'selected' : ''}" onclick="AuthVM.setRegisterRole('leader')">
              <span>🧭</span><strong>Leader</strong>
            </button>
          </div>
        </div>

        <form onsubmit="AuthVM.handleRegister(event)">
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="reg-name">Full Name *</label>
              <input type="text" id="reg-name" class="input-field" required placeholder="e.g. Juan dela Cruz">
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-username">Username *</label>
              <input type="text" id="reg-username" class="input-field" required placeholder="e.g. juan_bsp">
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="reg-email">Email (Optional)</label>
              <input type="email" id="reg-email" class="input-field" placeholder="scout@email.com">
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-phone">Phone Number (PH) *</label>
              <input type="tel" id="reg-phone" class="input-field" required placeholder="09XXXXXXXXX">
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="reg-troop">Troop *</label>
              <input type="text" id="reg-troop" class="input-field" required value="Troop 101-BSP">
            </div>
            <div class="form-group">
              <label class="form-label" for="reg-council">Council *</label>
              <input type="text" id="reg-council" class="input-field" required value="Bohol Council">
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="reg-password">Password (or 4–6 digit PIN) *</label>
              <input type="password" id="reg-password" class="input-field" required minlength="4" placeholder="Min 4 characters">
            </div>
            ${r === 'scout' ? `
              <div class="form-group">
                <label class="form-label" for="reg-recovery-pin">4–6 Digit Recovery PIN (Optional)</label>
                <input type="password" inputmode="numeric" pattern="\\d{4,6}" id="reg-recovery-pin" class="input-field" minlength="4" maxlength="6" placeholder="e.g. 2468">
              </div>
            ` : `
              <div class="form-group">
                <label class="form-label" for="reg-role-pin">${r === 'guardian' ? 'Guardian PIN (4–6 digits) *' : 'Leader PIN (4–6 digits) *'}</label>
                <input type="password" inputmode="numeric" pattern="\\d{4,6}" id="reg-role-pin" class="input-field" required minlength="4" maxlength="6" placeholder="e.g. 2468">
              </div>
            `}
          </div>

          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="reg-troop-code">${r === 'leader' ? 'Troop Join Code (Share w/ Scouts)' : 'Troop Join Code (Optional)'}</label>
              <input type="text" id="reg-troop-code" class="input-field" placeholder="e.g. TROOP101-BOHOL">
            </div>
            ${r === 'scout' ? `
              <div class="form-group">
                <label class="form-label" for="reg-guardian-code">Guardian Linking Code</label>
                <input type="text" id="reg-guardian-code" class="input-field" placeholder="e.g. BSP-1014 (optional)">
              </div>
            ` : `
              <div class="form-group">
                <label class="form-label" style="opacity:0.8;">Account Safety</label>
                <div class="text-muted" style="font-size:0.75rem; padding-top:0.35rem;">PIN protected locally on this device.</div>
              </div>
            `}
          </div>

          ${r === 'scout' ? `
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="reg-guardian-name">Guardian Name (Emergency)</label>
                <input type="text" id="reg-guardian-name" class="input-field" placeholder="Parent / Guardian Name">
              </div>
              <div class="form-group">
                <label class="form-label" for="reg-guardian-phone">Guardian Phone (for SOS SMS)</label>
                <input type="tel" id="reg-guardian-phone" class="input-field" placeholder="09XXXXXXXXX">
              </div>
            </div>
          ` : ''}

          <button type="submit" class="btn btn-primary btn-lg w-100">✅ Create Account & Open App</button>
        </form>
      </div>
    `;
  },

  async handleLogin(event) {
    event.preventDefault();
    this.errorMessage = '';
    const id = document.getElementById('auth-login-id')?.value || '';
    const secret = document.getElementById('auth-login-secret')?.value || '';
    try {
      const acct = await window.AuthService.login(id, secret);
      if (window.App) {
        window.App.applyTheme();
        window.App.updateStaticLabels();
        window.App.showToast(`Welcome back, ${acct.name}!`, 'success');
        const dest = window.scoutState.getState().settings?.defaultDashboard || 'dashboard';
        window.App.navigateTo(dest);
      }
    } catch (err) {
      this.errorMessage = err.message || 'Sign in failed.';
      this.render();
    }
  },

  async handleRegister(event) {
    event.preventDefault();
    this.errorMessage = '';
    try {
      const acct = await window.AuthService.registerAccount({
        role: this.registerRole,
        name: document.getElementById('reg-name')?.value,
        username: document.getElementById('reg-username')?.value,
        email: document.getElementById('reg-email')?.value,
        phone: document.getElementById('reg-phone')?.value,
        troop: document.getElementById('reg-troop')?.value,
        troopCode: document.getElementById('reg-troop-code')?.value || '',
        council: document.getElementById('reg-council')?.value,
        password: document.getElementById('reg-password')?.value,
        rolePin: document.getElementById('reg-role-pin')?.value || '',
        recoveryPin: document.getElementById('reg-recovery-pin')?.value || '',
        guardianCode: document.getElementById('reg-guardian-code')?.value || '',
        guardianName: document.getElementById('reg-guardian-name')?.value || '',
        guardianPhone: document.getElementById('reg-guardian-phone')?.value || ''
      });
      if (window.App) {
        window.App.applyTheme();
        window.App.updateStaticLabels();
        const extra = acct.role === 'guardian' && acct.guardianCode ? ` Your Guardian Link Code: ${acct.guardianCode}` : '';
        window.App.showToast(`Account created for ${acct.name}!${extra}`, 'success', 4000);
        window.App.navigateTo('dashboard');
      }
    } catch (err) {
      this.errorMessage = err.message || 'Registration failed.';
      this.render();
    }
  },

  handleDemoLogin(userId = 'scout-1') {
    const demo = window.AuthService.loginDemo(userId);
    if (demo && window.App) {
      window.App.applyTheme();
      window.App.updateStaticLabels();
      window.App.showToast(`Demo active: ${demo.name} (${demo.role.toUpperCase()})`, 'success');
      window.App.navigateTo('dashboard');
    }
  },

  openPinGateModal(roleRequired, actionLabel, onVerified) {
    this._pendingPinCallback = onVerified;
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const isDemo = window.AuthService && window.AuthService.isDemoSession();
    const roleLabel = roleRequired === 'leader' ? 'Scout Leader PIN' : 'Parent / Guardian PIN';

    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="pin-verify-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>${roleRequired === 'leader' ? '🧭' : '🛡️'} ${roleLabel} Required</h3>
            <button class="modal-close" aria-label="Close" onclick="AuthVM.closePinModal()">✕</button>
          </div>
          <p class="text-muted" style="font-size:0.82rem; margin-bottom:0.55rem;">
            Protected Action: <strong>${esc(actionLabel || 'Sensitive Medical / Troop Action')}</strong>
          </p>
          ${isDemo ? `
            <p style="font-size:0.75rem; color:var(--accent-sun); margin-bottom:0.5rem;">
              ℹ️ Sample Troop 101 Demo Hint: ${roleRequired === 'leader' ? 'Leader PIN is 1936' : 'Guardian PIN is 2468'}
            </p>
          ` : ''}
          <div id="pin-gate-error" class="text-danger" style="font-size:0.8rem; margin-bottom:0.4rem; display:none;"></div>
          <form onsubmit="AuthVM.submitPinGate(event, '${esc(roleRequired)}')">
            <div class="form-group">
              <label class="form-label" for="pin-gate-input">Enter 4–6 Digit ${esc(roleLabel)} *</label>
              <input type="password" inputmode="numeric" id="pin-gate-input" class="input-field" required autofocus minlength="4" maxlength="8" placeholder="••••">
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="AuthVM.closePinModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">🔓 Verify & Unlock</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  async submitPinGate(event, roleRequired) {
    event.preventDefault();
    const input = document.getElementById('pin-gate-input');
    const errEl = document.getElementById('pin-gate-error');
    const pin = input ? input.value.trim() : '';

    const res = await window.AuthService.verifyPinForRole(roleRequired, pin);
    if (res !== true) {
      if (errEl) {
        errEl.textContent = (res && res.lockedSec)
          ? `🔒 Too many wrong attempts. Wait ${res.lockedSec}s before trying again.`
          : '❌ Invalid PIN. Please try again.';
        errEl.style.display = 'block';
      }
      if (input) {
        input.value = '';
        input.focus();
      }
      return;
    }

    const cb = this._pendingPinCallback;
    this._pendingPinCallback = null;
    this.closePinModal();
    if (window.App) window.App.showToast('🔓 Protected access unlocked for 15 minutes.', 'success');
    if (typeof cb === 'function') cb();
  },

  closePinModal() {
    this._pendingPinCallback = null;
    const m = document.getElementById('pin-verify-modal');
    if (m) m.remove();
  }
};

window.AuthVM = AuthVM;
