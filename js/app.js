// ScoutCare PH — Core Application Controller & Router (MVVM)
const AudioEngine = {
  ctx: null,

  getContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  },

  playTone(freq, duration, type = 'sine', startTime = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + startTime);
    gain.gain.setValueAtTime(0.15, ctx.currentTime + startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + startTime);
    osc.stop(ctx.currentTime + startTime + duration);
  },

  playChime() {
    this.playTone(587.33, 0.2, 'sine', 0);
    this.playTone(880.00, 0.4, 'sine', 0.15);
  },

  playSuccessFanfare() {
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
      this.playTone(freq, 0.3, 'triangle', idx * 0.12);
    });
  },

  playScoutDistressWhistle() {
    const ctx = this.getContext();
    if (!ctx) return;
    [0, 1.2, 2.4].forEach(startSec => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(2900, ctx.currentTime + startSec);
      osc.frequency.linearRampToValueAtTime(3100, ctx.currentTime + startSec + 0.8);
      gain.gain.setValueAtTime(0.4, ctx.currentTime + startSec);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + startSec + 0.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startSec);
      osc.stop(ctx.currentTime + startSec + 0.8);
    });
  }
};

window.AudioEngine = AudioEngine;

const App = {
  currentView: 'dashboard',
  isMobileFrame: false,
  deferredInstallPrompt: null,
  _swRegistration: null,
  _hadControllerOnBoot: false,
  _lastBackPressAt: 0,

  isNativeApp() {
    return Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  },

  init() {
    console.log('🇵🇭 Initializing ScoutCare PH...');
    this.applyTheme();
    this.setupEventListeners();
    this.initNativeBridge();
    this.setupInstallPrompt();
    this.updateClock();
    setInterval(() => this.updateClock(), 30000);

    // Initialize all ViewModels
    if (window.AuthVM) window.AuthVM.init();
    window.DashboardVM.init();
    if (window.ExpeditionMapVM) window.ExpeditionMapVM.init();
    if (window.TrailVM) window.TrailVM.init();
    window.KitVM.init();
    window.FirstAidVM.init();
    window.MedicineVM.init();
    window.EmergencyVM.init();
    window.CampingVM.init();
    window.TodoVM.init();
    window.EssentialsVM.init();
    window.LearningVM.init();
    window.IncidentsVM.init();
    window.ProfileVM.init();

    this.updateStaticLabels();

    const defaultStart = window.scoutState.getState().settings?.defaultDashboard || 'dashboard';
    const hash = window.location.hash.replace('#', '');
    const isAuthed = !window.AuthService || window.AuthService.isAuthenticated();
    const initialRoute = (!isAuthed && !['emergency', 'sos', 'firstaid', 'firstaid-quiz'].includes(hash))
      ? 'auth'
      : (hash || defaultStart);
    this.navigateTo(initialRoute);

    this.initServiceWorker();
  },

  initNativeBridge() {
    if (!this.isNativeApp()) return;
    const plugins = window.Capacitor?.Plugins || {};

    try {
      if (plugins.StatusBar) {
        plugins.StatusBar.setBackgroundColor({ color: '#0D3B2E' }).catch(() => {});
        plugins.StatusBar.setStyle({ style: 'DARK' }).catch(() => {});
      }
    } catch (_) {}

    try {
      if (plugins.App && typeof plugins.App.addListener === 'function') {
        plugins.App.addListener('backButton', () => {
          const openModal = document.querySelector('#modal-container .modal-overlay');
          if (openModal) {
            document.getElementById('modal-container').innerHTML = '';
            return;
          }
          if (this.currentView && !['dashboard', 'auth'].includes(this.currentView)) {
            this.navigateTo(window.AuthService && !window.AuthService.isAuthenticated() ? 'auth' : 'dashboard');
            return;
          }
          const now = Date.now();
          if (now - this._lastBackPressAt < 2000) {
            plugins.App.exitApp();
          } else {
            this._lastBackPressAt = now;
            this.showToast('Press back again to exit ScoutCare PH', 'info', 1800);
          }
        });
      }
    } catch (_) {}
  },

  initServiceWorker() {
    if (this.isNativeApp()) return;
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;

    this._hadControllerOnBoot = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (this._hadControllerOnBoot) {
        this.showUpdateBanner();
      }
      this._hadControllerOnBoot = true;
    });

    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
      this._swRegistration = reg;
      if (reg.waiting && navigator.serviceWorker.controller) {
        this.showUpdateBanner();
      }
      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            this.showUpdateBanner();
          }
        });
      });
      reg.update().catch(() => {});
    }).catch(err => {
      console.log('SW notice:', err.message);
    });
  },

  showUpdateBanner() {
    const banner = document.getElementById('sw-update-banner');
    if (!banner) return;
    banner.hidden = false;
    banner.innerHTML = `
      <div class="floating-banner-inner">
        <div class="floating-banner-icon" aria-hidden="true">🆕</div>
        <div class="floating-banner-text">
          <strong>New Version Available</strong>
          <small>ScoutCare PH update ready. Refresh to apply latest fixes.</small>
        </div>
        <div class="floating-banner-actions">
          <button class="btn btn-sm btn-primary" onclick="App.applyAppUpdate()">Refresh</button>
          <button class="btn btn-sm btn-outline" onclick="App.dismissUpdateBanner()" aria-label="Dismiss update">Later</button>
        </div>
      </div>
    `;
  },

  applyAppUpdate() {
    if (this._swRegistration && this._swRegistration.waiting) {
      this._swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }
    window.location.reload();
  },

  dismissUpdateBanner() {
    const banner = document.getElementById('sw-update-banner');
    if (banner) banner.hidden = true;
  },

  setupInstallPrompt() {
    if (this.isNativeApp()) return;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isStandalone) return;
    if (localStorage.getItem('scoutcare_install_dismissed') === '1') return;

    const ua = navigator.userAgent || '';
    const isSupportedBrowser = /Android|Chrome|CriOS|Edg/i.test(ua) && !/OPR|Opera/i.test(ua);

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      if (isSupportedBrowser) {
        this.showInstallBanner();
      }
    });

    // Also offer helpful manual PWA / APK hint on Android Chrome/Edge if event hasn't fired yet
    if (/Android/i.test(ua) && isSupportedBrowser) {
      setTimeout(() => {
        if (!this.deferredInstallPrompt && !localStorage.getItem('scoutcare_install_dismissed')) {
          this.showInstallBanner(true);
        }
      }, 4500);
    }
  },

  showInstallBanner(manualHint = false) {
    if (this.isNativeApp()) return;
    const banner = document.getElementById('pwa-install-banner');
    if (!banner) return;
    banner.hidden = false;
    const apkUrl = window.ProfileVM?.APK_DOWNLOAD_URL || 'https://github.com/ReyGerald/ScoutCare/releases/latest/download/ScoutCare-PH.apk';
    banner.innerHTML = `
      <div class="floating-banner-inner">
        <div class="floating-banner-icon" aria-hidden="true">📲</div>
        <div class="floating-banner-text">
          <strong>Install ScoutCare PH</strong>
          <small>${manualHint ? 'Install PWA or download native Android APK for offline camp.' : 'Use ScoutCare offline during camp.'}</small>
        </div>
        <div class="floating-banner-actions">
          ${this.deferredInstallPrompt ? `<button class="btn btn-sm btn-primary" onclick="App.triggerInstallApp()">Install App</button>` : ''}
          <a class="btn btn-sm btn-outline-light" href="${apkUrl}" target="_blank" rel="noopener">📦 APK</a>
          <button class="btn btn-sm btn-outline" onclick="App.dismissInstallBanner()" aria-label="Dismiss install banner">✕</button>
        </div>
      </div>
    `;
  },

  async triggerInstallApp() {
    if (!this.deferredInstallPrompt) return;
    this.deferredInstallPrompt.prompt();
    const choice = await this.deferredInstallPrompt.userChoice;
    this.deferredInstallPrompt = null;
    if (choice && choice.outcome === 'accepted') {
      this.dismissInstallBanner();
      this.showToast('ScoutCare PH installed for offline camping!', 'success');
    }
  },

  dismissInstallBanner() {
    localStorage.setItem('scoutcare_install_dismissed', '1');
    const banner = document.getElementById('pwa-install-banner');
    if (banner) banner.hidden = true;
  },

  applyTheme() {
    const theme = window.scoutState.getState().settings?.theme || 'dark';
    let resolved = theme;
    if (theme === 'system') {
      resolved = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    document.documentElement.setAttribute('data-theme', resolved);
  },

  updateStaticLabels() {
    if (!window.I18n) return;
    const map = {
      'nav-lbl-home': 'nav_home',
      'nav-lbl-firstaid': 'nav_firstaid',
      'nav-lbl-kit': 'nav_kit',
      'nav-lbl-medicines': 'nav_medicines',
      'nav-lbl-profile': 'nav_profile'
    };
    Object.entries(map).forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (el) el.innerText = window.I18n.t(key);
    });

    const exploreLbl = document.getElementById('nav-lbl-explore');
    if (exploreLbl) exploreLbl.innerText = window.I18n.t('nav_explore');

    const sideMap = {
      'dashboard': 'home_dashboard',
      'expedition': 'exp_title',
      'firstaid': 'lessons',
      'kit': 'first_aid_kit',
      'medicines': 'medicine_reminders',
      'camping': 'nav_weather',
      'todo': 'camping_checklist',
      'essentials': 'nav_essentials',
      'videos': 'nav_videos',
      'incidents': 'incident_reports',
      'profile': 'profile'
    };
    Object.entries(sideMap).forEach(([snav, i18nKey]) => {
      const btn = document.querySelector(`.sidebar-nav-btn[data-snav="${snav}"] span:last-child`);
      if (btn) btn.innerText = window.I18n.t(i18nKey).replace(/^[⚜️📜🚌]\s*/, '');
    });

    const langBtn = document.getElementById('lang-toggle-btn');
    const hostLangBtn = document.getElementById('host-lang-btn');
    const langText = window.I18n.getLang() === 'fil' ? '🌐 FIL' : '🌐 ENG';
    if (langBtn) langBtn.innerText = langText;
    if (hostLangBtn) hostLangBtn.innerText = window.I18n.getLang() === 'fil' ? '🌐 FILIPINO' : '🌐 ENGLISH';
  },

  setupEventListeners() {
    window.addEventListener('hashchange', () => {
      const hash = window.location.hash.replace('#', '') || 'dashboard';
      this.navigateTo(hash, false);
    });

    // Accessibility: Escape closes open modals; Enter/Space activates [role="button"]; backdrop click closes modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const mc = document.getElementById('modal-container');
        if (mc && mc.innerHTML.trim()) mc.innerHTML = '';
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.getAttribute && e.target.getAttribute('role') === 'button' && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        e.target.click();
      }
    });

    document.addEventListener('click', (e) => {
      AudioEngine.getContext();
      if (e.target && e.target.classList && e.target.classList.contains('modal-overlay')) {
        e.target.remove();
      }
    });
  },

  updateClock() {
    const el = document.getElementById('phone-clock');
    if (!el) return;
    const now = new Date();
    el.innerText = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  },

  navigateTo(viewId, updateHash = true) {
    if (window.AuthService) {
      if (window.AuthService.isAuthenticated() && window.AuthService.checkSessionTimeout()) {
        this.showToast('Session timed out. Please sign in again.', 'info');
      }
      const isAuthed = window.AuthService.isAuthenticated();
      const unauthAllowed = ['auth', 'login', 'register', 'emergency', 'sos', 'firstaid', 'firstaid-quiz'];
      if (!isAuthed && !unauthAllowed.includes(viewId)) {
        viewId = 'auth';
      } else if (isAuthed) {
        window.AuthService.touchActivity();
      }
      if (typeof document !== 'undefined' && document.body && document.body.classList) {
        document.body.classList.toggle('auth-locked', !isAuthed || viewId === 'auth');
      }
    }

    if (viewId === 'explore') {
      viewId = this._lastExploreView || (window.scoutState?.getState()?.activeHike ? 'trails' : 'expedition');
    }
    if (['expedition', 'map', 'visayas'].includes(viewId)) this._lastExploreView = 'expedition';
    if (['trails', 'trail', 'hike'].includes(viewId)) this._lastExploreView = 'trails';

    this.currentView = viewId;
    if (updateHash) window.location.hash = viewId;

    document.querySelectorAll('.view-screen').forEach(v => v.classList.remove('active'));

    const routeMap = {
      'auth': 'auth-view',
      'login': 'auth-view',
      'register': 'auth-view',
      'welcome': 'auth-view',
      'onboarding': 'auth-view',
      'roles': 'auth-view',
      'dashboard': 'dashboard-view',
      'leader-dashboard': 'dashboard-view',
      'explore': 'expedition-view',
      'expedition': 'expedition-view',
      'map': 'expedition-view',
      'visayas': 'expedition-view',
      'trails': 'trail-view',
      'trail': 'trail-view',
      'hike': 'trail-view',
      'kit': 'kit-inventory-view',
      'kit-alerts': 'kit-inventory-view',
      'firstaid': 'first-aid-view',
      'firstaid-quiz': 'first-aid-view',
      'medicines': 'medicines-view',
      'medicines-schedule': 'medicines-view',
      'medicines-history': 'medicines-view',
      'emergency': 'emergency-view',
      'sos': 'emergency-view',
      'camping': 'camping-view',
      'todo': 'todo-view',
      'essentials': 'essentials-view',
      'videos': 'videos-view',
      'incidents': 'incidents-view',
      'profile': 'profile-view'
    };

    const targetId = routeMap[viewId] || 'dashboard-view';
    const targetEl = document.getElementById(targetId);
    if (targetEl) targetEl.classList.add('active');

    const modalContainer = document.getElementById('modal-container');
    if (modalContainer && modalContainer.innerHTML) modalContainer.innerHTML = '';

    this.updateBottomNav(viewId);

    const viewport = document.getElementById('phone-scroll-content');
    if (viewport) viewport.scrollTop = 0;

    if (['auth', 'login', 'register', 'welcome', 'roles'].includes(viewId) && window.AuthVM) window.AuthVM.render();
    if (viewId === 'dashboard' || viewId === 'leader-dashboard') window.DashboardVM.render();
    if (['expedition', 'map', 'visayas'].includes(viewId)) window.ExpeditionMapVM.render();
    if (['trails', 'trail', 'hike'].includes(viewId) && window.TrailVM) window.TrailVM.render();
    if (viewId === 'kit' || viewId === 'kit-alerts') window.KitVM.render();
    if (viewId === 'firstaid' || viewId === 'firstaid-quiz') window.FirstAidVM.render();
    if (viewId.startsWith('medicine')) window.MedicineVM.render();
    if (viewId === 'emergency' || viewId === 'sos') window.EmergencyVM.render();
    if (viewId === 'camping') window.CampingVM.render();
    if (viewId === 'todo') window.TodoVM.render();
    if (viewId === 'essentials') window.EssentialsVM.render();
    if (viewId === 'videos') window.LearningVM.render();
    if (viewId === 'incidents') window.IncidentsVM.render();
    if (viewId === 'profile') window.ProfileVM.render();
  },

  updateBottomNav(viewId) {
    document.querySelectorAll('.bottom-nav-item').forEach(item => item.classList.remove('active'));
    let activeNav = 'home';
    if (['dashboard', 'leader-dashboard', 'todo', 'essentials', 'camping', 'videos', 'incidents', 'welcome', 'roles'].includes(viewId)) activeNav = 'home';
    else if (['explore', 'expedition', 'map', 'visayas', 'trails', 'trail', 'hike'].includes(viewId)) activeNav = 'explore';
    else if (viewId.startsWith('firstaid')) activeNav = 'firstaid';
    else if (viewId.startsWith('kit')) activeNav = 'kit';
    else if (viewId.startsWith('medicine')) activeNav = 'medicines';
    else if (viewId === 'profile') activeNav = 'profile';

    const item = document.querySelector(`.bottom-nav-item[data-nav="${activeNav}"]`);
    if (item) item.classList.add('active');

    // Sync Desktop Sidebar active highlight
    document.querySelectorAll('.sidebar-nav-btn').forEach(btn => btn.classList.remove('active'));
    let sideNav = viewId;
    if (viewId === 'leader-dashboard' || viewId === 'welcome' || viewId === 'roles') sideNav = 'dashboard';
    if (viewId === 'map' || viewId === 'visayas') sideNav = 'expedition';
    if (viewId === 'trail' || viewId === 'hike') sideNav = 'trails';
    if (viewId === 'kit-alerts') sideNav = 'kit';
    if (viewId === 'firstaid-quiz') sideNav = 'firstaid';
    if (viewId.startsWith('medicine')) sideNav = 'medicines';
    const sideBtn = document.querySelector(`.sidebar-nav-btn[data-snav="${sideNav}"]`);
    if (sideBtn) sideBtn.classList.add('active');
  },

  toggleMobileFrame() {
    this.isMobileFrame = !this.isMobileFrame;
    const frame = document.getElementById('device-frame-wrapper');
    const btn = document.getElementById('toggle-frame-btn');
    if (this.isMobileFrame) {
      frame.classList.add('mobile-frame-mode');
      frame.classList.remove('fullscreen-mode');
      if (btn) btn.innerHTML = '🖥️ Desktop Dashboard';
    } else {
      frame.classList.remove('mobile-frame-mode');
      frame.classList.add('fullscreen-mode');
      if (btn) btn.innerHTML = '📱 Phone Preview';
    }
    if (['expedition', 'map', 'visayas'].includes(this.currentView) && window.ExpeditionMapVM?.mapInstance) {
      setTimeout(() => window.ExpeditionMapVM.mapInstance.invalidateSize(), 250);
    }
  },

  showToast(message, type = 'info', duration = 2400) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    if (this._toastTimer) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
    container.innerHTML = '';
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    const icon = type === 'success' ? '✅' : type === 'warning' ? '⚠️' : type === 'danger' ? '🚨' : 'ℹ️';
    toast.innerHTML = `<span aria-hidden="true">${icon}</span><span class="toast-text">${esc(message)}</span><button class="toast-close" aria-label="Dismiss notification" onclick="this.parentElement.remove()">✕</button>`;
    container.appendChild(toast);
    this._toastTimer = setTimeout(() => {
      if (toast.isConnected) {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 250);
      }
    }, duration);
  },

  openRoleModal() {
    const state = window.scoutState.getState();
    const current = state.currentUser;
    const modalHtml = `
      <div class="modal-overlay" id="role-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>👥 Switch BSP Role</h3>
            <button class="modal-close" onclick="App.closeModal('role-modal')">✕</button>
          </div>
          <div class="role-cards-grid">
            ${state.users.map(u => `
              <div class="role-select-card ${u.id === current.id ? 'active-role' : ''}" onclick="App.switchUserAccount('${u.id}')">
                <div class="role-card-avatar">${u.avatar}</div>
                <div class="role-card-info">
                  <h4>${u.name} ${u.id === current.id ? '(Current)' : ''}</h4>
                  <span class="role-badge-tag">${u.role.toUpperCase()}</span>
                  <p class="text-muted">${u.troop} • ${u.rank}</p>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" onclick="App.closeModal('role-modal')">Close</button>
          </div>
        </div>
      </div>
    `;
    document.getElementById('modal-container').innerHTML = modalHtml;
  },

  switchUserAccount(userId) {
    if (window.AuthService) {
      window.AuthService.loginDemo(userId);
    } else {
      window.scoutState.setCurrentUser(userId);
    }
    const user = window.scoutState.getState().currentUser;
    this.showToast(`Switched to ${user.name} (${user.role.toUpperCase()})`, 'success');
    this.closeModal('role-modal');
    this.navigateTo('dashboard');
  },

  logoutAccount() {
    if (window.TrailService) window.TrailService.stopGpsTracking();
    if (window.AuthService) window.AuthService.logout();
    this.showToast('Signed out safely. Offline vault preserved.', 'info');
    this.navigateTo('auth');
  },

  closeModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) m.remove();
  },

  exportData() {
    const jsonStr = window.scoutState.exportStateJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ScoutCarePH-Backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('Backup exported!', 'success');
  },

  importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (window.scoutState.importStateJson(e.target.result)) {
        this.showToast('Restored from backup!', 'success');
        this.navigateTo('dashboard');
      } else {
        this.showToast('Invalid ScoutCare PH JSON backup file.', 'danger', 3500);
      }
    };
    reader.readAsText(file);
  },

  confirmResetData() {
    if (confirm('Reset all ScoutCare PH data to default troop sample?')) {
      window.scoutState.resetToDefault();
      this.showToast('Reset to Philippine troop defaults.', 'info');
      this.navigateTo('dashboard');
    }
  }
};

window.App = App;

document.addEventListener('DOMContentLoaded', () => {
  window.App.init();
});
