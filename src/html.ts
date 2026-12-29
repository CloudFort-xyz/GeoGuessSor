const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ENTITIES[c])
export const safeUrl = (s: string) => (/^https?:\/\//.test(s) ? s : '')
export const number = (n: number) => n.toLocaleString('en-US')

export const pointsWord = (n: number) => (n === 1 ? 'point' : 'points')

export function distance(km: number): string {
  if (km < 1) return 'under 1 km'
  return `${number(km < 10 ? Math.round(km * 10) / 10 : Math.round(km))} km`
}
