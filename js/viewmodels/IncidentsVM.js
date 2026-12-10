// ScoutCare PH — Incident Reporting ViewModel
const IncidentsVM = {
  init() {
    this.render();
    window.scoutState.subscribe(() => {
      if (window.App && window.App.currentView === 'incidents') {
        this.render();
      }
    });
  },

  render() {
    const container = document.getElementById('incidents-view');
    if (!container) return;

    const reports = window.scoutState.getState().incidentReports || [];

    container.innerHTML = `
      <div class="screen-header">
        <div class="screen-title-group">
          <span class="badge-tag">BSP Safety Log</span>
          <h1 class="screen-title">${window.I18n ? window.I18n.t('incident_reports') : 'Incident Reports'}</h1>
          <p class="screen-subtitle">${window.I18n ? window.I18n.t('incidents_sub') : 'Document field first-aid treatments and parent notifications.'}</p>
        </div>
        <button class="btn btn-primary" onclick="IncidentsVM.openNewReportModal()">
          ${window.I18n ? window.I18n.t('log_incident') : '➕ Log Incident'}
        </button>
      </div>

      <div class="incidents-container">
        ${reports.length === 0 ? `
          <div class="glass-card empty-state-box">
            <div class="empty-icon">🛡️</div>
            <h3>No Incidents Logged</h3>
            <p>Record any first-aid treatment given during troop campouts.</p>
          </div>
        ` : reports.map(r => {
          const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
          return `
          <div class="glass-card incident-card">
            <div class="incident-card-top">
              <div>
                <span class="status-pill ${r.severity === 'Critical' ? 'status-missing' : r.severity === 'Moderate' ? 'status-low' : 'status-ok'}">
                  ${esc(r.severity || 'Low')} Severity
                </span>
                <h3 class="inc-title">${esc(r.incidentType)}</h3>
                <span class="text-muted">📅 ${esc(r.incidentDate)} • 📍 ${esc(r.location)}</span>
              </div>
              <div class="inc-reporter-badge">
                <small class="text-muted">Logged by</small>
                <strong>${esc(r.leaderName)}</strong>
              </div>
            </div>

            <div class="inc-card-body">
              <p><strong>Scout:</strong> ${esc(r.scoutName)}</p>
              <p><strong>Description:</strong> ${esc(r.description)}</p>
              <div class="first-aid-applied-box">
                <strong>🩹 First Aid Applied:</strong>
                <p>${esc(r.firstAidApplied)}</p>
              </div>
              <p><strong>Parent Notified:</strong> ${r.parentNotified ? `✅ Yes (${esc(r.parentContactTime || 'Logged')})` : '❌ Pending'} ${r.smsStatus ? `• SMS: <strong>${esc(r.smsStatus)}</strong>` : ''}</p>
              <p><strong>Outcome:</strong> ${esc(r.outcome)}</p>
              <p><strong>Leader Approval:</strong> ${r.approved ? `<span class="status-pill status-ok">✅ Approved by ${esc(r.approvedBy)} (${esc(r.approvedAt)})</span>` : `<span class="status-pill status-low">⏳ Pending Leader Approval</span>`}</p>
              ${r.parentAck ? `<p><strong>Parent Review:</strong> <span class="status-pill status-ok">🛡️ Reviewed by ${esc(r.parentAckBy)} (${esc(r.parentAckAt)})</span></p>` : ''}
            </div>

            <div class="inc-card-footer">
              ${!r.approved ? `
                <button class="btn btn-sm btn-primary" onclick="IncidentsVM.approveReport('${esc(r.id)}')">🧭 Approve Report</button>
              ` : ''}
              ${!r.parentAck ? `
                <button class="btn btn-sm btn-outline" onclick="IncidentsVM.acknowledgeIncident('${esc(r.id)}')">🛡️ Parent Reviewed</button>
              ` : ''}
              <button class="btn btn-sm btn-outline-light" onclick="IncidentsVM.openParentSmsModal('${esc(r.id)}')">📲 SMS Guardian</button>
              <button class="btn btn-sm btn-outline" onclick="window.print()">🖨️ Print</button>
              <button class="btn btn-sm btn-outline" onclick="IncidentsVM.exportSingleReport('${esc(r.id)}')">📤 TXT</button>
            </div>
          </div>
        `;
        }).join('')}
      </div>
    `;
  },

  openNewReportModal() {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const user = window.scoutState.getState().currentUser;
    const now = new Date();
    const phNow = new Date(now.getTime() + (8 * 60 * 60 * 1000)).toISOString().replace('T', ' ').substring(0, 16);

    const modalHtml = `
      <div class="modal-overlay" id="incident-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>📝 Log BSP First-Aid Incident</h3>
            <button class="modal-close" onclick="IncidentsVM.closeModal()">✕</button>
          </div>
          <form onsubmit="IncidentsVM.handleSubmit(event)">
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Scout Name *</label>
                <input type="text" id="inc-scout" class="input-field" required value="${esc(user.role === 'scout' ? user.name : 'Rey Gerald Timaan')}">
              </div>
              <div class="form-group">
                <label class="form-label">Reporting Leader *</label>
                <input type="text" id="inc-leader" class="input-field" required value="${user.role === 'leader' ? esc(user.name) : 'Rochel Agad'}">
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Date & Time (PH) *</label>
                <input type="text" id="inc-date" class="input-field" required value="${esc(phNow)}">
              </div>
              <div class="form-group">
                <label class="form-label">Location *</label>
                <input type="text" id="inc-location" class="input-field" required value="${esc(window.scoutState.getState().campoutInfo?.location || 'Tanay Camp')}">
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Incident Type *</label>
                <select id="inc-type" class="input-field" required>
                  <option value="Minor Abrasion & Scrape">Minor Abrasion & Scrape</option>
                  <option value="Blister / Foot Hot-Spot">Blister / Foot Hot-Spot</option>
                  <option value="Leech (Limatik) Bite">Leech (Limatik) Bite</option>
                  <option value="Heat Exhaustion / Cramps">Heat Exhaustion / Cramps</option>
                  <option value="Sprain / Ankle Strain">Sprain / Ankle Strain</option>
                  <option value="Thermal Burn">Thermal Burn</option>
                  <option value="Insect Sting / Allergy">Insect Sting / Allergy</option>
                  <option value="Nosebleed">Nosebleed</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Severity *</label>
                <select id="inc-severity" class="input-field" required>
                  <option value="Low">Low (Handled in field)</option>
                  <option value="Moderate">Moderate (Rest & monitor)</option>
                  <option value="Critical">Critical (911 / Red Cross 143)</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Description *</label>
              <textarea id="inc-desc" class="input-field" rows="2" required placeholder="What happened?"></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">First Aid Applied *</label>
              <textarea id="inc-treatment" class="input-field" rows="2" required placeholder="e.g. Rinsed with saline, applied Betadine, covered with sterile gauze..."></textarea>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Parent / Guardian Notified?</label>
                <select id="inc-parent-notified" class="input-field">
                  <option value="true">Yes, notified</option>
                  <option value="false">Pending</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Outcome</label>
                <input type="text" id="inc-outcome" class="input-field" value="Scout rested and returned safely.">
              </div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="IncidentsVM.closeModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Incident Report</button>
            </div>
          </form>
        </div>
      </div>
    `;
    document.getElementById('modal-container').innerHTML = modalHtml;
  },

  handleSubmit(event) {
    event.preventDefault();
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    window.scoutState.addIncidentReport({
      scoutName: clean(document.getElementById('inc-scout').value, 80),
      leaderName: clean(document.getElementById('inc-leader').value, 80),
      incidentDate: clean(document.getElementById('inc-date').value, 40),
      location: clean(document.getElementById('inc-location').value, 100),
      incidentType: document.getElementById('inc-type').value,
      severity: document.getElementById('inc-severity').value,
      description: clean(document.getElementById('inc-desc').value, 400),
      firstAidApplied: clean(document.getElementById('inc-treatment').value, 400),
      parentNotified: document.getElementById('inc-parent-notified').value === 'true',
      parentContactTime: 'Logged at time of report',
      outcome: clean(document.getElementById('inc-outcome').value, 200)
    });
    this.closeModal();
    if (window.App) window.App.showToast('Incident report saved!', 'success');
  },

  closeModal() {
    const m = document.getElementById('incident-modal');
    if (m) m.remove();
  },

  approveReport(id) {
    const runApprove = () => {
      const current = window.scoutState.getState().currentUser;
      window.scoutState.approveIncidentReport(id, current ? `${current.name} (${current.rank || 'Leader'})` : 'Scout Leader');
      if (window.App) window.App.showToast('✅ Incident report approved!', 'success');
    };
    if (window.AuthService && !window.AuthService.isPinUnlocked('leader')) {
      window.AuthService.requirePin('leader', 'Approve Incident Report', runApprove);
      return;
    }
    runApprove();
  },

  acknowledgeIncident(id) {
    const run = () => {
      const current = window.scoutState.getState().currentUser;
      window.scoutState.acknowledgeIncidentReport(id, current?.guardianName || current?.name || 'Parent / Guardian');
      if (window.App) window.App.showToast('🛡️ Marked Reviewed by Parent.', 'success');
    };
    if (window.AuthService && !window.AuthService.isPinUnlocked('guardian') && (window.scoutState.getState().settings?.pinLockEnabled !== false)) {
      window.AuthService.requirePin('guardian', 'Parent Review of Incident', run);
      return;
    }
    run();
  },

  openParentSmsModal(id) {
    const r = (window.scoutState.getState().incidentReports || []).find(i => i.id === id);
    if (!r) return;
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const safeTel = window.Sanitizer ? window.Sanitizer.safeTel : (s => String(s || '').replace(/[^0-9+]/g, ''));
    const user = window.scoutState.getState().currentUser || {};
    const phone = safeTel(user.guardianPhone || '09655433');
    const smsText = `SCOUTCARE PH PARENT UPDATE: ${r.scoutName} received first aid for ${r.incidentType} (${r.severity}) at ${r.location} (${r.incidentDate}). Treatment: ${r.firstAidApplied}. Status: ${r.outcome}`;
    const smsHref = phone ? `sms:${phone}?body=${encodeURIComponent(smsText)}` : `sms:?body=${encodeURIComponent(smsText)}`;

    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="incident-sms-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>📲 Notify Parent / Guardian (SMS)</h3>
            <button class="modal-close" aria-label="Close" onclick="document.getElementById('incident-sms-modal')?.remove()">✕</button>
          </div>
          <p class="text-muted" style="font-size:0.8rem; margin-bottom:0.5rem;">Pre-filled SMS template (Current status: <strong>${esc(r.smsStatus || 'Pending')}</strong>):</p>
          <textarea class="input-field" rows="3" readonly>${esc(smsText)}</textarea>
          <div style="margin-top:0.65rem; display:flex; gap:6px; flex-wrap:wrap;">
            <a class="btn btn-sm btn-primary" href="${smsHref}" onclick="IncidentsVM.setSmsState('${esc(id)}','Pending')">📱 Open SMS App</a>
            <button class="btn btn-sm btn-success" onclick="IncidentsVM.setSmsState('${esc(id)}','Sent')">✅ Confirm Sent</button>
            <button class="btn btn-sm btn-outline-danger" onclick="IncidentsVM.setSmsState('${esc(id)}','Failed')">❌ Failed</button>
          </div>
        </div>
      </div>
    `;
  },

  setSmsState(id, status) {
    window.scoutState.updateIncidentSmsStatus(id, status);
    document.getElementById('incident-sms-modal')?.remove();
    if (window.App) window.App.showToast(`SMS status saved: ${status}`, status === 'Sent' ? 'success' : 'info');
  },

  exportSingleReport(id) {
    const r = window.scoutState.getState().incidentReports.find(i => i.id === id);
    if (!r) return;
    const text = `SCOUTCARE PH INCIDENT REPORT\nID: ${r.id}\nDate: ${r.incidentDate}\nLocation: ${r.location}\nScout: ${r.scoutName}\nLeader: ${r.leaderName}\nType: ${r.incidentType} (${r.severity})\nDescription: ${r.description}\nTreatment: ${r.firstAidApplied}\nParent Notified: ${r.parentNotified ? 'Yes' : 'No'}\nOutcome: ${r.outcome}\n`;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ScoutCarePH-Incident-${r.scoutName.replace(/\s+/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }
};

window.IncidentsVM = IncidentsVM;
window.IncidentsModule = IncidentsVM;
