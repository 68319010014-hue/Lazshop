/**
 * Race a promise against a timeout (default 5 seconds) to prevent infinite loading.
 * @template T
 * @param {Promise<T>} promise
 * @param {number} [ms=5000]
 * @param {string} [message='การเชื่อมต่อฐานข้อมูลใช้เวลานานเกินไป']
 * @returns {Promise<T>}
 */
export function withTimeout(
  promise,
  ms = 5000,
  message = 'การเชื่อมต่อฐานข้อมูลใช้เวลานานเกินไป'
) {
  let timerId;
  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      reject(new Error(message));
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timerId);
  });
}
