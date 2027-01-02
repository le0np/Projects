export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Replaces {{KEY}} placeholders; values are inserted as-is (already HTML).
export const fill = (template, values) => template.replace(/\{\{([A-Z_]+)\}\}/g, (_, k) => values[k] ?? '');
