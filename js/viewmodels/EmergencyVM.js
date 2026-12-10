// ScoutCare PH — Emergency Assistance (SOS) ViewModel (Philippines Only)
const EmergencyVM = {
  isStrobeActive: false,
  strobeInterval: null,
  currentCoords: null,
  locationError: null,

  init() {
    this.render();
    window.scoutState.subscribe(() => {
      if (window.App && window.App.currentView === 'emergency') {
        this.render();
      }
    });
  },

  fetchLocation() {
    if (!navigator.geolocation) {
      this.locationError = 'Geolocation is not supported by your device.';
      this.render();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.currentCoords = {
          lat: pos.coords.latitude.toFixed(6),
          lng: pos.coords.longitude.toFixed(6),
          accuracy: Math.round(pos.coords.accuracy),
          altitude: pos.coords.altitude ? Math.round(pos.coords.altitude) + 'm' : 'N/A'
        };
        this.locationError = null;
        this.render();
      },
      (err) => {
        this.locationError = `Location unavailable: ${err.message}. Enable device GPS.`;
        this.render();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  },

  render() {
    const container = document.getElementById('emergency-view');
    if (!container) return;

    const state = window.scoutState.getState();
    const user = state.currentUser;
    const leader = (state.users || []).find(u => u.role === 'leader') || {
      name: 'Rochel Agad',
      phone: '09281234567',
      troop: 'Troop 101-BSP, Jagna Bohol Council'
    };

    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const tel = window.Sanitizer ? window.Sanitizer.safeTel : (s => String(s || ''));
    const gInfo = window.TrailService && typeof window.TrailService.resolveGuardianContact === 'function'
      ? window.TrailService.resolveGuardianContact()
      : { phone: user.guardianPhone || '', name: user.guardianName || 'Guardian' };
    const gPhone = gInfo.phone || user.guardianPhone || '09655433';
    const gName = gInfo.name || user.guardianName || 'Mary Grace Timaan';

    container.innerHTML = `
      <div class="emergency-screen-banner">
        ${window.AuthService && !window.AuthService.isAuthenticated() ? `
          <div style="text-align:left; margin-bottom:0.4rem;">
            <button class="btn btn-sm btn-outline-light" onclick="App.navigateTo('auth')">← Back to Sign In</button>
          </div>
        ` : ''}
        <div class="emergency-pulsing-icon">🚨</div>
        <h1 class="emergency-screen-title">${window.I18n ? window.I18n.t('emergency_title') : 'EMERGENCY ASSISTANCE (SOS)'}</h1>
        <p class="emergency-screen-sub">🇵🇭 Philippine Emergency Hotlines & Offline DRABC Protocol. Stay calm.</p>
      </div>

      <!-- Philippine Quick Emergency Dials -->
      <div class="sos-quick-calls-grid">
        <a href="tel:911" class="sos-call-card sos-911">
          <div class="call-icon">📞</div>
          <div class="call-details">
            <span class="call-number">CALL 911</span>
            <span class="call-label">National Emergency Hotline</span>
          </div>
        </a>

        <a href="tel:143" class="sos-call-card sos-poison">
          <div class="call-icon">➕</div>
          <div class="call-details">
            <span class="call-number">Red Cross 143</span>
            <span class="call-label">Philippine Red Cross (24/7)</span>
          </div>
        </a>

        <a href="tel:1555" class="sos-call-card sos-doh">
          <div class="call-icon">🏥</div>
          <div class="call-details">
            <span class="call-number">DOH 1555</span>
            <span class="call-label">Dept. of Health / Poison Info</span>
          </div>
        </a>

        <a href="tel:8911" class="sos-call-card sos-ndrrmc">
          <div class="call-icon">⛈️</div>
          <div class="call-details">
            <span class="call-number">NDRRMC 8911</span>
            <span class="call-label">Disaster & Rescue Response</span>
          </div>
        </a>

        <a href="tel:${tel(gPhone)}" class="sos-call-card sos-guardian">
          <div class="call-icon">🛡️</div>
          <div class="call-details">
            <span class="call-number">${esc(gName)}</span>
            <span class="call-label">${esc(gPhone)}</span>
          </div>
        </a>

        <a href="tel:${tel(leader.phone)}" class="sos-call-card sos-leader">
          <div class="call-icon">🧭</div>
          <div class="call-details">
            <span class="call-number">${esc(leader.name)} (SM)</span>
            <span class="call-label">${esc(leader.troop)}</span>
          </div>
        </a>
      </div>

      <!-- OVERDOSE CAUTION #5: Overdose Signs & Action Emergency Card -->
      <div class="sos-solid-card sos-overdose-card">
        <h3>💊 SUSPECTED MEDICINE OVERDOSE / SOBRANG DOSIS</h3>
        <p><strong>Signs to Watch For:</strong> Extreme drowsiness or confusion, repeated vomiting, slow/difficult breathing, irregular heartbeat, or unresponsiveness.</p>
        <p style="margin-top:6px;"><strong>Immediate Action:</strong></p>
        <ul style="padding-left:1.2rem; margin-top:4px; font-size:0.88rem;">
          <li>Call <strong>911</strong> or <strong>DOH 1555</strong> / <strong>Red Cross 143</strong> immediately.</li>
          <li><strong>DO NOT</strong> give any more medicine or food.</li>
          <li><strong>DO NOT</strong> force vomiting unless instructed by medical personnel.</li>
          <li>Keep the medicine bottle/blister pack ready to show paramedics.</li>
        </ul>
      </div>

      <!-- GPS Distress Coordinates & Tools -->
      <div class="sos-solid-card">
        <h3>📍 GPS Distress Coordinates & Field Signals</h3>
        <p style="opacity:0.85; font-size:0.85rem;">Share exact location with 911, Red Cross 143, or Scoutmaster.</p>

        <div class="coords-display-box" style="margin-top:10px;">
          ${this.currentCoords ? `
            <div class="coords-values">
              <div><strong>Latitude:</strong> ${this.currentCoords.lat}° N</div>
              <div><strong>Longitude:</strong> ${this.currentCoords.lng}° E</div>
              <div><strong>Accuracy:</strong> ±${this.currentCoords.accuracy}m | <strong>Alt:</strong> ${this.currentCoords.altitude}</div>
            </div>
            <div class="coords-actions" style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap;">
              <button class="btn btn-outline-light" onclick="EmergencyVM.copyCoordinates()">📋 Copy GPS</button>
              <button class="btn btn-warning" onclick="EmergencyVM.shareLocationSms()">📱 SMS Location</button>
            </div>
          ` : `
            <div>
              <p style="margin-bottom:8px;">${this.locationError || 'GPS coordinates not yet acquired.'}</p>
              <button class="btn btn-warning" onclick="EmergencyVM.fetchLocation()">📡 Acquire GPS Coordinates</button>
            </div>
          `}
        </div>

        <div class="distress-tools-row" style="margin-top:12px; display:flex; flex-direction:column; gap:8px;">
          <button class="btn btn-danger" onclick="EmergencyVM.openSosConfirmModal()">
            🆘 Trigger Confirmed SOS / Lost Scout Mode
          </button>
          <button class="btn btn-primary" onclick="ProfileVM.openIceCard()">
            🪪 Open Printable Scout Medical + ICE QR Card
          </button>
          <button class="btn btn-outline-light" onclick="ProfileVM.openConsentQrModal()">
            🛡️ Show Camp Consent QR Card
          </button>
          <button class="btn btn-warning" onclick="EmergencyVM.triggerWhistleDistress()">
            🔊 Sound 3 Whistle Blasts (Scout Distress Signal)
          </button>
          <button class="btn btn-outline-light" onclick="EmergencyVM.toggleStrobe()">
            🔦 ${this.isStrobeActive ? 'Stop Emergency Strobe' : 'Activate Visual SOS Strobe'}
          </button>
        </div>
      </div>

      <!-- DRABC Primary Survey Offline Guide -->
      <div class="sos-solid-card">
        <span class="badge-tag" style="background:#FFF; color:#991B1B;">First 60 Seconds</span>
        <h2 style="margin-top:4px;">DRABC Primary Assessment</h2>
        <div class="drabc-steps" style="margin-top:8px;">
          <div class="drabc-item">
            <div class="drabc-letter">D</div>
            <div class="drabc-info" style="color:#FFF;">
              <h4 style="color:#FCD116;">DANGER (Kaligtasan sa Lugar)</h4>
              <p style="color:rgba(255,255,255,0.9);">Check for landslides, flash floods, fallen power lines, snakes, or traffic before approaching.</p>
            </div>
          </div>
          <div class="drabc-item">
            <div class="drabc-letter">R</div>
            <div class="drabc-info">
              <h4 style="color:#FCD116;">RESPONSE (Malay)</h4>
              <p style="color:rgba(255,255,255,0.9);">Tap shoulders gently and ask loudly: <em>"Ayos ka lang ba? / Are you OK?"</em></p>
            </div>
          </div>
          <div class="drabc-item">
            <div class="drabc-letter">A</div>
            <div class="drabc-info">
              <h4 style="color:#FCD116;">AIRWAY (Daanan ng Hangin)</h4>
              <p style="color:rgba(255,255,255,0.9);">Gently perform Head-Tilt Chin-Lift if unresponsive. Check mouth for visible blockage.</p>
            </div>
          </div>
          <div class="drabc-item">
            <div class="drabc-letter">B</div>
            <div class="drabc-info">
              <h4 style="color:#FCD116;">BREATHING (Paghinga)</h4>
              <p style="color:rgba(255,255,255,0.9);">Check chest rise for 5–10 seconds. If not breathing normally, call 911 and begin trained CPR.</p>
            </div>
          </div>
          <div class="drabc-item">
            <div class="drabc-letter">C</div>
            <div class="drabc-info">
              <h4 style="color:#FCD116;">CIRCULATION (Pagdurugo)</h4>
              <p style="color:rgba(255,255,255,0.9);">Control heavy bleeding immediately with firm direct pressure using sterile gauze.</p>
            </div>
          </div>
        </div>
      </div>

      <!-- Other PH Hotlines -->
      <div class="sos-solid-card">
        <h3>🇵🇭 Additional Philippine Hotlines</h3>
        <ul style="padding-left:1.2rem; font-size:0.88rem; margin-top:6px;">
          <li><strong>PNP (Police):</strong> 117 or 911</li>
          <li><strong>BFP (Fire):</strong> 160 or 911</li>
          <li><strong>PGH Manila Emergency:</strong> (02) 8527-0000</li>
        </ul>
      </div>

      ${this.renderLostScoutStatusBox()}
    `;
  },

  renderLostScoutStatusBox() {
    const state = window.scoutState.getState();
    const lost = state.lostScoutMode;
    const events = state.emergencyEvents || [];
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    if ((!lost || !lost.active) && events.length === 0) return '';
    return `
      <div class="sos-solid-card" style="border:2px solid ${lost?.active ? '#FCA5A5' : 'rgba(255,255,255,0.2)'};">
        <h3>🆘 Lost Scout & Local Emergency Log</h3>
        ${lost && lost.active ? `
          <p style="margin:4px 0;"><strong>ACTIVE since ${esc(lost.activatedAt)}</strong> • GPS: ${lost.lat ?? '?'}, ${lost.lng ?? '?'} ${lost.accuracy ? `(±${lost.accuracy}m)` : ''} ${Number.isFinite(lost.batteryPct) ? `• Battery: ${lost.batteryPct}%` : ''}</p>
          <p class="text-muted"><small>Saved locally offline. On a single offline device, SMS notification requires clicking Send SOS SMS above — online automatic sync arrives in v1.7.</small></p>
          <button class="btn btn-sm btn-success" style="margin-top:6px;" onclick="EmergencyVM.resolveLostScout()">🧭 Resolve Incident (Leader PIN)</button>
        ` : `<p class="text-muted"><small>Last resolved by ${esc(lost?.resolvedBy || 'Leader')} at ${esc(lost?.resolvedAt || '')}.</small></p>`}
      </div>
    `;
  },

  openSosConfirmModal() {
    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="sos-confirm-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>🚨 Confirm SOS / Lost Scout Mode</h3>
            <button class="modal-close" aria-label="Close" onclick="document.getElementById('sos-confirm-modal')?.remove()">✕</button>
          </div>
          <p style="font-size:0.85rem; margin-bottom:0.55rem;">Captures latest GPS, timestamp & battery locally, flags Lost Scout Mode, and prepares emergency SOS SMS.</p>
          <div class="form-group">
            <label class="form-label" for="sos-note">Optional Situation Note</label>
            <input type="text" id="sos-note" class="input-field" placeholder="e.g. Lost trail marker near ridge, minor sprain">
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" onclick="document.getElementById('sos-confirm-modal')?.remove()">Cancel (Accidental Tap)</button>
            <button type="button" class="btn btn-danger" onclick="EmergencyVM.activateLostScout()">🆘 Activate Emergency Log</button>
          </div>
        </div>
      </div>
    `;
  },

  async activateLostScout() {
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const note = clean(document.getElementById('sos-note')?.value || '', 180);
    document.getElementById('sos-confirm-modal')?.remove();

    const coords = window.TrailService
      ? await window.TrailService.captureCoordinates(this.currentCoords || undefined)
      : { lat: this.currentCoords?.lat || null, lng: this.currentCoords?.lng || null, accuracy: this.currentCoords?.accuracy || null };
    const bat = window.TrailService ? await window.TrailService.getBatteryStatus() : { pct: null };

    window.scoutState.activateLostScoutMode({
      lat: coords.lat,
      lng: coords.lng,
      accuracy: coords.accuracy,
      batteryPct: bat.pct,
      notes: note || 'Lost Scout Mode activated.'
    });
    if (coords.lat) {
      this.currentCoords = { lat: coords.lat, lng: coords.lng, accuracy: coords.accuracy || 0, altitude: 'N/A' };
    }
    if (window.AuthService) window.AuthService.logAuditEvent('LOST_SCOUT_ACTIVATED', `GPS ${coords.lat},${coords.lng}`);
    if (window.App) window.App.showToast('🚨 Lost Scout event saved locally! Use Call 911 or SMS Location.', 'danger', 5000);
    this.render();
  },

  resolveLostScout() {
    const run = () => {
      const user = window.scoutState.getState().currentUser;
      window.scoutState.resolveLostScoutMode(user?.name || 'Scout Leader');
      if (window.AuthService) window.AuthService.logAuditEvent('LOST_SCOUT_RESOLVED', 'Leader resolved Lost Scout emergency');
      if (window.App) window.App.showToast('✅ Lost Scout Mode resolved by Leader.', 'success');
      this.render();
    };
    if (window.AuthService && !window.AuthService.isPinUnlocked('leader')) {
      window.AuthService.requirePin('leader', 'Resolve Lost Scout Incident', run);
      return;
    }
    run();
  },

  triggerWhistleDistress() {
    if (window.AudioEngine) window.AudioEngine.playScoutDistressWhistle();
    if (window.App) window.App.showToast('Sounding 3-blast international Scout distress whistle!', 'warning');
  },

  toggleStrobe() {
    this.isStrobeActive = !this.isStrobeActive;
    const strobeOverlay = document.getElementById('strobe-screen-overlay');
    if (this.isStrobeActive) {
      strobeOverlay.style.display = 'block';
      let flash = false;
      this.strobeInterval = setInterval(() => {
        strobeOverlay.style.background = flash ? '#FFFFFF' : '#DC2626';
        flash = !flash;
      }, 250);
    } else {
      clearInterval(this.strobeInterval);
      if (strobeOverlay) strobeOverlay.style.display = 'none';
    }
    this.render();
  },

  copyCoordinates() {
    if (!this.currentCoords) return;
    const text = `SCOUT PH DISTRESS: Lat ${this.currentCoords.lat}, Lng ${this.currentCoords.lng} (±${this.currentCoords.accuracy}m)`;
    navigator.clipboard.writeText(text).then(() => {
      if (window.App) window.App.showToast('Copied GPS coordinates!', 'success');
    });
  },

  shareLocationSms() {
    if (!this.currentCoords) return;
    const user = window.scoutState?.getState()?.currentUser || {};
    const gInfo = window.TrailService && typeof window.TrailService.resolveGuardianContact === 'function'
      ? window.TrailService.resolveGuardianContact()
      : { phone: '' };
    const safeTel = window.Sanitizer ? window.Sanitizer.safeTel : (s => String(s || '').replace(/[^0-9+]/g, ''));
    const phone = gInfo.phone || safeTel(user.guardianPhone || '');
    const body = encodeURIComponent(`SCOUTCARE PH SOS: ${user.name || 'Scout'} needs assistance. GPS: Lat ${this.currentCoords.lat}, Lng ${this.currentCoords.lng} (±${this.currentCoords.accuracy}m).`);
    window.location.href = phone ? `sms:${phone}?body=${body}` : `sms:?body=${body}`;
  }
};

window.EmergencyVM = EmergencyVM;
window.EmergencyModule = EmergencyVM;
