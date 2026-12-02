import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const withNode = process.argv.includes('--with-node');
const outputDir = path.resolve('portable-lan');
const distDir = path.join(outputDir, 'dist');

// 1. Generar el bundle actualizado dist/app.js
execFileSync(process.execPath, [path.resolve('build.js')], { stdio: 'inherit' });

// 2. Preparar carpeta portable limpia
fs.mkdirSync(distDir, { recursive: true });

fs.copyFileSync(path.resolve('index.html'), path.join(outputDir, 'index.html'));
fs.copyFileSync(path.resolve('styles.css'), path.join(outputDir, 'styles.css'));
fs.copyFileSync(path.resolve('dist', 'app.js'), path.join(distDir, 'app.js'));
fs.copyFileSync(path.resolve('server.js'), path.join(outputDir, 'server.mjs'));

// 3. Crear lanzador para Windows (usa node.exe local si existe; si no, el Node del sistema)
const batContent = [
  '@echo off',
  'chcp 65001 >nul',
  'setlocal',
  'cd /d "%~dp0"',
  '',
  'if "%PORT%"=="" set PORT=3000',
  '',
  'if exist "%~dp0node.exe" (',
  '  set "NODE_BIN=%~dp0node.exe"',
  ') else (',
  '  where node >nul 2>nul',
  '  if errorlevel 1 (',
  '    echo [ERROR] No se encontro Node.js en esta PC ni "node.exe" en esta carpeta.',
  '    echo Copie "node.exe" dentro de esta misma carpeta para ejecutarlo de forma 100%% portable.',
  '    pause',
  '    exit /b 1',
  '  )',
  '  set "NODE_BIN=node"',
  ')',
  '',
  '"%NODE_BIN%" "%~dp0server.mjs"',
  'if errorlevel 1 (',
  '  echo.',
  '  echo El servidor se detuvo con un error.',
  '  pause',
  ')',
  ''
].join('\r\n');

fs.writeFileSync(path.join(outputDir, 'jugar-en-red.bat'), batContent, 'utf-8');

// 4. Crear instructivo breve para el docente
const readmeContent = [
  'PARTIDO DE RAMALLO - VERSION PORTABLE PARA RED PRIVADA ESCOLAR',
  '==============================================================',
  '',
  '1. USO EN LA PC DEL DOCENTE (SERVIDOR):',
  '   - Hacé doble clic en "jugar-en-red.bat".',
  '   - Se abrirá una ventana negra mostrando una o más direcciones IP,',
  '     por ejemplo: http://192.168.1.50:3000',
  '   - Dejá esa ventana abierta durante toda la clase.',
  '',
  '2. CONEXION DE LOS ALUMNOS:',
  '   - Desde cualquier PC, netbook, Chromebook o tablet conectada a la misma',
  '     red escolar, abrí el navegador e ingresá exactamente la dirección http://...',
  '     que mostró la ventana del docente.',
  '   - Cada alumno juega una partida independiente en su navegador.',
  '',
  '3. SI LOS ALUMNOS NO SE PUEDEN CONECTAR (FIREWALL DE WINDOWS):',
  '   - La primera vez que ejecutes el servidor, Windows puede mostrar un aviso',
  '     de Seguridad: marcá "Redes privadas" y hacé clic en "Permitir acceso".',
  '   - Si ya fue bloqueado antes, habilitá el puerto 3000 TCP de entrada en el',
  '     Firewall de Windows (o cambiá el puerto ejecutando en consola:',
  '     set PORT=3001 && jugar-en-red.bat).',
  '',
  '4. MODO 100% SIN INSTALACION (PENDRIVE):',
  '   - Si la PC escolar no tiene Node.js instalado, simplemente copiá el archivo',
  '     "node.exe" de Node.js junto a "jugar-en-red.bat" (o generá esta carpeta',
  '     con "npm run build:portable:full" desde tu equipo).',
  ''
].join('\r\n');

fs.writeFileSync(path.join(outputDir, 'LEEME-RED-ESCOLAR.txt'), readmeContent, 'utf-8');

// 5. Opcional: copiar node.exe si se pasó --with-node
if (withNode) {
  const targetNode = path.join(outputDir, path.basename(process.execPath));
  fs.copyFileSync(process.execPath, targetNode);
  console.log(`Copiado binario portable: ${targetNode}`);
}

console.log(`Paquete portable generado en: ${outputDir}`);
