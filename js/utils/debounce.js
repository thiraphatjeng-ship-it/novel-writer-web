/**
 * debounce — รวมการเรียกฟังก์ชันถี่ ๆ ให้เหลือครั้งเดียวหลังหยุดเรียก
 * มี .flush() สำหรับบังคับบันทึกทันที (ใช้ตอนออกจากหน้า) และ .pending()
 */
export function debounce(fn, wait = 300) {
  let timer = null;
  let lastArgs = [];

  function debounced(...args) {
    lastArgs = args;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...lastArgs);
    }, wait);
  }

  debounced.flush = async () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = null;
    await fn(...lastArgs);
  };

  debounced.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  debounced.pending = () => timer !== null;

  return debounced;
}

/**
 * throttle — เรียกได้ไม่เกินหนึ่งครั้งต่อช่วงเวลา
 */
export function throttle(fn, wait = 120) {
  let lastRun = 0;
  let trailing = null;

  return function throttled(...args) {
    const now = Date.now();
    const remaining = wait - (now - lastRun);
    if (remaining <= 0) {
      lastRun = now;
      fn(...args);
      return;
    }
    if (trailing) clearTimeout(trailing);
    trailing = setTimeout(() => {
      lastRun = Date.now();
      trailing = null;
      fn(...args);
    }, remaining);
  };
}
