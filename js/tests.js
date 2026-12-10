// ScoutCare PH — Automated Unit & Safety Test Suite
const TestSuite = {
  results: [],

  runAllTests() {
    this.results = [];
    this.testKitInventoryCalculations();
    this.testMedicineSchedulingAndAdherence();
    this.testOverdoseSafetyGuardrails();
    this.testHeatIndexFormula();
    this.testLearningCurriculum();
    this.testRoleBasedPrivacyEnforcement();
    this.testTodoAndEssentials();
    this.testBilingualI18n();
    this.testVisayasExpeditionDirectory();
    this.testSecurityAndFilters();

    const passed = this.results.filter(r => r.passed).length;
    const total = this.results.length;
    return { passed, total, success: passed === total, results: this.results };
  },

  assert(name, condition, details = '') {
    const passed = Boolean(condition);
    this.results.push({
      name,
      passed,
      details: passed ? 'Assertion passed.' : `FAILED: ${details}`
    });
  },

  testKitInventoryCalculations() {
    const stats = window.scoutState.getKitStats();
    this.assert('PH Kit: Tracks >= 25 Philippine supplies', stats.total >= 25, `Found ${stats.total}`);
    this.assert('PH Kit: Detects missing items (Saline, Hydrite, Water tabs)', stats.missing >= 1, `Missing=${stats.missing}`);
    this.assert('PH Kit: Detects expired items (Betadine)', stats.expired >= 1, `Expired=${stats.expired}`);
    this.assert('PH Kit: Readiness score bounded 0–100%', stats.readinessScore >= 0 && stats.readinessScore <= 100, `Score=${stats.readinessScore}`);
  },

  testMedicineSchedulingAndAdherence() {
    const events = window.MedicineVM.getTodayDoseEvents();
    this.assert('Medicine: Generates today dose events for PH prescriptions', Array.isArray(events) && events.length > 0, `Events=${events.length}`);
    const stats = window.scoutState.getMedicineAdherenceStats();
    this.assert('Medicine: Adherence rate bounded 0–100%', stats.adherenceRate >= 0 && stats.adherenceRate <= 100, `Rate=${stats.adherenceRate}`);
  },

  testOverdoseSafetyGuardrails() {
    const enWarn = window.I18n.t('overdose_banner_body');
    const medRender = window.MedicineVM.render.toString();
    const missedModal = window.MedicineVM.openMissedCautionModal.toString();
    const emergencyRender = window.EmergencyVM.render.toString();

    this.assert('Overdose Guardrail 1: Double-dose warning text present', enWarn.includes('Never take a double dose') || enWarn.includes('Huwag mag-double dose'), 'Missing banner text');
    this.assert('Overdose Guardrail 2: Missed dose modal enforces caution', missedModal.includes('DO NOT DOUBLE DOSE'), 'Missing missed dose modal caution');
    this.assert('Overdose Guardrail 3: Emergency SOS includes Overdose Signs & DOH 1555', emergencyRender.includes('OVERDOSE') && emergencyRender.includes('1555'), 'Missing SOS overdose card');
    this.assert('Overdose Guardrail 4: Medicine screen links to Overdose SOS', medRender.includes('Suspected Overdose'), 'Missing SOS link in MedicineVM');
  },

  testHeatIndexFormula() {
    const hiNormal = window.CampingVM.calculateHeatIndexC(25, 60);
    const hiHot = window.CampingVM.calculateHeatIndexC(35, 75);
    this.assert('PAGASA Heat Index: Below 27°C returns ambient temp', hiNormal === 25, `Got ${hiNormal}`);
    this.assert('PAGASA Heat Index: 35°C @ 75% RH exceeds 45°C Danger zone', hiHot >= 45, `Got ${hiHot}`);
  },

  testLearningCurriculum() {
    const fa = window.FirstAidVM;
    this.assert('First Aid: 10 Philippine-adapted lessons loaded', fa.lessons.length === 10, `Found ${fa.lessons.length}`);
    this.assert('First Aid: Every lesson includes 911 / 143 emergency triggers', fa.lessons.every(l => l.call911 && l.call911.length > 10), 'Missing 911 triggers');
  },

  testRoleBasedPrivacyEnforcement() {
    const state = window.scoutState.getState();
    const origId = state.currentUser.id;
    window.scoutState.setRole('leader');

    const tempDiv = document.createElement('div');
    tempDiv.id = 'medicines-view';
    document.body.appendChild(tempDiv);
    window.MedicineVM.render();

    this.assert('Privacy Firewall: Leader cannot view private prescriptions', tempDiv.innerHTML.includes('Private Medical Information Restricted'), 'Leader saw private meds!');
    tempDiv.remove();
    window.scoutState.setCurrentUser(origId);
  },

  testTodoAndEssentials() {
    const todos = window.scoutState.getState().todos;
    const prep = window.scoutState.getPrepStats();
    this.assert('Camping To-Do: 50+ structured prep tasks loaded', todos.length >= 50, `Found ${todos.length}`);
    this.assert('Camping Prep: Overall percentage bounded 0–100%', prep.overallPrepPercent >= 0 && prep.overallPrepPercent <= 100, `Got ${prep.overallPrepPercent}`);
    this.assert('Ten Essentials: 10 items loaded', window.EssentialsVM.items.length === 10, `Found ${window.EssentialsVM.items.length}`);
  },

  testBilingualI18n() {
    const origLang = window.scoutState.getState().settings.language;
    window.scoutState.updateSettings({ language: 'fil' });
    const filLabel = window.I18n.t('first_aid_kit');
    const expFil = window.I18n.t('exp_title');
    const iceFil = window.I18n.t('ice_card');
    window.scoutState.updateSettings({ language: origLang });
    this.assert('i18n: Filipino translation resolves accurately', filLabel === 'Kit ng Unang Lunas', `Got ${filLabel}`);
    this.assert('i18n: Translates Expedition Map & ICE Card to Filipino', expFil.includes('Visayas') && iceFil.includes('ICE'), `${expFil} | ${iceFil}`);
  },

  testVisayasExpeditionDirectory() {
    const list = window.VisayasDirectory.getAllDestinations();
    const venues = window.VisayasDirectory.getAllCandidateVenues();
    this.assert('Visayas: Exactly 48 main destinations loaded', list.length === 48, `Count=${list.length}`);
    this.assert('Visayas: Exactly 30 candidate jamboree venues loaded', venues.length === 30, `Count=${venues.length}`);

    const provCounts = {};
    list.forEach(d => { provCounts[d.province] = (provCounts[d.province] || 0) + 1; });
    const expectedProvs = ["Cebu", "Bohol", "Antique", "Negros Oriental", "Siquijor", "Samar"];
    const all8 = expectedProvs.every(p => provCounts[p] === 8);
    this.assert('Visayas: Exactly 8 destinations per province (6 provinces)', all8, JSON.stringify(provCounts));

    const allHaveHosp = list.every(d => d.medical && d.medical.nearestHospital && d.medical.distanceKm > 0);
    this.assert('Visayas: 100% of destinations have verified hospital & distance', allHaveHosp);

    const allHaveContact = list.every(d => d.medical && d.medical.mdrrmoContact);
    this.assert('Visayas: 100% of destinations have emergency MDRRMO contacts', allHaveContact);

    const b = window.ExpeditionMapVM.calculateTransportBudget();
    this.assert('Transport Calculator: Produces valid budget and cost per scout', b.grandTotal > 0 && b.costPerScout > 0, `Total=${b.grandTotal}`);
  },

  testSecurityAndFilters() {
    const escaped = window.Sanitizer ? window.Sanitizer.escapeHtml('<script>alert("xss")</script>') : '';
    this.assert('Security: Sanitizer escapes HTML tags and quotes', escaped === '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;', `Got ${escaped}`);

    const origProv = window.ExpeditionMapVM.selectedProvince;
    window.ExpeditionMapVM.selectedProvince = 'Bohol';
    const boholVenues = window.ExpeditionMapVM.getFilteredJamboreeVenues();
    window.ExpeditionMapVM.selectedProvince = origProv;
    this.assert('Jamboree Filter: Filters 15 Bohol venues cleanly', boholVenues.length === 15, `Found ${boholVenues.length}`);

    const qrSvg = window.OfflineQR ? window.OfflineQR.toSvg('SCOUT:Juan|B+|TROOP:101-BSP', 120) : '';
    this.assert('Offline QR: Generates crisp ISO SVG matrix offline', qrSvg.includes('<svg') && qrSvg.includes('<rect'), 'QR SVG missing');

    const topics = window.QUIZ_TOPICS || [];
    const bank = window.QUIZ_BANK || {};
    const totalQuestions = topics.reduce((sum, t) => sum + ((bank[t.id] || []).length), 0);
    this.assert('Quiz Bank: 10 topics with 100 total Scout questions loaded', topics.length === 10 && totalQuestions === 100, `Topics=${topics.length}, Qs=${totalQuestions}`);

    const gear = window.scoutState.getState().patrolGear || [];
    const hasCats = ['Camping', 'Navigation', 'Food'].every(c => gear.some(g => g.category === c));
    this.assert('Quartermaster Gear: Tracks Camping, Navigation, and Food stock', gear.length >= 10 && hasCats, `Count=${gear.length}`);

    if (window.MedicineVM && typeof window.MedicineVM.parseTimeString === 'function') {
      const t1 = window.MedicineVM.parseTimeString('10:20 AM');
      const t2 = window.MedicineVM.parseTimeString('2:30 PM');
      const t3 = window.MedicineVM.parseTimeString('12:00 AM');
      const tBad = window.MedicineVM.parseTimeString('25:99');
      this.assert('Med Time Parser: Converts 12h AM/PM and rejects invalid times', t1 === '10:20' && t2 === '14:30' && t3 === '00:00' && tBad === null, `${t1}, ${t2}, ${t3}`);
    }

    if (window.FirstAidVM) {
      const origTab = window.FirstAidVM.activeTab;
      const origTopic = window.FirstAidVM.quizTopicId;
      window.FirstAidVM.startQuiz('lesson-3');
      const isBurnLesson = window.FirstAidVM.quizTopicId === 'lesson-3' && window.FirstAidVM.activeQuizQuestions.length >= 1;
      const badgeOk = (window.FirstAidVM.lessons.find(l => l.id === 'lesson-3')?.badge || '').length > 0;
      window.FirstAidVM.startQuiz(origTopic || 'first_aid');
      window.FirstAidVM.activeTab = origTab;
      this.assert('Lesson Quizzes: Lesson-specific quiz loads matching lesson & valid badge', isBurnLesson && badgeOk, `Loaded=${window.FirstAidVM.quizTopicId}`);
    }

    if (window.ExpeditionMapVM && window.VisayasDirectory) {
      const origSel = window.ExpeditionMapVM.selectedDestinationId;
      window.ExpeditionMapVM.selectedDestinationId = 'cebu-1';
      const boholList = window.VisayasDirectory.filterDestinations('Bohol', 'all', '');
      const resolved = window.ExpeditionMapVM.resolveActiveDestination(boholList);
      window.ExpeditionMapVM.selectedDestinationId = origSel;
      this.assert('Province Sync: Auto-selects filtered province destination cleanly', resolved && resolved.province === 'Bohol', resolved ? resolved.name : 'none');
    }

    const apkUrl = window.ProfileVM && window.ProfileVM.APK_DOWNLOAD_URL;
    const nativeSafe = window.App && typeof window.App.isNativeApp === 'function' && window.App.isNativeApp() === false;
    const qrApkSvg = apkUrl && window.OfflineQR ? window.OfflineQR.toSvg(apkUrl, 120) : '';
    this.assert('Android APK Release Bridge: Download URL & offline phone QR valid', Boolean(apkUrl && nativeSafe && qrApkSvg.includes('<svg')), apkUrl || 'missing');

    if (window.CryptoService) {
      const digest = window.CryptoService.sha256Sync('abc');
      const st = window.scoutState.getState();
      const noPlainPin = !st.currentUser.guardianPin && !st.currentUser.leaderPin;
      this.assert('Security v1.4: SHA-256 digest matches NIST vector & zero plaintext PINs', digest === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad' && noPlainPin, digest.slice(0, 16));
    }

    if (window.AuthService && window.scoutState) {
      const isolated = window.scoutState.buildFreshUserVault({ id: 'test-u-1', name: 'Test Scout', username: 'test_u', role: 'scout' });
      this.assert('Multi-User Isolation: New custom account vault starts with zero leaked meds or trails', isolated.medicines.length === 0 && isolated.completedTrails.length === 0 && isolated.currentUser.id === 'test-u-1', `Meds=${isolated.medicines.length}`);
    }

    if (window.TrailService) {
      const dist = window.TrailService.haversineKm(9.6496, 123.8548, 9.7082, 124.1225);
      const hasFlow = window.TrailService.STATUS_FLOW.length === 6 && window.TrailService.WAYPOINT_TYPES.length === 6;
      const stats = window.TrailService.getSummaryStats();
      const gpx = window.TrailService.buildGpxXml({ trailName: 'GPX Check', breadcrumbs: [{ lat: 9.7, lng: 124.1 }, { lat: 9.71, lng: 124.11 }], waypoints: [] });
      const parsedGpx = window.TrailService.importGpxText(gpx);
      const candTarget = window.VisayasDirectory?.getAnyTrailTargetById?.('cand-bohol-06');
      const lcReady = window.TrailService.getScoutLifecycleStage({ todos: [{ completed: true }], completedTrails: [] });
      const lcReturned = window.TrailService.getScoutLifecycleStage({ completedTrails: [{ trailName: 'Mt. Test', distanceKm: 2, durationHours: 1, rosterConfirmedReturn: true }] });
      this.assert('Trail Logbook, GPX & 5-Stage Lifecycle: Haversine, GPX, Candidate Lookup & Lifecycle valid', dist > 20 && dist < 45 && hasFlow && stats.totalHikes >= 0 && parsedGpx.points.length === 2 && candTarget && candTarget.coordinates && lcReady.key === 'ready' && lcReturned.key === 'returned' && lcReturned.rosterConfirmed === true, `Cand=${candTarget?.name || 'missing'}`);
    }

    if (window.AuthService && window.scoutState) {
      const st = window.scoutState.getState();
      const hasConsentObj = Boolean(st.campConsent && typeof st.campConsent === 'object');
      const hasLostObj = Boolean(st.lostScoutMode && typeof st.lostScoutMode === 'object');
      this.assert('3-Role Consent & Lost Scout: State schema & rate-limit helpers ready', hasConsentObj && hasLostObj && typeof window.AuthService.getPinCooldownRemainingSec === 'function', 'Schema verified');
    }
  },

  showTestModal() {
    const res = this.runAllTests();
    const modalHtml = `
      <div class="modal-overlay" id="tests-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>🧪 ScoutCare PH Automated Tests</h3>
            <button class="modal-close" onclick="TestSuite.closeTestModal()">✕</button>
          </div>
          <div class="test-modal-summary ${res.success ? 'test-summary-pass' : 'test-summary-fail'}">
            <h4>${res.success ? '🎉 All Automated Tests Passed!' : '⚠️ Some Tests Failed'}</h4>
            <p>${res.passed} of ${res.total} assertions verified.</p>
          </div>
          <div class="test-results-list">
            ${res.results.map(r => `
              <div class="test-row ${r.passed ? 'test-pass' : 'test-fail'}">
                <span class="test-badge">${r.passed ? '✅ PASS' : '❌ FAIL'}</span>
                <div class="test-info">
                  <strong>${r.name}</strong>
                  <small class="text-muted">${r.details}</small>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="modal-footer">
            <button class="btn btn-secondary" onclick="TestSuite.showTestModal()">🔄 Re-run</button>
            <button class="btn btn-primary" onclick="TestSuite.closeTestModal()">Done</button>
          </div>
        </div>
      </div>
    `;
    document.getElementById('modal-container').innerHTML = modalHtml;
  },

  closeTestModal() {
    const m = document.getElementById('tests-modal');
    if (m) m.remove();
  }
};

window.TestSuite = TestSuite;
