export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const bar = (v: number, label = ''): string =>
  `<span class="meterbar" ${label ? `role="img" aria-label="${esc(label)} ${Math.round(v * 100)}%"` : ''}><i style="width:${Math.round(v * 100)}%"></i></span>`;
