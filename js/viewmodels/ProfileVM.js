// ScoutCare PH — Redesigned Profile & Settings ViewModel
const ProfileVM = {
  activeTab: 'profile', // 'profile' | 'ice' | 'settings'

  init() {
    this.render();
    window.scoutState.subscribe(() => {
      if (window.App && window.App.currentView === 'profile') {
        this.render();
      }
    });
  },

  setTab(tab) {
    this.activeTab = tab;
    this.render();
  },

  openIceCard() {
    this.activeTab = 'ice';
    if (window.App) window.App.navigateTo('profile');
  },

  render() {
    const container = document.getElementById('profile-view');
    if (!container) return;

    const state = window.scoutState.getState();
    const user = state.currentUser;
    const settings = state.settings;

    container.innerHTML = `
      <div class="screen-header">
        <div class="screen-title-group">
          <span class="badge-tag">Account & Preferences</span>
          <h1 class="screen-title">${window.I18n ? window.I18n.t('profile') : 'Profile & Settings'}</h1>
          <p class="screen-subtitle">Manage your BSP profile, printable ICE QR Card, theme, language, and alerts.</p>
        </div>
      </div>

      <div class="pill-group">
        <button class="pill-btn ${this.activeTab === 'profile' ? 'active' : ''}" onclick="ProfileVM.setTab('profile')">
          ⚜️ ${window.I18n ? window.I18n.t('profile_tab') : 'My Profile'}
        </button>
        <button class="pill-btn ${this.activeTab === 'ice' ? 'active' : ''}" onclick="ProfileVM.setTab('ice')">
          🪪 ${window.I18n ? window.I18n.t('ice_card') : 'Medical + ICE Card'}
        </button>
        <button class="pill-btn ${this.activeTab === 'settings' ? 'active' : ''}" onclick="ProfileVM.setTab('settings')">
          ⚙️ ${window.I18n ? window.I18n.t('settings') : 'Settings'}
        </button>
      </div>

      ${this.activeTab === 'profile' ? this.renderProfileTab(user) : this.activeTab === 'ice' ? this.renderIceCardTab(state, user) : this.renderSettingsTab(user, settings)}
    `;
  },

  renderIceCardTab(state, user) {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const isLeader = user.role === 'leader';
    const medsList = isLeader
      ? ['Protected under BSP Privacy Firewall (Viewable by Scout & Guardian)']
      : (state.medicines || []).filter(m => m.active).map(m => `${m.name} (${m.dosage})`);

    const icePayload = `SOS:${user.guardianPhone || user.phone || '911'}|BLOOD:${user.bloodType || 'N/A'}|${user.name}|ALL:${user.allergies || 'None'}|COND:${user.medicalConditions || 'None'}|${user.troop}`;
    const qrSvg = window.OfflineQR ? window.OfflineQR.toSvg(icePayload, 128) : '';

    return `
      <div class="ice-actions-bar mb-3">
        <button class="btn btn-primary" onclick="ProfileVM.printIceCard()">${window.I18n ? window.I18n.t('print_card') : '🖨️ Print'}</button>
        <button class="btn btn-outline-light" onclick="ProfileVM.downloadIcePdf()">${window.I18n ? window.I18n.t('download_pdf') : '📄 Download PDF'}</button>
        <button class="btn btn-outline" onclick="ProfileVM.shareIceCard()">${window.I18n ? window.I18n.t('share_card') : '📤 Share'}</button>
      </div>

      <div class="glass-card ice-card-printable" id="printable-ice-card">
        <div class="ice-card-banner">
          <span>🚨 IN CASE OF EMERGENCY (ICE) — SCOUTCARE PH</span>
          <span>BSP MEDICAL ID</span>
        </div>

        <div class="ice-card-top">
          <div class="ice-photo-box" aria-label="Scout Photo or Emblem">
            <span>${esc(user.avatar || '⚜️')}</span>
          </div>
          <div class="ice-identity-col">
            <span class="badge-tag">${esc(user.rank || 'Boy Scout')}</span>
            <h2 class="ice-scout-name">${esc(user.name)}</h2>
            <p class="ice-troop-num"><strong>BSP Troop:</strong> ${esc(user.troop)}</p>
            <p class="ice-blood-pill">🩸 Blood Type: <strong>${esc(user.bloodType || 'Unknown')}</strong></p>
          </div>
          <div class="ice-qr-box">
            ${qrSvg}
            <small>100% Offline QR</small>
          </div>
        </div>

        <div class="ice-details-grid mt-3">
          <div class="ice-field ice-danger-box">
            <span class="ice-lbl">⚠️ Known Allergies</span>
            <strong>${esc(user.allergies || 'None reported')}</strong>
          </div>
          <div class="ice-field">
            <span class="ice-lbl">🩺 Medical Conditions</span>
            <strong>${esc(user.medicalConditions || 'None reported')}</strong>
          </div>
          <div class="ice-field">
            <span class="ice-lbl">💊 Prescribed Medicines</span>
            <strong>${medsList.length > 0 ? medsList.map(m => esc(m)).join(', ') : 'None scheduled'}</strong>
          </div>
          <div class="ice-field">
            <span class="ice-lbl">🛡️ Parent / Guardian Contact</span>
            <strong>${esc(user.guardianName || 'Mary Grace Timaan')} • ${esc(user.guardianPhone || user.phone || '09655433')}</strong>
          </div>
          <div class="ice-field">
            <span class="ice-lbl">🚑 Emergency / Medical Officer</span>
            <strong>${esc(user.emergencyContactPhone || user.guardianPhone || '911 / Red Cross 143')} • ${esc(user.medOfficerName || 'Camp Medical Officer')}</strong>
          </div>
        </div>

        <div class="ice-card-footer mt-2">
          <small>Philippine Emergency: Call 911 • Red Cross 143 • DOH Poison Info 1555 • NDRRMC 8911</small>
        </div>
      </div>

      <p class="text-muted text-sm" style="margin-top:0.5rem;">
        Tip: Tap <strong>Download PDF</strong> and select <em>"Save as PDF"</em> to keep an offline card on your phone or print a lanyard badge before camp.
      </p>
    `;
  },

  printIceCard() {
    document.body.classList.add('printing-ice-card');
    window.print();
    setTimeout(() => document.body.classList.remove('printing-ice-card'), 500);
  },

  downloadIcePdf() {
    if (window.App) window.App.showToast('Choose "Save as PDF" in your print dialog.', 'info', 4000);
    this.printIceCard();
  },

  async shareIceCard() {
    const state = window.scoutState.getState();
    const u = state.currentUser;
    const summary = [
      `SCOUTCARE PH - MEDICAL + ICE CARD`,
      `Scout: ${u.name} (${u.rank})`,
      `Troop: ${u.troop}`,
      `Blood Type: ${u.bloodType || 'Unknown'}`,
      `Allergies: ${u.allergies || 'None reported'}`,
      `Conditions: ${u.medicalConditions || 'None reported'}`,
      `Parent/Guardian: ${u.guardianName || 'Mary Grace Timaan'} (${u.guardianPhone || u.phone || '09655433'})`,
      `Emergency Hotlines (PH): 911 / Red Cross 143 / DOH 1555`
    ].join('\n');

    try {
      if (navigator.share) {
        await navigator.share({
          title: `ICE Medical Card - ${u.name}`,
          text: summary
        });
        return;
      }
    } catch (e) {
      // Fallback to clipboard below
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(summary);
      if (window.App) window.App.showToast('Medical + ICE Card copied to clipboard for sharing!', 'success');
    } else if (window.App) {
      window.App.showToast('ICE Summary ready — use Print / Save as PDF.', 'info');
    }
  },

  renderProfileTab(user) {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const isDemo = Boolean(user.isDemo || (window.AuthService && window.AuthService.isDemoSession()));
    return `
      <div class="glass-card demo-mode-notice" role="note">
        <span>${isDemo ? '⚜️' : '🔒'}</span>
        <div>
          <strong>${isDemo ? 'Sample Troop 101 Demo Session' : `Private Account Vault (${esc(user.name)})`}</strong>
          <small>${isDemo
            ? 'Demo Troop 101 Roster active. Register your own account to keep strictly separated private medicines & trails.'
            : 'Per-user data isolation active: your medicines, dose history, checklists & trails never mix with other users on this phone.'}</small>
        </div>
      </div>

      <div class="glass-card profile-hero-card">
        <div class="profile-avatar-large" onclick="ProfileVM.openEditProfileModal()" title="Edit avatar">${esc(user.avatar || '⚜️')}</div>
        <div class="profile-hero-info">
          <h2>${esc(user.name)}</h2>
          <div class="profile-badges-row">
            <span class="role-badge-tag">${esc((user.role || 'scout').toUpperCase())}</span>
            <span class="badge-tag">${esc(user.rank || 'Scout')}</span>
          </div>
          <p class="text-muted">@${esc(user.username || 'scout')} • ${esc(user.troop)}${user.council ? ` (${esc(user.council)})` : ''}</p>
        </div>
      </div>

      <div class="glass-card">
        <div class="card-header-flex">
          <h3>📋 Scout & Contact Information</h3>
          <button class="btn btn-sm btn-primary" onclick="ProfileVM.openEditProfileModal()">✏️ Edit Profile</button>
        </div>

        <div class="profile-details-grid">
          <div class="detail-row">
            <span class="detail-label">Full Name</span>
            <span class="detail-val">${esc(user.name)}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Username</span>
            <span class="detail-val">@${esc(user.username || 'scout')}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Email</span>
            <span class="detail-val">${esc(user.email || 'Not set')}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Phone (PH)</span>
            <span class="detail-val">${esc(user.phone || 'Not set')}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Troop / Council</span>
            <span class="detail-val">${esc(user.troop)}${user.council ? ` • ${esc(user.council)}` : ''}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Patrol</span>
            <span class="detail-val">${esc(user.patrol)}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">BSP Rank</span>
            <span class="detail-val">${esc(user.rank)}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Blood Type</span>
            <span class="detail-val">${esc(user.bloodType || 'Unknown')}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Known Allergies</span>
            <span class="detail-val text-warning">${esc(user.allergies || 'None reported')}</span>
          </div>
          <div class="detail-row">
            <span class="detail-label">Emergency Contact</span>
            <span class="detail-val">${esc(user.guardianName || 'Guardian')} (${esc(user.guardianPhone || user.phone || 'Not set')})</span>
          </div>
          ${user.guardianCode ? `
            <div class="detail-row">
              <span class="detail-label">Guardian Link Code</span>
              <span class="detail-val"><code>${esc(user.guardianCode)}</code></span>
            </div>
          ` : ''}
        </div>

        <div style="margin-top: 1rem; display: flex; gap: 0.5rem; flex-wrap: wrap;">
          <button class="btn btn-outline" onclick="ProfileVM.openEmergencyContactModal()">🛡️ Emergency Contacts (PIN)</button>
          <button class="btn btn-outline" onclick="ProfileVM.openPasswordModal()">🔐 Change PIN</button>
          <button class="btn btn-outline" onclick="ProfileVM.openAppTotalsModal()">📊 What's Inside (Totals)</button>
          <button class="btn btn-outline-danger" onclick="App.logoutAccount()">🚪 Log Out / Switch</button>
        </div>
      </div>

      ${this.renderAppTotalsSummaryCard(user)}
    `;
  },

  getLiveAppTotals() {
    const state = window.scoutState ? window.scoutState.getState() : {};
    const destCount = window.VisayasDirectory ? window.VisayasDirectory.getAllDestinations().length : 0;
    const venueCount = window.VisayasDirectory ? window.VisayasDirectory.getAllCandidateVenues().length : 0;
    const lessonsCount = window.FirstAidVM ? (window.FirstAidVM.lessons || []).length : 0;
    const lessonQCount = window.FirstAidVM ? Object.values(window.FirstAidVM.quizzes || {}).reduce((s, a) => s + a.length, 0) : 0;
    const topics = window.QUIZ_TOPICS || [];
    const bank = window.QUIZ_BANK || {};
    const bankQCount = topics.reduce((s, t) => s + ((bank[t.id] || []).length), 0);
    const totalAccounts = window.AuthService ? window.AuthService.getAccounts().length : (state.users || []).length;

    return [
      { icon: '🗺️', label: 'Visayas Sites + Venues', count: destCount + venueCount, detail: `${destCount} destinations + ${venueCount} jamboree candidates`, view: 'expedition' },
      { icon: '🩹', label: 'First-Aid Kit Items', count: (state.kitItems || []).length, detail: 'Wound care, meds & PH tropical supplies', view: 'kit' },
      { icon: '🏕️', label: 'Patrol Quartermaster Gear', count: (state.patrolGear || []).length, detail: 'Camping, Navigation & Food inventory', view: 'kit' },
      { icon: '✅', label: 'Camping Prep To-Dos', count: (state.todos || []).length, detail: 'First Aid, Gear, Food/Water & Training', view: 'todo' },
      { icon: '📖', label: 'First-Aid Lessons', count: lessonsCount, detail: 'DRABC & PH tropical protocols (offline)', view: 'firstaid' },
      { icon: '✍️', label: 'Quiz Questions', count: bankQCount + lessonQCount, detail: `${topics.length} randomized topics + lesson checks`, view: 'firstaid-quiz' },
      { icon: '🧭', label: 'Ten Essentials Cards', count: window.EssentialsVM ? (window.EssentialsVM.items || []).length : 0, detail: 'PH mountain & typhoon survival tips', view: 'essentials' },
      { icon: '▶️', label: 'YouTube Video Guides', count: window.LearningVM ? (window.LearningVM.resources || []).length : 0, detail: 'First aid, CPR & BSP search resources', view: 'videos' },
      { icon: '💊', label: 'Prescriptions & Logs', count: (state.medicines || []).length + (state.doseLogs || []).length, detail: `${(state.medicines || []).length} active meds • ${(state.doseLogs || []).length} dose logs`, view: 'medicines' },
      { icon: '🥾', label: 'Trails & Active Checks', count: (state.completedTrails || []).length + (state.activeHike ? 1 : 0), detail: 'GPX routes, GPS waypoints & return timer', view: 'trails' },
      { icon: '📝', label: 'Incident & Safety Logs', count: (state.incidentReports || []).length + (state.emergencyEvents || []).length, detail: 'Reports, Lost Scout logs & Parent SMS', view: 'incidents' },
      { icon: '👥', label: 'Accounts on This Device', count: totalAccounts, detail: 'SHA-256 salted per-user vaults', view: 'profile' }
    ];
  },

  renderAppTotalsSummaryCard() {
    const items = this.getLiveAppTotals();
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    return `
      <div class="glass-card">
        <div class="card-header-flex">
          <div>
            <h3>📊 What's Inside ScoutCare PH (Live Totals)</h3>
            <p class="text-muted" style="font-size:0.78rem;">Tap any card below to open and inspect that module or see what to improve.</p>
          </div>
          <button class="btn btn-sm btn-outline" onclick="ProfileVM.openAppTotalsModal()">🔍 Expand List</button>
        </div>
        <div class="totals-mini-grid">
          ${items.map(it => `
            <div class="totals-mini-tile" role="button" tabindex="0" onclick="App.navigateTo('${esc(it.view)}')">
              <div class="totals-tile-top">
                <span>${it.icon}</span>
                <strong>${it.count}</strong>
              </div>
              <div class="totals-tile-lbl">${esc(it.label)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  },

  openAppTotalsModal() {
    const items = this.getLiveAppTotals();
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="app-totals-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>📊 Complete ScoutCare PH Inventory</h3>
            <button class="modal-close" aria-label="Close" onclick="document.getElementById('app-totals-modal')?.remove()">✕</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:6px;">
            ${items.map(it => `
              <div class="history-card-row" role="button" tabindex="0" style="display:flex; justify-content:space-between; align-items:center; gap:8px; cursor:pointer;"
                onclick="document.getElementById('app-totals-modal')?.remove();App.navigateTo('${esc(it.view)}')">
                <div>
                  <strong>${it.icon} ${esc(it.label)}</strong><br>
                  <small class="text-muted">${esc(it.detail)}</small>
                </div>
                <span class="badge-tag">${it.count} →</span>
              </div>
            `).join('')}
          </div>
          <div class="modal-footer">
            <button class="btn btn-primary" onclick="document.getElementById('app-totals-modal')?.remove()">Close</button>
          </div>
        </div>
      </div>
    `;
  },

  renderSettingsTab(user, settings) {
    return `
      <!-- Appearance -->
      <div class="glass-card">
        <h3>🎨 Appearance</h3>
        <div class="preference-row">
          <div>
            <strong>Theme Mode</strong>
            <p class="text-muted">Glassmorphism optimized for outdoor & night campouts.</p>
          </div>
          <select class="input-field compact-select" onchange="ProfileVM.updateSetting('theme', this.value)">
            <option value="dark" ${settings.theme === 'dark' ? 'selected' : ''}>🌙 Dark Forest (Recommended)</option>
            <option value="light" ${settings.theme === 'light' ? 'selected' : ''}>☀️ Light Forest</option>
            <option value="system" ${settings.theme === 'system' ? 'selected' : ''}>📱 System Default</option>
          </select>
        </div>
      </div>

      <!-- Application Settings -->
      <div class="glass-card">
        <h3>🌐 Application Settings</h3>

        <div class="preference-row">
          <div>
            <strong>${window.I18n ? window.I18n.t('language_label') : 'Language'}</strong>
            <p class="text-muted">Switch between English and Filipino (Tagalog).</p>
          </div>
          <select class="input-field compact-select" onchange="ProfileVM.changeLanguage(this.value)">
            <option value="en" ${settings.language === 'en' ? 'selected' : ''}>🇺🇸/🇵🇭 English</option>
            <option value="fil" ${settings.language === 'fil' ? 'selected' : ''}>🇵🇭 Filipino / Tagalog</option>
          </select>
        </div>

        <div class="preference-row">
          <div>
            <strong>Default Start Screen</strong>
            <p class="text-muted">Choose which screen opens when launching ScoutCare.</p>
          </div>
          <select class="input-field compact-select" onchange="ProfileVM.updateSetting('defaultDashboard', this.value)">
            <option value="dashboard" ${settings.defaultDashboard === 'dashboard' ? 'selected' : ''}>Camping Prep Dashboard</option>
            <option value="kit" ${settings.defaultDashboard === 'kit' ? 'selected' : ''}>First Aid Kit</option>
            <option value="medicines" ${settings.defaultDashboard === 'medicines' ? 'selected' : ''}>Medicine Reminders</option>
            <option value="todo" ${settings.defaultDashboard === 'todo' ? 'selected' : ''}>Camping To-Do List</option>
          </select>
        </div>

        <div class="preference-row">
          <div>
            <strong>Date Format</strong>
            <p class="text-muted">Display format for expiration & camp dates.</p>
          </div>
          <select class="input-field compact-select" onchange="ProfileVM.updateSetting('dateFormat', this.value)">
            <option value="YYYY-MM-DD" ${settings.dateFormat === 'YYYY-MM-DD' ? 'selected' : ''}>YYYY-MM-DD</option>
            <option value="MM/DD/YYYY" ${settings.dateFormat === 'MM/DD/YYYY' ? 'selected' : ''}>MM/DD/YYYY</option>
            <option value="DD/MM/YYYY" ${settings.dateFormat === 'DD/MM/YYYY' ? 'selected' : ''}>DD/MM/YYYY</option>
          </select>
        </div>
      </div>

      <!-- Notifications -->
      <div class="glass-card">
        <h3>🔔 Notification Preferences</h3>

        <div class="preference-row">
          <div><strong>Camping Reminders</strong><p class="text-muted">Upcoming campout countdown alerts.</p></div>
          <input type="checkbox" class="toggle-check" ${settings.notifyCampReminders ? 'checked' : ''} onchange="ProfileVM.updateSetting('notifyCampReminders', this.checked)">
        </div>
        <div class="preference-row">
          <div><strong>Task Deadline Reminders</strong><p class="text-muted">To-do checklist due dates.</p></div>
          <input type="checkbox" class="toggle-check" ${settings.notifyTaskDeadlines ? 'checked' : ''} onchange="ProfileVM.updateSetting('notifyTaskDeadlines', this.checked)">
        </div>
        <div class="preference-row">
          <div><strong>Medicine Expiration Alerts</strong><p class="text-muted">Warn before kit items or meds expire.</p></div>
          <input type="checkbox" class="toggle-check" ${settings.notifyMedExpiration ? 'checked' : ''} onchange="ProfileVM.updateSetting('notifyMedExpiration', this.checked)">
        </div>
        <div class="preference-row">
          <div><strong>Missing Equipment Reminders</strong><p class="text-muted">Alerts for Ten Essentials & kit shortages.</p></div>
          <input type="checkbox" class="toggle-check" ${settings.notifyMissingEquip ? 'checked' : ''} onchange="ProfileVM.updateSetting('notifyMissingEquip', this.checked)">
        </div>
        <div class="preference-row">
          <div><strong>Training Reminders</strong><p class="text-muted">First aid lesson & quiz reminders.</p></div>
          <input type="checkbox" class="toggle-check" ${settings.notifyTraining ? 'checked' : ''} onchange="ProfileVM.updateSetting('notifyTraining', this.checked)">
        </div>

        <div class="preference-row" style="border-bottom:none; padding-top:0.8rem;">
          <div><strong>Test Audio Alerts</strong></div>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-sm btn-outline" onclick="AudioEngine.playChime()">🔔 Chime</button>
            <button class="btn btn-sm btn-warning" onclick="AudioEngine.playScoutDistressWhistle()">🔊 Whistle</button>
          </div>
        </div>
      </div>

      <!-- Privacy & Security -->
      <div class="glass-card">
        <h3>🔒 Privacy & Security</h3>
        <div class="preference-row">
          <div>
            <strong>Mask Medicine Names on Lock Screen</strong>
            <p class="text-muted">Protects minor medical privacy on notifications.</p>
          </div>
          <input type="checkbox" class="toggle-check" ${settings.maskMedicineNamesOnLockScreen ? 'checked' : ''} onchange="ProfileVM.updateSetting('maskMedicineNamesOnLockScreen', this.checked)">
        </div>
        <div class="preference-row">
          <div>
            <strong>PIN Lock Protection</strong>
            <p class="text-muted">Require Guardian/Leader PIN before editing medicines, emergency contacts, or troop records.</p>
          </div>
          <input type="checkbox" class="toggle-check" ${settings.pinLockEnabled ? 'checked' : ''} onchange="ProfileVM.updateSetting('pinLockEnabled', this.checked)">
        </div>
        <div class="preference-row">
          <div>
            <strong>Session Auto-Lock Timeout</strong>
            <p class="text-muted">Automatically log out after inactivity on shared phones.</p>
          </div>
          <select class="input-field compact-select" onchange="ProfileVM.updateSetting('sessionTimeoutMins', Number(this.value))">
            <option value="0" ${!settings.sessionTimeoutMins ? 'selected' : ''}>Never</option>
            <option value="15" ${settings.sessionTimeoutMins === 15 ? 'selected' : ''}>15 Minutes</option>
            <option value="30" ${settings.sessionTimeoutMins === 30 ? 'selected' : ''}>30 Minutes</option>
            <option value="60" ${settings.sessionTimeoutMins === 60 ? 'selected' : ''}>60 Minutes</option>
          </select>
        </div>

        <div class="backup-actions-grid" style="margin-top:0.8rem;">
          <button class="btn btn-outline" onclick="ProfileVM.openAuditLogModal()">📜 View Security Audit Log</button>
          <button class="btn btn-outline" onclick="if(window.AuthService){AuthService.lockPins();App.showToast('PIN sessions re-locked.','info');}">🔒 Lock Verified PINs Now</button>
          <button class="btn btn-outline" onclick="App.logoutAccount()">🚪 ${window.I18n ? window.I18n.t('logout') : 'Log Out / Switch'}</button>
          <button class="btn btn-outline-danger" onclick="ProfileVM.confirmDeleteAccount()">🗑️ Delete This Account</button>
        </div>
      </div>

      <!-- Backup & Automated Tests -->
      <div class="glass-card">
        <h3>💾 Offline Backup & Diagnostics</h3>
        <div class="backup-actions-grid" style="margin-top:0.6rem;">
          <button class="btn btn-primary" onclick="App.exportData()">📤 Export Backup (JSON)</button>
          <label class="btn btn-secondary file-input-label">
            📥 Import Backup (JSON)
            <input type="file" accept=".json" style="display:none;" onchange="App.importData(event)">
          </label>
          <button class="btn btn-outline-danger" onclick="App.confirmResetData()">🔄 Reset Sample Data</button>
          <button class="btn btn-outline" onclick="window.TestSuite.showTestModal()">🧪 Run Automated Tests</button>
          <button class="btn btn-outline" onclick="ProfileVM.openAppTotalsModal()">📊 View App Totals</button>
        </div>
      </div>

      <!-- Android APK & Share App Card (Infinix GT 20 Pro / Offline Native App) -->
      <div class="glass-card">
        <h3>📱 Android App (APK) & Share with Troop</h3>
        ${window.App && window.App.isNativeApp && window.App.isNativeApp() ? `
          <p class="text-success" style="margin-bottom:0.45rem;">✅ Running Native Android App (<code>ph.scoutcare.app</code>) — 100% Offline Bundle & Native Alarms Active.</p>
        ` : `
          <p class="text-muted" style="margin-bottom:0.6rem;">Download the Android 14 APK for 100% offline camping & native medicine alarms, or share with your Scout patrol.</p>
        `}
        <div class="backup-actions-grid">
          <a class="btn btn-primary" href="${this.APK_DOWNLOAD_URL}" target="_blank" rel="noopener">📦 Download APK</a>
          <button class="btn btn-outline" onclick="ProfileVM.shareAppLinks()">📤 Copy / Share Links</button>
          <button class="btn btn-outline" onclick="ProfileVM.openApkQrModal()">📲 Scan QR to Phone</button>
          <a class="btn btn-outline" href="${this.RELEASES_URL}" target="_blank" rel="noopener">🌐 GitHub Releases</a>
        </div>
      </div>
    `;
  },

  WEB_APP_URL: 'https://scout-care.vercel.app/',
  APK_DOWNLOAD_URL: 'https://github.com/ReyGerald/ScoutCare/releases/latest/download/ScoutCare-PH.apk',
  RELEASES_URL: 'https://github.com/ReyGerald/ScoutCare/releases',

  async shareAppLinks() {
    const shareText = [
      'ScoutCare PH — Boy Scout First Aid, Kit & Trail Safety App',
      `Direct Android APK: ${this.APK_DOWNLOAD_URL}`,
      `Live Web / PWA App: ${this.WEB_APP_URL}`
    ].join('\n');
    try {
      if (navigator.share) {
        await navigator.share({ title: 'ScoutCare PH (Android APK + Web)', text: shareText, url: this.APK_DOWNLOAD_URL });
        return;
      }
    } catch (_) {}
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareText);
      if (window.App) window.App.showToast('📋 Copied APK & Web links! Ready to paste & share.', 'success');
    } else if (window.App) {
      window.App.showToast(`Share: ${this.APK_DOWNLOAD_URL}`, 'info', 4000);
    }
  },

  openConsentQrModal(targetScoutId = null) {
    const state = window.scoutState.getState();
    const targetSnap = (targetScoutId && window.AuthService) ? window.AuthService.getScoutVaultSnapshot(targetScoutId) : null;
    const targetAcct = (targetScoutId && window.AuthService) ? window.AuthService.getAccounts().find(a => a.id === targetScoutId) : null;
    const user = (targetSnap && targetSnap.currentUser) || targetAcct || state.currentUser || {};
    const c = (targetSnap && targetSnap.campConsent) || state.campConsent || {};
    const medsList = (targetSnap && targetSnap.medicines) || state.medicines || [];
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const hasMeds = medsList.filter(m => m.active).length > 0;
    const phToday = new Date(Date.now() + (8 * 60 * 60 * 1000)).toISOString().split('T')[0];
    const isExpired = c.expiresAt ? (phToday > c.expiresAt) : false;
    const isValid = Boolean(c.approved && !c.revoked && !isExpired);

    // Privacy check: NEVER include private medicine drug names in Consent QR!
    const payload = `CONSENT|${user.name}|BLOOD:${user.bloodType || 'N/A'}|ALL:${user.allergies || 'None'}|MEDS:${hasMeds ? 'YES' : 'NO'}|SOS:${user.guardianPhone || user.phone || '911'}|EXP:${c.expiresAt || 'UNSIGNED'}|SIG:${c.consentCode || 'NONE'}`;
    const svg = window.OfflineQR ? window.OfflineQR.toSvg(payload, 160) : '';
    const passId = esc(targetScoutId || '');

    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="consent-qr-modal">
        <div class="modal-card glass-modal" style="text-align:center;">
          <div class="modal-header">
            <h3>🛡️ Camp Consent QR Pass</h3>
            <button class="modal-close" aria-label="Close" onclick="document.getElementById('consent-qr-modal')?.remove()">✕</button>
          </div>
          <p style="font-weight:700; margin-bottom:4px;">${esc(user.name)} <small class="text-muted">(${esc(user.troop || 'Troop')})</small></p>
          <span class="status-pill ${isValid ? 'status-ok' : 'status-missing'}">
            ${c.revoked ? '❌ REVOKED' : isExpired ? '⚠️ EXPIRED' : isValid ? '✅ APPROVED BY GUARDIAN' : '⏳ AWAITING GUARDIAN PIN'}
          </span>
          <p class="text-muted" style="font-size:0.78rem; margin:0.4rem 0;">
            ${esc(c.campTitle || state.campoutInfo?.title || 'Scout Campout')} • Expires: ${esc(c.expiresAt || 'Unsigned')}<br>
            ${c.leaderCheckedIn ? `🧭 Checked In by ${esc(c.leaderCheckedInBy)} (${esc(c.leaderCheckedInAt)})` : 'Private prescription names are never exposed on this QR.'}
          </p>
          <div style="background:#FFF; display:inline-block; padding:8px; border-radius:10px; margin:0.35rem auto;">${svg}</div>
          <div class="modal-footer" style="justify-content:center; flex-wrap:wrap;">
            ${!isValid ? `<button class="btn btn-sm btn-primary" onclick="document.getElementById('consent-qr-modal')?.remove();DashboardVM.handleSignConsent('${passId}')">✍️ Sign w/ Guardian PIN</button>` : `<button class="btn btn-sm btn-outline-danger" onclick="document.getElementById('consent-qr-modal')?.remove();DashboardVM.handleRevokeConsent('${passId}')">Revoke</button>`}
            <button class="btn btn-sm btn-outline" onclick="document.getElementById('consent-qr-modal')?.remove();DashboardVM.handleLeaderCheckIn('${passId}')">🧭 Leader Check-In</button>
          </div>
        </div>
      </div>
    `;
  },

  openAuditLogModal() {
    const logs = window.AuthService ? window.AuthService.getAuditLog() : [];
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="audit-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>📜 Security & Activity Log</h3>
            <button class="modal-close" aria-label="Close" onclick="document.getElementById('audit-modal')?.remove()">✕</button>
          </div>
          <div style="max-height:220px; overflow-y:auto;">
            ${logs.length === 0 ? '<p class="text-muted">No security events recorded yet.</p>' : logs.map(l => `
              <div class="trail-timeline-row" style="margin-bottom:6px;">
                <strong>${esc(l.type)}</strong> — <small>${esc(l.actor)}</small><br>
                <small class="text-muted">${esc(l.details)} • ${esc(l.timestamp.slice(0, 16).replace('T', ' '))}</small>
              </div>
            `).join('')}
          </div>
          <div class="modal-footer">
            <button class="btn btn-primary" onclick="document.getElementById('audit-modal')?.remove()">Close</button>
          </div>
        </div>
      </div>
    `;
  },

  openApkQrModal() {
    const svg = window.OfflineQR ? window.OfflineQR.toSvg(this.APK_DOWNLOAD_URL, 170) : '';
    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="apk-qr-modal">
        <div class="modal-card glass-modal" style="text-align:center;">
          <div class="modal-header">
            <h3>📲 Download APK on Infinix GT 20 Pro</h3>
            <button class="modal-close" aria-label="Close" onclick="document.getElementById('apk-qr-modal')?.remove()">✕</button>
          </div>
          <p class="text-muted" style="font-size:0.82rem; margin-bottom:0.5rem;">Scan with your phone camera to download <strong>ScoutCare-PH.apk</strong> directly from GitHub Releases:</p>
          <div style="background:#FFF; display:inline-block; padding:8px; border-radius:10px; margin:0.4rem auto;">${svg}</div>
          <div class="modal-footer">
            <a class="btn btn-sm btn-primary" href="${this.APK_DOWNLOAD_URL}" target="_blank" rel="noopener">📦 Direct Link</a>
            <button class="btn btn-sm btn-outline" onclick="document.getElementById('apk-qr-modal')?.remove()">Close</button>
          </div>
        </div>
      </div>
    `;
  },

  updateSetting(key, value) {
    window.scoutState.updateSettings({ [key]: value });
    if (key === 'theme' && window.App) {
      window.App.applyTheme();
    }
    if (window.App) window.App.showToast('Setting saved.', 'success');
  },

  changeLanguage(lang) {
    window.scoutState.updateSettings({ language: lang });
    if (window.App) {
      window.App.updateStaticLabels();
      window.App.showToast(lang === 'fil' ? 'Wika: Filipino' : 'Language: English', 'info');
    }
    this.render();
  },

  openEditProfileModal() {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const user = window.scoutState.getState().currentUser;
    const avatars = ['⚜️', '🏕️', '🧭', '🛡️', '🎒', '🩺', '⛰️', '🦅', '🔥', '🌿', '🇵🇭', '⭐'];
    const ranks = window.BSP_RANKS || ['Scout Candidate', 'Tenderfoot Scout', 'Second Class Scout', 'First Class Scout', 'Star Scout', 'Life Scout', 'Eagle Scout'];

    const modalHtml = `
      <div class="modal-overlay" id="profile-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>✏️ Edit Scout Profile</h3>
            <button class="modal-close" aria-label="Close" onclick="ProfileVM.closeModal('profile-modal')">✕</button>
          </div>
          <form onsubmit="ProfileVM.handleProfileSave(event)">
            <div class="form-group">
              <label class="form-label">Select Avatar</label>
              <div class="avatar-picker-row">
                ${avatars.map(av => `
                  <button type="button" class="avatar-pick-btn ${user.avatar === av ? 'selected' : ''}" onclick="ProfileVM.selectAvatar('${av}', this)">${av}</button>
                `).join('')}
              </div>
              <input type="hidden" id="prof-avatar" value="${esc(user.avatar || '⚜️')}">
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Full Name *</label>
                <input type="text" id="prof-name" class="input-field" required value="${esc(user.name)}">
              </div>
              <div class="form-group">
                <label class="form-label">Username</label>
                <input type="text" id="prof-username" class="input-field" value="${esc(user.username || '')}">
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Email Address</label>
                <input type="email" id="prof-email" class="input-field" value="${esc(user.email || '')}">
              </div>
              <div class="form-group">
                <label class="form-label">Phone (PH 09XX)</label>
                <input type="tel" id="prof-phone" class="input-field" value="${esc(user.phone || '')}">
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Troop / Council</label>
                <input type="text" id="prof-troop" class="input-field" value="${esc(user.troop || '')}">
              </div>
              <div class="form-group">
                <label class="form-label">BSP Rank</label>
                <select id="prof-rank" class="input-field">
                  ${ranks.map(r => `<option value="${esc(r)}" ${user.rank === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}
                  <option value="Authorized Caregiver" ${user.rank === 'Authorized Caregiver' ? 'selected' : ''}>Authorized Caregiver</option>
                  <option value="Senior Scoutmaster" ${user.rank === 'Senior Scoutmaster' ? 'selected' : ''}>Senior Scoutmaster</option>
                </select>
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Blood Type</label>
                <input type="text" id="prof-blood" class="input-field" value="${esc(user.bloodType || '')}">
              </div>
              <div class="form-group">
                <label class="form-label">Known Allergies</label>
                <input type="text" id="prof-allergies" class="input-field" value="${esc(user.allergies || '')}">
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Medical Conditions</label>
              <input type="text" id="prof-conditions" class="input-field" placeholder="e.g. Mild Asthma, carries rescue inhaler" value="${esc(user.medicalConditions || '')}">
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="ProfileVM.closeModal('profile-modal')">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Profile</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.getElementById('modal-container').innerHTML = modalHtml;
  },

  selectAvatar(av, btn) {
    document.getElementById('prof-avatar').value = av;
    document.querySelectorAll('.avatar-pick-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
  },

  handleProfileSave(event) {
    event.preventDefault();
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    window.scoutState.updateProfile({
      avatar: document.getElementById('prof-avatar').value,
      name: clean(document.getElementById('prof-name').value, 80),
      username: clean(document.getElementById('prof-username').value, 40),
      email: clean(document.getElementById('prof-email').value, 100),
      phone: clean(document.getElementById('prof-phone').value, 30),
      troop: clean(document.getElementById('prof-troop').value, 100),
      rank: document.getElementById('prof-rank').value,
      bloodType: clean(document.getElementById('prof-blood').value, 16),
      allergies: clean(document.getElementById('prof-allergies').value, 140),
      medicalConditions: clean(document.getElementById('prof-conditions')?.value || '', 180)
    });
    this.closeModal('profile-modal');
    if (window.App) window.App.showToast('Profile updated!', 'success');
  },

  openEmergencyContactModal() {
    const renderForm = () => {
      const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
      const user = window.scoutState.getState().currentUser;
      document.getElementById('modal-container').innerHTML = `
        <div class="modal-overlay" id="ec-modal">
          <div class="modal-card glass-modal">
            <div class="modal-header">
              <h3>🛡️ Edit Emergency Contacts</h3>
              <button class="modal-close" aria-label="Close" onclick="ProfileVM.closeModal('ec-modal')">✕</button>
            </div>
            <form onsubmit="ProfileVM.handleEmergencyContactSave(event)">
              <div class="form-row-2">
                <div class="form-group">
                  <label class="form-label" for="ec-gname">Guardian / Contact Name *</label>
                  <input type="text" id="ec-gname" class="input-field" required value="${esc(user.guardianName || '')}">
                </div>
                <div class="form-group">
                  <label class="form-label" for="ec-gphone">Guardian Phone (SOS SMS) *</label>
                  <input type="tel" id="ec-gphone" class="input-field" required value="${esc(user.guardianPhone || user.phone || '')}">
                </div>
              </div>
              <div class="form-group">
                <label class="form-label" for="ec-medoff">Camp Medical Officer</label>
                <input type="text" id="ec-medoff" class="input-field" value="${esc(user.medOfficerName || '')}">
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-outline" onclick="ProfileVM.closeModal('ec-modal')">Cancel</button>
                <button type="submit" class="btn btn-primary">Save Contacts</button>
              </div>
            </form>
          </div>
        </div>
      `;
    };
    if (window.AuthService && !window.AuthService.isPinUnlocked('guardian') && (window.scoutState.getState().settings?.pinLockEnabled !== false)) {
      window.AuthService.requirePin('guardian', 'Change Emergency Contacts', renderForm);
      return;
    }
    renderForm();
  },

  handleEmergencyContactSave(event) {
    event.preventDefault();
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const gName = clean(document.getElementById('ec-gname').value, 80);
    const gPhone = clean(document.getElementById('ec-gphone').value, 30);
    const medOff = clean(document.getElementById('ec-medoff').value, 100);
    window.scoutState.updateProfile({
      guardianName: gName,
      guardianPhone: gPhone,
      emergencyContactPhone: gPhone,
      medOfficerName: medOff
    });
    this.closeModal('ec-modal');
    if (window.App) window.App.showToast('Emergency contacts updated securely!', 'success');
  },

  openPasswordModal() {
    const modalHtml = `
      <div class="modal-overlay" id="pw-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>🔐 Change Security PIN</h3>
            <button class="modal-close" onclick="ProfileVM.closeModal('pw-modal')">✕</button>
          </div>
          <form onsubmit="ProfileVM.handlePinSave(event)">
            <div class="form-group">
              <label class="form-label" for="new-pin">New 4–6 Digit Security PIN *</label>
              <input type="password" inputmode="numeric" id="new-pin" class="input-field" required minlength="4" maxlength="6" pattern="\\d{4,6}" placeholder="Enter 4–6 digits">
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="ProfileVM.closeModal('pw-modal')">Cancel</button>
              <button type="submit" class="btn btn-primary">Update PIN</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.getElementById('modal-container').innerHTML = modalHtml;
  },

  async handlePinSave(event) {
    event.preventDefault();
    const pin = document.getElementById('new-pin').value.trim();
    try {
      if (window.AuthService && window.AuthService.isAuthenticated()) {
        await window.AuthService.updateCurrentPin(pin);
      }
      this.closeModal('pw-modal');
      if (window.App) window.App.showToast('Security PIN updated (SHA-256 hashed)!', 'success');
    } catch (err) {
      if (window.App) window.App.showToast(err.message || 'PIN must be 4–6 digits.', 'warning');
    }
  },

  confirmDeleteAccount() {
    if (confirm('Erase ONLY your currently logged-in local account vault? Other accounts on this phone will stay safe.')) {
      if (window.AuthService && window.AuthService.isAuthenticated()) {
        window.AuthService.deleteCurrentAccount();
      } else {
        if (window.StorageService) window.StorageService.clear();
        window.scoutState.resetToDefault();
      }
      if (window.App) {
        window.App.showToast('Account removed cleanly.', 'info');
        window.App.navigateTo('auth');
      }
    }
  },

  closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }
};

window.ProfileVM = ProfileVM;
