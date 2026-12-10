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
            source: 'gps'
          });
        },
        () => {
          clearTimeout(guard);
          done({ lat: Number(fb.lat), lng: Number(fb.lng), accuracy: null, source: 'offline-estimate' });
        },
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 15000 }
      );
    });
  },

  async startHike(config) {
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const { nowMs, date, time } = this.getManilaNow();

    let baseCoordinates = { lat: 9.6500, lng: 123.8500 };
    let trailName = clean(config.trailName || '', 120);
    let barangay = clean(config.barangay || '', 80);
    let municipality = clean(config.municipality || '', 80);
    let province = clean(config.province || '', 60);
    let nearestHospital = '';
    let mdrrmoContact = '';

    if (config.sourceType === 'existing' && config.trailId && window.VisayasDirectory) {
      const dest = window.VisayasDirectory.getDestinationById(config.trailId);
      if (dest) {
        trailName = dest.name;
        municipality = dest.municipality;
        province = dest.province;
        barangay = barangay || 'Main Trailhead';
        baseCoordinates = { ...dest.coordinates };
        nearestHospital = `${dest.medical?.nearestHospital || ''} (${dest.medical?.distanceKm || '?'} km)`;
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
      if (diffMins <= 0) diffMins += 24 * 60; // next day if time already passed today
      expectedReturnAt = nowMs + diffMins * 60 * 1000;
    } else {
      const expPh = new Date(expectedReturnAt + 8 * 60 * 60 * 1000);
      expectedReturnStr = expPh.toISOString().slice(11, 16);
    }

    const startCoords = await this.captureCoordinates(baseCoordinates);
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
      baseCoordinates: { lat: startCoords.lat, lng: startCoords.lng },
      startedAtMs: nowMs,
      startDate: date,
      startTime: time,
      expectedReturnAt,
      expectedReturnStr,
      gpsTrackingActive: true,
      statusLogs: [
        {
          status: 'Started Trailhead',
          date,
          time,
          lat: startCoords.lat,
          lng: startCoords.lng,
          accuracy: startCoords.accuracy,
          notes: `Hike started (${companions})`
        }
      ],
      breadcrumbs: [
        {
          lat: startCoords.lat,
          lng: startCoords.lng,
          accuracy: startCoords.accuracy,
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
    const { timestamp } = this.getManilaNow();
    active.breadcrumbs = active.breadcrumbs || [];
    active.breadcrumbs.push({
      lat: coords.lat,
      lng: coords.lng,
      accuracy: coords.accuracy,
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

  buildSmsUri(active = null) {
    const state = window.scoutState?.getState() || {};
    const user = state.currentUser || {};
    const safeTel = window.Sanitizer ? window.Sanitizer.safeTel : (s => String(s || '').replace(/[^0-9+]/g, ''));
    const target = safeTel(user.guardianPhone || user.emergencyContactPhone || user.phone || '');
    const body = encodeURIComponent(this.buildOverdueSmsText(active));
    return target ? `sms:${target}?body=${body}` : `sms:?body=${body}`;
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
      notes: clean(finalNotes, 180) || 'Returned safely from trail'
    });
    this._appendBreadcrumbIfMoved(active, coords, `${date} ${time}`);

    const gpsDistanceKm = this.computePathDistanceKm(active.breadcrumbs);
    const distanceKm = Number.isFinite(overrideDistanceKm) && overrideDistanceKm > 0
      ? Number(overrideDistanceKm)
      : Math.max(gpsDistanceKm, Number((active.plannedHours * 1.4).toFixed(1)));

    const elapsedHrs = Math.max(0.1, Number(((nowMs - (active.startedAtMs || nowMs)) / 3600000).toFixed(2)));

    const completedRecord = {
      id: active.id,
      trailName: active.trailName,
      barangay: active.barangay,
      municipality: active.municipality,
      province: active.province,
      date: active.startDate || date,
      durationHours: elapsedHrs,
      distanceKm,
      difficulty: active.difficulty || 'Moderate',
      companions: active.companions || '',
      notes: clean(finalNotes, 200) || active.statusLogs.map(s => s.notes).filter(Boolean).slice(-1)[0] || '',
      waypointCount: (active.waypoints || []).length,
      breadcrumbCount: (active.breadcrumbs || []).length,
      statusLogs: active.statusLogs
    };

    this.stopGpsTracking();
    const list = [completedRecord, ...(state.completedTrails || [])];
    window.scoutState.updateTrailData(null, list);
    return completedRecord;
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
