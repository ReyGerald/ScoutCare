// ScoutCare PH — Kit Inventory ViewModel
const KitVM = {
  activeTab: 'inventory', // 'inventory' | 'gear' | 'shopping'
  activeCategory: 'All',
  gearCategory: 'All',
  filterStatus: 'all',
  sortBy: 'default', // 'default' | 'expiry_asc'
  searchQuery: '',
  expandedIds: new Set(),

  toggleDetails(id) {
    if (this.expandedIds.has(id)) this.expandedIds.delete(id);
    else this.expandedIds.add(id);
    this.renderActiveGridOnly();
  },

  init() {
    this.render();
    window.scoutState.subscribe(() => {
      if (window.App && window.App.currentView && window.App.currentView.startsWith('kit')) {
        this.render();
      }
    });
  },

  setTab(tab) {
    this.activeTab = tab;
    this.render();
  },

  setCategory(category) {
    this.activeCategory = category;
    this.render();
  },

  setFilterStatus(status) {
    this.filterStatus = status;
    this.render();
  },

  setSortBy(sort) {
    this.sortBy = sort;
    this.render();
  },

  _debouncedSearchRender: null,

  setSearch(query) {
    this.searchQuery = (query || '').toLowerCase().trim();
    const clearBtn = document.getElementById('kit-clear-search');
    if (clearBtn) clearBtn.style.display = this.searchQuery ? 'block' : 'none';
    if (!this._debouncedSearchRender) {
      this._debouncedSearchRender = window.Sanitizer
        ? window.Sanitizer.debounce(() => this.renderActiveGridOnly(), 250)
        : (() => this.renderActiveGridOnly());
    }
    this._debouncedSearchRender();
  },

  clearSearch() {
    this.searchQuery = '';
    const input = document.getElementById('kit-search-input');
    if (input) {
      input.value = '';
      input.focus();
    }
    const clearBtn = document.getElementById('kit-clear-search');
    if (clearBtn) clearBtn.style.display = 'none';
    this.renderActiveGridOnly();
  },

  renderActiveGridOnly() {
    if (this.activeTab === 'gear') {
      this.renderGearGridOnly();
    } else {
      this.renderItemsGridOnly();
    }
  },

  getFilteredGear() {
    const allGear = window.scoutState.getState().patrolGear || [];
    return allGear.filter(g => {
      if (this.gearCategory !== 'All' && g.category !== this.gearCategory) return false;
      if (this.searchQuery &&
          !g.name.toLowerCase().includes(this.searchQuery) &&
          !(g.assignedScout || '').toLowerCase().includes(this.searchQuery)) {
        return false;
      }
      return true;
    });
  },

  renderGearGridOnly() {
    const grid = document.getElementById('kit-gear-grid-container');
    if (!grid) {
      this.render();
      return;
    }
    const gear = this.getFilteredGear();
    grid.innerHTML = gear.length === 0 ? `
      <div class="glass-card empty-state-box">
        <div class="empty-icon">⛺</div>
        <h3>No Patrol Gear Found</h3>
        <p>Adjust your search or category filter, or add new quartermaster gear.</p>
      </div>
    ` : gear.map(g => this.renderGearCard(g)).join('');
  },

  renderItemsGridOnly() {
    const grid = document.getElementById('kit-items-grid-container');
    if (!grid) {
      this.render();
      return;
    }
    const filteredItems = this.getFilteredItems();
    grid.innerHTML = filteredItems.length === 0 ? `
      <div class="glass-card empty-state-box">
        <div class="empty-icon">🎒</div>
        <h3>No Supplies Found</h3>
        <p>Adjust your search, category, or status filter.</p>
        <button class="btn btn-outline" onclick="KitVM.resetFilters()">Clear Filters</button>
      </div>
    ` : filteredItems.map(item => this.renderItemCard(item)).join('');
  },

  getFilteredItems() {
    const items = [...window.scoutState.getState().kitItems];

    let filtered = items.filter(item => {
      if (this.activeCategory !== 'All' && item.category !== this.activeCategory) {
        return false;
      }
      if (this.searchQuery) {
        const q = this.searchQuery;
        const match =
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          (item.purpose || '').toLowerCase().includes(q) ||
          (item.intendedUse || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (this.filterStatus !== 'all') {
        const status = window.scoutState.getItemStatus(item);
        if (status !== this.filterStatus) return false;
      }
      return true;
    });

    if (this.sortBy === 'expiry_asc') {
      filtered.sort((a, b) => {
        if (!a.expiryDate && !b.expiryDate) return 0;
        if (!a.expiryDate) return 1;
        if (!b.expiryDate) return -1;
        return new Date(a.expiryDate) - new Date(b.expiryDate);
      });
    }

    return filtered;
  },

  render() {
    const container = document.getElementById('kit-inventory-view');
    if (!container) return;

    const stats = window.scoutState.getKitStats();
    const filteredItems = this.getFilteredItems();

    let gaugeColor = '#34C759';
    let gaugeLabel = 'Camp Ready';
    if (stats.readinessScore < 70) {
      gaugeColor = '#EF4444';
      gaugeLabel = 'Needs Attention';
    } else if (stats.readinessScore < 88) {
      gaugeColor = '#F59E0B';
      gaugeLabel = 'Partially Ready';
    }

    container.innerHTML = `
      <div class="screen-header" style="margin-bottom:0.55rem;">
        <div class="screen-title-group">
          <span class="badge-tag">🇵🇭 BSP First Aid Standard</span>
          <h1 class="screen-title">${window.I18n ? window.I18n.t('first_aid_kit') : 'First Aid Kit'}</h1>
        </div>
        <button class="btn btn-sm btn-primary" onclick="KitVM.openAddModal()">
          ➕ ${window.I18n ? window.I18n.t('add_item') : 'Add Item'}
        </button>
      </div>

      <!-- Compact Readiness Strip -->
      <div class="glass-card kit-readiness-banner compact-kit-banner">
        <div class="readiness-meter">
          <div class="readiness-circle readiness-circle-sm" style="background: conic-gradient(${gaugeColor} ${stats.readinessScore * 3.6}deg, rgba(255,255,255,0.15) 0deg);">
            <div class="readiness-inner">
              <span class="readiness-val">${stats.readinessScore}%</span>
              <span class="readiness-tag">Ready</span>
            </div>
          </div>
        </div>
        <div class="readiness-info">
          <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
            <span class="readiness-status-badge" style="background: ${gaugeColor}25; color: ${gaugeColor}; border: 1px solid ${gaugeColor}60;">${gaugeLabel}</span>
            <strong style="font-size:0.88rem;">${stats.total} Supplies</strong>
          </div>
          <div class="readiness-alert-chips">
            <button class="chip-alert ${this.filterStatus === 'Expired' ? 'active-chip' : ''} ${stats.expired > 0 ? 'chip-expired' : ''}" onclick="KitVM.setFilterStatus('${this.filterStatus === 'Expired' ? 'all' : 'Expired'}')">
              <strong>${stats.expired}</strong> Exp
            </button>
            <button class="chip-alert ${this.filterStatus === 'Expiring Soon' ? 'active-chip' : ''} ${stats.expiringSoon > 0 ? 'chip-expiring' : ''}" onclick="KitVM.setFilterStatus('${this.filterStatus === 'Expiring Soon' ? 'all' : 'Expiring Soon'}')">
              <strong>${stats.expiringSoon}</strong> Soon
            </button>
            <button class="chip-alert ${this.filterStatus === 'Need to Buy' ? 'active-chip' : ''} ${stats.needToBuy > 0 ? 'chip-low' : ''}" onclick="KitVM.setFilterStatus('${this.filterStatus === 'Need to Buy' ? 'all' : 'Need to Buy'}')">
              <strong>${stats.needToBuy}</strong> Buy
            </button>
            <button class="chip-alert ${this.filterStatus === 'Missing' ? 'active-chip' : ''} ${stats.missing > 0 ? 'chip-missing' : ''}" onclick="KitVM.setFilterStatus('${this.filterStatus === 'Missing' ? 'all' : 'Missing'}')">
              <strong>${stats.missing}</strong> Missing
            </button>
          </div>
        </div>
      </div>

      <!-- Tab Switcher: Medical Kit vs Patrol Gear vs Shopping List -->
      <div class="pill-group" style="margin-bottom:0.5rem;">
        <button class="pill-btn ${this.activeTab === 'inventory' ? 'active' : ''}" onclick="KitVM.setTab('inventory')">
          🎒 Medical (${stats.total})
        </button>
        <button class="pill-btn ${this.activeTab === 'gear' ? 'active' : ''}" onclick="KitVM.setTab('gear')">
          🏕️ Patrol Gear (${(window.scoutState.getState().patrolGear || []).length})
        </button>
        <button class="pill-btn ${this.activeTab === 'shopping' ? 'active' : ''}" onclick="KitVM.setTab('shopping')">
          🛒 ${window.I18n ? window.I18n.t('shopping_list') : 'Buy List'} (${stats.shoppingCount})
        </button>
      </div>

      ${this.activeTab === 'shopping' ? this.renderShoppingList() : this.activeTab === 'gear' ? this.renderQuartermasterTab() : this.renderInventoryTab(filteredItems)}
    `;
  },

  setGearCategory(cat) {
    this.gearCategory = cat;
    this.render();
  },

  renderQuartermasterTab() {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const medLowCount = (window.scoutState.getState().kitItems || []).filter(i => {
      const s = window.scoutState.getItemStatus(i);
      return s === 'Missing' || s === 'Need to Buy' || s === 'Expired';
    }).length;

    const categories = ['All', 'Camping', 'Navigation', 'Food'];
    const gear = this.getFilteredGear();

    return `
      <div class="glass-card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <h3>🏕️ Troop & Patrol Quartermaster Inventory</h3>
          <p class="text-muted">Tracks Camping, Navigation & Food stock, low-stock alerts, Scout borrower, return dates & offline QR tags. (${medLowCount} Medical alerts in Medical tab.)</p>
        </div>
        <button class="btn btn-sm btn-primary" onclick="KitVM.openAddGearModal()">➕ Add Patrol Gear</button>
      </div>

      <div class="kit-controls-bar" style="margin-bottom:0.65rem;">
        <div class="search-box" style="flex:1; position:relative;">
          <span class="search-icon" aria-hidden="true">🔍</span>
          <input type="search" id="kit-search-input" class="input-field input-search"
            placeholder="Search patrol gear or borrower..."
            value="${esc(this.searchQuery)}" oninput="KitVM.setSearch(this.value)">
          <button type="button" id="kit-clear-search" class="btn-clear-search"
            style="display:${this.searchQuery ? 'block' : 'none'};"
            aria-label="Clear search" onclick="KitVM.clearSearch()">✕</button>
        </div>
      </div>

      <div class="category-tabs-scroll">
        ${categories.map(cat => `
          <button class="category-tab ${this.gearCategory === cat ? 'active' : ''}" onclick="KitVM.setGearCategory('${cat}')">
            ${cat === 'All' ? 'All Patrol Gear' : cat === 'Camping' ? '⛺ Camping' : cat === 'Navigation' ? '🧭 Navigation' : '🍱 Food & Water'}
          </button>
        `).join('')}
        <button class="category-tab" onclick="KitVM.setTab('inventory')">🩹 View Medical (${medLowCount} alerts)</button>
      </div>

      <div class="kit-items-grid" id="kit-gear-grid-container">
        ${gear.length === 0 ? `
          <div class="glass-card empty-state-box">
            <div class="empty-icon">⛺</div>
            <h3>No Patrol Gear Found</h3>
            <p>Adjust your search or category filter, or add new quartermaster gear.</p>
          </div>
        ` : gear.map(g => this.renderGearCard(g)).join('')}
      </div>
    `;
  },

  renderGearCard(g) {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const cur = Number(g.quantity) || 0;
    const min = Number(g.minStock) || 1;
    const isLow = cur < min;
    const checkedOut = g.assignedScout && !g.assignedScout.includes('Quartermaster Store');
    const isOpen = this.expandedIds.has(g.id);

    return `
      <div class="glass-card kit-item-card kit-card-compact ${isLow ? 'card-low' : ''}">
        <div class="kit-item-header">
          <div style="flex:1; min-width:0;">
            <span class="kit-item-cat">${esc(g.category)}</span>
            <h4 class="kit-item-name" style="margin:0;">${esc(g.name)}</h4>
          </div>
          <span class="status-pill ${isLow ? 'status-missing' : 'status-ok'}">
            ${isLow ? '⚠️ Low' : '✅ Ready'}
          </span>
        </div>

        <div class="kit-item-meta-row" style="font-size:0.78rem; margin-bottom:0.35rem;">
          <span><strong>Qty:</strong> ${cur}/${min} ${esc(g.unit)}</span>
          <span><strong>By:</strong> ${esc(g.assignedScout || 'Store')}</span>
          <span class="badge-tag" style="margin:0;">${esc(g.condition || 'Good')}</span>
          ${g.returnDate ? `<span>📅 ${esc(g.returnDate)}</span>` : ''}
        </div>

        ${isOpen ? `
          <div class="kit-purpose-box" style="margin-bottom:0.4rem;">
            <div><strong>Latest Borrow Log:</strong> ${(g.borrowHistory && g.borrowHistory.length > 0) ? esc(g.borrowHistory[0]) : 'No borrow logs yet'}</div>
          </div>
        ` : ''}

        <div class="kit-item-actions" style="flex-wrap:wrap; gap:6px;">
          <div class="quantity-stepper">
            <button class="step-btn" aria-label="Decrease ${esc(g.name)}" onclick="KitVM.stepGearQty('${esc(g.id)}', -1)">−</button>
            <span class="step-val">${cur}</span>
            <button class="step-btn" aria-label="Increase ${esc(g.name)}" onclick="KitVM.stepGearQty('${esc(g.id)}', 1)">+</button>
          </div>
          <div class="btn-group-right" style="flex-wrap:wrap;">
            <button class="btn btn-sm btn-outline" onclick="KitVM.toggleDetails('${esc(g.id)}')">${isOpen ? '▴ Less' : '▾ Log'}</button>
            <button class="btn btn-sm btn-outline" onclick="KitVM.showGearQrModal('${esc(g.id)}')">📱</button>
            <button class="btn btn-sm btn-outline" onclick="KitVM.openConditionModal('${esc(g.id)}')">🔧</button>
            ${checkedOut ? `
              <button class="btn btn-sm btn-success" onclick="KitVM.returnGear('${esc(g.id)}')">↩️ Return</button>
            ` : `
              <button class="btn btn-sm btn-outline-light" onclick="KitVM.openCheckoutModal('${esc(g.id)}')">📤 Borrow</button>
            `}
            <button class="btn btn-sm btn-icon-danger" aria-label="Delete ${esc(g.name)}" onclick="KitVM.confirmDeleteGear('${esc(g.id)}')">🗑️</button>
          </div>
        </div>
      </div>
    `;
  },

  showGearQrModal(id) {
    const g = (window.scoutState.getState().patrolGear || []).find(item => item.id === id);
    if (!g) return;
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const payload = `GEAR|${g.id}|${g.name}|QTY:${g.quantity}/${g.minStock}|TO:${g.assignedScout || 'Store'}`;
    const svg = window.OfflineQR ? window.OfflineQR.toSvg(payload, 160) : '';
    const histHtml = (g.borrowHistory || []).map(h => `<li><small>${esc(h)}</small></li>`).join('') || '<li><small>No borrow history yet.</small></li>';

    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="kit-modal">
        <div class="modal-card glass-modal" style="text-align:center;">
          <div class="modal-header">
            <h3>📱 Patrol Gear QR & History</h3>
            <button class="modal-close" aria-label="Close" onclick="KitVM.closeModal()">✕</button>
          </div>
          <h4>${esc(g.name)}</h4>
          <p class="text-muted">${esc(g.category)} • Current: ${g.quantity} ${esc(g.unit)}</p>
          <div style="margin:0.8rem auto;">${svg}</div>
          <div style="text-align:left; background:rgba(0,0,0,0.2); padding:8px 12px; border-radius:8px; max-height:130px; overflow-y:auto;">
            <strong style="font-size:0.8rem;">📜 Borrow History:</strong>
            <ul style="padding-left:16px; margin-top:4px;">${histHtml}</ul>
          </div>
          <div class="modal-footer">
            <button class="btn btn-primary" onclick="KitVM.closeModal()">Done</button>
          </div>
        </div>
      </div>
    `;
  },

  openCheckoutModal(id) {
    if (window.AuthService && (window.scoutState.getState().settings?.pinLockEnabled !== false) && !window.AuthService.isPinUnlocked('leader')) {
      window.AuthService.requirePin('leader', 'Issue / Edit Troop Quartermaster Records', () => this.openCheckoutModal(id));
      return;
    }
    const g = (window.scoutState.getState().patrolGear || []).find(item => item.id === id);
    if (!g) return;
    const state = window.scoutState.getState();
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const phToday = new Date(Date.now() + (8 * 60 * 60 * 1000)).toISOString().split('T')[0];
    const defaultReturn = g.returnDate || state.campoutInfo?.date || phToday;
    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="kit-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>📤 Issue: ${esc(g.name)}</h3>
            <button class="modal-close" aria-label="Close" onclick="KitVM.closeModal()">✕</button>
          </div>
          <form onsubmit="KitVM.handleCheckoutSubmit(event, '${esc(id)}')">
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="gear-borrower">Scout / Patrol *</label>
                <input type="text" id="gear-borrower" class="input-field" required value="${esc(state.currentUser?.name || 'Scout')}">
              </div>
              <div class="form-group">
                <label class="form-label" for="gear-return">Return Date *</label>
                <input type="date" id="gear-return" class="input-field" required value="${esc(defaultReturn)}">
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="KitVM.closeModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">Confirm Issue</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  handleCheckoutSubmit(e, id) {
    e.preventDefault();
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const scout = clean(document.getElementById('gear-borrower').value, 80);
    const retDate = document.getElementById('gear-return').value;
    if (!scout) return;
    window.scoutState.checkoutPatrolGear(id, scout, retDate);
    this.closeModal();
    if (window.App) window.App.showToast(`Issued gear to ${scout}.`, 'success');
  },

  stepGearQty(id, delta) {
    const run = () => window.scoutState.stepPatrolGearQty(id, delta);
    if (window.AuthService && (window.scoutState.getState().settings?.pinLockEnabled !== false) && !window.AuthService.isPinUnlocked('leader')) {
      window.AuthService.requirePin('leader', 'Adjust Troop Quartermaster Stock', run);
      return;
    }
    run();
  },

  returnGear(id) {
    const run = () => {
      window.scoutState.returnPatrolGear(id);
      if (window.App) window.App.showToast('Patrol gear marked returned to Quartermaster Store!', 'success');
    };
    if (window.AuthService && (window.scoutState.getState().settings?.pinLockEnabled !== false) && !window.AuthService.isPinUnlocked('leader')) {
      window.AuthService.requirePin('leader', 'Return Patrol Quartermaster Gear', run);
      return;
    }
    run();
  },

  openConditionModal(id) {
    if (window.AuthService && (window.scoutState.getState().settings?.pinLockEnabled !== false) && !window.AuthService.isPinUnlocked('leader')) {
      window.AuthService.requirePin('leader', 'Update Patrol Gear Condition', () => this.openConditionModal(id));
      return;
    }
    const g = (window.scoutState.getState().patrolGear || []).find(item => item.id === id);
    if (!g) return;
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="kit-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>🔧 Condition: ${esc(g.name)}</h3>
            <button class="modal-close" aria-label="Close" onclick="KitVM.closeModal()">✕</button>
          </div>
          <form onsubmit="KitVM.handleConditionSubmit(event, '${esc(id)}')">
            <div class="form-group">
              <label class="form-label" for="gear-cond-select">Equipment Condition *</label>
              <select id="gear-cond-select" class="input-field" required>
                <option value="Good" ${(g.condition || 'Good') === 'Good' ? 'selected' : ''}>✅ Good / Camp Ready</option>
                <option value="Needs Repair" ${g.condition === 'Needs Repair' ? 'selected' : ''}>⚠️ Needs Repair</option>
                <option value="Damaged" ${g.condition === 'Damaged' ? 'selected' : ''}>❌ Damaged / Replace</option>
              </select>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="KitVM.closeModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">Save Condition</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  handleConditionSubmit(e, id) {
    e.preventDefault();
    const cond = document.getElementById('gear-cond-select')?.value || 'Good';
    window.scoutState.updatePatrolGearCondition(id, cond);
    this.closeModal();
    if (window.App) window.App.showToast(`Condition updated: ${cond}`, 'success');
  },

  openAddGearModal() {
    if (window.AuthService && (window.scoutState.getState().settings?.pinLockEnabled !== false) && !window.AuthService.isPinUnlocked('leader')) {
      window.AuthService.requirePin('leader', 'Add Troop Quartermaster Record', () => this.openAddGearModal());
      return;
    }
    document.getElementById('modal-container').innerHTML = `
      <div class="modal-overlay" id="kit-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>➕ Add Quartermaster Gear</h3>
            <button class="modal-close" aria-label="Close" onclick="KitVM.closeModal()">✕</button>
          </div>
          <form onsubmit="KitVM.handleAddGearSubmit(event)">
            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label" for="pg-name">Item Name *</label>
                <input type="text" id="pg-name" class="input-field" required placeholder="e.g. Headlamp, Trail Rice">
              </div>
              <div class="form-group">
                <label class="form-label" for="pg-cat">Category</label>
                <select id="pg-cat" class="input-field">
                  <option value="Camping">Camping</option>
                  <option value="Navigation">Navigation</option>
                  <option value="Food">Food</option>
                </select>
              </div>
            </div>
            <div class="form-row-3">
              <div class="form-group">
                <label class="form-label" for="pg-qty">Qty</label>
                <input type="number" id="pg-qty" class="input-field" value="2" min="0" required>
              </div>
              <div class="form-group">
                <label class="form-label" for="pg-min">Min Stock</label>
                <input type="number" id="pg-min" class="input-field" value="2" min="1" required>
              </div>
              <div class="form-group">
                <label class="form-label" for="pg-unit">Unit</label>
                <input type="text" id="pg-unit" class="input-field" value="pcs" required>
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="KitVM.closeModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">Add Gear</button>
            </div>
          </form>
        </div>
      </div>
    `;
  },

  handleAddGearSubmit(e) {
    e.preventDefault();
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const name = clean(document.getElementById('pg-name').value, 100);
    if (!name) return;
    window.scoutState.addPatrolGear({
      name,
      category: document.getElementById('pg-cat').value,
      quantity: parseInt(document.getElementById('pg-qty').value, 10) || 0,
      minStock: parseInt(document.getElementById('pg-min').value, 10) || 1,
      unit: clean(document.getElementById('pg-unit').value, 24) || 'pcs'
    });
    this.closeModal();
    if (window.App) window.App.showToast(`Added ${name} to Patrol Gear!`, 'success');
  },

  renderInventoryTab(filteredItems) {
    return `
      <!-- Collapsible Medical Officer Advisory (Keeps items visible immediately) -->
      <details class="compact-advisory mb-2">
        <summary>⚕️ <strong>Medical Officer Policy:</strong> Reviewed with Camp Medical Officer • No Aspirin for minors</summary>
        <p style="font-size:0.78rem; margin-top:4px;">Medicine selection must be reviewed by the Camp Medical Officer or licensed healthcare professional according to Scouts' ages, allergies, and parental consent. <strong>No Aspirin for minors; no routine antibiotics.</strong></p>
      </details>

      <!-- Search and Sort -->
      <div class="kit-controls-bar">
        <div class="search-and-actions">
          <div class="search-input-wrapper">
            <span class="search-icon" aria-hidden="true">🔍</span>
            <input type="text" id="kit-search-input" class="input-field"
              aria-label="Search first-aid kit items"
              placeholder="Search Betadine, Biogesic, Hydrite, DEET..."
              value="${window.Sanitizer ? window.Sanitizer.escapeHtml(this.searchQuery) : this.searchQuery}"
              oninput="KitVM.setSearch(this.value)">
            <button id="kit-clear-search" class="btn-clear" aria-label="Clear kit search"
              style="display:${this.searchQuery ? 'block' : 'none'};" onclick="KitVM.clearSearch()">✕</button>
          </div>
          <select class="input-field sort-select" aria-label="Sort kit items" onchange="KitVM.setSortBy(this.value)">
            <option value="default" ${this.sortBy === 'default' ? 'selected' : ''}>Sort: Default</option>
            <option value="expiry_asc" ${this.sortBy === 'expiry_asc' ? 'selected' : ''}>Sort: Soonest Exp</option>
          </select>
        </div>
      </div>

      <!-- Category Tabs -->
      <div class="category-tabs-scroll" style="margin-bottom:0.5rem;">
        ${['All', 'Wound Care and Bandaging', 'Medicines and Health Supplies', 'Philippine Outdoor & Tropical Supplies'].map(cat => `
          <button class="category-tab ${this.activeCategory === cat ? 'active' : ''}" onclick="KitVM.setCategory('${cat}')">
            ${cat === 'All' ? 'All' : cat.replace(' and Bandaging', '').replace(' and Health Supplies', '').replace('Philippine Outdoor & Tropical Supplies', 'PH Outdoor')}
          </button>
        `).join('')}
      </div>

      <!-- Compact Scannable Items List -->
      <div class="kit-items-grid" id="kit-items-grid-container">
        ${filteredItems.length === 0 ? `
          <div class="glass-card empty-state-box">
            <div class="empty-icon">🎒</div>
            <h3>No Supplies Found</h3>
            <p>Adjust your search, category, or status filter.</p>
            <button class="btn btn-outline" onclick="KitVM.resetFilters()">Clear Filters</button>
          </div>
        ` : filteredItems.map(item => this.renderItemCard(item)).join('')}
      </div>
    `;
  },

  confirmDeleteGear(id) {
    const run = () => {
      const g = (window.scoutState.getState().patrolGear || []).find(item => item.id === id);
      if (confirm(`Remove "${g ? g.name : 'gear'}" from Patrol Quartermaster stock?`)) {
        window.scoutState.deletePatrolGear(id);
        if (window.App) window.App.showToast('Patrol gear removed.', 'info');
      }
    };
    if (window.AuthService && (window.scoutState.getState().settings?.pinLockEnabled !== false) && !window.AuthService.isPinUnlocked('leader')) {
      window.AuthService.requirePin('leader', 'Remove Patrol Quartermaster Gear', run);
      return;
    }
    run();
  },

  renderItemCard(item) {
    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const status = window.scoutState.getItemStatus(item);
    const req = item.requiredQuantity || item.minQuantity || 1;
    const shortage = Math.max(0, req - item.quantity);
    const isOpen = this.expandedIds.has(item.id);

    let statusClass = 'status-ok';
    let cardHighlight = '';
    if (status === 'Expired') { statusClass = 'status-expired'; cardHighlight = 'card-expired'; }
    else if (status === 'Missing') { statusClass = 'status-missing'; cardHighlight = 'card-missing'; }
    else if (status === 'Need to Buy') { statusClass = 'status-low'; cardHighlight = 'card-low'; }
    else if (status === 'Expiring Soon') { statusClass = 'status-expiring'; cardHighlight = 'card-low'; }

    return `
      <div class="glass-card kit-item-card kit-card-compact ${cardHighlight}">
        <div class="kit-item-header">
          <div style="flex:1; min-width:0;">
            <span class="kit-item-cat">${esc(item.category)}</span>
            <h4 class="kit-item-name" style="margin:0;">${esc(item.name)}</h4>
          </div>
          <span class="status-pill ${statusClass}">${esc(status)}</span>
        </div>

        <div class="kit-item-meta-row" style="font-size:0.78rem; margin-bottom:0.35rem;">
          <span><strong>Qty:</strong> ${item.quantity}/${req} ${esc(item.unit)}</span>
          ${shortage > 0 ? `<span class="text-danger"><strong>-${shortage}</strong></span>` : ''}
          ${item.expiryDate ? `<span>Exp: <strong class="${status === 'Expired' ? 'text-danger' : ''}">${esc(item.expiryDate)}</strong></span>` : ''}
          <span>📍 ${esc(item.location || 'Main Kit')}</span>
        </div>

        ${isOpen ? `
          <div class="kit-purpose-box" style="margin-bottom:0.4rem;">
            <div><strong>Purpose:</strong> ${esc(item.purpose || item.intendedUse || 'First aid supply')}</div>
            ${item.howToUse ? `<div class="how-to-use-text"><strong>Safe Use:</strong> ${esc(item.howToUse)}</div>` : ''}
            ${item.isMedicine ? `
              <div class="med-audit-meta">
                <div><strong>Storage:</strong> ${esc(item.storageInstructions || 'Room temp')} • <strong>Age:</strong> ${esc(item.ageRestrictions || 'Check label')}</div>
                <div><strong>Allergy:</strong> ${esc(item.allergyWarnings || 'None noted')}</div>
                <div><strong>Consent:</strong> ${esc(item.parentConsent || 'Required')} • <strong>Med Officer:</strong> ${esc(item.medOfficerApproval || 'Pending')}</div>
                ${item.maxDailyDose ? `<div class="text-warning"><strong>⚠️ Max Dose:</strong> ${esc(item.maxDailyDose)}</div>` : ''}
              </div>
            ` : ''}
            ${item.notes ? `<div class="text-muted" style="margin-top:3px;"><small>Note: ${esc(item.notes)}</small></div>` : ''}
          </div>
        ` : ''}

        <div class="kit-item-actions">
          <div class="quantity-stepper">
            <button class="step-btn" aria-label="Decrease quantity of ${esc(item.name)}" onclick="KitVM.stepQuantity('${esc(item.id)}', -1)">−</button>
            <span class="step-val">${item.quantity}</span>
            <button class="step-btn" aria-label="Increase quantity of ${esc(item.name)}" onclick="KitVM.stepQuantity('${esc(item.id)}', 1)">+</button>
          </div>
          <div class="btn-group-right">
            <button class="btn btn-sm btn-outline" onclick="KitVM.toggleDetails('${esc(item.id)}')">${isOpen ? '▴ Less' : 'ℹ️ Info'}</button>
            <button class="btn btn-sm btn-outline" onclick="KitVM.openEditModal('${esc(item.id)}')">✏️</button>
            <button class="btn btn-sm btn-icon-danger" aria-label="Delete ${esc(item.name)}" onclick="KitVM.confirmDelete('${esc(item.id)}')">🗑️</button>
          </div>
        </div>
      </div>
    `;
  },

  renderShoppingList() {
    const items = window.scoutState.getState().kitItems;
    const needed = items.filter(item => {
      const s = window.scoutState.getItemStatus(item);
      return s === 'Missing' || s === 'Need to Buy' || s === 'Expired';
    });

    if (needed.length === 0) {
      return `
        <div class="glass-card empty-state-box">
          <div class="empty-icon">🎉</div>
          <h3>Shopping List Complete!</h3>
          <p>All Philippine first-aid supplies and medicines are stocked and unexpired.</p>
        </div>
      `;
    }

    return `
      <div class="glass-card">
        <div class="card-header-flex">
          <div>
            <h3>🛒 Automated Replenishment Shopping List</h3>
            <p class="text-muted">Items below are Missing, Short, or Expired. Tap "Mark Purchased" to restock automatically.</p>
          </div>
          <button class="btn btn-sm btn-outline" onclick="window.print()">🖨️ Print</button>
        </div>

        <div class="shopping-list-cards">
          ${(() => {
            const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
            return needed.map(item => {
            const status = window.scoutState.getItemStatus(item);
            const req = item.requiredQuantity || item.minQuantity || 1;
            const buyQty = status === 'Expired' ? req : Math.max(1, req - item.quantity);

            return `
              <div class="shopping-row">
                <div class="shopping-info">
                  <span class="status-pill ${status === 'Expired' ? 'status-expired' : status === 'Missing' ? 'status-missing' : 'status-low'}">${esc(status)}</span>
                  <strong>${esc(item.name)}</strong>
                  <small class="text-muted">Buy: ${buyQty} ${esc(item.unit)} • ${esc(item.category)}</small>
                </div>
                <button class="btn btn-sm btn-success" onclick="KitVM.markPurchased('${esc(item.id)}')">
                  ✅ ${window.I18n ? window.I18n.t('mark_purchased') : 'Mark Purchased'}
                </button>
              </div>
            `;
          }).join(''); })()}
        </div>
      </div>
    `;
  },

  markPurchased(id) {
    window.scoutState.markItemPurchased(id);
    if (window.App) window.App.showToast('Item marked as purchased and inventory updated!', 'success');
  },

  stepQuantity(id, delta) {
    const item = window.scoutState.getState().kitItems.find(i => i.id === id);
    if (!item) return;
    const newQty = Math.max(0, item.quantity + delta);
    window.scoutState.updateKitItem(id, { quantity: newQty });
    if (window.App) window.App.showToast(`Updated ${item.name} to ${newQty} ${item.unit}.`, 'info');
  },

  resetFilters() {
    this.activeCategory = 'All';
    this.filterStatus = 'all';
    this.sortBy = 'default';
    this.searchQuery = '';
    this.render();
  },

  openAddModal() {
    this.openEditModal(null);
  },

  openEditModal(itemId) {
    const isEdit = !!itemId;
    const item = isEdit
      ? window.scoutState.getState().kitItems.find(i => i.id === itemId)
      : {
          name: '',
          category: this.activeCategory !== 'All' ? this.activeCategory : 'Wound Care and Bandaging',
          requiredQuantity: 2,
          quantity: 0,
          unit: 'pcs',
          expiryDate: '',
          location: 'Main Medical Compartment',
          purpose: '',
          howToUse: '',
          notes: ''
        };

    const esc = window.Sanitizer ? window.Sanitizer.escapeHtml : (s => String(s || ''));
    const modalHtml = `
      <div class="modal-overlay" id="kit-modal">
        <div class="modal-card glass-modal">
          <div class="modal-header">
            <h3>${isEdit ? 'Edit Supply Item' : 'Add First-Aid Supply'}</h3>
            <button class="modal-close" aria-label="Close" onclick="KitVM.closeModal()">✕</button>
          </div>
          <form onsubmit="KitVM.handleFormSubmit(event, '${esc(itemId || '')}')">
            <div class="form-group">
              <label class="form-label">Item Name *</label>
              <input type="text" id="supply-name" class="input-field" required placeholder="e.g. Betadine 10% Solution" value="${esc(item.name)}">
            </div>

            <div class="form-group">
              <label class="form-label">Category *</label>
              <select id="supply-category" class="input-field" required>
                ${['Wound Care and Bandaging', 'Medicines and Health Supplies', 'Philippine Outdoor & Tropical Supplies'].map(c => `
                  <option value="${esc(c)}" ${item.category === c ? 'selected' : ''}>${esc(c)}</option>
                `).join('')}
              </select>
            </div>

            <div class="form-row-3">
              <div class="form-group">
                <label class="form-label">Required Qty *</label>
                <input type="number" id="supply-req-qty" class="input-field" required min="1" value="${item.requiredQuantity || item.minQuantity || 1}">
              </div>
              <div class="form-group">
                <label class="form-label">Available Qty *</label>
                <input type="number" id="supply-qty" class="input-field" required min="0" value="${item.quantity}">
              </div>
              <div class="form-group">
                <label class="form-label">Unit</label>
                <input type="text" id="supply-unit" class="input-field" value="${esc(item.unit || 'pcs')}">
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Expiration Date</label>
                <input type="date" id="supply-expiry" class="input-field" value="${esc(item.expiryDate || '')}">
              </div>
              <div class="form-group">
                <label class="form-label">Storage Location</label>
                <input type="text" id="supply-location" class="input-field" value="${esc(item.location || '')}">
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Purpose / Intended Use</label>
              <textarea id="supply-purpose" class="input-field" rows="2">${esc(item.purpose || item.intendedUse || '')}</textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Notes</label>
              <input type="text" id="supply-notes" class="input-field" value="${esc(item.notes || '')}">
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-outline" onclick="KitVM.closeModal()">Cancel</button>
              <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Supply'}</button>
            </div>
          </form>
        </div>
      </div>
    `;

    document.getElementById('modal-container').innerHTML = modalHtml;
  },

  handleFormSubmit(event, itemId) {
    event.preventDefault();
    const clean = window.Sanitizer ? window.Sanitizer.cleanText.bind(window.Sanitizer) : (s => String(s || '').trim());
    const name = clean(document.getElementById('supply-name').value, 120);
    const category = document.getElementById('supply-category').value;
    const requiredQuantity = parseInt(document.getElementById('supply-req-qty').value, 10) || 1;
    const quantity = parseInt(document.getElementById('supply-qty').value, 10) || 0;
    const unit = clean(document.getElementById('supply-unit').value, 24) || 'pcs';
    const expiryDate = document.getElementById('supply-expiry').value;
    const location = clean(document.getElementById('supply-location').value, 100);
    const purpose = clean(document.getElementById('supply-purpose').value, 260);
    const notes = clean(document.getElementById('supply-notes').value, 240);

    if (!name) return;

    const payload = {
      name,
      category,
      requiredQuantity,
      minQuantity: requiredQuantity,
      quantity,
      unit,
      expiryDate,
      location,
      purpose,
      notes,
      isMedicine: category === 'Medicines and Health Supplies'
    };

    if (itemId) {
      window.scoutState.updateKitItem(itemId, payload);
      if (window.App) window.App.showToast(`Updated ${name}!`, 'success');
    } else {
      window.scoutState.addKitItem(payload);
      if (window.App) window.App.showToast(`Added ${name} to kit!`, 'success');
    }

    this.closeModal();
  },

  confirmDelete(id) {
    const item = window.scoutState.getState().kitItems.find(i => i.id === id);
    const label = item ? item.name : 'this item';
    if (confirm(`Remove "${label}" from your First-Aid Kit?`)) {
      window.scoutState.deleteKitItem(id);
      if (window.App) window.App.showToast(`Removed ${label}.`, 'info');
    }
  },

  closeModal() {
    const modal = document.getElementById('kit-modal');
    if (modal) modal.remove();
  }
};

window.KitVM = KitVM;
window.KitModule = KitVM;
