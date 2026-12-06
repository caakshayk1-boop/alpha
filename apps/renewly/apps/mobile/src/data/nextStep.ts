import { daysBetween, type Item } from '@renewly/domain';

// Dates determine priority. Never infer a missing date or treat a suggestion as a saved action.
export function nextStep(items: Item[], today: string): Item | undefined {
  const active = items.filter(item => item.status !== 'dismissed');
  const dated = active.filter(item => item.expiresAt).sort((a, b) => a.expiresAt!.localeCompare(b.expiresAt!) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  return dated.find(item => daysBetween(today, item.expiresAt!) <= 0) ?? active.find(item => !item.expiresAt) ?? dated[0];
}
