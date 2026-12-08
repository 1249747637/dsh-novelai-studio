// One shared upstream budget for every card and Agent tool in this plugin instance.
export function createGenerationGate(getLimit) {
  let active = 0;
  const pending = [];
  function drain() {
    const limit = Math.max(1, Math.min(10, Math.floor(Number(getLimit()) || 5)));
    while (active < limit && pending.length) {
      const item = pending.shift();
      item.signal?.removeEventListener('abort', item.cancel);
      if (item.signal?.aborted) { item.reject(new DOMException('Cancelled', 'AbortError')); continue; }
      active++;
      let released = false;
      item.resolve(() => {
        if (released) return;
        released = true;
        active--;
        drain();
      });
    }
  }
  function acquire(signal) {
    if (signal?.aborted) return Promise.reject(new DOMException('Cancelled', 'AbortError'));
    return new Promise((resolve, reject) => {
      const item = { signal, resolve, reject, cancel: null };
      item.cancel = () => {
        const index = pending.indexOf(item);
        if (index < 0) return;
        pending.splice(index, 1);
        signal.removeEventListener('abort', item.cancel);
        reject(new DOMException('Cancelled', 'AbortError'));
      };
      pending.push(item);
      signal?.addEventListener('abort', item.cancel, { once: true });
      drain();
    });
  }
  return { acquire, drain };
}
