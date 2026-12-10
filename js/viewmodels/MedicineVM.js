// ScoutCare PH — Medicine Reminder ViewModel (with 5-Point Overdose Caution System)
const MedicineVM = {
  activeTab: 'today', // 'today', 'schedules', 'history'
  snoozedUntil: {},
  triggeredAlarmKeys: new Set(),

  init() {
    this.render();
    window.scoutState.subscribe(() => {
      if (window.App && window.App.currentView && window.App.currentView.startsWith('medicine')) {
        this.render();
      }
    });
    this.startReminderChecker();
    this.syncNativeNotifications(false);
  },

  getNativeNotifications() {
    if (window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.LocalNotifications) {
      return window.Capacitor.Plugins.LocalNotifications;
    }
    return null;
  },

  async syncNativeNotifications(requestIfPrompt = false) {
    const native = this.getNativeNotifications();
    if (!native) return;
    const settings = window.scoutState.getState().settings || {};
    if (!settings.notificationsEnabled) return;
    try {
      let perm = await native.checkPermissions();
      if (perm.display !== 'granted') {
        if (!requestIfPrompt) return;
        perm = await native.requestPermissions();
      }
      if (perm.display !== 'granted') return;

      if (typeof native.createChannel === 'function') {
        await native.createChannel({
          id: 'scoutcare-meds',
          name: 'Medicine Dose Reminders',
          description: 'Supervised prescription dose reminders (Never double dose)',
          importance: 5,
          vibration: true
        }).catch(() => {});
      }

      const pending = await native.getPending().catch(() => ({ notifications: [] }));
      if (pending.notifications && pending.notifications.length > 0) {
        await native.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) }).catch(() => {});
      }

      const state = window.scoutState.getState();
      const maskLockScreen = settings.maskMedicineNamesOnLockScreen !== false;
      const toSchedule = [];
      let nid = 1001;
      (state.medicines || []).filter(m => m.active).forEach(med => {
        (med.scheduleTimes || []).forEach(time => {
          const [h, m] = time.split(':').map(Number);
          if (Number.isNaN(h) || Number.isNaN(m)) return;
          toSchedule.push({
            id: nid++,
            title: '⏰ ScoutCare PH — Dose Reminder',
            body: maskLockScreen
              ? 'Supervised Scout medicine reminder is due. Open app safely.'
              : `${med.name} (${med.dosage}) at ${time}. NEVER double dose.`,
            channelId: 'scoutcare-meds',
            schedule: { on: { hour: h, minute: m }, allowWhileIdle: true }
          });
        });
      });
      if (toSchedule.length > 0) {
        await native.schedule({ notifications: toSchedule });
      }
    } catch (_) {}
  },

  setActiveTab(tab) {
    if (tab === 'history' && window.AuthService && !window.AuthService.isPinUnlocked('guardian') && (window.scoutState.getState().settings?.pinLockEnabled !== false)) {
      window.AuthService.requirePin('guardian', 'View Private Medication History', () => {
        this.activeTab = 'history';
        this.render();
      });
      return;
    }
    this.activeTab = tab;
    this.render();
  },

  getManilaTimeParts() {
    const phNow = new Date(Date.now() + (8 * 60 * 60 * 1000));
    const hours = phNow.getUTCHours();
    const minutes = phNow.getUTCMinutes();
    return {
      todayStr: phNow.toISOString().split('T')[0],
      hours,
      minutes,
      currentMinutesOfDay: hours * 60 + minutes,
      currentTimeStr: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
    };
  },

  parseTimeString(raw) {
    const s = String(raw || '').trim().toUpperCase();
    const match = s.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/);
    if (!match) return null;
    let h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const mer = match[3];
    if (m < 0 || m > 59) return null;
    if (mer) {
      if (h < 1 || h > 12) return null;
      if (mer === 'PM' && h < 12) h += 12;
      if (mer === 'AM' && h === 12) h = 0;
    } else if (h < 0 || h > 23) {
      return null;
    }
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  },

  getTodayDoseEvents() {
    const state = window.scoutState.getState();
    const medicines = state.medicines.filter(m => m.active);
    const logs = state.doseLogs || [];
    const { todayStr, currentMinutesOfDay } = this.getManilaTimeParts();

    const events = [];

    medicines.forEach(med => {
      (med.scheduleTimes || []).forEach(time => {
        const [h, m] = time.split(':').map(Number);
        const doseMinutes = h * 60 + m;
        const scheduledTimeStr = `${todayStr} ${time}`;

        const existingLog = logs.find(l => l.medicineId === med.id && l.scheduledTime === scheduledTimeStr);

        let status = 'upcoming';
        if (existingLog) {
          status = existingLog.status;
        } else if (currentMinutesOfDay > doseMinutes + 60) {
          status = 'missed';
        } else if (currentMinutesOfDay >= doseMinutes - 15) {
          status = 'due_now';
        }

        events.push({
          medicineId: med.id,
          medicineName: med.name,
          dosage: med.dosage,
          instructions: med.instructions,
          prescriber: med.prescriber,
          maxDailyDose: med.maxDailyDose,
          minHoursBetweenDoses: med.minHoursBetweenDoses,
          storageWarning: med.storageWarning,
          scheduledTime: scheduledTimeStr,
          timeOnly: time,
          withFood: med.withFood,
          status,
          log: existingLog || null
        });
      });
    });

    events.sort((a, b) => a.timeOnly.localeCompare(b.timeOnly));
    return events;
  },

  render() {
    const container = document.getElementById('medicines-view');
    if (!container) return;

    const currentUser = window.scoutState.getState().currentUser;
    const isLeader = currentUser.role === 'leader';

    // Strict Privacy Firewall: Leaders cannot view private medicine schedules
    if (isLeader) {
      container.innerHTML = `
        <div class="screen-header">
          <div class="screen-title-group">
            <span class="badge-tag">Privacy Firewall</span>
            <h1 class="screen-title">Scout Health & Medication Safety</h1>
          </div>
        </div>
        <div class="glass-card privacy-lock-card">
          <div class="privacy-lock-icon">🔒</div>
          <h3>Private Medical Information Restricted</h3>
          <p>Under BSP youth protection and health privacy guidelines, specific prescription medicine names and daily dosing logs are restricted to the Scout and their Parent/Guardian.</p>
          <div class="alert-box alert-info">
            <strong>Leader Medical Roster:</strong> To view troop campout clearances, allergies, or to log incidents, visit the <strong>Dashboard</strong>.
          </div>
          <button class="btn btn-primary" onclick="App.navigateTo('dashboard')">Go to Leader Dashboard →</button>
        </div>
      `;
      return;
    }

    const todayEvents = this.getTodayDoseEvents();
    const adherenceStats = window.scoutState.getMedicineAdherenceStats();

    container.innerHTML = `
      <div class="screen-header">
        <div class="screen-title-group">
          <span class="badge-tag">🇵🇭 Supervised Prescription Schedule</span>
          <h1 class="screen-title">${window.I18n ? window.I18n.t('medicine_reminders') : 'Medicine Reminders'}</h1>
          <p class="screen-subtitle">Physician-prescribed reminders with overdose prevention guardrails.</p>
        </div>
        <button class="btn btn-primary" onclick="MedicineVM.openAddMedicineModal()">
          ➕ Add Medicine
        </button>
      </div>

      <!-- OVERDOSE CAUTION #1: Top Bilingual Safety Banner -->
      <div class="medical-safety-banner">
        <div class="safety-icon">⚠️</div>
        <div class="safety-content">
          <strong>${window.I18n ? window.I18n.t('overdose_banner_title') : 'DOSAGE & OVERDOSE SAFETY WARNING'}:</strong>
          <p>${window.I18n ? window.I18n.t('overdose_banner_body') : 'Never take a double dose if you miss one. Too much medicine can be harmful or dangerous.'}</p>
          <div style="margin-top:6px;">
            <button class="btn btn-sm btn-outline-danger" onclick="App.navigateTo('emergency')">
              🚨 Suspected Overdose? View SOS Signs (DOH 1555 / Red Cross 143)
            </button>
          </div>
        </div>
      </div>

      <!-- Alarm, Notification & Vibration Readiness Card -->
      <div class="glass-card med-alarm-bar">
        <div class="alarm-bar-row">
          <div>
            <strong>🔔 Live Dose Alarms & Vibration</strong>
            <small class="text-muted" style="display:block;">
              ${this.getNativeNotifications()
                ? '✅ Native Android Alarm & Vibration Channel Ready (LocalNotifications).'
                : typeof Notification === 'undefined'
                  ? 'Browser notifications unsupported; in-app popup & chime active.'
                  : Notification.permission === 'granted'
                    ? '✅ Push Alerts + Sound + Android Vibration Active (while browser/PWA open).'
                    : 'Tap Enable Alerts to get notification popups + vibration when doses arrive.'}
            </small>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            ${(this.getNativeNotifications() || (typeof Notification !== 'undefined' && Notification.permission !== 'granted')) ? `
              <button class="btn btn-sm btn-primary" onclick="MedicineVM.requestNotificationPermission()">🔔 ${this.getNativeNotifications() ? 'Sync Alarms' : 'Enable Alerts'}</button>
            ` : ''}
            <button class="btn btn-sm btn-outline" onclick="MedicineVM.triggerTestAlarm()">⏰ Test Alarm</button>
          </div>
        </div>
      </div>

      <!-- Adherence Stats -->
      <div class="glass-card adherence-stats-card">
        <div class="adherence-main-stat">
          <div class="stat-circle">
            <span class="stat-number">${adherenceStats.adherenceRate}%</span>
            <span class="stat-label">Adherence</span>
          </div>
        </div>
        <div class="adherence-details">
          <h4>7-Day Medication Adherence</h4>
          <p class="text-muted">Stay healthy on Philippine trails. Never share prescription medicines.</p>
          <div class="adherence-chips">
            <span class="badge-chip chip-taken">✅ ${adherenceStats.taken} Taken</span>
            <span class="badge-chip chip-skipped">⏸️ ${adherenceStats.skipped} Skipped</span>
            <span class="badge-chip chip-missed">❌ ${adherenceStats.missed} Missed</span>
          </div>
        </div>
      </div>

      <!-- Tab Bar -->
      <div class="pill-group">
        <button class="pill-btn ${this.activeTab === 'today' ? 'active' : ''}" onclick="MedicineVM.setActiveTab('today')">
          📅 Today (${todayEvents.length})
        </button>
        <button class="pill-btn ${this.activeTab === 'schedules' ? 'active' : ''}" onclick="MedicineVM.setActiveTab('schedules')">
          💊 Prescriptions
        </button>
        <button class="pill-btn ${this.activeTab === 'history' ? 'active' : ''}" onclick="MedicineVM.setActiveTab('history')">
          📜 Dose History
        </button>
      </div>

      ${this.renderActiveTabContent(todayEvents)}
    `;
  },

  renderActiveTabContent(todayEvents) {
    if (this.activeTab === 'today') return this.renderTodayScheduleView(todayEvents);
    if (this.activeTab === 'schedules') return this.renderActivePrescriptionsView();
    return this.renderDoseHistoryView();
  },

  renderTodayScheduleView(events) {
    if (events.length === 0) {
      return `
        <div class="glass-card empty-state-box">
          <div class="empty-icon">🎉</div>
          <h3>No Scheduled Doses Today</h3>
          <p>Always keep approved rescue inhalers or emergency devices accessible in your daypack.</p>
        </div>
      `;
    }

    return `
      <div class="today-doses-list">
        ${events.map(ev => {
          const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
          let statusBadge = '';
          let cardClass = '';

          if (ev.status === 'taken') {
            statusBadge = `<span class="status-pill status-taken">✅ Taken at ${ev.log ? esc(ev.log.recordedTime.split(' ')[1]) : ''}</span>`;
            cardClass = 'dose-card-taken';
          } else if (ev.status === 'skipped') {
            statusBadge = `<span class="status-pill status-skipped">⏸️ Skipped</span>`;
            cardClass = 'dose-card-skipped';
          } else if (ev.status === 'missed') {
            statusBadge = `<span class="status-pill status-missed">⚠️ Missed</span>`;
            cardClass = 'dose-card-missed';
          } else if (ev.status === 'due_now') {
            statusBadge = `<span class="status-pill status-due">⏰ DUE NOW</span>`;
            cardClass = 'dose-card-due';
          } else {
            statusBadge = `<span class="status-pill status-upcoming">Upcoming ${esc(ev.timeOnly)}</span>`;
          }

          return `
            <div class="glass-card dose-item-card ${cardClass}">
              <div class="dose-card-header">
                <div class="dose-time-pill">🕒 ${esc(ev.timeOnly)}</div>
                <div>${statusBadge}</div>
              </div>

              <div class="dose-med-title-row">
                <h3 class="dose-med-name">${esc(ev.medicineName)}</h3>
                <span class="dose-dosage-tag">${esc(ev.dosage)}</span>
              </div>

              <div class="dose-instructions-box">
                <p><strong>Instructions:</strong> ${esc(ev.instructions)}</p>
                <div class="dose-meta-inline">
                  <span class="meta-tag">${ev.withFood ? '🍽️ With food' : '💧 With water'}</span>
                  <span class="meta-tag">👨‍⚕️ ${esc(ev.prescriber || 'Physician')}</span>
                </div>
                <!-- OVERDOSE CAUTION #4: Per-medicine max daily dose & interval -->
                ${ev.maxDailyDose ? `
                  <div class="overdose-med-limit">
                    <strong>🛑 Max Limit:</strong> ${esc(ev.maxDailyDose)} ${ev.minHoursBetweenDoses ? `• Min gap: ${esc(ev.minHoursBetweenDoses)}` : ''}
                  </div>
                ` : ''}
              </div>

              <div class="dose-card-footer">
                ${ev.status === 'taken' ? `
                  <div class="dose-confirmed-badge">
                    Confirmed by ${ev.log?.confirmedBy === 'guardian' ? 'Parent/Guardian' : 'Scout'}.
                  </div>
                ` : `
                  <div class="dose-action-buttons">
                    <button class="btn btn-success" onclick="MedicineVM.markDoseById('${esc(ev.medicineId)}', '${esc(ev.scheduledTime)}')">
                      ✅ ${window.I18n ? window.I18n.t('mark_taken') : 'Mark as Taken'}
                    </button>
                    <button class="btn btn-outline-warning" onclick="MedicineVM.openSkipModalById('${esc(ev.medicineId)}', '${esc(ev.scheduledTime)}')">
                      ⏸️ ${window.I18n ? window.I18n.t('mark_skipped') : 'Skip Dose'}
                    </button>
                    ${ev.status === 'missed' ? `
                      <button class="btn btn-outline-danger" onclick="MedicineVM.openMissedModalById('${esc(ev.medicineId)}', '${esc(ev.scheduledTime)}')">
                        ❌ Log Missed
                      </button>
                    ` : ''}
                  </div>
                `}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  renderActivePrescriptionsView() {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const medicines = window.scoutState.getState().medicines || [];
    return `
      <div class="prescriptions-list">
        ${medicines.map(med => `
          <div class="glass-card prescription-card">
            <div class="presc-header">
              <div>
                <h3>${esc(med.name)}</h3>
                <span class="text-muted">Prescribed by ${esc(med.prescriber || 'Doctor')}</span>
              </div>
              <span class="status-pill ${med.active ? 'status-ok' : 'status-skipped'}">${med.active ? 'Active' : 'Done'}</span>
            </div>
            <div class="presc-body">
              <p><strong>Dosage:</strong> ${esc(med.dosage)}</p>
              <p><strong>Instructions:</strong> ${esc(med.instructions)}</p>
              <p><strong>Schedule:</strong> ${esc((med.scheduleTimes || []).join(', '))}</p>
              ${med.maxDailyDose ? `<p class="text-warning"><strong>🛑 Max Daily Dose:</strong> ${esc(med.maxDailyDose)} (Min gap: ${esc(med.minHoursBetweenDoses || 'per label')})</p>` : ''}
              ${med.storageWarning ? `<p><strong>🌡️ Storage:</strong> ${esc(med.storageWarning)}</p>` : ''}
              ${med.notes ? `<p class="text-muted"><small>${esc(med.notes)}</small></p>` : ''}
            </div>
            <div class="presc-footer">
              <button class="btn btn-sm btn-outline" onclick="MedicineVM.openEditMedicineModal('${esc(med.id)}')">Edit</button>
              <button class="btn btn-sm btn-icon-danger" onclick="MedicineVM.deletePrescription('${esc(med.id)}')">🗑️</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  },

  renderDoseHistoryView() {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const pinLocked = window.AuthService && (window.scoutState.getState().settings?.pinLockEnabled !== false) && !window.AuthService.isPinUnlocked('guardian');
    if (pinLocked) {
      return `
        <div class="glass-card privacy-lock-card">
          <div class="privacy-lock-icon">🛡️</div>
          <h3>Private Medication History Protected</h3>
          <p class="text-muted">Enter your Parent / Guardian PIN to inspect detailed medication dose logs.</p>
          <button class="btn btn-primary" onclick="AuthService.requirePin('guardian', 'View Private Medication History', () => MedicineVM.render())">
            🔓 Unlock with Guardian PIN
          </button>
        </div>
      `;
    }
    const logs = window.scoutState.getState().doseLogs || [];
    return `
      <div class="glass-card">
        <h3>📜 Medication Dose Audit Trail</h3>
        <p class="text-muted">Timestamped record for Parent/Guardian and Camp Medical Officer review.</p>
        <div class="history-cards-stack">
          ${logs.length === 0 ? '<p>No doses logged yet.</p>' : logs.map(l => `
            <div class="history-card-row">
              <div class="history-top">
                <strong>${esc(l.medicineName)}</strong>
                <span class="status-pill ${l.status === 'taken' ? 'status-taken' : l.status === 'skipped' ? 'status-skipped' : 'status-missed'}">${esc(l.status.toUpperCase())}</span>
              </div>
              <div class="history-meta">
                <span>Scheduled: ${esc(l.scheduledTime)}</span> • <span>Recorded: ${esc(l.recordedTime)}</span>
              </div>
              <div class="history-meta">
                <span>By: ${l.confirmedBy === 'guardian' ? '🛡️ Guardian' : '⚜️ Scout'}</span>
                ${l.notes ? ` • <em>${esc(l.notes)}</em>` : ''}
              </div>
              <div style="margin-top:4px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
                ${l.parentAck ? `<small class="text-success">🛡️ Reviewed by ${esc(l.parentAckBy)} (${esc(l.parentAckAt)})</small>` : `
                  ${(l.status === 'missed' || l.status === 'skipped') ? `
                    <button class="btn btn-sm btn-outline" style="padding:2px 8px; font-size:0.74rem; min-height:28px;" onclick="MedicineVM.acknowledgeDose('${esc(l.id)}')">
                      🛡️ Mark Reviewed by Parent
                    </button>
                  ` : '<span></span>'}
                `}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  },

  acknowledgeDose(logId) {
    const run = () => {
      const user = window.scoutState.getState().currentUser;
      window.scoutState.acknowledgeDoseLog(logId, user?.guardianName || user?.name || 'Parent / Guardian');
      if (window.App) window.App.showToast('🛡️ Medication log marked Reviewed by Parent.', 'success');
    };
    if (window.AuthService && !window.AuthService.isPinUnlocked('guardian') && (window.scoutState.getState().settings?.pinLockEnabled !== false)) {
      window.AuthService.requirePin('guardian', 'Acknowledge Medication Log', run);
      return;
    }
    run();
  },

  markDoseById(medicineId, scheduledTime) {
    const med = (window.scoutState.getState().medicines || []).find(m => m.id === medicineId);
    this.markDoseTaken(medicineId, med ? med.name : 'Medicine', scheduledTime);
  },

  openSkipModalById(medicineId, scheduledTime) {
    const med = (window.scoutState.getState().medicines || []).find(m => m.id === medicineId);
    this.openSkipModal(medicineId, med ? med.name : 'Medicine', scheduledTime);
  },

  openMissedModalById(medicineId, scheduledTime) {
    const med = (window.scoutState.getState().medicines || []).find(m => m.id === medicineId);
    this.openMissedCautionModal(medicineId, med ? med.name : 'Medicine', scheduledTime);
  },

  markDoseTaken(medicineId, medicineName, scheduledTime) {
    window.scoutState.logDose({
      medicineId,
      medicineName,
      scheduledTime,
      status: 'taken',
      notes: 'Confirmed on-time dose.'
    });
    if (window.AudioEngine) window.AudioEngine.playChime();
    if (window.App) window.App.showToast(`Logged ${medicineName} as Taken!`, 'success');
  },

  // OVERDOSE CAUTION #2: Missed Dose Popup Warning
  openMissedCautionModal(medicineId, medicineName, scheduledTime) {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const modalHtml = `
      <div class="modal-overlay" id="missed-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>⚠️ ${window.I18n ? window.I18n.t('missed_dose') : 'Missed Dose'}</h3>
            <button class="modal-close" aria-label="Close" onclick="MedicineVM.closeModal('missed-modal')">✕</button>
          </div>
          <div class="alert-box alert-emergency">
            <div>
              <strong>🛑 DO NOT DOUBLE DOSE / HUWAG MAG-DOUBLE DOSE!</strong>
              <p style="margin-top:4px;">${window.I18n ? window.I18n.t('overdose_missed_alert') : 'DO NOT take two doses at the same time to make up for this missed dose.'}</p>
              <p style="margin-top:4px;"><small>Consult your Nanay/Tatay, Guardian, or Camp Medical Officer (Dr. Reyes) before taking the next scheduled dose.</small></p>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline" onclick="MedicineVM.closeModal('missed-modal')">Cancel</button>
            <button class="btn btn-danger" onclick="MedicineVM.confirmMissedById('${esc(medicineId)}', '${esc(scheduledTime)}')">
              I Understand — Record Missed Dose
            </button>
          </div>
        </div>
      </div>
    `;
    document.getElementById('modal-container').innerHTML = modalHtml;
  },

  confirmMissedById(medicineId, scheduledTime) {
    const med = (window.scoutState.getState().medicines || []).find(m => m.id === medicineId);
    this.confirmMissedDose(medicineId, med ? med.name : 'Medicine', scheduledTime);
  },

  confirmMissedDose(medicineId, medicineName, scheduledTime) {
    window.scoutState.logDose({
      medicineId,
      medicineName,
      scheduledTime,
      status: 'missed',
      notes: 'Missed dose logged; reminded NOT to double dose.'
    });
    this.closeModal('missed-modal');
    if (window.App) window.App.showToast('Missed dose logged. Never double dose!', 'warning');
  },

  // OVERDOSE CAUTION #3: Skip Dose Form Warning
  openSkipModal(medicineId, medicineName, scheduledTime) {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const modalHtml = `
      <div class="modal-overlay" id="skip-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>Record Skipped Dose</h3>
            <button class="modal-close" aria-label="Close" onclick="MedicineVM.closeModal('skip-modal')">✕</button>
          </div>
          <div class="alert-box alert-warning">
            <span>⚠️</span>
            <div>
              <strong>Safety Reminder:</strong> Never take two doses at once later! If you are skipping because you feel sick, dizzy, or had an allergic reaction, tell your Guardian or Kuya/Ate Leader immediately.
            </div>
          </div>
          <form onsubmit="MedicineVM.handleSkipSubmit(event, '${esc(medicineId)}', '${esc(scheduledTime)}')">
            <div class="form-group">
              <label class="form-label" for="skip-reason">Reason for skipping ${esc(medicineName)}: *</label>
              <select id="skip-reason" class="input-field" required>
                <option value="Doctor / Guardian directed to pause">Doctor / Guardian directed to pause</option>
                <option value="Experiencing nausea, dizziness, or reaction">Experiencing nausea, dizziness, or reaction</option>
                <option value="As-needed dose not required">As-needed dose not required</option>
                <option value="Forgot / away from camp locker">Forgot / away from camp locker</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="skip-notes">Notes</label>
              <input type="text" id="skip-notes" class="input-field" placeholder="Optional details...">
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="MedicineVM.closeModal('skip-modal')">Cancel</button>
              <button type="submit" class="btn btn-warning">Confirm Skipped Dose</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.getElementById('modal-container').innerHTML = modalHtml;
  },

  handleSkipSubmit(event, medicineId, scheduledTime) {
    event.preventDefault();
    const med = (window.scoutState.getState().medicines || []).find(m => m.id === medicineId);
    const medicineName = med ? med.name : 'Medicine';
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const reason = document.getElementById('skip-reason').value;
    const notes = clean(document.getElementById('skip-notes').value, 200);
    window.scoutState.logDose({
      medicineId,
      medicineName,
      scheduledTime,
      status: 'skipped',
      notes: notes ? `${reason} (${notes})` : reason
    });
    this.closeModal('skip-modal');
    if (window.App) window.App.showToast(`Recorded skipped dose for ${medicineName}.`, 'info');
  },

  openAddMedicineModal() {
    if (window.AuthService && (window.scoutState.getState().settings?.pinLockEnabled !== false) && !window.AuthService.isPinUnlocked('guardian')) {
      window.AuthService.requirePin('guardian', 'Add Medicine Schedule', () => this.openEditMedicineModal(null));
      return;
    }
    this.openEditMedicineModal(null);
  },

  openEditMedicineModal(medId) {
    if (window.AuthService && (window.scoutState.getState().settings?.pinLockEnabled !== false) && !window.AuthService.isPinUnlocked('guardian')) {
      window.AuthService.requirePin('guardian', 'Edit Medicine Schedule', () => this.openEditMedicineModal(medId));
      return;
    }
    const isEdit = !!medId;
    const med = isEdit
      ? window.scoutState.getState().medicines.find(m => m.id === medId)
      : {
          name: '',
          dosage: '',
          prescriber: '',
          instructions: '',
          scheduleTimes: ['08:00', '20:00'],
          startDate: new Date().toISOString().split('T')[0],
          endDate: '',
          maxDailyDose: '',
          minHoursBetweenDoses: '',
          storageWarning: '',
          withFood: true,
          notes: ''
        };

    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const modalHtml = `
      <div class="modal-overlay" id="med-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>${isEdit ? 'Edit Prescribed Medicine' : 'Add Prescribed Medicine'}</h3>
            <button class="modal-close" aria-label="Close" onclick="MedicineVM.closeModal('med-modal')">✕</button>
          </div>
          <form onsubmit="MedicineVM.handleMedSubmit(event, '${esc(medId || '')}')">
            <div class="form-group">
              <label class="form-label" for="med-name">Medicine Name (e.g. Salbutamol, Allerta) *</label>
              <input type="text" id="med-name" class="input-field" required value="${esc(med.name)}">
            </div>
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="med-dosage">Dosage *</label>
                <input type="text" id="med-dosage" class="input-field" required placeholder="1 tablet, 2 puffs" value="${esc(med.dosage)}">
              </div>
              <div class="form-group">
                <label class="form-label" for="med-prescriber">Prescribing Doctor</label>
                <input type="text" id="med-prescriber" class="input-field" placeholder="Dr. Santos" value="${esc(med.prescriber || '')}">
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="med-instructions">Prescribed Instructions *</label>
              <textarea id="med-instructions" class="input-field" rows="2" required>${esc(med.instructions || '')}</textarea>
            </div>
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="med-maxdose">Max Daily Dose (Safety Limit)</label>
                <input type="text" id="med-maxdose" class="input-field" placeholder="e.g. Max 1 tablet / 24h" value="${esc(med.maxDailyDose || '')}">
              </div>
              <div class="form-group">
                <label class="form-label" for="med-mingap">Min Hours Between Doses</label>
                <input type="text" id="med-mingap" class="input-field" placeholder="e.g. 6 hours" value="${esc(med.minHoursBetweenDoses || '')}">
              </div>
            </div>
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="med-repeat-preset">Auto-Schedule Helper</label>
                <select id="med-repeat-preset" class="input-field" onchange="MedicineVM.applyRepeatPreset(this.value)">
                  <option value="">Custom Times Below</option>
                  <option value="8">Repeat Every 8 hours</option>
                  <option value="6">Repeat Every 6 hours</option>
                  <option value="12">Repeat Every 12 hours</option>
                  <option value="24">Once Daily (24h)</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="med-times">Times (24h or AM/PM, comma-separated) *</label>
                <input type="text" id="med-times" class="input-field" placeholder="e.g. 08:00, 10:20 AM, 8:00 PM" required value="${esc((med.scheduleTimes || []).join(', '))}">
              </div>
            </div>
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="med-withfood">Take with Food?</label>
                <select id="med-withfood" class="input-field">
                  <option value="true" ${med.withFood ? 'selected' : ''}>Yes, with meals</option>
                  <option value="false" ${!med.withFood ? 'selected' : ''}>With water</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="med-storage">Storage Warning (PH Tropical Heat)</label>
                <input type="text" id="med-storage" class="input-field" placeholder="Keep below 30°C" value="${esc(med.storageWarning || '')}">
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="MedicineVM.closeModal('med-modal')">Cancel</button>
              <button type="submit" class="btn btn-primary">${isEdit ? 'Save' : 'Add Schedule'}</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.getElementById('modal-container').innerHTML = modalHtml;
  },

  handleMedSubmit(event, medId) {
    event.preventDefault();
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const name = clean(document.getElementById('med-name').value, 100);
    const dosage = clean(document.getElementById('med-dosage').value, 60);
    const prescriber = clean(document.getElementById('med-prescriber').value, 100);
    const instructions = clean(document.getElementById('med-instructions').value, 220);
    const maxDailyDose = clean(document.getElementById('med-maxdose').value, 100);
    const minHoursBetweenDoses = clean(document.getElementById('med-mingap').value, 60);
    const storageWarning = clean(document.getElementById('med-storage').value, 120);
    const withFood = document.getElementById('med-withfood').value === 'true';
    const timesRaw = document.getElementById('med-times').value;

    const scheduleTimes = timesRaw.split(',')
      .map(t => this.parseTimeString(t))
      .filter(Boolean);

    if (scheduleTimes.length === 0) {
      if (window.App) window.App.showToast('Enter at least one valid time (e.g., 08:00, 10:20 AM, 20:00).', 'warning');
      return;
    }

    const payload = {
      name,
      dosage,
      prescriber,
      instructions,
      maxDailyDose,
      minHoursBetweenDoses,
      storageWarning,
      withFood,
      scheduleTimes,
      daysOfWeek: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    };

    if (medId) {
      window.scoutState.updateMedicine(medId, payload);
      if (window.App) window.App.showToast(`Updated ${name}.`, 'success');
    } else {
      window.scoutState.addMedicine(payload);
      if (window.App) window.App.showToast(`Scheduled ${name}!`, 'success');
    }
    this.syncNativeNotifications(false);
    this.closeModal('med-modal');
  },

  deletePrescription(id) {
    if (window.AuthService && (window.scoutState.getState().settings?.pinLockEnabled !== false) && !window.AuthService.isPinUnlocked('guardian')) {
      window.AuthService.requirePin('guardian', 'Delete Medicine Schedule', () => this.deletePrescription(id));
      return;
    }
    const med = (window.scoutState.getState().medicines || []).find(m => m.id === id);
    const label = med ? med.name : 'this medicine';
    if (confirm(`Remove "${label}" from active prescriptions?`)) {
      window.scoutState.deleteMedicine(id);
      this.syncNativeNotifications(false);
      if (window.App) window.App.showToast(`Removed ${label}.`, 'info');
    }
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.remove();
  },

  applyRepeatPreset(hoursStr) {
    const hrs = parseInt(hoursStr, 10);
    if (!hrs) return;
    const timesEl = document.getElementById('med-times');
    const firstRaw = (timesEl?.value || '08:00').split(',')[0].trim();
    const match = firstRaw.match(/^(\d{1,2}):(\d{2})$/);
    const startH = match ? Math.min(23, parseInt(match[1], 10)) : 8;
    const startM = match ? Math.min(59, parseInt(match[2], 10)) : 0;

    const generated = [];
    for (let offset = 0; offset < 24; offset += hrs) {
      const h = (startH + offset) % 24;
      generated.push(`${String(h).padStart(2, '0')}:${String(startM).padStart(2, '0')}`);
    }
    if (timesEl) timesEl.value = generated.join(', ');
  },

  async requestNotificationPermission() {
    const native = this.getNativeNotifications();
    if (native) {
      try {
        const res = await native.requestPermissions();
        await this.syncNativeNotifications(true);
        if (window.App) {
          window.App.showToast(
            res.display === 'granted' ? '✅ Native Android Dose Alarms synced!' : '⚠️ Allow Notifications in Android Settings for background alerts.',
            res.display === 'granted' ? 'success' : 'warning'
          );
        }
      } catch (_) {}
      this.render();
      return;
    }
    if (typeof Notification === 'undefined') {
      if (window.App) window.App.showToast('Notifications not supported on this browser.', 'warning');
      return;
    }
    const perm = await Notification.requestPermission();
    if (window.App) {
      window.App.showToast(
        perm === 'granted' ? '✅ Dose Alerts enabled!' : '⚠️ Permission not granted — in-app alarm popups remain active.',
        perm === 'granted' ? 'success' : 'warning'
      );
    }
    this.render();
  },

  startReminderChecker() {
    setInterval(() => this.checkDoseAlarms(), 20000);
  },

  checkDoseAlarms() {
    const settings = window.scoutState.getState().settings || {};
    if (!settings.notificationsEnabled) return;

    const { currentTimeStr } = this.getManilaTimeParts();
    const events = this.getTodayDoseEvents();

    // Check scheduled exact match or expired Snooze timer
    const dueEvent = events.find(ev => {
      const alarmKey = `${ev.medicineId}@${ev.scheduledTime}`;
      const snoozeTarget = this.snoozedUntil[alarmKey];
      if (snoozeTarget && Date.now() >= snoozeTarget) {
        delete this.snoozedUntil[alarmKey];
        this.triggeredAlarmKeys.delete(alarmKey);
        return ev.status !== 'taken' && ev.status !== 'skipped';
      }
      return ev.timeOnly === currentTimeStr && ev.status === 'due_now' && !this.triggeredAlarmKeys.has(alarmKey);
    });

    if (dueEvent) {
      const alarmKey = `${dueEvent.medicineId}@${dueEvent.scheduledTime}`;
      this.triggeredAlarmKeys.add(alarmKey);
      this.fireDoseAlert(dueEvent);
    }
  },

  triggerTestAlarm() {
    const events = this.getTodayDoseEvents();
    const sample = events[0] || {
      medicineId: 'med-ph-1',
      medicineName: 'Salbutamol Inhaler (Sample Dose Alarm)',
      dosage: '2 puffs',
      instructions: 'Take only as prescribed by physician.',
      maxDailyDose: 'Max 8 puffs / 24h',
      minHoursBetweenDoses: '4 hours',
      scheduledTime: 'TEST ' + new Date().toTimeString().slice(0, 5),
      timeOnly: new Date().toTimeString().slice(0, 5)
    };
    this.fireDoseAlert(sample, true);
  },

  fireDoseAlert(ev, isTest = false) {
    // 1. Vibration on Android (Capacitor Haptics or Web Vibrate)
    try {
      if (window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.Haptics) {
        window.Capacitor.Plugins.Haptics.vibrate({ duration: 400 }).catch(() => {});
      } else if (navigator.vibrate) {
        navigator.vibrate([300, 150, 300, 150, 450]);
      }
    } catch (e) {}
    // 2. Audible Chime
    if (window.AudioEngine) window.AudioEngine.playChime();

    // 3. Native Android or Web Notification (Respecting Lock Screen Masking Privacy)
    const maskLockScreen = window.scoutState.getState().settings?.maskMedicineNamesOnLockScreen !== false;
    const notifBody = maskLockScreen
      ? 'A supervised Scout health reminder is due. Open ScoutCare PH to verify safely.'
      : `${ev.medicineName} (${ev.dosage}) is due at ${ev.timeOnly}. NEVER double dose!`;

    const native = this.getNativeNotifications();
    if (native) {
      try {
        native.schedule({
          notifications: [{
            id: Math.floor(Date.now() % 100000),
            title: '⏰ ScoutCare PH — Dose Reminder',
            body: notifBody,
            channelId: 'scoutcare-meds'
          }]
        }).catch(() => {});
      } catch (e) {}
    } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('⏰ ScoutCare PH — Dose Reminder', {
          body: notifBody,
          icon: './assets/icon-192.png',
          tag: `dose-${ev.medicineId}`
        });
      } catch (e) {}
    }

    // 4. Interactive Popup Alarm Modal (Take / Safe Snooze / Skip)
    this.openDoseAlarmModal(ev, isTest);
  },

  openDoseAlarmModal(ev, isTest = false) {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const modalHtml = `
      <div class="modal-overlay" id="dose-alarm-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>⏰ ${isTest ? 'Dose Alarm Preview' : 'Medicine Dose Reminder'}</h3>
            <button class="modal-close" aria-label="Dismiss alarm" onclick="MedicineVM.closeModal('dose-alarm-modal')">✕</button>
          </div>

          <div class="alert-box alert-info" style="margin-bottom:0.8rem;">
            <span style="font-size:1.5rem;">💊</span>
            <div>
              <strong style="font-size:1.05rem;">${esc(ev.medicineName)}</strong>
              <div>Dosage: <strong>${esc(ev.dosage)}</strong> • Scheduled: <strong>${esc(ev.timeOnly)}</strong></div>
              ${ev.instructions ? `<small>${esc(ev.instructions)}</small>` : ''}
            </div>
          </div>

          <div class="alert-box alert-warning" style="margin-bottom:0.9rem;">
            <span>🛑</span>
            <div>
              <strong>Safe Dosing Check:</strong> Take ONLY 1 scheduled dose.
              ${ev.maxDailyDose ? `<div><small>Max Limit: ${esc(ev.maxDailyDose)} ${ev.minHoursBetweenDoses ? `• Min gap: ${esc(ev.minHoursBetweenDoses)}` : ''}</small></div>` : ''}
            </div>
          </div>

          <div class="dose-alarm-actions">
            <button class="btn btn-success w-100" onclick="MedicineVM.confirmTakenFromAlarm('${esc(ev.medicineId)}', '${esc(ev.scheduledTime)}')">
              ✅ Mark as Taken
            </button>
            <div class="form-row-2" style="margin-top:0.5rem;">
              <button class="btn btn-outline-warning" onclick="MedicineVM.snoozeDose('${esc(ev.medicineId)}', '${esc(ev.scheduledTime)}', 15)">
                ⏰ Snooze 15 min
              </button>
              <button class="btn btn-outline" onclick="MedicineVM.closeModal('dose-alarm-modal')">
                Dismiss
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    const mc = document.getElementById('modal-container');
    if (mc) mc.innerHTML = modalHtml;
  },

  confirmTakenFromAlarm(medicineId, scheduledTime) {
    this.closeModal('dose-alarm-modal');
    const med = (window.scoutState.getState().medicines || []).find(m => m.id === medicineId);
    this.markDoseTaken(medicineId, med ? med.name : 'Medicine', scheduledTime);
  },

  snoozeDose(medicineId, scheduledTime, minutes = 15) {
    const med = (window.scoutState.getState().medicines || []).find(m => m.id === medicineId);
    const alarmKey = `${medicineId}@${scheduledTime}`;
    this.snoozedUntil[alarmKey] = Date.now() + minutes * 60 * 1000;
    this.closeModal('dose-alarm-modal');
    if (window.App) {
      window.App.showToast(`⏰ Snoozed ${med ? med.name : 'dose'} for ${minutes} mins. Remember: never double dose with next schedule.`, 'info', 4500);
    }
  }
};

window.MedicineVM = MedicineVM;
window.MedicineModule = MedicineVM;
