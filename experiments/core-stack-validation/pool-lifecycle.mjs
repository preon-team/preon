/** Register before the pool creates its first connection. */
export function trackPoolShutdown(pool) {
  const clients = new Map();
  pool.on('connect', client => {
    clients.set(client, Promise.withResolvers());
  });
  pool.on('remove', client => {
    clients.get(client)?.resolve();
    clients.delete(client);
  });

  return async function closePool() {
    await pool.end();
    // pg-pool can resolve end() once its client list is empty, before the
    // asynchronous client.end() callbacks emit remove for every connection.
    await Promise.all(Array.from(clients.values(), ({ promise }) => promise));
  };
}
