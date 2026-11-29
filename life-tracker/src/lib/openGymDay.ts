/** Strict, private, transient display of an OpenGym workout day. */
export interface OpenGymActivity {
  id: string; day: string; title: string;
  durationSeconds: number | null; exerciseCount: number; completedSets: number;
}
export interface OpenGymDay { day: string; rev: number; items: OpenGymActivity[]; }
export function isOpenGymDay(day: unknown): day is string {
  if (typeof day !== 'string' || !/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/.test(day)) return false;
  const [y,m,d] = day.split('-').map(Number), v = new Date(Date.UTC(y,m-1,d));
  return v.getUTCFullYear()===y && v.getUTCMonth()===m-1 && v.getUTCDate()===d;
}
const isObject = (x: unknown): x is Record<string,unknown> =>
  typeof x==='object' && x!==null && !Array.isArray(x);
export function parseOpenGymDay(raw: unknown, day: string): OpenGymDay {
  if (!isOpenGymDay(day) || !isObject(raw) || raw.day!==day
    || !Number.isSafeInteger(raw.rev) || (raw.rev as number)<0
    || !Array.isArray(raw.items) || raw.items.length>100) throw Error('OpenGym data invalid');
  const seen = new Set<string>();
  const items = raw.items.map((value: unknown): OpenGymActivity => {
    if (!isObject(value) || typeof value.id!=='string'
      || !/^[A-Za-z0-9_-]{1,120}$/.test(value.id)
      || value.day!==day || typeof value.title!=='string' || !value.title.trim() || value.title.length>200
      || !(value.durationSeconds===null || (Number.isSafeInteger(value.durationSeconds)
          && (value.durationSeconds as number)>=0 && (value.durationSeconds as number)<=86400))
      || !Number.isSafeInteger(value.exerciseCount) || (value.exerciseCount as number)<0 || (value.exerciseCount as number)>80
      || !Number.isSafeInteger(value.completedSets) || (value.completedSets as number)<0 || (value.completedSets as number)>8000
      || seen.has(value.id)) throw Error('OpenGym workout invalid');
    seen.add(value.id);
    return { id:value.id, day, title:value.title,
      durationSeconds:value.durationSeconds as number|null,
      exerciseCount:value.exerciseCount as number, completedSets:value.completedSets as number };
  });
  return { day, rev:raw.rev as number, items };
}
