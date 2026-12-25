/**
 * Run tasks that share a key one after another. Used so that editing, linking and
 * submitting one draft cannot overlap. It works inside ONE server process; running
 * several instances would need MongoDB transactions instead.
 */
const queues = new Map();

export function withLock(key, task) {
  const previous = queues.get(key) || Promise.resolve();
  const run = previous.then(task, task);
  const tail = run.catch(() => {}).then(() => {
    if (queues.get(key) === tail) queues.delete(key);
  });
  queues.set(key, tail);
  return run;
}
