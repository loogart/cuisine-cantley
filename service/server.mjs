import http from 'node:http';
import { Readable } from 'node:stream';
import { createHandler } from './contact.mjs';
const handle = createHandler();
const server = http.createServer({ maxHeaderSize: 8192, requestTimeout: 20000, headersTimeout: 10000 }, async (req, res) => {
  try {
    const request = new Request(`http://localhost${req.url}`, {
      method: req.method, headers: req.headers,
      ...(['GET', 'HEAD'].includes(req.method) ? {} : { body: Readable.toWeb(req), duplex: 'half' })
    });
    // Use the socket address; arbitrary forwarded headers are not trusted.
    const response = await handle(request, { ip: req.socket.remoteAddress || 'unknown' });
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end('{"ok":false,"error":"internal"}'); }
});
server.listen(Number(process.env.PORT || 8787), process.env.HOST || '127.0.0.1', () => console.log('Cuisine Cantley contact service listening'));
