export const db = new Map();
const watchers = new Map();
let queue = Promise.resolve();
export function doc(_db, ...parts) { return parts.join('/'); }
export function serverTimestamp() { return { seconds: 1 }; }
export function increment(value) { return { __increment: value }; }
const snapshot = (path) => ({ exists: () => db.has(path), data: () => structuredClone(db.get(path)) });
function notify(path) { for (const fn of watchers.get(path) || []) fn(snapshot(path)); }
export function onSnapshot(path, next) {
  const listeners = watchers.get(path) || new Set(); listeners.add(next); watchers.set(path, listeners);
  queueMicrotask(() => next(snapshot(path)));
  return () => listeners.delete(next);
}
export async function setDoc(path, data) { db.set(path, structuredClone(data)); notify(path); }
export function reset() { db.clear(); }
export function runTransaction(_db, callback) {
  const task = queue.then(async () => {
    const pending = [];
    const result = await callback({
      get: async (path) => snapshot(path),
      set: (path, data) => pending.push([path, data]),
      update: (path, data) => {
        if (!db.has(path)) throw new Error('Missing user');
        const next = { ...db.get(path) };
        for (const [key, value] of Object.entries(data)) next[key] = value?.__increment !== undefined ? (next[key] || 0) + value.__increment : value;
        pending.push([path, next]);
      },
    });
    for (const [path, data] of pending) db.set(path, structuredClone(data));
    for (const [path] of pending) notify(path);
    return result;
  });
  queue = task.catch(() => {});
  return task;
}
