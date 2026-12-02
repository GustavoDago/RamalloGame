import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT) || 3000;

const PUBLIC_FILES = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/styles.css', 'styles.css'],
  ['/dist/app.js', path.join('dist', 'app.js')]
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function getLanIPv4Addresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];

  for (const [ifaceName, entries] of Object.entries(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      const isIPv4 = entry.family === 'IPv4' || entry.family === 4;
      if (!isIPv4 || entry.internal || entry.address.startsWith('169.254.')) continue;
      addresses.push({ ifaceName, address: entry.address });
    }
  }

  return addresses;
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Método no permitido');
    return;
  }

  const rawPath = (req.url || '/').split('?')[0];
  let requestPath;
  try {
    requestPath = decodeURIComponent(rawPath);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Ruta inválida');
    return;
  }

  if (requestPath === '/favicon.ico') {
    res.writeHead(204);
    res.end();
    return;
  }

  const relativePath = PUBLIC_FILES.get(requestPath);
  if (!relativePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(`Recurso no disponible: ${requestPath}`);
    return;
  }

  const filePath = path.resolve(__dirname, relativePath);

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Archivo no encontrado: ${relativePath}`);
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Error interno del servidor');
      }
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache'
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(content);
  });
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n[ERROR] El puerto ${PORT} ya está en uso.`);
    console.error('Cerrá la otra ventana del servidor o iniciá con otro puerto (ej. set PORT=3001).');
    process.exit(1);
  }
  console.error('\n[ERROR] No se pudo iniciar el servidor:', err.message);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const lanAddresses = getLanIPv4Addresses();
  console.log('==============================================================');
  console.log(' Simulador del Partido de Ramallo - Servidor Escolar en Red');
  console.log('==============================================================');
  console.log(` En esta PC:        http://localhost:${PORT}`);
  if (lanAddresses.length > 0) {
    console.log(' Para los alumnos (misma red escolar):');
    for (const item of lanAddresses) {
      console.log(`   -> http://${item.address}:${PORT}  (${item.ifaceName})`);
    }
  } else {
    console.log(' No se detectaron interfaces de red LAN activas.');
  }
  console.log('--------------------------------------------------------------');
  console.log(' Si los alumnos no pueden entrar, verificá que el Firewall');
  console.log(` de Windows permita conexiones entrantes en el puerto ${PORT}.`);
  console.log(' Dejá esta ventana abierta mientras dure la clase.');
  console.log(' Presioná Ctrl+C para detener el servidor.');
  console.log('==============================================================');
});
