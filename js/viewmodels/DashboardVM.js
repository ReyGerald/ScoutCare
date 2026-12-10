// ScoutCare PH v1.5.0 — Simplified Role-Aware Home Dashboard ViewModel
const DashboardVM = {
  selectedGuardianScoutId: null,

  init() {
    this.render();
    window.scoutState.subscribe(() => {
      if (window.App && (window.App.currentView === 'dashboard' || window.App.currentView === 'leader-dashboard')) {
        this.render();
      }
    });
  },

  selectGuardianScout(scoutId) {
    this.selectedGuardianScoutId = scoutId;
    this.render();
  },

  render() {
    const container = document.getElementById('dashboard-view');
    if (!container) return;

    const state = window.scoutState.getState();
    const user = state.currentUser || {};
    const prep = window.scoutState.getPrepStats();
    const kitStats = window.scoutState.getKitStats();
    const adherence = window.scoutState.getMedicineAdherenceStats();
    const campout = state.campoutInfo || {};
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));

    const isLeader = user.role === 'leader';
    const isGuardian = user.role === 'guardian';
    const isDemo = Boolean(user.isDemo || (window.AuthService && window.AuthService.isDemoSession()));
    const activeHike = state.activeHike;
    const lost = state.lostScoutMode;

    const phToday = new Date(Date.now() + (8 * 60 * 60 * 1000)).toISOString().split('T')[0];

    container.innerHTML = `
      <div class="glass-card dash-hero-card">
        <div class="dash-hero-main">
          <div class="hero-user-avatar" aria-hidden="true">${esc(user.avatar || '⚜️')}</div>
          <div class="screen-title-group">
            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-bottom:3px;">
              <span class="badge-tag">🇵🇭 ${esc(user.troop)}</span>
              <span class="badge-tag ${isDemo ? 'campout-spotlight-badge' : 'suitability-pill'}">
                ${isDemo ? 'Demo' : '🔒 Private Locker'}
              </span>
            </div>
            <h1 class="screen-title">Mabuhay, ${esc((user.name || 'Scout').split(' ')[0])}!</h1>
            <p class="screen-subtitle">${esc(user.rank || 'Scout')} • ${esc((user.role || 'scout').toUpperCase())}</p>
          </div>
        </div>
        <div class="dash-hero-actions">
          ${isDemo ? `<button class="btn btn-sm btn-outline" onclick="App.openRoleModal()">👥 Switch</button>` : ''}
          <button class="btn btn-sm btn-outline" onclick="App.logoutAccount()">🚪 Log Out</button>
        </div>
      </div>

      ${lost && lost.active ? `
        <div class="glass-card alert-emergency mb-3" role="alert" style="border:2px solid #FCA5A5;">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
            <div>
              <strong>🚨 LOST SCOUT MODE ACTIVE</strong>
              <div style="font-size:0.82rem;">Last GPS: ${lost.lat ?? '?'}, ${lost.lng ?? '?'} • Activated: ${esc(lost.activatedAt)}</div>
            </div>
            <button class="btn btn-sm btn-outline-light" onclick="App.navigateTo('emergency')">Open Emergency View →</button>
          </div>
        </div>
      ` : ''}

      ${isGuardian ? this.renderGuardianHome(state, user, adherence, kitStats, phToday, esc) : ''}
      ${isLeader ? this.renderLeaderHome(state, user, kitStats, phToday, esc) : ''}
      ${!isGuardian && !isLeader ? this.renderScoutHome(state, user, prep, kitStats, campout, activeHike, phToday, esc) : ''}

      <!-- Unified Compact Camp Readiness Card -->
      <div class="glass-card camp-readiness-unified">
        <div class="card-header-flex">
          <div>
            <h3>⛺ Camp Readiness • ${esc(campout.title || 'Next Campout')}</h3>
            <p class="text-muted" style="font-size:0.8rem; margin-top:2px;">
              📍 ${esc(campout.location || 'Philippines')} • ${prep.daysToCampout > 0 ? `${prep.daysToCampout} days left` : prep.daysToCampout === 0 ? 'Campout Today!' : 'Ongoing'}
            </p>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-sm btn-outline" onclick="App.navigateTo('videos')">▶️ Videos</button>
            <button class="btn btn-sm btn-outline" onclick="DashboardVM.openEditCampoutModal()">📅 ${esc(campout.date || 'Set Date')}</button>
          </div>
        </div>

        <div class="prep-overview-card" style="box-shadow:none; background:transparent; border:none; padding:0; margin:0.65rem 0 0.5rem;">
          <div class="prep-ring-col">
            <div class="readiness-circle" style="background: conic-gradient(#F59E0B ${prep.overallPrepPercent * 3.6}deg, rgba(255,255,255,0.15) 0deg);">
              <div class="readiness-inner">
                <span class="readiness-val">${prep.overallPrepPercent}%</span>
                <span class="readiness-tag">Ready</span>
              </div>
            </div>
          </div>
          <div style="flex:1; min-width:190px;">
            <div class="progress-item-row" onclick="App.navigateTo('kit')">
              <div class="prog-label"><span>🎒 First-Aid Kit</span><strong>${prep.kitReadiness}%</strong></div>
              <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${prep.kitReadiness}%;"></div></div>
            </div>
            <div class="progress-item-row" onclick="App.navigateTo('todo')">
              <div class="prog-label"><span>⛺ Packing & Tasks (${prep.completedTasks}/${prep.totalTasks})</span><strong>${prep.equipmentReadiness}%</strong></div>
              <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${prep.equipmentReadiness}%; background:#F59E0B;"></div></div>
            </div>
            <div class="progress-item-row" onclick="App.navigateTo('firstaid')">
              <div class="prog-label"><span>📖 First-Aid Lessons</span><strong>${prep.lessonsCompleted}/10</strong></div>
              <div class="progress-bar-track"><div class="progress-bar-fill" style="width:${prep.lessonsCompleted * 10}%; background:#38BDF8;"></div></div>
            </div>
          </div>
        </div>

        ${(kitStats.expired > 0 || kitStats.shoppingCount > 0) ? `
          <div class="alert-box alert-warning" style="margin-top:0.45rem; margin-bottom:0; cursor:pointer;" onclick="App.navigateTo('kit')">
            <span>🔔</span>
            <div><small><strong>${kitStats.expired} expired</strong> & <strong>${kitStats.shoppingCount} short</strong> supplies in your First-Aid Kit. Tap to inspect.</small></div>
          </div>
        ` : ''}
      </div>

      <!-- 6-Tile Quick Camp & Safety Tools (Full Mobile & Desktop Reach) -->
      <div class="dashboard-metrics-grid quick-tools-grid-6">
        <div class="glass-card metric-card" role="button" tabindex="0" onclick="App.navigateTo('emergency')">
          <div class="metric-icon">🚨</div>
          <div class="metric-title">SOS 911 / 143</div>
          <small class="text-muted">Lost Scout & DRABC</small>
        </div>
        <div class="glass-card metric-card" role="button" tabindex="0" onclick="App.navigateTo('trails')">
          <div class="metric-icon">🥾</div>
          <div class="metric-title">Trail Logbook</div>
          <small class="text-muted">${activeHike ? 'Active Hike' : `${(state.completedTrails || []).length} logged`}</small>
        </div>
        <div class="glass-card metric-card" role="button" tabindex="0" onclick="App.navigateTo('todo')">
          <div class="metric-icon">✅</div>
          <div class="metric-title">Packing To-Do</div>
          <small class="text-muted">${prep.completedTasks}/${prep.totalTasks} done</small>
        </div>
        <div class="glass-card metric-card" role="button" tabindex="0" onclick="App.navigateTo('essentials')">
          <div class="metric-icon">🧭</div>
          <div class="metric-title">10 Essentials</div>
          <small class="text-muted">${(state.checklists || []).filter(c => c.packed).length}/10 packed</small>
        </div>
        <div class="glass-card metric-card" role="button" tabindex="0" onclick="App.navigateTo('camping')">
          <div class="metric-icon">🌡️</div>
          <div class="metric-title">PAGASA & Heat</div>
          <small class="text-muted">Signal & Hazard Guide</small>
        </div>
        <div class="glass-card metric-card" role="button" tabindex="0" onclick="App.navigateTo('incidents')">
          <div class="metric-icon">📝</div>
          <div class="metric-title">Incident Log</div>
          <small class="text-muted">${(state.incidentReports || []).length} reports</small>
        </div>
      </div>
    `;
  },

  renderScoutHome(state, user, prep, kitStats, campout, activeHike, phToday, esc) {
    const events = window.MedicineVM ? window.MedicineVM.getTodayDoseEvents() : [];
    const nextDose = events.find(e => e.status === 'due_now' || e.status === 'upcoming');
    const consent = state.campConsent || {};
    const isExpired = consent.expiresAt ? (phToday > consent.expiresAt) : false;
    const consentOk = Boolean(consent.approved && !consent.revoked && !isExpired);
    const scoutPackReady = prep.kitReadiness >= 80 && prep.overallPrepPercent >= 50;
    const lc = window.TrailService ? window.TrailService.getScoutLifecycleStage(state, user) : { key: 'ready', icon: '⛺', label: 'Ready for Camp', pillClass: 'status-ok' };

    return `
      <div class="glass-card lifecycle-banner-card ${lc.key === 'overdue' ? 'trail-overdue-card' : ''}" onclick="App.navigateTo('trails')" role="button" tabindex="0">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div>
            <span class="status-pill ${esc(lc.pillClass)}">${lc.icon} ${esc(lc.label)}</span>
            ${lc.key === 'overdue' ? `
              <h3 style="margin:4px 0 2px 0; color:#FCA5A5;">🚨 Overdue Return: ${esc(lc.trailName)} (+${esc(lc.overdueLabel)})</h3>
              <small class="text-muted">Check in immediately or send pre-filled SOS SMS to Guardian & Captain.</small>
            ` : (lc.key === 'expedition' || lc.key === 'checkpoint') ? `
              <h3 style="margin:4px 0 2px 0;">${esc(lc.trailName)}</h3>
              <small class="text-muted">
                ${lc.latestCheckpoint ? `Checkpoint: <strong>${esc(lc.latestCheckpoint.status)}</strong> (${esc(lc.latestCheckpoint.time)}) • ` : ''}
                Return: <strong>${esc(lc.expectedReturnStr)}</strong> (${esc(lc.timeLeftLabel)} left)
              </small>
            ` : lc.key === 'returned' ? `
              <h3 style="margin:4px 0 2px 0;">🏁 Safely Returned: ${esc(lc.lastCompleted.trailName)}</h3>
              <small class="text-muted">
                ${lc.lastCompleted.distanceKm} km (${lc.lastCompleted.durationHours} hrs) • ${lc.rosterConfirmed ? `✅ Captain Confirmed (${esc(lc.rosterConfirmedBy)})` : '⏳ Pending Captain Roster Close-Out'}
              </small>
            ` : `
              <h3 style="margin:4px 0 2px 0;">Camp Readiness ${prep.overallPrepPercent}%</h3>
              <small class="text-muted">${scoutPackReady && consentOk ? 'All set — tap to start Trail Logbook when departing.' : 'Finish packing & obtain Parent Consent before departing.'}</small>
            `}
          </div>
          <span class="btn btn-sm btn-primary">${activeHike ? 'Check In →' : 'Open Trails →'}</span>
        </div>
      </div>

      <div class="dashboard-desktop-grid">
        <div class="glass-card">
          <h3>💊 Next Medicine Reminder</h3>
          ${nextDose ? `
            <p style="margin:0.35rem 0;"><strong>${esc(nextDose.medicineName)}</strong> (${esc(nextDose.dosage)})</p>
            <span class="status-pill ${nextDose.status === 'due_now' ? 'status-due' : 'status-upcoming'}">
              ${nextDose.status === 'due_now' ? '⏰ DUE NOW' : `🕒 Today at ${esc(nextDose.timeOnly)}`}
            </span>
          ` : `
            <p class="text-muted" style="margin:0.35rem 0;">${events.length > 0 ? 'All scheduled doses handled for today!' : 'No active prescriptions scheduled.'}</p>
          `}
          <div style="margin-top:0.65rem; display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-sm btn-outline" onclick="App.navigateTo('medicines')">Open Medicines</button>
            <button class="btn btn-sm btn-outline" onclick="App.navigateTo('explore')">🗺️ Explore Map & Trails</button>
          </div>
        </div>

        <div class="glass-card">
          <div class="card-header-flex">
            <h3>🛡️ 3-Way Camp Consent</h3>
            <button class="btn btn-sm btn-outline" onclick="ProfileVM.openConsentQrModal()">📱 Consent QR</button>
          </div>
          <div class="consent-3way-row" style="margin-top:0.5rem;">
            <span class="consent-pill ${scoutPackReady ? 'ok' : ''}">${scoutPackReady ? '✅' : '⏳'} Scout Ready</span>
            <span class="consent-pill ${consentOk ? 'ok' : ''}">${consentOk ? '✅' : isExpired ? '⚠️' : '⏳'} ${isExpired ? 'Expired' : 'Parent Signed'}</span>
            <span class="consent-pill ${consent.leaderCheckedIn ? 'ok' : ''}">${consent.leaderCheckedIn ? '✅' : '⏳'} Captain Check-In</span>
          </div>
          <small class="text-muted" style="display:block; margin-top:0.45rem;">
            ${consentOk ? `Signed by ${esc(consent.signedBy)} (Valid until ${esc(consent.expiresAt)})` : 'Ask your Parent/Guardian to sign Camp Consent before leaving.'}
          </small>
        </div>
      </div>
    `;
  },

  renderGuardianHome(state, user, adherence, kitStats, phToday, esc) {
    const linked = window.AuthService ? window.AuthService.getLinkedScoutsForGuardian(user) : [];
    const activeScout = linked.find(s => s.id === this.selectedGuardianScoutId) || linked[0] || null;
    const targetId = activeScout ? activeScout.id : '';
    const snap = activeScout && window.AuthService ? window.AuthService.getScoutVaultSnapshot(activeScout.id) : null;
    const targetState = snap || state;
    const scoutConsent = targetState.campConsent || {};
    const lc = window.TrailService ? window.TrailService.getScoutLifecycleStage(targetState, activeScout) : { key: 'ready', icon: '⛺', label: 'Ready for Camp', pillClass: 'status-ok' };
    const sTodos = targetState.todos || [];
    const sTodoPct = sTodos.length ? Math.round((sTodos.filter(t => t.completed).length / sTodos.length) * 100) : 100;
    const sLessons = (targetState.learningProgress?.completedLessons || []).length;
    const scoutAdherence = snap ? (() => {
      const logs = snap.doseLogs || [];
      const taken = logs.filter(l => l.status === 'taken').length;
      return { rate: logs.length ? Math.round((taken / logs.length) * 100) : 100, pendingAck: logs.filter(l => (l.status === 'missed' || l.status === 'skipped') && !l.parentAck).length };
    })() : { rate: adherence.adherenceRate, pendingAck: (state.doseLogs || []).filter(l => (l.status === 'missed' || l.status === 'skipped') && !l.parentAck).length };
    const pendingIncAck = ((snap?.incidentReports) || state.incidentReports || []).filter(r => !r.parentAck).length;
    const isExpired = scoutConsent.expiresAt ? (phToday > scoutConsent.expiresAt) : false;
    const consentOk = Boolean(scoutConsent.approved && !scoutConsent.revoked && !isExpired);

    return `
      <div class="glass-card" style="border-left:4px solid #10B981;">
        <div class="card-header-flex">
          <div>
            <h3>🛡️ Parent / Guardian Monitor</h3>
            <small class="text-muted">Live local-vault status across all 5 expedition stages</small>
          </div>
          ${user.guardianCode ? `<span class="badge-tag">Code: ${esc(user.guardianCode)}</span>` : ''}
        </div>

        ${linked.length > 0 ? `
          <div class="form-group" style="margin-top:0.5rem;">
            <label class="form-label" for="guardian-scout-select">Select Linked Scout (${linked.length})</label>
            <select id="guardian-scout-select" class="input-field" onchange="DashboardVM.selectGuardianScout(this.value)">
              ${linked.map(s => `<option value="${esc(s.id)}" ${activeScout && s.id === activeScout.id ? 'selected' : ''}>${esc(s.name)} • ${esc(s.troop)}</option>`).join('')}
            </select>
          </div>
        ` : `<p class="text-muted">Share your Guardian Code <code>${esc(user.guardianCode || 'BSP-1014')}</code> when a Scout registers on this device.</p>`}

        ${lc.key === 'overdue' ? `
          <div class="alert-box alert-emergency" role="alert" style="margin-top:0.4rem;">
            <span>🚨</span>
            <div>
              <strong>OVERDUE ALERT: ${esc(activeScout?.name || 'Scout')} passed ${esc(lc.expectedReturnStr)} (+${esc(lc.overdueLabel)})!</strong>
              <div><small>Last GPS: ${lc.lastPt ? `${lc.lastPt.lat}, ${lc.lastPt.lng}` : 'Pending'} • Call 911 / Captain if unreachable.</small></div>
            </div>
          </div>
        ` : ''}

        <div class="dashboard-desktop-grid" style="margin-top:0.55rem; margin-bottom:0;">
          <div class="glass-inset" style="padding:0.75rem; border-radius:12px;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
              <strong>📍 Expedition Stage & Location</strong>
              <span class="status-pill ${esc(lc.pillClass)}">${lc.icon} ${esc(lc.label)}</span>
            </div>
            ${(lc.key === 'expedition' || lc.key === 'checkpoint' || lc.key === 'overdue') ? `
              <p style="font-size:0.82rem; margin:4px 0;">
                <strong>Trail:</strong> ${esc(lc.trailName)} (Planned: ${esc(lc.plannedRoute)})<br>
                ${lc.latestCheckpoint ? `<strong>Last Checkpoint:</strong> ${esc(lc.latestCheckpoint.status)} (${esc(lc.latestCheckpoint.time)})<br>` : ''}
                <strong>Last GPS:</strong> ${lc.lastPt ? `${lc.lastPt.lat}, ${lc.lastPt.lng}` : 'Trailhead pending'}
                ${Number.isFinite(lc.batteryPct) ? ` • 🔋 ${lc.batteryPct}%` : ''}
              </p>
              <button class="btn btn-sm btn-outline" onclick="App.navigateTo('trails')">🗺️ View Route & Waypoints</button>
            ` : lc.key === 'returned' ? `
              <p style="font-size:0.82rem; margin:4px 0;">
                <strong>Returned From:</strong> ${esc(lc.lastCompleted.trailName)} (${esc(lc.lastCompleted.date)})<br>
                📏 ${lc.lastCompleted.distanceKm} km • ⏱️ ${lc.lastCompleted.durationHours} hrs<br>
                ${lc.rosterConfirmed ? `✅ Confirmed by ${esc(lc.rosterConfirmedBy)}` : '⏳ Waiting Captain Roster Confirmation'}
              </p>
            ` : `
              <p style="font-size:0.82rem; margin:4px 0;">
                <strong>Ready for Camp:</strong> Tasks ${sTodoPct}% • Lessons ${sLessons}/10<br>
                Status: Waiting trailhead check-in.
              </p>
            `}
          </div>

          <div class="glass-inset" style="padding:0.75rem; border-radius:12px;">
            <strong>🩺 Health, Consent & Reviews</strong>
            <p style="font-size:0.82rem; margin:4px 0;">
              Adherence: <strong>${scoutAdherence.rate}%</strong> • Pending Reviews: <strong>${scoutAdherence.pendingAck + pendingIncAck}</strong>
            </p>
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">
              ${consentOk ? `
                <button class="btn btn-sm btn-success" onclick="ProfileVM.openConsentQrModal('${esc(targetId)}')">✅ Consent Active • QR</button>
                <button class="btn btn-sm btn-outline-danger" onclick="DashboardVM.handleRevokeConsent('${esc(targetId)}')">Revoke</button>
              ` : `
                <button class="btn btn-sm btn-primary" onclick="DashboardVM.handleSignConsent('${esc(targetId)}')">✍️ Sign Camp Consent</button>
              `}
              <button class="btn btn-sm btn-outline" onclick="App.navigateTo('medicines')">💊 Medicines</button>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  renderLeaderHome(state, user, kitStats, phToday, esc) {
    const unlocked = !window.AuthService || window.AuthService.isPinUnlocked('leader') || (state.settings?.pinLockEnabled === false);
    if (!unlocked) {
      return `
        <div class="glass-card" style="border-left:4px solid var(--accent-gold);">
          <h3>🧭 Captain / Scout Leader Roster</h3>
          <p class="text-muted">Enter your Leader PIN to view Scout eligibility, authorized routes, checkpoint arrivals, overdue alerts, and safe-return confirmations.</p>
          <button class="btn btn-primary" onclick="AuthService.requirePin('leader', 'Open Captain & Leader Troop Roster', () => DashboardVM.render())">
            🔓 Unlock with Leader PIN
          </button>
        </div>
      `;
    }

    const scouts = (state.users || []).filter(u => u.role === 'scout');
    const pendingReports = (state.incidentReports || []).filter(r => !r.approved).length;
    const gearOut = (state.patrolGear || []).filter(g => g.assignedScout && !g.assignedScout.includes('Quartermaster Store')).length;
    const rosterEntries = scouts.map(s => {
      const snap = window.AuthService ? window.AuthService.getScoutVaultSnapshot(s.id) : null;
      const targetState = snap || state;
      const lc = window.TrailService ? window.TrailService.getScoutLifecycleStage(targetState, s) : { key: 'ready', icon: '⛺', label: 'Ready for Camp', pillClass: 'status-ok', eligible: false };
      return { s, snap: targetState, lc, c: targetState.campConsent || {} };
    });
    const overdueCount = rosterEntries.filter(r => r.lc.key === 'overdue').length;

    return `
      <div class="glass-card" style="border-left:4px solid var(--accent-gold);">
        <div class="card-header-flex">
          <div>
            <h3>🧭 Captain & Troop Safety Roster</h3>
            <small class="text-muted">Eligibility, authorized routes, checkpoint arrivals & return close-out</small>
          </div>
          <span class="badge-tag">Join Code: ${esc(user.troopCode || 'TROOP101-BOHOL')}</span>
        </div>

        ${overdueCount > 0 ? `
          <div class="alert-box alert-emergency" role="alert" style="margin-top:0.5rem;">
            <span>🚨</span>
            <div><strong>${overdueCount} SCOUT OVERDUE OR LOST!</strong> Inspect GPS & call 911 / MDRRMO immediately.</div>
          </div>
        ` : ''}

        <div class="roster-cards-mobile" style="margin-top:0.55rem;">
          ${rosterEntries.length === 0 ? '<p class="text-muted">No Scouts registered in this Troop on this device yet.</p>' : rosterEntries.map(({ s, lc, c }) => `
            <div class="history-card-row" style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
              <div style="flex:1; min-width:190px;">
                <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap; margin-bottom:2px;">
                  <strong>${esc(s.name)}</strong>
                  <span class="status-pill ${esc(lc.pillClass)}">${lc.icon} ${esc(lc.label)}</span>
                  <span class="status-pill ${lc.eligible ? 'status-ok' : 'status-low'}">${lc.eligible ? '✅ Eligible' : '⏳ Pending'}</span>
                </div>
                ${(lc.key === 'expedition' || lc.key === 'checkpoint' || lc.key === 'overdue') ? `
                  <small class="text-muted">Route: <strong>${esc(lc.plannedRoute)}</strong> • ${lc.latestCheckpoint ? `Arrival: ${esc(lc.latestCheckpoint.status)} (${esc(lc.latestCheckpoint.time)})` : `Due ${esc(lc.expectedReturnStr)}`}</small>
                ` : lc.key === 'returned' ? `
                  <small class="text-muted">Completed: ${esc(lc.lastCompleted.trailName)} (${lc.lastCompleted.distanceKm} km) • ${lc.rosterConfirmed ? `Roster Closed by ${esc(lc.rosterConfirmedBy)}` : 'Needs Captain Return Confirm'}</small>
                ` : `
                  <small>Allergies: <span class="text-warning">${esc(s.allergies || 'None')}</span> • SOS: ${esc(s.guardianPhone || s.phone || 'N/A')}</small>
                `}
              </div>
              <div style="display:flex; gap:5px; flex-wrap:wrap;">
                <button class="btn btn-sm ${c.leaderCheckedIn ? 'btn-success' : 'btn-outline'}" onclick="DashboardVM.handleLeaderCheckIn('${esc(s.id)}')">
                  ${c.leaderCheckedIn ? '✅ At Camp' : '📋 Check In'}
                </button>
                ${lc.key === 'returned' ? `
                  <button class="btn btn-sm ${lc.rosterConfirmed ? 'btn-success' : 'btn-primary'}" onclick="DashboardVM.handleLeaderConfirmReturn('${esc(s.id)}')">
                    ${lc.rosterConfirmed ? '🏁 Confirmed' : '🏁 Confirm Return'}
                  </button>
                ` : ''}
              </div>
            </div>
          `).join('')}
        </div>

        <div style="margin-top:0.7rem; display:flex; gap:6px; flex-wrap:wrap;">
          <button class="btn btn-sm btn-primary" onclick="App.navigateTo('incidents')">📝 Approvals (${pendingReports} pending)</button>
          <button class="btn btn-sm btn-outline" onclick="App.navigateTo('kit')">🎒 Loaned Gear (${gearOut} out)</button>
          <button class="btn btn-sm btn-outline" onclick="App.navigateTo('expedition')">🏥 Hospitals & Permits</button>
        </div>
      </div>
    `;
  },

  handleLeaderConfirmReturn(targetScoutId = null) {
    const confirmRet = () => {
      const user = window.scoutState.getState().currentUser;
      window.scoutState.markLeaderRosterReturn(user?.name || 'Scout Captain', targetScoutId || null);
      if (window.AuthService) window.AuthService.logAuditEvent('ROSTER_RETURN_CONFIRMED', `Captain confirmed safe return${targetScoutId ? ` (${targetScoutId})` : ''}`);
      if (window.App) window.App.showToast('🏁 Safe return confirmed on Captain Roster!', 'success');
    };
    if (window.AuthService && !window.AuthService.isPinUnlocked('leader')) {
      window.AuthService.requirePin('leader', 'Confirm Safe Return on Troop Roster', confirmRet);
      return;
    }
    confirmRet();
  },

  handleSignConsent(targetScoutId = null) {
    const sign = () => {
      const user = window.scoutState.getState().currentUser;
      const consent = window.scoutState.signCampConsent(user?.name || 'Parent / Guardian', targetScoutId || null);
      if (window.AuthService) window.AuthService.logAuditEvent('CONSENT_SIGNED', `Consent ${consent.consentCode}${targetScoutId ? ` (${targetScoutId})` : ''}`);
      if (window.App) window.App.showToast(`✅ Camp Consent signed! QR Code ${consent.consentCode} ready.`, 'success');
    };
    if (window.AuthService && !window.AuthService.isPinUnlocked('guardian')) {
      window.AuthService.requirePin('guardian', 'Sign Camp Consent', sign);
      return;
    }
    sign();
  },

  handleRevokeConsent(targetScoutId = null) {
    const revoke = () => {
      const user = window.scoutState.getState().currentUser;
      window.scoutState.revokeCampConsent(user?.name || 'Parent / Guardian', targetScoutId || null);
      if (window.AuthService) window.AuthService.logAuditEvent('CONSENT_REVOKED', `Camp consent revoked${targetScoutId ? ` (${targetScoutId})` : ''}`);
      if (window.App) window.App.showToast('Camp Consent revoked.', 'warning');
    };
    if (window.AuthService && !window.AuthService.isPinUnlocked('guardian')) {
      window.AuthService.requirePin('guardian', 'Revoke Camp Consent', revoke);
      return;
    }
    revoke();
  },

  handleLeaderCheckIn(targetScoutId = null) {
    const checkIn = () => {
      const user = window.scoutState.getState().currentUser;
      window.scoutState.markLeaderCampCheckIn(user?.name || 'Scout Leader', targetScoutId || null);
      if (window.AuthService) window.AuthService.logAuditEvent('TROOP_CHECKIN', `Leader checked in scout${targetScoutId ? ` (${targetScoutId})` : ''}`);
      if (window.App) window.App.showToast('✅ Scout checked into camp roster!', 'success');
    };
    if (window.AuthService && !window.AuthService.isPinUnlocked('leader')) {
      window.AuthService.requirePin('leader', 'Check Scout Into Camp', checkIn);
      return;
    }
    checkIn();
  },

  openEditCampoutModal() {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const camp = window.scoutState.getState().campoutInfo || {};
    const locs = window.PH_CAMPING_LOCATIONS || [];
    const hasCustomLoc = camp.location && !locs.some(l => l.name === camp.location);
    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="campout-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>⛺ Set Upcoming Campout</h3>
            <button class="modal-close" aria-label="Close" onclick="DashboardVM.closeModal()">✕</button>
          </div>
          <form onsubmit="DashboardVM.handleCampoutSave(event)">
            <div class="form-group">
              <label class="form-label" for="camp-title">Campout / Activity Title *</label>
              <input type="text" id="camp-title" class="input-field" required value="${esc(camp.title || '')}">
            </div>
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="camp-date">Camping Date *</label>
                <input type="date" id="camp-date" class="input-field" required value="${esc(camp.date || '')}">
              </div>
              <div class="form-group">
                <label class="form-label" for="camp-loc">Location</label>
                <select id="camp-loc" class="input-field">
                  ${hasCustomLoc ? `<option value="${esc(camp.location)}" selected>${esc(camp.location)}</option>` : ''}
                  ${locs.map(l => `<option value="${esc(l.name)}" ${camp.location === l.name ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="DashboardVM.closeModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  handleCampoutSave(event) {
    event.preventDefault();
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    window.scoutState.updateCampoutInfo({
      title: clean(document.getElementById('camp-title').value, 120),
      date: document.getElementById('camp-date').value,
      location: clean(document.getElementById('camp-loc').value, 120)
    });
    this.closeModal();
    if (window.App) window.App.showToast('Campout date & location saved!', 'success');
  },

  closeModal() {
    const m = document.getElementById('campout-modal');
    if (m) m.remove();
  }
};

window.DashboardVM = DashboardVM;
window.DashboardModule = DashboardVM;
