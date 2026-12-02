// ScoutCare PH — Global XSS Sanitizer & Input Guard
// Prevents HTML injection, script execution, and layout-breaking spam across all user-editable fields.

const Sanitizer = {
  /**
   * Escape HTML special characters before rendering any untrusted/user-entered text in innerHTML.
   */
  escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')
      .replace(/`/g, '&#96;');
  },

  /**
   * Clean and normalize text input prior to saving (strips control chars, caps length, prevents emoji/symbol flooding).
   */
  cleanText(value, maxLength = 240) {
    if (value === null || value === undefined) return '';
    let str = String(value)
      // Remove ASCII control characters except standard newline/tab
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      // Strip zero-width joiner spam / directional overrides
      .replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
      .trim();

    // Limit consecutive non-alphanumeric symbol/emoji runs (> 5 repeated characters) to prevent layout stretching
    str = str.replace(/([^\w\s.,:;!?()\-\/+#₱@'"])\1{4,}/gu, '$1$1$1');

    if (str.length > maxLength) {
      str = str.slice(0, maxLength).trim();
    }
    return str;
  },

  /**
   * Restrict phone strings for tel: links to safe dialable characters.
   */
  safeTel(phone) {
    return String(phone || '').replace(/[^0-9+*#,;-]/g, '');
  },

  /**
   * Debounce helper for search bars and live calculators (default 250ms).
   */
  debounce(fn, delay = 250) {
    let timer = null;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }
};

window.Sanitizer = Sanitizer;
