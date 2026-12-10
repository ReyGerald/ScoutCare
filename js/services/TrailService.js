// ScoutCare PH v1.4.0 — Offline-First Trail Logbook, GPS Breadcrumb & Return Safety Service
// Separated cleanly from UI ViewModels so v1.7.0 cloud trail sync can attach easily.
const TrailService = {
  STATUS_FLOW: [
    { key: 'Started Trailhead', icon: '🥾' },
    { key: 'Reached Camp', icon: '⛺' },
    { key: 'Water Refill', icon: '💧' },
    { key: 'Summit', icon: '⛰️' },
    { key: 'Turnaround', icon: '🔄' },
    { key: 'Safely Back', icon: '🏁' }
  ],

  WAYPOINT_TYPES: [
    { type: 'River Crossing', icon: '🌊', color: '#38BDF8' },
    { type: 'Water Source', icon: '💧', color: '#06B6D4' },
    { type: 'Rest Area', icon: '🪵', color: '#A3E635' },
    { type: 'Dangerous Cliff', icon: '⚠️', color: '#EF4444' },
    { type: 'Last Mobile Signal', icon: '📶', color: '#F59E0B' },
    { type: 'Emergency Shelter', icon: '⛺', color: '#10B981' }
  ],

  _gpsTimer: null,

  getManilaNow() {
    const now = new Date();
    const ph = new Date(now.getTime() + (8 * 60 * 60 * 1000));
    const date = ph.toISOString().slice(0, 10);
    const time = ph.toISOString().slice(11, 16);
    return { nowMs: now.getTime(), date, time, timestamp: `${date} ${time}` };
  },

  haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = d => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  },

  computePathDistanceKm(points) {
    if (!Array.isArray(points) || points.length < 2) return 0;
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      const p1 = points[i - 1];
      const p2 = points[i];
      if (Number.isFinite(p1.lat) && Number.isFinite(p1.lng) && Number.isFinite(p2.lat) && Number.isFinite(p2.lng)) {
        total += this.haversineKm(p1.lat, p1.lng, p2.lat, p2.lng);
      }
    }
    return Number(total.toFixed(2));
  },

  captureCoordinates(fallback = null) {
    const active = window.scoutState?.getState()?.activeHike;
    const fb = fallback || (active?.breadcrumbs?.slice(-1)[0]) || active?.baseCoordinates || { lat: 9.6500, lng: 123.8500 };

    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve({ lat: Number(fb.lat), lng: Number(fb.lng), accuracy: null, source: 'offline-estimate' });
        return;
      }
      let settled = false;
      const done = (coords) => {
        if (settled) return;
        settled = true;
        resolve(coords);
      };
      const guard = setTimeout(() => {
        done({ lat: Number(fb.lat), lng: Number(fb.lng), accuracy: null, source: 'offline-estimate' });
      }, 4500);

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          clearTimeout(guard);
          done({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
            accuracy: Math.round(pos.coords.accuracy || 0),
            altitude: pos.coords.altitude !== null && pos.coords.altitude !== undefined ? Math.round(pos.coords.altitude) : null,
            source: 'gps'
          });
        },
        () => {
          clearTimeout(guard);
          done({ lat: Number(fb.lat), lng: Number(fb.lng), accuracy: null, altitude: null, source: 'offline-estimate' });
        },
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 15000 }
      );
    });
  },

  async getBatteryStatus() {
    if (typeof navigator !== 'undefined' && typeof navigator.getBattery === 'function') {
      try {
        const b = await navigator.getBattery();
        return {
          supported: true,
          pct: Math.round((b.level || 0) * 100),
          charging: Boolean(b.charging)
        };
      } catch (_) {}
    }
    return { supported: false, pct: null, charging: false };
  },

  computeElevationGain(points) {
    if (!Array.isArray(points) || points.length < 2) return 0;
    let gain = 0;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1]?.altitude;
      const cur = points[i]?.altitude;
      if (Number.isFinite(prev) && Number.isFinite(cur) && cur > prev) {
        gain += (cur - prev);
      }
    }
    return Math.round(gain);
  },

  async fetchTrailWeather(lat, lng) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { online: false, message: 'Offline — Live weather unavailable without internet. Rely on PAGASA camp advisory.' };
    }
    if (typeof fetch !== 'function') {
      return { online: false, message: 'Offline — Weather check unavailable.' };
    }
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4500) : null;
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&current=temperature_2m,precipitation,weather_code,wind_speed_10m&hourly=precipitation_probability&forecast_days=1&timezone=Asia%2FManila`;
      const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('Weather service unavailable');
      const data = await res.json();
      const cur = data.current || {};
      const tempC = Math.round(Number(cur.temperature_2m || 28));
      const windKmh = Math.round(Number(cur.wind_speed_10m || 0));
      const rainMm = Number(cur.precipitation || 0);
      const code = Number(cur.weather_code || 0);
      const maxRainProb = Array.isArray(data.hourly?.precipitation_probability)
        ? Math.max(...data.hourly.precipitation_probability.slice(0, 12))
        : 0;
      const severe = code >= 80 || windKmh >= 35 || rainMm >= 5 || maxRainProb >= 70;
      const label = code >= 95 ? '⛈️ Thunderstorm Risk' : code >= 61 ? '🌧️ Rain Showers' : code >= 45 ? '🌫️ Fog / Mist' : code >= 2 ? '⛅ Partly Cloudy' : '☀️ Clear / Fair';
      return {
        online: true,
        tempC,
        windKmh,
        rainMm,
        maxRainProb,
        label,
        severe,
        checkedAt: this.getManilaNow().timestamp,
        warning: severe ? '⚠️ Severe rain/wind risk detected. Review PAGASA advisories before departure!' : ''
      };
    } catch (_) {
      if (timer) clearTimeout(timer);
      return { online: false, message: 'Offline / Poor signal — Could not fetch live forecast.' };
    }
  },

  async startHike(config) {
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const { nowMs, date, time } = this.getManilaNow();

    let plannedDestCoords = { lat: 9.6500, lng: 123.8500 };
    let trailName = clean(config.trailName || '', 120);
    let barangay = clean(config.barangay || '', 80);
    let municipality = clean(config.municipality || '', 80);
    let province = clean(config.province || '', 60);
    let nearestHospital = '';
    let mdrrmoContact = '';

    if (config.sourceType === 'existing' && config.trailId && window.VisayasDirectory) {
      const dest = typeof window.VisayasDirectory.getAnyTrailTargetById === 'function'
        ? window.VisayasDirectory.getAnyTrailTargetById(config.trailId)
        : window.VisayasDirectory.getDestinationById(config.trailId);
      if (dest) {
        trailName = dest.name;
        municipality = dest.municipality;
        province = dest.province;
        barangay = barangay || 'Main Trailhead';
        if (dest.coordinates) plannedDestCoords = { ...dest.coordinates };
        nearestHospital = dest.medical?.distanceKm
          ? `${dest.medical.nearestHospital} (${dest.medical.distanceKm} km)`
          : (dest.medical?.nearestHospital || dest.nearestHospital || '');
        mdrrmoContact = dest.medical?.mdrrmoContact || '';
      }
    }

    if (!trailName) throw new Error('Trail Name is required.');

    const plannedHours = Math.max(0.5, Number(config.plannedHours) || 4);
    const difficulty = ['Easy', 'Moderate', 'Challenging'].includes(config.difficulty) ? config.difficulty : 'Moderate';
    const companions = clean(config.companions || 'Patrol Buddy', 140);

    // Compute Expected Return timestamp
    let expectedReturnAt = nowMs + plannedHours * 3600 * 1000;
    let expectedReturnStr = clean(config.expectedReturnTime || '', 16);
    if (/^\d{2}:\d{2}$/.test(expectedReturnStr)) {
      const [rh, rm] = expectedReturnStr.split(':').map(Number);
      const [ch, cm] = time.split(':').map(Number);
      let diffMins = (rh * 60 + rm) - (ch * 60 + cm);
      if (diffMins <= 0) diffMins += 24 * 60;
      expectedReturnAt = nowMs + diffMins * 60 * 1000;
    } else {
      const expPh = new Date(expectedReturnAt + 8 * 60 * 60 * 1000);
      expectedReturnStr = expPh.toISOString().slice(11, 16);
    }

    const startCoords = await this.captureCoordinates(plannedDestCoords);
    const bat = await this.getBatteryStatus();
    const activeHike = {
      id: 'hike-' + nowMs,
      trailId: config.trailId || null,
      trailName,
      barangay: barangay || 'N/A',
      municipality: municipality || 'N/A',
      province: province || 'Philippines',
      plannedHours,
      difficulty,
      companions,
      nearestHospital,
      mdrrmoContact,
      plannedDestination: {
        name: trailName,
        lat: Number(plannedDestCoords.lat),
        lng: Number(plannedDestCoords.lng)
      },
      baseCoordinates: { lat: startCoords.lat, lng: startCoords.lng },
      lastBatteryPct: bat.pct,
      startedAtMs: nowMs,
      startDate: date,
      startTime: time,
      expectedReturnAt,
      expectedReturnStr,
      overdueAlerted: false,
      smsStatus: 'Pending',
      gpsTrackingActive: true,
      referenceTrack: Array.isArray(config.referenceTrack) ? config.referenceTrack : [],
      statusLogs: [
        {
          status: 'Started Trailhead',
          date,
          time,
          lat: startCoords.lat,
          lng: startCoords.lng,
          accuracy: startCoords.accuracy,
          altitude: startCoords.altitude || null,
          notes: `Hike started (${companions})`
        }
      ],
      breadcrumbs: [
        {
          lat: startCoords.lat,
          lng: startCoords.lng,
          accuracy: startCoords.accuracy,
          altitude: startCoords.altitude || null,
          timestamp: `${date} ${time}`
        }
      ],
      waypoints: []
    };

    window.scoutState.updateTrailData(activeHike, undefined);
    this.startGpsTracking();
    return activeHike;
  },

  async recordStatus(statusName, optionalNotes = '') {
    const active = window.scoutState.getState().activeHike;
    if (!active) return null;

    if (statusName === 'Safely Back') {
      return this.completeActiveHike(optionalNotes);
    }

    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const coords = await this.captureCoordinates();
    const { date, time } = this.getManilaNow();

    active.statusLogs = active.statusLogs || [];
    active.statusLogs.push({
      status: statusName,
      date,
      time,
      lat: coords.lat,
      lng: coords.lng,
      accuracy: coords.accuracy,
      notes: clean(optionalNotes, 180)
    });

    this._appendBreadcrumbIfMoved(active, coords, `${date} ${time}`);
    window.scoutState.updateTrailData(active, undefined);
    return active;
  },

  _appendBreadcrumbIfMoved(active, coords, timestamp) {
    active.breadcrumbs = active.breadcrumbs || [];
    const last = active.breadcrumbs[active.breadcrumbs.length - 1];
    if (last) {
      const movedKm = this.haversineKm(last.lat, last.lng, coords.lat, coords.lng);
      if (movedKm < 0.012 && active.breadcrumbs.length >= 1) return false; // < 12m jitter filter
    }
    active.breadcrumbs.push({
      lat: coords.lat,
      lng: coords.lng,
      accuracy: coords.accuracy,
      timestamp
    });
    return true;
  },

  async recordManualBreadcrumb() {
    const active = window.scoutState.getState().activeHike;
    if (!active) return null;
    const coords = await this.captureCoordinates();
    const bat = await this.getBatteryStatus();
    if (bat.supported) active.lastBatteryPct = bat.pct;
    const { timestamp } = this.getManilaNow();
    active.breadcrumbs = active.breadcrumbs || [];
    active.breadcrumbs.push({
      lat: coords.lat,
      lng: coords.lng,
      accuracy: coords.accuracy,
      altitude: coords.altitude || null,
      timestamp
    });
    window.scoutState.updateTrailData(active, undefined);
    return coords;
  },

  startGpsTracking(intervalMs = 90000) {
    this.stopGpsTracking();
    if (typeof setInterval === 'undefined') return;
    this._gpsTimer = setInterval(async () => {
      const active = window.scoutState?.getState()?.activeHike;
      if (!active || !active.gpsTrackingActive) {
        this.stopGpsTracking();
        return;
      }
      const coords = await this.captureCoordinates();
      const bat = await this.getBatteryStatus();
      if (bat.supported) active.lastBatteryPct = bat.pct;
      const { timestamp } = this.getManilaNow();
      if (this._appendBreadcrumbIfMoved(active, coords, timestamp)) {
        window.scoutState.updateTrailData(active, undefined);
      }
    }, intervalMs);
  },

  stopGpsTracking() {
    if (this._gpsTimer) {
      clearInterval(this._gpsTimer);
      this._gpsTimer = null;
    }
  },

  toggleGpsTracking() {
    const active = window.scoutState.getState().activeHike;
    if (!active) return false;
    active.gpsTrackingActive = !active.gpsTrackingActive;
    if (active.gpsTrackingActive) this.startGpsTracking();
    else this.stopGpsTracking();
    window.scoutState.updateTrailData(active, undefined);
    return active.gpsTrackingActive;
  },

  async addWaypoint(type, notes = '', customCoords = null) {
    const active = window.scoutState.getState().activeHike;
    if (!active) return null;
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const coords = customCoords || await this.captureCoordinates();
    const { timestamp } = this.getManilaNow();
    const meta = this.WAYPOINT_TYPES.find(w => w.type === type) || { type: clean(type, 40) || 'Waypoint', icon: '📌', color: '#F59E0B' };

    const wp = {
      id: 'wp-' + Date.now(),
      type: meta.type,
      icon: meta.icon,
      color: meta.color,
      lat: coords.lat,
      lng: coords.lng,
      accuracy: coords.accuracy,
      notes: clean(notes, 180),
      timestamp
    };

    active.waypoints = active.waypoints || [];
    active.waypoints.push(wp);
    window.scoutState.updateTrailData(active, undefined);
    return wp;
  },

  getReturnTimerStatus(active = null) {
    const hike = active || window.scoutState?.getState()?.activeHike;
    if (!hike || !hike.expectedReturnAt) return null;
    const diffMs = hike.expectedReturnAt - Date.now();
    const absMins = Math.round(Math.abs(diffMs) / 60000);
    const hrs = Math.floor(absMins / 60);
    const mins = absMins % 60;
    const label = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
    return {
      isOverdue: diffMs < 0,
      diffMs,
      label,
      expectedReturnStr: hike.expectedReturnStr || ''
    };
  },

  extendReturnTimer(extraMinutes = 60) {
    const active = window.scoutState.getState().activeHike;
    if (!active) return null;
    const base = Math.max(Date.now(), active.expectedReturnAt || Date.now());
    active.expectedReturnAt = base + extraMinutes * 60 * 1000;
    const expPh = new Date(active.expectedReturnAt + 8 * 60 * 60 * 1000);
    active.expectedReturnStr = expPh.toISOString().slice(11, 16);
    const { date, time } = this.getManilaNow();
    active.statusLogs = active.statusLogs || [];
    active.statusLogs.push({
      status: "Checked In Safe",
      date,
      time,
      lat: active.breadcrumbs?.slice(-1)[0]?.lat || active.baseCoordinates.lat,
      lng: active.breadcrumbs?.slice(-1)[0]?.lng || active.baseCoordinates.lng,
      accuracy: null,
      notes: `Extended return check-in by +${extraMinutes} min`
    });
    window.scoutState.updateTrailData(active, undefined);
    return active;
  },

  buildOverdueSmsText(active = null) {
    const hike = active || window.scoutState?.getState()?.activeHike;
    const state = window.scoutState?.getState() || {};
    const user = state.currentUser || {};
    const leader = (state.users || []).find(u => u.role === 'leader');
    const lastPt = hike?.breadcrumbs?.slice(-1)[0] || hike?.baseCoordinates || { lat: 0, lng: 0, accuracy: null };
    const { timestamp } = this.getManilaNow();

    return [
      `SCOUTCARE PH TRAIL ALERT`,
      `Scout: ${user.name || 'Scout'} (${user.troop || 'BSP'})`,
      `Trail: ${hike?.trailName || 'Trail'} (${hike?.municipality || ''}, ${hike?.province || ''})`,
      `Last GPS: ${lastPt.lat}, ${lastPt.lng}${lastPt.accuracy ? ` (±${lastPt.accuracy}m)` : ''}`,
      `Blood Type: ${user.bloodType || 'Unknown'}${user.allergies ? ` | Allergies: ${user.allergies}` : ''}`,
      `Contacts: ${user.guardianName || 'Guardian'} ${user.guardianPhone || user.phone || 'N/A'}${leader ? ` / SM ${leader.name} ${leader.phone}` : ''}`,
      `Time: ${timestamp} PH`
    ].join('\n');
  },

  resolveGuardianContact() {
    const state = window.scoutState?.getState() || {};
    const user = state.currentUser || {};
    const safeTel = window.Sanitizer ? window.Sanitizer.safeTel : (s => String(s || '').replace(/[^0-9+]/g, ''));

    let linkedGuardian = null;
    if (window.AuthService && typeof window.AuthService.getAccounts === 'function') {
      const accts = window.AuthService.getAccounts();
      linkedGuardian = accts.find(a =>
        a.role === 'guardian' &&
        Boolean(a.isDemo) === Boolean(user.isDemo) &&
        ((user.guardianId && a.id === user.guardianId) ||
         (user.guardianCode && a.guardianCode && a.guardianCode.toUpperCase() === user.guardianCode.toUpperCase()))
      ) || null;
    }

    const rawPhone = user.guardianPhone || linkedGuardian?.phone || user.emergencyContactPhone || '';
    const phone = safeTel(rawPhone);
    const name = user.guardianName || linkedGuardian?.name || 'Parent / Guardian';
    return { name, rawPhone, phone };
  },

  buildSmsUri(active = null, customBodyText = null) {
    const { phone } = this.resolveGuardianContact();
    const body = encodeURIComponent(customBodyText || this.buildOverdueSmsText(active));
    return phone ? `sms:${phone}?body=${body}` : `sms:?body=${body}`;
  },

  buildHikeStartSmsText(active = null) {
    const hike = active || window.scoutState?.getState()?.activeHike;
    const state = window.scoutState?.getState() || {};
    const user = state.currentUser || {};
    const lastPt = hike?.breadcrumbs?.slice(-1)[0] || hike?.baseCoordinates || { lat: 0, lng: 0 };
    return `SCOUTCARE PH HIKE START: ${user.name || 'Scout'} started "${hike?.trailName || 'Trail'}" (${hike?.municipality || ''}, ${hike?.province || ''}) with ${hike?.companions || 'Patrol'}. Expected back: ${hike?.expectedReturnStr || 'N/A'}. Start GPS: ${lastPt.lat}, ${lastPt.lng}.`;
  },

  buildSafeReturnSmsText(lastTrail = null) {
    const t = lastTrail || window.scoutState?.getState()?.completedTrails?.[0];
    const user = window.scoutState?.getState()?.currentUser || {};
    return `SCOUTCARE PH SAFE RETURN: ${user.name || 'Scout'} is SAFELY BACK from "${t?.trailName || 'trail'}" at ${this.getManilaNow().timestamp} PH. Distance: ${t?.distanceKm ?? 0} km (${t?.durationHours ?? 0} hrs).`;
  },

  buildCheckpointSmsText(active = null) {
    const hike = active || window.scoutState?.getState()?.activeHike;
    const user = window.scoutState?.getState()?.currentUser || {};
    const lastLog = hike?.statusLogs?.slice(-1)[0];
    const lastPt = hike?.breadcrumbs?.slice(-1)[0] || hike?.baseCoordinates || { lat: 0, lng: 0 };
    return `SCOUTCARE PH CHECKPOINT: ${user.name || 'Scout'} checked in at "${lastLog?.status || 'Checkpoint'}" on ${hike?.trailName || 'trail'} (${lastLog?.time || this.getManilaNow().time} PH). GPS: ${lastPt.lat}, ${lastPt.lng}. Expected back: ${hike?.expectedReturnStr || 'N/A'}.`;
  },

  getScoutLifecycleStage(vaultState = null, accountMeta = null) {
    const st = vaultState || window.scoutState?.getState() || {};
    const consent = st.campConsent || {};
    const phToday = new Date(Date.now() + (8 * 60 * 60 * 1000)).toISOString().split('T')[0];
    const isExpired = consent.expiresAt ? (phToday > consent.expiresAt) : false;
    const consentOk = Boolean(consent.approved && !consent.revoked && !isExpired);
    const active = st.activeHike || null;
    const lost = st.lostScoutMode || null;
    const completed = Array.isArray(st.completedTrails) ? st.completedTrails : [];
    const lastCompleted = completed[0] || null;
    const todos = st.todos || [];
    const todoPct = todos.length ? Math.round((todos.filter(t => t.completed).length / todos.length) * 100) : 100;
    const eligible = Boolean(consentOk && todoPct >= 25 && !(lost && lost.active));

    if (active) {
      const timer = this.getReturnTimerStatus(active);
      const isOverdue = Boolean((timer && timer.isOverdue) || (lost && lost.active));
      const logs = active.statusLogs || [];
      const latestLog = logs[logs.length - 1] || null;
      const lastPt = active.breadcrumbs?.slice(-1)[0] || active.baseCoordinates || null;
      if (isOverdue) {
        return {
          key: 'overdue',
          label: 'Overdue',
          pillClass: 'status-expired',
          icon: '🚨',
          eligible,
          consentOk,
          trailName: active.trailName,
          plannedRoute: active.plannedDestination?.name || active.trailName,
          expectedReturnStr: active.expectedReturnStr || 'N/A',
          overdueLabel: timer ? timer.label : 'Alert',
          latestCheckpoint: latestLog,
          lastPt,
          batteryPct: active.lastBatteryPct
        };
      }
      const atCheckpoint = logs.length > 1;
      return {
        key: atCheckpoint ? 'checkpoint' : 'expedition',
        label: atCheckpoint ? 'At Checkpoint' : 'On Expedition',
        pillClass: atCheckpoint ? 'status-upcoming' : 'status-ok',
        icon: atCheckpoint ? '📍' : '🥾',
        eligible,
        consentOk,
        trailName: active.trailName,
        plannedRoute: active.plannedDestination?.name || active.trailName,
        expectedReturnStr: active.expectedReturnStr || 'N/A',
        timeLeftLabel: timer ? timer.label : '',
        latestCheckpoint: latestLog,
        lastPt,
        batteryPct: active.lastBatteryPct
      };
    }

    if (lastCompleted) {
      return {
        key: 'returned',
        label: 'Safely Returned',
        pillClass: 'status-ok',
        icon: '🏁',
        eligible,
        consentOk,
        lastCompleted,
        rosterConfirmed: Boolean(lastCompleted.rosterConfirmedReturn || consent.rosterConfirmedReturn),
        rosterConfirmedBy: lastCompleted.rosterConfirmedBy || consent.rosterConfirmedBy || '',
        rosterConfirmedAt: lastCompleted.rosterConfirmedAt || consent.rosterConfirmedAt || ''
      };
    }

    return {
      key: 'ready',
      label: 'Ready for Camp',
      pillClass: eligible ? 'status-ok' : 'status-low',
      icon: eligible ? '⛺' : '⏳',
      eligible,
      consentOk,
      todoPct,
      leaderCheckedIn: Boolean(consent.leaderCheckedIn)
    };
  },

  discardActiveHike() {
    this.stopGpsTracking();
    window.scoutState.updateTrailData(null, undefined);
    return true;
  },

  markOverdueAlerted() {
    const active = window.scoutState?.getState()?.activeHike;
    if (!active || active.overdueAlerted) return;
    active.overdueAlerted = true;
    window.scoutState.updateTrailData(active, undefined);
  },

  setHikeSmsStatus(status) {
    const active = window.scoutState?.getState()?.activeHike;
    if (!active) return;
    active.smsStatus = status || 'Unknown';
    window.scoutState.updateTrailData(active, undefined);
  },

  async completeActiveHike(finalNotes = '', overrideDistanceKm = null) {
    const state = window.scoutState.getState();
    const active = state.activeHike;
    if (!active) return null;

    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const coords = await this.captureCoordinates();
    const { nowMs, date, time } = this.getManilaNow();

    active.statusLogs = active.statusLogs || [];
    active.statusLogs.push({
      status: 'Safely Back',
      date,
      time,
      lat: coords.lat,
      lng: coords.lng,
      accuracy: coords.accuracy,
      altitude: coords.altitude || null,
      notes: clean(finalNotes, 180) || 'Returned safely from trail'
    });
    this._appendBreadcrumbIfMoved(active, coords, `${date} ${time}`);

    // BUG 5 FIXED: Never invent fake distance from plannedHours * 1.4! Preserve actual GPS distance or explicit user entry.
    const gpsDistanceKm = this.computePathDistanceKm(active.breadcrumbs);
    const parsedOverride = overrideDistanceKm !== null && overrideDistanceKm !== '' ? Number(overrideDistanceKm) : null;
    const distanceKm = parsedOverride !== null && Number.isFinite(parsedOverride) && parsedOverride >= 0
      ? Number(parsedOverride.toFixed(2))
      : gpsDistanceKm;

    const elapsedHrs = Math.max(0.1, Number(((nowMs - (active.startedAtMs || nowMs)) / 3600000).toFixed(2)));
    const elevationGainM = this.computeElevationGain(active.breadcrumbs);

    const completedRecord = {
      id: active.id,
      trailName: active.trailName,
      barangay: active.barangay,
      municipality: active.municipality,
      province: active.province,
      date: active.startDate || date,
      durationHours: elapsedHrs,
      distanceKm,
      gpsRecordedKm: gpsDistanceKm,
      elevationGainM,
      difficulty: active.difficulty || 'Moderate',
      companions: active.companions || '',
      notes: clean(finalNotes, 200) || active.statusLogs.map(s => s.notes).filter(Boolean).slice(-1)[0] || '',
      waypointCount: (active.waypoints || []).length,
      breadcrumbCount: (active.breadcrumbs || []).length,
      breadcrumbs: active.breadcrumbs || [],
      waypoints: active.waypoints || [],
      statusLogs: active.statusLogs
    };

    this.stopGpsTracking();
    const list = [completedRecord, ...(state.completedTrails || [])];
    window.scoutState.updateTrailData(null, list);
    return completedRecord;
  },

  buildGpxXml(trail) {
    if (!trail) return '';
    const escXml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const pts = (trail.breadcrumbs || []).map(p =>
      `      <trkpt lat="${p.lat}" lon="${p.lng}">${Number.isFinite(p.altitude) ? `<ele>${p.altitude}</ele>` : ''}</trkpt>`
    ).join('\n');
    const wpts = (trail.waypoints || []).map(w =>
      `  <wpt lat="${w.lat}" lon="${w.lng}"><name>${escXml(w.type)}</name><desc>${escXml(w.notes || '')}</desc></wpt>`
    ).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="ScoutCare PH v1.6.0" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${escXml(trail.trailName || 'ScoutCare Trail')}</name></metadata>
${wpts}
  <trk>
    <name>${escXml(trail.trailName || 'ScoutCare Track')}</name>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>`;
  },

  exportGpx(trail = null) {
    const target = trail || window.scoutState?.getState()?.activeHike || window.scoutState?.getState()?.completedTrails?.[0];
    if (!target) return false;
    const xml = this.buildGpxXml(target);
    const blob = new Blob([xml], { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ScoutCare_${String(target.trailName || 'trail').replace(/[^a-z0-9]+/gi, '_')}.gpx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
  },

  importGpxText(xmlText) {
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const str = String(xmlText || '');
    const pts = [];
    const regex = /<trkpt\s+[^>]*lat=["']([-+]?\d+(?:\.\d+)?)["'][^>]*lon=["']([-+]?\d+(?:\.\d+)?)["']/gi;
    let m;
    while ((m = regex.exec(str)) !== null && pts.length < 500) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        pts.push({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
      }
    }
    const nameMatch = str.match(/<name>([\s\S]*?)<\/name>/i);
    const name = clean(nameMatch ? nameMatch[1].replace(/<[^>]+>/g, '') : 'Imported GPX Route', 100);
    return { name, points: pts };
  },

  getSummaryStats() {
    const trails = window.scoutState?.getState()?.completedTrails || [];
    const totalHikes = trails.length;
    const totalKm = Number(trails.reduce((sum, t) => sum + (Number(t.distanceKm) || 0), 0).toFixed(1));
    const totalHours = Number(trails.reduce((sum, t) => sum + (Number(t.durationHours) || 0), 0).toFixed(1));
    return { totalHikes, totalKm, totalHours };
  },

  exportCompletedCsv() {
    const trails = window.scoutState?.getState()?.completedTrails || [];
    const headers = ['Trail Name', 'Date', 'Location', 'Difficulty', 'Distance (km)', 'Duration (hrs)', 'Companions', 'Waypoints', 'Notes'];
    const rows = trails.map(t => [
      `"${String(t.trailName || '').replace(/"/g, '""')}"`,
      `"${t.date || ''}"`,
      `"${[t.barangay, t.municipality, t.province].filter(Boolean).join(', ').replace(/"/g, '""')}"`,
      `"${t.difficulty || ''}"`,
      Number(t.distanceKm || 0),
      Number(t.durationHours || 0),
      `"${String(t.companions || '').replace(/"/g, '""')}"`,
      Number(t.waypointCount || 0),
      `"${String(t.notes || '').replace(/"/g, '""')}"`
    ].join(','));
    const csv = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csv));
    link.setAttribute('download', `ScoutCare_PH_Trail_Logbook_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};

window.TrailService = TrailService;
