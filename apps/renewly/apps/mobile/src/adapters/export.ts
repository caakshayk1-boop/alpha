import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Item } from '@renewly/domain';
import type { Preferences } from '../data/preferences';

export type ExportKind = 'JSON' | 'CSV' | 'ICS';
const csvCell = (value: unknown) => {
  const raw = value == null ? '' : String(value);
  const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
};
const icsEscape = (value: string) => value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
function fold(line: string): string {
  const encoder = new TextEncoder(); let current = ''; const lines: string[] = [];
  for (const character of line) { if (encoder.encode(current + character).length > 73) { lines.push(current); current = ' '; } current += character; }
  lines.push(current); return lines.join('\r\n');
}
export function exportContent(items: Item[], preferences: Preferences, kind: ExportKind): string {
  if (kind === 'JSON') return JSON.stringify({ version: 1, mode: 'demo', items, preferences }, null, 2);
  if (kind === 'CSV') {
    const fields = ['id', 'title', 'expiresAt', 'timezone', 'amountMinor', 'currency', 'renewalCycle', 'status', 'provider', 'referenceNumber', 'notes'] as const;
    return [fields.map(csvCell).join(','), ...items.map(item => fields.map(field => csvCell(item[field])).join(','))].join('\r\n');
  }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Renewly//Local notebook//EN', 'CALSCALE:GREGORIAN', ...items.filter(item => item.expiresAt && item.status !== 'dismissed').flatMap(item => ['BEGIN:VEVENT', `UID:${item.id}@renewly.local`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${item.expiresAt!.replace(/-/g, '')}`, `SUMMARY:${icsEscape(item.title)}`, `DESCRIPTION:${icsEscape(`Local demo export. ${item.notes ?? ''}`)}`, 'END:VEVENT']), 'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}
export async function shareExport(items: Item[], preferences: Preferences, kind: ExportKind) {
  const content = exportContent(items, preferences, kind); const extension = kind.toLowerCase();
  const mimeType = { JSON: 'application/json', CSV: 'text/csv', ICS: 'text/calendar' }[kind];
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `renewly-demo.${extension}`; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); return;
  }
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is unavailable on this device.');
  const file = new File(Paths.cache, `renewly-demo.${extension}`);
  file.create({ overwrite: true }); file.write(content);
  try { await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: 'Export local Renewly notebook' }); }
  finally { file.delete(); }
}
