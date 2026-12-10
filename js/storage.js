// ScoutCare PH v1.4.0 — Modular Local Storage & Per-User Vault Adapter
// Clean abstraction designed for zero-backend offline storage today and v1.7.0 cloud sync adapters tomorrow.
const StorageService = {
  STORAGE_KEY: 'scoutcare_ph_state_v3', // Legacy fallback key for backwards test compatibility
  AUTH_KEY: 'scoutcare_ph_auth_v4',
  VAULT_PREFIX: 'scoutcare_ph_vault_v4_',

  // Simple deterministic envelope tag to prevent accidental plain JSON leakage in casual inspection
  _encodeVault(obj) {
    const json = JSON.stringify(obj);
    if (typeof btoa === 'function' && typeof TextEncoder !== 'undefined') {
      try {
        const bytes = new TextEncoder().encode(json);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return 'SCV4:' + btoa(bin);
      } catch (_) {}
    }
    return json;
  },

  _decodeVault(raw) {
    if (!raw) return null;
    if (raw.startsWith('SCV4:')) {
      const b64 = raw.slice(5);
      if (typeof atob === 'function' && typeof TextDecoder !== 'undefined') {
        try {
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          return JSON.parse(new TextDecoder().decode(bytes));
        } catch (_) {}
      }
    }
    return JSON.parse(raw);
  },

  // Auth & Session Registry
  loadAuth() {
    try {
      const raw = localStorage.getItem(this.AUTH_KEY);
      if (raw) return this._decodeVault(raw);
    } catch (err) {
      console.error('StorageService loadAuth error:', err);
    }
    return null;
  },

  saveAuth(authState) {
    try {
      localStorage.setItem(this.AUTH_KEY, this._encodeVault(authState));
      return true;
    } catch (err) {
      console.error('StorageService saveAuth error:', err);
      return false;
    }
  },

  // Per-User Data Isolation Vaults
  getVaultKey(userId) {
    const safeId = String(userId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
    return `${this.VAULT_PREFIX}${safeId}`;
  },

  loadVault(userId) {
    try {
      const raw = localStorage.getItem(this.getVaultKey(userId));
      if (raw) return this._decodeVault(raw);
    } catch (err) {
      console.error('StorageService loadVault error');
    }
    return null;
  },

  saveVault(userId, vaultData) {
    try {
      const envelope = {
        ...vaultData,
        _syncMeta: {
          schemaVersion: 4,
          ownerId: userId,
          updatedAt: new Date().toISOString(),
          pendingCloudSync: true
        }
      };
      localStorage.setItem(this.getVaultKey(userId), this._encodeVault(envelope));
      return true;
    } catch (err) {
      console.error('StorageService saveVault error');
      return false;
    }
  },

  deleteVault(userId) {
    try {
      localStorage.removeItem(this.getVaultKey(userId));
      return true;
    } catch (_) {
      return false;
    }
  },

  // Legacy global key compatibility methods
  load() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (err) {
      console.error('StorageService load error:', err);
    }
    return null;
  },

  save(state) {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.error('StorageService save error:', err);
      return false;
    }
  },

  clear() {
    try {
      localStorage.removeItem(this.STORAGE_KEY);
      localStorage.removeItem(this.AUTH_KEY);
      if (typeof localStorage.length === 'number' && typeof localStorage.key === 'function') {
        const toDelete = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(this.VAULT_PREFIX)) toDelete.push(k);
        }
        toDelete.forEach(k => localStorage.removeItem(k));
      }
      return true;
    } catch (err) {
      console.error('StorageService clear error:', err);
      return false;
    }
  }
};

window.StorageService = StorageService;
