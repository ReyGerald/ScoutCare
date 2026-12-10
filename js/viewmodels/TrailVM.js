// ScoutCare PH v1.4.0 — Trail Logbook ViewModel (Where the Trail I Go)
const TrailVM = {
  startMode: 'existing', // 'existing' | 'custom'
  preselectedTrailId: '',

  init() {
    this.render();
    window.scoutState.subscribe(() => {
      if (window.App && window.App.currentView === 'trails') {
        this.render();
      }
    });
    const active = window.scoutState.getState().activeHike;
    if (active && active.gpsTrackingActive && window.TrailService) {
      window.TrailService.startGpsTracking();
    }
  },

  setStartMode(m) {
    this.startMode = m;
    this.render();
  },

  startWithDestination(destId) {
    this.startMode = 'existing';
    this.preselectedTrailId = destId;
    if (window.App) window.App.navigateTo('trails');
  },

  render() {
    const container = document.getElementById('trail-view');
    if (!container) return;

    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const state = window.scoutState.getState();
    const active = state.activeHike;
    const completed = state.completedTrails || [];
    const stats = window.TrailService ? window.TrailService.getSummaryStats() : { totalHikes: 0, totalKm: 0, totalHours: 0 };

    container.innerHTML = `
      <div class="screen-header">
        <div class="screen-title-group">
          <span class="badge-tag">🥾 Offline Trail Logbook</span>
          <h1 class="screen-title">Where the Trail I Go</h1>
          <p class="screen-subtitle">GPS breadcrumbs, offline waypoints, status check-ins & return safety timer.</p>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button class="btn btn-sm btn-outline" onclick="TrailVM.exportCsv()">📥 CSV</button>
          <button class="btn btn-sm btn-outline" onclick="window.print()">🖨️ Print</button>
        </div>
      </div>

      <!-- Summary Stats (Hikes, Kilometers, Hours) -->
      <div class="trail-stats-grid">
        <div class="glass-card trail-stat-box">
          <span class="trail-stat-val">${stats.totalHikes}</span>
          <span class="trail-stat-lbl">Total Hikes</span>
        </div>
        <div class="glass-card trail-stat-box">
          <span class="trail-stat-val">${stats.totalKm} km</span>
          <span class="trail-stat-lbl">Total Distance</span>
        </div>
        <div class="glass-card trail-stat-box">
          <span class="trail-stat-val">${stats.totalHours} hrs</span>
          <span class="trail-stat-lbl">Hiking Hours</span>
        </div>
      </div>

      ${active ? this.renderActiveHikePanel(active, esc) : this.renderStartHikeForm(esc)}

      <!-- Completed Trails Logbook -->
      <div class="glass-card">
        <div class="card-header-flex">
          <h3>🏁 Completed Trails (${completed.length})</h3>
        </div>
        ${completed.length === 0 ? `
          <div class="empty-state-box" style="padding:1.2rem;">
            <div class="empty-icon">⛰️</div>
            <h4>No Completed Hikes Yet</h4>
            <p class="text-muted">Start a hike above and tap "Safely Back" upon return to record your scouting trail history.</p>
          </div>
        ` : `
          <div class="trail-completed-list">
            ${completed.map(t => `
              <div class="trail-history-card">
                <div class="trail-history-top">
                  <div>
                    <h4>${esc(t.trailName)}</h4>
                    <small class="text-muted">📅 ${esc(t.date)} • 📍 ${esc([t.barangay, t.municipality, t.province].filter(v => v && v !== 'N/A').join(', '))}</small>
                  </div>
                  <span class="status-pill status-ok">${esc(t.difficulty || 'Moderate')}</span>
                </div>
                <div class="trail-history-metrics">
                  <span class="meta-tag">📏 ${t.distanceKm} km</span>
                  <span class="meta-tag">⏱️ ${t.durationHours} hrs</span>
                  <span class="meta-tag">📌 ${t.waypointCount || 0} waypoints</span>
                  ${t.companions ? `<span class="meta-tag">👥 ${esc(t.companions)}</span>` : ''}
                </div>
                ${t.notes ? `<p class="text-muted" style="font-size:0.8rem; margin-top:4px;">📝 ${esc(t.notes)}</p>` : ''}
              </div>
            `).join('')}
          </div>
        `}
      </div>
    `;
  },

  renderStartHikeForm(esc) {
    const destinations = window.VisayasDirectory ? window.VisayasDirectory.getAllDestinations() : [];
    const venues = window.VisayasDirectory ? window.VisayasDirectory.getAllCandidateVenues() : [];
    const allOptions = [...destinations, ...venues];

    return `
      <div class="glass-card trail-start-card">
        <div class="card-header-flex">
          <h3>🥾 Start New Hike</h3>
          <div class="pill-group" style="margin-bottom:0;">
            <button type="button" class="pill-btn ${this.startMode === 'existing' ? 'active' : ''}" onclick="TrailVM.setStartMode('existing')">Existing Trail</button>
            <button type="button" class="pill-btn ${this.startMode === 'custom' ? 'active' : ''}" onclick="TrailVM.setStartMode('custom')">Custom Trail</button>
          </div>
        </div>

        <form onsubmit="TrailVM.handleStartHike(event)" style="margin-top:0.7rem;">
          ${this.startMode === 'existing' ? `
            <div class="form-group">
              <label class="form-label" for="trail-existing-select">Select Directory Trail (78 Visayas Destinations & Camps) *</label>
              <select id="trail-existing-select" class="input-field" required>
                ${allOptions.map(d => `
                  <option value="${esc(d.id)}" ${d.id === this.preselectedTrailId ? 'selected' : ''}>
                    ${esc(d.province)} — ${esc(d.name)} (${esc(d.municipality)})
                  </option>
                `).join('')}
              </select>
            </div>
          ` : `
            <div class="form-group">
              <label class="form-label" for="trail-custom-name">Trail Name *</label>
              <input type="text" id="trail-custom-name" class="input-field" required placeholder="e.g. Mt. Banahaw / Jagna Ridge Trail">
            </div>
            <div class="form-row-3">
              <div class="form-group">
                <label class="form-label" for="trail-barangay">Barangay</label>
                <input type="text" id="trail-barangay" class="input-field" placeholder="e.g. Poblacion">
              </div>
              <div class="form-group">
                <label class="form-label" for="trail-municipality">Municipality *</label>
                <input type="text" id="trail-municipality" class="input-field" required placeholder="e.g. Jagna">
              </div>
              <div class="form-group">
                <label class="form-label" for="trail-province">Province *</label>
                <input type="text" id="trail-province" class="input-field" required value="Bohol">
              </div>
            </div>
          `}

          <div class="form-row-3">
            <div class="form-group">
              <label class="form-label" for="trail-hours">Planned Hours *</label>
              <input type="number" step="0.5" min="0.5" max="72" id="trail-hours" class="input-field" value="4" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="trail-return-time">Expected Return Time</label>
              <input type="time" id="trail-return-time" class="input-field" value="16:00">
            </div>
            <div class="form-group">
              <label class="form-label" for="trail-difficulty">Difficulty</label>
              <select id="trail-difficulty" class="input-field">
                <option value="Easy">Easy</option>
                <option value="Moderate" selected>Moderate</option>
                <option value="Challenging">Challenging</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="trail-companions">Hiking Companions / Patrol *</label>
            <input type="text" id="trail-companions" class="input-field" required value="Kalayaan Patrol (Scout Buddies)">
          </div>

          <button type="submit" class="btn btn-primary btn-lg w-100">🥾 Start Hike & Record GPS Trailhead</button>
        </form>
      </div>
    `;
  },

  renderActiveHikePanel(active, esc) {
    const timer = window.TrailService.getReturnTimerStatus(active);
    const completedStatuses = new Set((active.statusLogs || []).map(s => s.status));
    const flow = window.TrailService.STATUS_FLOW;
    const breadcrumbs = active.breadcrumbs || [];
    const waypoints = active.waypoints || [];
    const distKm = window.TrailService.computePathDistanceKm(breadcrumbs);

    return `
      <!-- Return Timer & Overdue Emergency Card -->
      ${timer ? `
        <div class="glass-card ${timer.isOverdue ? 'trail-overdue-card' : 'trail-timer-card'}" role="status">
          <div class="trail-timer-row">
            <div>
              <strong>${timer.isOverdue ? `🚨 OVERDUE RETURN (+${esc(timer.label)})` : `⏱️ Expected Return: ${esc(timer.expectedReturnStr)}`}</strong>
              <p class="text-muted" style="font-size:0.8rem; margin:2px 0 0 0;">
                ${timer.isOverdue
                  ? 'Hiker past scheduled return time! Check in safely or send pre-filled SOS SMS with GPS coordinates.'
                  : `${esc(timer.label)} remaining • ${esc(active.trailName)}`}
              </p>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button class="btn btn-sm btn-success" onclick="TrailVM.handleImSafe()">✅ I'm Safe (+1h)</button>
              ${timer.isOverdue ? `
                <a class="btn btn-sm btn-danger" href="${window.TrailService.buildSmsUri(active)}">📲 Send SOS SMS</a>
                <button class="btn btn-sm btn-outline-light" onclick="TrailVM.copySmsText()">📋 Copy SOS</button>
              ` : ''}
            </div>
          </div>
        </div>
      ` : ''}

      <!-- Active Trail Info & Offline Breadcrumb Map -->
      <div class="glass-card">
        <div class="card-header-flex">
          <div>
            <span class="badge-tag campout-spotlight-badge">LIVE OFFLINE LOG</span>
            <h2 style="margin:4px 0 2px 0;">${esc(active.trailName)}</h2>
            <p class="text-muted" style="font-size:0.8rem;">
              📍 ${esc([active.barangay, active.municipality, active.province].filter(v => v && v !== 'N/A').join(', '))}
              • 👥 ${esc(active.companions)}
              ${active.nearestHospital ? ` • 🏥 ${esc(active.nearestHospital)}` : ''}
            </p>
          </div>
          <div style="text-align:right;">
            <strong style="color:var(--accent-sun);">${distKm} km</strong>
            <small class="text-muted" style="display:block;">${breadcrumbs.length} GPS pts</small>
          </div>
        </div>

        <!-- Offline Vector Breadcrumb & Waypoint Map -->
        ${this.renderBreadcrumbSvg(active, esc)}

        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:0.65rem;">
          <button class="btn btn-sm btn-primary" onclick="TrailVM.recordGpsNow()">📍 Record GPS Point</button>
          <button class="btn btn-sm btn-outline" onclick="TrailVM.toggleTracking()">
            ${active.gpsTrackingActive ? '⏸️ Pause Auto-GPS (90s)' : '▶️ Resume Auto-GPS'}
          </button>
          <button class="btn btn-sm btn-outline-light" onclick="TrailVM.openWaypointModal()">📌 Add Waypoint (${waypoints.length})</button>
          <a class="btn btn-sm btn-outline-danger" href="${window.TrailService.buildSmsUri(active)}">📲 Quick SOS SMS</a>
        </div>
      </div>

      <!-- One-Tap Hiking Status Pipeline -->
      <div class="glass-card">
        <h3>🧭 Hiking Status Checkpoints</h3>
        <div class="form-group" style="margin-top:0.45rem; margin-bottom:0.6rem;">
          <input type="text" id="trail-status-note" class="input-field" placeholder="Optional trail note before tapping a checkpoint...">
        </div>
        <div class="trail-status-grid">
          ${flow.map(step => {
            const done = completedStatuses.has(step.key);
            const isFinish = step.key === 'Safely Back';
            return `
              <button type="button" class="trail-status-btn ${done ? 'done' : ''} ${isFinish ? 'finish-btn' : ''}"
                onclick="TrailVM.tapStatus('${esc(step.key)}')">
                <span>${step.icon}</span>
                <span>${esc(step.key)}</span>
              </button>
            `;
          }).join('')}
        </div>

        ${(active.statusLogs || []).length > 0 ? `
          <div class="trail-timeline-list" style="margin-top:0.75rem;">
            ${[...active.statusLogs].reverse().map(log => `
              <div class="trail-timeline-row">
                <strong>${esc(log.status)}</strong>
                <span>${esc(log.date)} ${esc(log.time)}</span>
                <small class="text-muted">📍 ${log.lat}, ${log.lng}${log.accuracy ? ` (±${log.accuracy}m)` : ''}${log.notes ? ` — ${esc(log.notes)}` : ''}</small>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <!-- Saved Waypoints List -->
      ${waypoints.length > 0 ? `
        <div class="glass-card">
          <h3>📌 Recorded Waypoints (${waypoints.length})</h3>
          <div class="trail-waypoints-grid">
            ${waypoints.map(wp => `
              <div class="trail-wp-chip">
                <span>${esc(wp.icon)}</span>
                <div>
                  <strong>${esc(wp.type)}</strong>
                  <small class="text-muted" style="display:block;">${wp.lat}, ${wp.lng} • ${esc(wp.timestamp)}${wp.notes ? ` • ${esc(wp.notes)}` : ''}</small>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
    `;
  },

  renderBreadcrumbSvg(active, esc) {
    const pts = active.breadcrumbs || [];
    const wps = active.waypoints || [];
    const allCoords = [
      ...pts.map(p => ({ lat: p.lat, lng: p.lng })),
      ...wps.map(w => ({ lat: w.lat, lng: w.lng }))
    ];
    if (allCoords.length === 0) allCoords.push(active.baseCoordinates || { lat: 9.65, lng: 123.85 });

    const lats = allCoords.map(c => c.lat);
    const lngs = allCoords.map(c => c.lng);
    const minLat = Math.min(...lats) - 0.0015;
    const maxLat = Math.max(...lats) + 0.0015;
    const minLng = Math.min(...lngs) - 0.0015;
    const maxLng = Math.max(...lngs) + 0.0015;

    const project = (lat, lng) => {
      const x = 35 + ((lng - minLng) / Math.max(0.0001, maxLng - minLng)) * 330;
      const y = 165 - ((lat - minLat) / Math.max(0.0001, maxLat - minLat)) * 130;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    };

    const polyPoints = pts.slice(-120).map(p => {
      const { x, y } = project(p.lat, p.lng);
      return `${x},${y}`;
    }).join(' ');

    return `
      <div class="trail-offline-canvas">
        <svg viewBox="0 0 400 200" class="trail-svg-map" aria-label="Offline GPS Breadcrumb Trail Map">
          <rect width="400" height="200" rx="12" fill="#072219"/>
          <g stroke="rgba(255,255,255,0.06)" stroke-width="1">
            <line x1="0" y1="50" x2="400" y2="50"/><line x1="0" y1="100" x2="400" y2="100"/><line x1="0" y1="150" x2="400" y2="150"/>
            <line x1="100" y1="0" x2="100" y2="200"/><line x1="200" y1="0" x2="200" y2="200"/><line x1="300" y1="0" x2="300" y2="200"/>
          </g>
          ${pts.length >= 2 ? `<polyline fill="none" stroke="#34D399" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}"/>` : ''}
          ${pts.slice(-120).map((p, idx, arr) => {
            const { x, y } = project(p.lat, p.lng);
            const isEnd = idx === arr.length - 1;
            return `<circle cx="${x}" cy="${y}" r="${isEnd ? 6 : 3}" fill="${isEnd ? '#FCD116' : '#10B981'}" stroke="#FFF" stroke-width="1.2"/>`;
          }).join('')}
          ${wps.map(w => {
            const { x, y } = project(w.lat, w.lng);
            return `<circle cx="${x}" cy="${y}" r="5.5" fill="${esc(w.color || '#F59E0B')}" stroke="#FFF" stroke-width="1.5"/>`;
          }).join('')}
        </svg>
      </div>
    `;
  },

  async handleStartHike(e) {
    e.preventDefault();
    try {
      await window.TrailService.startHike({
        sourceType: this.startMode,
        trailId: document.getElementById('trail-existing-select')?.value,
        trailName: document.getElementById('trail-custom-name')?.value,
        barangay: document.getElementById('trail-barangay')?.value,
        municipality: document.getElementById('trail-municipality')?.value,
        province: document.getElementById('trail-province')?.value,
        plannedHours: document.getElementById('trail-hours')?.value,
        expectedReturnTime: document.getElementById('trail-return-time')?.value,
        difficulty: document.getElementById('trail-difficulty')?.value,
        companions: document.getElementById('trail-companions')?.value
      });
      if (window.App) window.App.showToast('🥾 Hike started & GPS breadcrumb active!', 'success');
    } catch (err) {
      if (window.App) window.App.showToast(err.message || 'Unable to start hike.', 'warning');
    }
  },

  async tapStatus(statusKey) {
    const noteEl = document.getElementById('trail-status-note');
    const note = noteEl ? noteEl.value.trim() : '';
    if (statusKey === 'Safely Back') {
      const done = await window.TrailService.completeActiveHike(note);
      if (done && window.App) {
        if (window.AudioEngine) window.AudioEngine.playSuccessFanfare();
        window.App.showToast(`🏁 "${done.trailName}" archived (${done.distanceKm} km)!`, 'success');
      }
      return;
    }
    await window.TrailService.recordStatus(statusKey, note);
    if (noteEl) noteEl.value = '';
    if (window.App) window.App.showToast(`📍 Status recorded: ${statusKey}`, 'success');
  },

  async recordGpsNow() {
    const pt = await window.TrailService.recordManualBreadcrumb();
    if (pt && window.App) {
      window.App.showToast(`📍 Breadcrumb saved (${pt.lat}, ${pt.lng})`, 'info');
    }
  },

  toggleTracking() {
    const active = window.TrailService.toggleGpsTracking();
    if (window.App) window.App.showToast(active ? '▶️ GPS breadcrumb recording resumed.' : '⏸️ Auto-GPS paused to save battery.', 'info');
  },

  handleImSafe() {
    window.TrailService.extendReturnTimer(60);
    if (window.App) window.App.showToast('✅ Marked safe! Expected return extended +1 hour.', 'success');
  },

  copySmsText() {
    const text = window.TrailService.buildOverdueSmsText();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        if (window.App) window.App.showToast('📋 Trail SOS SMS copied!', 'success');
      });
    } else if (window.App) {
      window.App.showToast('Use Send SOS SMS to open messaging app.', 'info');
    }
  },

  openWaypointModal() {
    const types = window.TrailService.WAYPOINT_TYPES;
    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="wp-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>📌 Save Trail Waypoint</h3>
            <button class="modal-close" aria-label="Close" onclick="document.getElementById('wp-modal')?.remove()">✕</button>
          </div>
          <form onsubmit="TrailVM.handleSaveWaypoint(event)">
            <div class="form-group">
              <label class="form-label" for="wp-type">Waypoint Category *</label>
              <select id="wp-type" class="input-field" required>
                ${types.map(t => `<option value="${t.type}">${t.icon} ${t.type}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label" for="wp-notes">Notes (Water clean? Last 4G spot? Caution?)</label>
              <input type="text" id="wp-notes" class="input-field" placeholder="e.g. Fast current after rain, 2 bars Globe">
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="document.getElementById('wp-modal')?.remove()">Cancel</button>
              <button type="submit" class="btn btn-primary">📍 Save Waypoint</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  async handleSaveWaypoint(e) {
    e.preventDefault();
    const type = document.getElementById('wp-type')?.value;
    const notes = document.getElementById('wp-notes')?.value || '';
    const wp = await window.TrailService.addWaypoint(type, notes);
    document.getElementById('wp-modal')?.remove();
    if (wp && window.App) window.App.showToast(`📌 Saved waypoint: ${wp.type}`, 'success');
  },

  exportCsv() {
    window.TrailService.exportCompletedCsv();
    if (window.App) window.App.showToast('📥 Trail Logbook exported to CSV!', 'success');
  }
};

window.TrailVM = TrailVM;
