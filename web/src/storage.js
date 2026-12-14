// LocalStorage wrapper with an in-memory fallback (some WebViews restrict it).
export function createStorage(backend = globalThis.localStorage) {
  const memory = new Map();
  let usable = Boolean(backend);
  if (usable) {
    try {
      const probe = '__gitpet_probe__';
      backend.setItem(probe, '1');
      backend.removeItem(probe);
    } catch {
      usable = false;
    }
  }

  return {
    get(key) {
      try {
        return usable ? backend.getItem(key) : memory.get(key) ?? null;
      } catch {
        return memory.get(key) ?? null;
      }
    },
    set(key, value) {
      try {
        if (usable) backend.setItem(key, value);
        else memory.set(key, value);
      } catch {
        memory.set(key, value);
      }
    },
    remove(key) {
      try {
        if (usable) backend.removeItem(key);
        else memory.delete(key);
      } catch {
        memory.delete(key);
      }
    },
    get persistent() {
      return usable;
    },
  };
}
