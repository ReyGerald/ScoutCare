// ScoutCare PH v1.5.0 — Trail Logbook ViewModel (Explore -> Trail Logbook)
const TrailVM = {
  startMode: 'existing', // 'existing' | 'custom'
  preselectedTrailId: '',
  weatherAdvisory: null,
  importedGpx: null,
  _countdownTimer: null,
  _visibilityBound: false,

  init() {
    this.render();
    window.scoutState.subscribe(() => {
      if (window.App && ['trails', 'trail', 'hike'].includes(window.App.currentView)) {
        this.render();
      }
    });
    const active = window.scoutState.getState().activeHike;
    if (active && active.gpsTrackingActive && window.TrailService) {
      window.TrailService.startGpsTracking();
    }
    this.startCountdownTicker();
  },

  startCountdownTicker() {
    if (this._countdownTimer || typeof setInterval === 'undefined') return;
    this._countdownTimer = setInterval(() => {
      this.checkLiveReturnTimer(true);
    }, 30000);

    if (!this._visibilityBound && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      this._visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          this.checkLiveReturnTimer(true);
        }
      });
    }
  },

  checkLiveReturnTimer(shouldAlert = false) {
    const active = window.scoutState?.getState()?.activeHike;
    if (!active || !window.TrailService) return;
    const timer = window.TrailService.getReturnTimerStatus(active);
    if (!timer) return;

    // Non-duplicate overdue alert
    if (timer.isOverdue && !active.overdueAlerted && shouldAlert) {
      window.TrailService.markOverdueAlerted();
      try {
        if (window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins?.Haptics) {
          window.Capacitor.Plugins.Haptics.vibrate({ duration: 500 }).catch(() => {});
        } else if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate([300, 150, 300]);
        }
      } catch (_) {}
      if (window.AudioEngine) window.AudioEngine.playChime();
      if (window.App) window.App.showToast(`🚨 Overdue Return: "${active.trailName}" passed ${timer.expectedReturnStr}!`, 'danger', 5000);
    }

    if (window.App && ['trails', 'trail', 'hike'].includes(window.App.currentView)) {
      this.render();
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

  async checkWeatherForSelection() {
    let lat = 9.65, lng = 123.85;
    if (this.startMode === 'existing' && window.VisayasDirectory) {
      const selId = document.getElementById('trail-existing-select')?.value || this.preselectedTrailId;
      const dest = (typeof window.VisayasDirectory.getAnyTrailTargetById === 'function'
        ? window.VisayasDirectory.getAnyTrailTargetById(selId)
        : window.VisayasDirectory.getDestinationById(selId)) || window.VisayasDirectory.getAllDestinations()[0];
      if (dest && dest.coordinates) {
        lat = dest.coordinates.lat;
        lng = dest.coordinates.lng;
      }
    }
    this.weatherAdvisory = { loading: true };
    this.render();
    this.weatherAdvisory = await window.TrailService.fetchTrailWeather(lat, lng);
    this.render();
  },

  handleImportGpxFile(event) {
    const file = event.target?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const parsed = window.TrailService.importGpxText(e.target?.result || '');
      if (parsed.points.length === 0) {
        if (window.App) window.App.showToast('No valid GPX track points found in file.', 'warning');
        return;
      }
      this.importedGpx = parsed;
      const active = window.scoutState.getState().activeHike;
      if (active) {
        active.referenceTrack = parsed.points;
        window.scoutState.updateTrailData(active, undefined);
      }
      if (window.App) window.App.showToast(`📥 Imported GPX "${parsed.name}" (${parsed.points.length} points).`, 'success');
      this.render();
    };
    reader.readAsText(file);
  },

  render() {
    const container = document.getElementById('trail-view');
    if (!container) return;

    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const state = window.scoutState.getState();
    const active = state.activeHike;
    const completed = state.completedTrails || [];
    const stats = window.TrailService ? window.TrailService.getSummaryStats() : { totalHikes: 0, totalKm: 0, totalHours: 0 };

    const guardian = window.TrailService && typeof window.TrailService.resolveGuardianContact === 'function'
      ? window.TrailService.resolveGuardianContact()
      : { name: 'Guardian', phone: '' };

    container.innerHTML = `
      <!-- Explore Hub Top Switcher: Visayas Map vs Trail Logbook -->
      <div class="explore-mode-bar mb-2">
        <button class="pill-btn" onclick="App.navigateTo('expedition')">🗺️ Camps & Map</button>
        <button class="pill-btn active" onclick="App.navigateTo('trails')">🥾 Trail Logbook</button>
        <button class="btn btn-sm btn-danger" style="margin-left:auto;" onclick="App.navigateTo('emergency')">🚨 SOS</button>
      </div>

      <div class="screen-header mb-2">
        <div class="screen-title-group">
          <span class="badge-tag">🥾 Offline Trail Logbook</span>
          <h1 class="screen-title">Trail Logbook & Safety</h1>
          <p class="screen-subtitle">Plan hike routes, check in at checkpoints, and text ${esc(guardian.name)}${guardian.phone ? ` (${esc(guardian.phone)})` : ''}.</p>
        </div>
      </div>

      <!-- Compact 3-Stat Pill Bar -->
      <div class="trail-stats-grid" style="margin-bottom:0.65rem;">
        <div class="glass-card trail-stat-box">
          <span class="trail-stat-val">${stats.totalHikes}</span>
          <span class="trail-stat-lbl">Hikes</span>
        </div>
        <div class="glass-card trail-stat-box">
          <span class="trail-stat-val">${stats.totalKm} km</span>
          <span class="trail-stat-lbl">Distance</span>
        </div>
        <div class="glass-card trail-stat-box">
          <span class="trail-stat-val">${stats.totalHours} hrs</span>
          <span class="trail-stat-lbl">Hours</span>
        </div>
      </div>

      ${active ? this.renderActiveHikePanel(active, esc) : this.renderStartHikeForm(esc)}

      <!-- Completed Trails Logbook -->
      <div class="glass-card">
        <div class="card-header-flex" style="margin-bottom:0.55rem;">
          <h3>🏁 Completed Trails (${completed.length})</h3>
          <div style="display:flex; gap:5px; flex-wrap:wrap;">
            <button class="btn btn-sm btn-outline" onclick="TrailVM.exportCsv()">📥 CSV</button>
            <button class="btn btn-sm btn-outline" onclick="TrailVM.exportGpx()">🧭 GPX</button>
            <label class="btn btn-sm btn-outline file-input-label" style="cursor:pointer;">
              📤 Import
              <input type="file" accept=".gpx,application/gpx+xml" style="display:none;" onchange="TrailVM.handleImportGpxFile(event)">
            </label>
          </div>
        </div>
        ${completed.length === 0 ? `
          <div class="empty-state-box" style="padding:1rem;">
            <div class="empty-icon">⛰️</div>
            <h4>No Completed Hikes Yet</h4>
            <p class="text-muted">Start a hike above and tap "Safely Back" upon return to record your logbook and text your Guardian.</p>
          </div>
        ` : `
          <div class="trail-completed-list">
            ${completed.map(t => {
              const smsUri = window.TrailService ? window.TrailService.buildSmsUri(null, window.TrailService.buildSafeReturnSmsText(t)) : '#';
              const gLabel = guardian.phone ? `${guardian.phone}` : 'Add Guardian #';
              return `
              <div class="trail-history-card">
                <div class="trail-history-top">
                  <div>
                    <h4 style="margin:0;">${esc(t.trailName)}</h4>
                    <small class="text-muted">📅 ${esc(t.date)} • 📍 ${esc([t.barangay, t.municipality, t.province].filter(v => v && v !== 'N/A').join(', '))}</small>
                  </div>
                  <span class="status-pill status-ok">${esc(t.difficulty || 'Moderate')}</span>
                </div>
                <div class="trail-history-metrics">
                  <span class="meta-tag">📏 ${t.distanceKm} km</span>
                  <span class="meta-tag">⏱️ ${t.durationHours} hrs</span>
                  ${t.elevationGainM ? `<span class="meta-tag">⛰️ +${t.elevationGainM}m</span>` : ''}
                  <span class="meta-tag">📌 ${t.waypointCount || 0} pts</span>
                  ${t.rosterConfirmedReturn ? `<span class="status-pill status-ok">🧭 Confirmed (${esc(t.rosterConfirmedBy || 'Captain')})</span>` : ''}
                </div>
                <div style="margin-top:0.5rem; display:flex; gap:6px; flex-wrap:wrap;">
                  ${guardian.phone ? `
                    <a class="btn btn-sm btn-primary" href="${smsUri}" onclick="TrailVM.openSmsHelperModal('return', '${esc(t.id)}')">
                      📲 Send Safe Return SMS (${esc(gLabel)})
                    </a>
                  ` : `
                    <button class="btn btn-sm btn-primary" onclick="TrailVM.openSmsHelperModal('return', '${esc(t.id)}')">
                      📲 Send Safe Return SMS (${esc(gLabel)})
                    </button>
                  `}
                  <button class="btn btn-sm btn-outline" onclick="TrailVM.exportSingleGpx('${esc(t.id)}')">🧭 GPX</button>
                </div>
                ${t.notes ? `<p class="text-muted" style="font-size:0.78rem; margin-top:4px;">📝 ${esc(t.notes)}</p>` : ''}
              </div>
            `;
            }).join('')}
          </div>
        `}
      </div>
    `;
  },

  renderStartHikeForm(esc) {
    const destinations = window.VisayasDirectory ? window.VisayasDirectory.getAllDestinations() : [];
    const venues = window.VisayasDirectory ? window.VisayasDirectory.getAllCandidateVenues() : [];
    const byProv = {};
    destinations.forEach(d => {
      byProv[d.province] = byProv[d.province] || [];
      byProv[d.province].push(d);
    });
    const w = this.weatherAdvisory;

    return `
      <div class="glass-card trail-start-card">
        <div class="card-header-flex">
          <h3>🥾 Step 1: Plan & Start Hike</h3>
          <div class="pill-group" style="margin-bottom:0;">
            <button type="button" class="pill-btn ${this.startMode === 'existing' ? 'active' : ''}" onclick="TrailVM.setStartMode('existing')">Directory (78)</button>
            <button type="button" class="pill-btn ${this.startMode === 'custom' ? 'active' : ''}" onclick="TrailVM.setStartMode('custom')">Custom Trail</button>
          </div>
        </div>

        <form onsubmit="TrailVM.handleStartHike(event)" style="margin-top:0.6rem;">
          ${this.startMode === 'existing' ? `
            <div class="form-group">
              <label class="form-label" for="trail-existing-select">Destination / Trail (Grouped by Province) *</label>
              <select id="trail-existing-select" class="input-field" required>
                ${Object.entries(byProv).map(([prov, list]) => `
                  <optgroup label="📍 ${esc(prov)} (${list.length})">
                    ${list.map(d => `<option value="${esc(d.id)}" ${d.id === this.preselectedTrailId ? 'selected' : ''}>${esc(d.name)} (${esc(d.municipality)})</option>`).join('')}
                  </optgroup>
                `).join('')}
                <optgroup label="🏕️ Candidate Jamboree Venues (${venues.length})">
                  ${venues.map(v => `<option value="${esc(v.id)}" ${v.id === this.preselectedTrailId ? 'selected' : ''}>${esc(v.province)} — ${esc(v.name)} (${esc(v.municipality)})</option>`).join('')}
                </optgroup>
              </select>
            </div>
          ` : `
            <div class="form-group">
              <label class="form-label" for="trail-custom-name">Trail Name *</label>
              <input type="text" id="trail-custom-name" class="input-field" required placeholder="e.g. Jagna Ridge Trail">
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

          <!-- Weather Check & Approved GPX Indicator -->
          <div style="margin-bottom:0.65rem; display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn btn-sm btn-outline" onclick="TrailVM.checkWeatherForSelection()">
              ⛅ Check Trail Weather
            </button>
            ${this.importedGpx ? `<span class="status-pill status-ok">📥 GPX Attached: ${esc(this.importedGpx.name)} (${this.importedGpx.points.length} pts)</span>` : ''}
          </div>

          ${w ? (w.loading ? `<p class="text-muted" style="font-size:0.8rem;">Checking Open-Meteo weather forecast...</p>` : w.online ? `
            <div class="alert-box ${w.severe ? 'alert-warning' : 'alert-info'}" style="margin-bottom:0.75rem;">
              <span>⛅</span>
              <div>
                <strong>${esc(w.label)} • ${w.tempC}°C • Wind ${w.windKmh} km/h</strong> (Rain prob: ${w.maxRainProb}%)
                ${w.warning ? `<div><small>${esc(w.warning)}</small></div>` : ''}
                <small class="text-muted">Live check at ${esc(w.checkedAt)} PH</small>
              </div>
            </div>
          ` : `
            <div class="alert-box alert-warning" style="margin-bottom:0.75rem;">
              <span>📡</span>
              <div><small>${esc(w.message)}</small></div>
            </div>
          `) : ''}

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
    const elevGain = window.TrailService.computeElevationGain(breadcrumbs);
    const lastPt = breadcrumbs[breadcrumbs.length - 1] || active.baseCoordinates;
    const isLowBattery = Number.isFinite(active.lastBatteryPct) && active.lastBatteryPct <= 20;

    return `
      <!-- Return Timer & Overdue Emergency Card -->
      ${timer ? `
        <div class="glass-card ${timer.isOverdue ? 'trail-overdue-card' : 'trail-timer-card'}" role="status">
          <div class="trail-timer-row">
            <div>
              <strong>${timer.isOverdue ? `🚨 OVERDUE RETURN (+${esc(timer.label)})` : `⏱️ Expected Return: ${esc(timer.expectedReturnStr)} (${esc(timer.label)} left)`}</strong>
              <p class="text-muted" style="font-size:0.8rem; margin:2px 0 0 0;">
                ${timer.isOverdue
                  ? 'Hiker past scheduled return time! Check in safely or send pre-filled SOS SMS.'
                  : `${esc(active.trailName)} • Planned Destination vs Actual GPS Active`}
              </p>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button class="btn btn-sm btn-success" onclick="TrailVM.handleImSafe()">✅ I'm Safe (+1h)</button>
              <button class="btn btn-sm btn-primary" onclick="TrailVM.openFinishHikeModal()">🏁 Finish Trail</button>
              ${timer.isOverdue ? `
                <a class="btn btn-sm btn-danger" href="${window.TrailService.buildSmsUri(active)}" onclick="TrailVM.handleSmsOpened()">📲 SOS SMS</a>
                <button class="btn btn-sm btn-outline-light" onclick="TrailVM.copySmsText()">📋 Copy</button>
              ` : ''}
            </div>
          </div>
        </div>
      ` : ''}

      ${isLowBattery ? `
        <div class="alert-box alert-warning mb-2" role="alert">
          <span>🪫</span>
          <div><strong>Low Battery (${active.lastBatteryPct}%)!</strong> Pause Auto-GPS if needed and message your Guardian your last GPS coordinates.</div>
        </div>
      ` : ''}

      <!-- Active Trail Info & Offline Breadcrumb Map -->
      <div class="glass-card">
        <div class="card-header-flex">
          <div>
            <span class="badge-tag campout-spotlight-badge">ON TRAIL • EXPEDITION MODE</span>
            <h2 style="margin:4px 0 2px 0;">${esc(active.trailName)}</h2>
            <p class="text-muted" style="font-size:0.8rem;">
              📍 Actual GPS: ${lastPt?.lat ?? '?'}, ${lastPt?.lng ?? '?'}${lastPt?.accuracy ? ` (±${lastPt.accuracy}m)` : ''}
              ${Number.isFinite(active.lastBatteryPct) ? ` • 🔋 ${active.lastBatteryPct}%` : ''}
              ${active.nearestHospital ? ` • 🏥 ${esc(active.nearestHospital)}` : ''}
            </p>
          </div>
          <div style="text-align:right;">
            <strong style="color:var(--accent-sun);">${distKm} km</strong>
            <small class="text-muted" style="display:block;">${breadcrumbs.length} pts${elevGain ? ` • +${elevGain}m` : ''}</small>
          </div>
        </div>

        <!-- Offline Vector Breadcrumb, Planned Destination & Labeled Waypoint Map -->
        ${this.renderBreadcrumbSvg(active, esc)}

        <div class="trail-sms-bar" style="margin-top:0.65rem; display:flex; gap:6px; flex-wrap:wrap; align-items:center;">
          <button class="btn btn-sm btn-primary" onclick="TrailVM.recordGpsNow()">📍 Save GPS</button>
          <button class="btn btn-sm btn-outline" onclick="TrailVM.toggleTracking()">
            ${active.gpsTrackingActive ? '⏸️ Pause GPS' : '▶️ Resume GPS'}
          </button>
          <button class="btn btn-sm btn-outline-light" onclick="TrailVM.openWaypointModal()">📌 Waypoint (${waypoints.length})</button>
          <button class="btn btn-sm btn-outline" onclick="TrailVM.openSmsHelperModal('checkpoint')">📲 Message Guardian</button>
          <button class="btn btn-sm btn-outline-danger" onclick="TrailVM.confirmDiscardHike()">🗑️ Discard</button>
        </div>
        <div style="margin-top:0.45rem; font-size:0.75rem; display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <span class="text-muted">SMS Notification Status: <strong>${esc(active.smsStatus || 'Pending')}</strong></span>
          <button class="btn btn-sm btn-outline" style="padding:1px 7px; font-size:0.7rem; min-height:26px;" onclick="window.TrailService.setHikeSmsStatus('Sent')">Mark Sent</button>
          <button class="btn btn-sm btn-outline" style="padding:1px 7px; font-size:0.7rem; min-height:26px;" onclick="window.TrailService.setHikeSmsStatus('Failed')">Mark Failed</button>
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
            ${waypoints.map((wp, idx) => `
              <div class="trail-wp-chip">
                <span><strong>W${idx + 1}</strong> ${esc(wp.icon)}</span>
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
    const planned = active.plannedDestination;
    const refPts = active.referenceTrack || [];
    const allCoords = [
      ...pts.map(p => ({ lat: p.lat, lng: p.lng })),
      ...wps.map(w => ({ lat: w.lat, lng: w.lng })),
      ...refPts.map(r => ({ lat: r.lat, lng: r.lng }))
    ];
    if (planned && Number.isFinite(planned.lat) && Number.isFinite(planned.lng)) {
      allCoords.push({ lat: planned.lat, lng: planned.lng });
    }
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

    const refPoly = refPts.slice(-150).map(p => {
      const { x, y } = project(p.lat, p.lng);
      return `${x},${y}`;
    }).join(' ');

    const polyPoints = pts.slice(-120).map(p => {
      const { x, y } = project(p.lat, p.lng);
      return `${x},${y}`;
    }).join(' ');

    const startProj = pts[0] ? project(pts[0].lat, pts[0].lng) : null;
    const nowProj = pts.length > 0 ? project(pts[pts.length - 1].lat, pts[pts.length - 1].lng) : null;
    const planProj = planned && Number.isFinite(planned.lat) ? project(planned.lat, planned.lng) : null;

    return `
      <div class="trail-offline-canvas">
        <svg viewBox="0 0 400 200" class="trail-svg-map" aria-label="Offline GPS Breadcrumb & Waypoint Trail Map">
          <rect width="400" height="200" rx="12" fill="#072219"/>
          <g stroke="rgba(255,255,255,0.06)" stroke-width="1">
            <line x1="0" y1="50" x2="400" y2="50"/><line x1="0" y1="100" x2="400" y2="100"/><line x1="0" y1="150" x2="400" y2="150"/>
            <line x1="100" y1="0" x2="100" y2="200"/><line x1="200" y1="0" x2="200" y2="200"/><line x1="300" y1="0" x2="300" y2="200"/>
          </g>
          ${refPts.length >= 2 ? `<polyline fill="none" stroke="rgba(148, 163, 184, 0.55)" stroke-dasharray="4 4" stroke-width="2" points="${refPoly}"/>` : ''}
          ${pts.length >= 2 ? `<polyline fill="none" stroke="#34D399" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${polyPoints}"/>` : ''}
          ${planProj ? `
            <rect x="${planProj.x - 5}" y="${planProj.y - 5}" width="10" height="10" rx="2" fill="#F59E0B" stroke="#FFF" stroke-width="1.4"/>
            <text x="${planProj.x}" y="${planProj.y - 9}" fill="#FDE047" font-size="9" font-weight="bold" text-anchor="middle">Planned</text>
          ` : ''}
          ${startProj ? `
            <circle cx="${startProj.x}" cy="${startProj.y}" r="4.5" fill="#10B981" stroke="#FFF" stroke-width="1.3"/>
            <text x="${startProj.x}" y="${startProj.y + 13}" fill="#6EE7B7" font-size="9" font-weight="bold" text-anchor="middle">Start</text>
          ` : ''}
          ${nowProj ? `
            <circle cx="${nowProj.x}" cy="${nowProj.y}" r="6" fill="#38BDF8" stroke="#FFF" stroke-width="1.6"/>
            <text x="${nowProj.x}" y="${nowProj.y - 9}" fill="#E0F2FE" font-size="9" font-weight="bold" text-anchor="middle">You</text>
          ` : ''}
          ${wps.map((w, idx) => {
            const { x, y } = project(w.lat, w.lng);
            return `
              <circle cx="${x}" cy="${y}" r="5.5" fill="${esc(w.color || '#F59E0B')}" stroke="#FFF" stroke-width="1.5"/>
              <text x="${x + 7}" y="${y + 3}" fill="#FFF" font-size="8.5" font-weight="bold">W${idx + 1}</text>
            `;
          }).join('')}
        </svg>
        <div class="trail-svg-legend">
          <span>🟢 Start</span>
          <span>🔵 Actual GPS (You)</span>
          <span>🟨 Planned Dest</span>
          <span>⚠️ Waypoints (W1+)</span>
        </div>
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
        companions: document.getElementById('trail-companions')?.value,
        referenceTrack: this.importedGpx ? this.importedGpx.points : []
      });
      this.importedGpx = null;
      if (window.App) window.App.showToast('🥾 Hike started & GPS breadcrumb active!', 'success');
    } catch (err) {
      if (window.App) window.App.showToast(err.message || 'Unable to start hike.', 'warning');
    }
  },

  async tapStatus(statusKey) {
    const noteEl = document.getElementById('trail-status-note');
    const note = noteEl ? noteEl.value.trim() : '';
    if (statusKey === 'Safely Back') {
      this.openFinishHikeModal(note);
      return;
    }
    await window.TrailService.recordStatus(statusKey, note);
    if (noteEl) noteEl.value = '';
    if (window.App) window.App.showToast(`📍 Status recorded: ${statusKey}`, 'success');
  },

  openFinishHikeModal(prefillNote = '') {
    const active = window.scoutState.getState().activeHike;
    if (!active) return;
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const gpsKm = window.TrailService.computePathDistanceKm(active.breadcrumbs);
    const elevGain = window.TrailService.computeElevationGain(active.breadcrumbs);
    const elapsedHrs = Math.max(0.1, Number(((Date.now() - (active.startedAtMs || Date.now())) / 3600000).toFixed(2)));

    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="finish-hike-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>🏁 Confirm Safely Back</h3>
            <button class="modal-close" aria-label="Close" onclick="document.getElementById('finish-hike-modal')?.remove()">✕</button>
          </div>
          <p class="text-muted" style="font-size:0.8rem; margin-bottom:0.5rem;">
            GPS Recorded: <strong>${gpsKm} km</strong> • Duration: <strong>${elapsedHrs} hrs</strong>${elevGain ? ` • Gain: <strong>+${elevGain}m</strong>` : ''}
          </p>
          <form onsubmit="TrailVM.handleFinishConfirm(event)">
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="finish-dist-km">Actual Distance (km) *</label>
                <input type="number" step="0.1" min="0" id="finish-dist-km" class="input-field" required value="${gpsKm}">
              </div>
              <div class="form-group">
                <label class="form-label" for="finish-notes">Final Trail Notes</label>
                <input type="text" id="finish-notes" class="input-field" value="${esc(prefillNote)}" placeholder="e.g. Everyone safely at base">
              </div>
            </div>
            <div class="modal-footer" style="justify-content:space-between;">
              <button type="button" class="btn btn-sm btn-outline-danger" onclick="TrailVM.confirmDiscardHike()">🗑️ Discard Hike</button>
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn btn-outline" onclick="document.getElementById('finish-hike-modal')?.remove()">Cancel</button>
                <button type="submit" class="btn btn-primary">🏁 Save Completed Trail</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  async handleFinishConfirm(e) {
    e.preventDefault();
    const km = document.getElementById('finish-dist-km')?.value;
    const notes = document.getElementById('finish-notes')?.value || '';
    const done = await window.TrailService.completeActiveHike(notes, km);
    document.getElementById('finish-hike-modal')?.remove();
    if (done && window.App) {
      if (window.AudioEngine) window.AudioEngine.playSuccessFanfare();
      window.App.showToast(`🏁 "${done.trailName}" saved (${done.distanceKm} km)!`, 'success');
    }
  },

  confirmDiscardHike() {
    if (confirm('Discard this active hike without adding it to Completed Trails?')) {
      window.TrailService.discardActiveHike();
      document.getElementById('finish-hike-modal')?.remove();
      if (window.App) window.App.showToast('Active hike discarded.', 'info');
    }
  },

  handleSmsOpened() {
    window.TrailService.setHikeSmsStatus('Pending');
    if (window.App) window.App.showToast('Opened SMS draft. Confirm "Mark Sent" after sending.', 'info');
  },

  async recordGpsNow() {
    const pt = await window.TrailService.recordManualBreadcrumb();
    if (pt && window.App) {
      window.App.showToast(`📍 Breadcrumb saved (${pt.lat}, ${pt.lng})`, 'info');
    }
  },

  toggleTracking() {
    const active = window.TrailService.toggleGpsTracking();
    if (window.App) window.App.showToast(active ? '▶️ GPS tracking resumed.' : '⏸️ Auto-GPS paused to save battery.', 'info');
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
              <label class="form-label" for="wp-notes">Notes (Water clean? Signal? Hazard?)</label>
              <input type="text" id="wp-notes" class="input-field" placeholder="e.g. Fast current after rain">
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
  },

  exportGpx() {
    if (window.TrailService.exportGpx()) {
      if (window.App) window.App.showToast('🧭 Trail exported as GPX track!', 'success');
    } else if (window.App) {
      window.App.showToast('Start or complete a hike first to export GPX.', 'warning');
    }
  },

  exportSingleGpx(trailId) {
    const t = (window.scoutState.getState().completedTrails || []).find(x => x.id === trailId);
    if (t && window.TrailService.exportGpx(t)) {
      if (window.App) window.App.showToast(`🧭 Exported ${t.trailName} to GPX!`, 'success');
    }
  },

  openSmsHelperModal(kind = 'return', trailId = '') {
    const state = window.scoutState.getState();
    const gInfo = window.TrailService.resolveGuardianContact();
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const safeTel = window.Sanitizer ? window.Sanitizer.safeTel : (s => String(s || '').replace(/[^0-9+]/g, ''));
    const active = state.activeHike;
    const trail = trailId ? (state.completedTrails || []).find(t => t.id === trailId) : (state.completedTrails || [])[0];

    let msgText = '';
    if (kind === 'return' && trail) {
      msgText = window.TrailService.buildSafeReturnSmsText(trail);
    } else if (kind === 'start' && active) {
      msgText = window.TrailService.buildHikeStartSmsText(active);
    } else if (kind === 'overdue' && active) {
      msgText = window.TrailService.buildOverdueSmsText(active);
    } else if (active) {
      msgText = window.TrailService.buildCheckpointSmsText(active);
    } else if (trail) {
      msgText = window.TrailService.buildSafeReturnSmsText(trail);
    } else {
      msgText = `SCOUTCARE PH: ${state.currentUser?.name || 'Scout'} check-in update.`;
    }

    const cleanPhone = safeTel(gInfo.phone || gInfo.rawPhone || '');
    const href = cleanPhone ? `sms:${cleanPhone}?body=${encodeURIComponent(msgText)}` : `sms:?body=${encodeURIComponent(msgText)}`;

    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="trail-sms-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>📲 Text Guardian (${esc(gInfo.name)})</h3>
            <button class="modal-close" aria-label="Close" onclick="document.getElementById('trail-sms-modal')?.remove()">✕</button>
          </div>
          <div class="form-group">
            <label class="form-label" for="sms-guard-phone">Guardian Phone Number (PH 09XX) *</label>
            <div style="display:flex; gap:6px;">
              <input type="tel" id="sms-guard-phone" class="input-field" value="${esc(gInfo.rawPhone || gInfo.phone || '')}" placeholder="e.g. 0995XXXXXXX">
              <button type="button" class="btn btn-sm btn-outline" onclick="TrailVM.saveGuardianPhoneForSms()">Save #</button>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label" for="sms-draft-body">Message Preview</label>
            <textarea id="sms-draft-body" class="input-field" rows="3">${esc(msgText)}</textarea>
          </div>
          <div class="modal-footer" style="justify-content:space-between; flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-outline" onclick="TrailVM.copySmsModalText()">📋 Copy Text</button>
            <a id="sms-launch-anchor" class="btn btn-sm btn-primary" href="${href}" onclick="TrailVM.launchSmsFromModal(event)">📲 Open Messages App</a>
          </div>
        </div>
      </div>
    `;
  },

  saveGuardianPhoneForSms() {
    const raw = document.getElementById('sms-guard-phone')?.value || '';
    const clean = window.Sanitizer ? window.Sanitizer.cleanText(raw, 30) : raw.trim();
    const safeTel = window.Sanitizer ? window.Sanitizer.safeTel : (s => String(s || '').replace(/[^0-9+]/g, ''));
    const tel = safeTel(clean);
    if (!tel) {
      if (window.App) window.App.showToast('Enter a valid Guardian mobile number (e.g. 0995...).', 'warning');
      return null;
    }
    window.scoutState.updateProfile({ guardianPhone: clean, emergencyContactPhone: clean });
    const body = document.getElementById('sms-draft-body')?.value || '';
    const anchor = document.getElementById('sms-launch-anchor');
    if (anchor) anchor.href = `sms:${tel}?body=${encodeURIComponent(body)}`;
    if (window.App) window.App.showToast(`Saved Guardian SMS # (${clean})!`, 'success');
    return tel;
  },

  launchSmsFromModal(event) {
    const phoneInput = document.getElementById('sms-guard-phone')?.value || '';
    const body = document.getElementById('sms-draft-body')?.value || '';
    const safeTel = window.Sanitizer ? window.Sanitizer.safeTel : (s => String(s || '').replace(/[^0-9+]/g, ''));
    const tel = safeTel(phoneInput);
    if (!tel) {
      event.preventDefault();
      if (window.App) window.App.showToast('Enter your Guardian phone number first.', 'warning');
      return;
    }
    if (phoneInput !== (window.scoutState.getState().currentUser?.guardianPhone || '')) {
      window.scoutState.updateProfile({ guardianPhone: phoneInput.trim(), emergencyContactPhone: phoneInput.trim() });
    }
    const targetUri = `sms:${tel}?body=${encodeURIComponent(body)}`;
    const anchor = document.getElementById('sms-launch-anchor');
    if (anchor) anchor.href = targetUri;
    if (window.scoutState.getState().activeHike) {
      window.TrailService.setHikeSmsStatus('Pending');
    }
    if (window.App) window.App.showToast(`Opening Messages to ${tel}...`, 'info');
  },

  copySmsModalText() {
    const body = document.getElementById('sms-draft-body')?.value || '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(body).then(() => {
        if (window.App) window.App.showToast('📋 Message copied! Paste into SMS / Messenger.', 'success');
      });
    }
  }
};

window.TrailVM = TrailVM;
