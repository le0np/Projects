// Server-Sent Events hub for till clients.
export function createHub({ onConnect = () => {}, onDisconnect = () => {}, heartbeatMs = 25_000 } = {}) {
  const clients = new Set();
  if (heartbeatMs > 0) {
    setInterval(() => {
      for (const raw of clients) raw.write(': ping\n\n');
    }, heartbeatMs).unref();
  }
  return {
    add(raw) {
      raw.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      raw.write('retry: 3000\n\n');
      clients.add(raw);
      onConnect();
      raw.on('close', () => {
        if (clients.delete(raw)) onDisconnect();
      });
    },
    broadcast(event, data) {
      const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
      for (const raw of clients) raw.write(frame);
    },
    // Ends every open stream so the server can shut down at once.
    closeAll() {
      for (const raw of clients) raw.end();
      clients.clear();
    },
    size: () => clients.size,
  };
}
