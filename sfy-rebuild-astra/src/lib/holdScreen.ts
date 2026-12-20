/** Release late grants too, even when the member already closed the timer. */
export function holdScreen(api: WakeLock | undefined, page: Document) {
  let current: WakeLockSentinel | undefined;
  let epoch = 0;
  function release() {
    epoch++;
    void current?.release().catch(() => {});
    current = undefined;
  }
  async function sync() {
    release();
    if (!api || page.visibilityState !== "visible") return;
    const request = epoch;
    try {
      const lock = await api.request("screen");
      if (request !== epoch) await lock.release();
      else current = lock;
    } catch { /* The timer remains usable in low power mode. */ }
  }
  void sync();
  page.addEventListener("visibilitychange",sync);
  return () => {
    page.removeEventListener("visibilitychange",sync);
    release();
  };
}
