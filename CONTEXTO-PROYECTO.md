# Contexto Consolidado — Proyecto *Intendencia de Ramallo* (`Ramallo game`)

> Documento generado el 13/12/2026 al consolidar las 6 conversaciones previas del proyecto.

---

## 1. Visión y propósito del proyecto
- **Qué es:** Simulador educativo de estrategia, construcción y gestión pública ambientado en el **Partido de Ramallo** (Provincia de Buenos Aires). El jugador asume el rol de Intendente a partir de Enero de 2026.
- **Público y foco:** Diseñado para que alumnos analicen y validen dinámicas reales de gestión municipal (finanzas, obra pública, grandes industrias, sinergias productivas, política en el Concejo Deliberante, ordenamiento territorial y eventos climáticos). En la etapa actual se prioriza la profundidad y el balance de las reglas por sobre el acabado estético.

---

## 2. Versión Web Local (HTML + CSS + JS 2D Isométrico — `src/`, `dist/app.js`)

### Arquitectura y publicación
- **Stack:** 100% estático (HTML + CSS + Vanilla JS modular en `src/`, compilado por `build.js` en un bundle IIFE `dist/app.js` ejecutable tanto por `http://` como por `file://`). Sin dependencias externas ni backend.
- **Repositorio remoto:** `https://github.com/GustavoDago/RamalloGame.git` (rama `main`). Se puede publicar gratis sin consumir cuota de Google AI Studio / Gemini vía **GitHub Pages**, **Cloudflare Pages**, **Netlify** o **Firebase Hosting (plan Spark)**.
- **Scripts (`package.json`):**
  - `npm run build`: genera `dist/app.js`.
  - `npm start`: compila y levanta `server.js`.
  - `npm test`: ejecuta `tests/simulation.test.js`.
  - `npm run build:portable` / `npm run build:portable:full`: empaqueta la versión escolar en `portable-lan/`.

### Geografía modelada (`src/data/mapData.js`, grilla 56×56)
- **5 Localidades:** Ramallo (Cabecera), Villa Ramallo, Villa Gral. Savio (Sánchez), Pérez Millán y El Paraíso.
- **5 Parajes rurales y sitios clave:** Paso El Tonelero, Paraje Zino (RP 51), Paraje Las Bahamas, Paraje Costa Brava (Arroyo Las Hermanas) y Paraje Mutti (ala oeste, Escuela N° 15).
- **5 Vecinos / Corredores externos:** San Nicolás, Pergamino (La Violeta) y Arrecifes, San Pedro (límite recto El Paraíso–Gob. Castro), Entre Ríos (Islas de las Lechiguanas) e Hidrovía Paraná-Paraguay / Mercado Global.
- **Corredores e hidrografía:** Autopista RN 9, RP 51 (km 0 en Ramallo costa), FC Gral. Mitre, FC Gral. Belgrano (Ramal CC en Pérez Millán), Río Paraná, Arroyo Ramallo y Arroyo Las Hermanas.

### Mecánicas centrales (`src/core/simulation.js`, `climateData.js`, `synergiesData.js`, `dossiersData.js`)
- **Tesorería y personal:** Caja inicial `$2.450 M`, 940 cargos municipales (442 admin central, 390 Hospital José María Gomendio, 30 HCD, 78 temporarios), aportes TSIH de empresas ancla (**Ternium** `$725 M/mes` por acuerdo con riesgo de medida cautelar judicial, **Bunge**, **ArreBeef + biogás 1,5 MW**, **Fiplasto**, **COMIRSA / ACA / AFA**), tasas ajustables y Coparticipación (`$1.390 M/mes`).
- **8 Sinergias Productivas e IT (`synergiesData.js`):** Escoria siderúrgica, Polo metalmecánico silos/Steel Framing, Alimentos balanceados/Feedlot, Biodiésel/Oleoquímica, Pet Food/Colágeno, Biofertilizantes, Campus Data Center 500 kV y Polo IndTech/Smart Port.
- **Política (HCD):** 16 bancas en 4 bloques (*Bloque Oficialista*, *Vecinalismo del Interior*, *Juntos / Hechos*, *Bloque Gremial y Ambiental*), mayoría simple 9, elecciones cada 24 meses, ordenanzas votables y expedientes interactivos.
- **Clima y agentes:** Fases plurianuales **El Niño**, **Neutro** y **La Niña**; nivel físico e hidrométrico del Paraná con evacuación de hacienda isleña y afectación a playas; 5 agentes sociales (*Productores Rurales*, *Ganaderos/ArreBeef*, *Turismo/Comercio*, *Pescadores/Ambiental*, *Industria/Gremios*).
- **Victoria / Derrota:** 4 Objetivos de Mandato; si el **Riesgo de Intervención** llega al **100%**, se decreta la intervención del municipio.

### Sistema COUT 2024 + Ley 11.459 (NCA) + Ord. 5133/15 (recién implementado)
- **Catálogo (`src/data/coutData.js`, incluido primero en `build.js`):**
  - 6 zonas legales COUT vigentes desde Enero 2026: **Urbana (`U`)**, **Complementaria (`C`)**, **Industrial Exclusiva (`IE`)**, **Portuaria (`ZP`)**, **Rural Productiva (`R`)** y **Protección Ambiental (`PA`)**, con indicadores FOS/FOT.
  - 4.ª capa visual **`🗺️ Zonificación COUT`** en `isometricRenderer.js` con leyenda dinámica y resaltado de excepciones.
- **Categorización industrial por NCA (Ley Provincial 11.459):**
  - Construcción industrial dividida en 3 niveles (`zone_industrial_cat1` liviana, `zone_industrial` Cat. 2 mediana, `zone_industrial_cat3` pesada/CAA con sprites propios en `spriteAtlas.js`).
  - Las 8 Sinergias tienen asignadas `ncaCategory` (1, 2 o 3) y `ncaScore`.
- **Excepciones COUT y Ord. 5133/15:** Construir fuera de zona COUT está permitido como *excepción* con consecuencias fuertes (riesgo inmediato, caída de bloques/agentes, arrastre mensual de riesgo y penalización rural por franja fitosanitaria de 300 m en `R`).
- **Rezonificación puntual y nuevas normas HCD:**
  - `getRezoneVoteProjection()` y `proposeRezoneCell()` (`$140 M`, 9/16 votos, regulariza excepciones existentes reduciendo riesgo).
  - 2 nuevas ordenanzas (`ord_franja_fitosanitaria`, `ord_ampliacion_comirsa_cout`) y 2 nuevos expedientes (Mes 5 Cat. 3 y Mes 11 loteo rural).
- **Estado de verificación:** `npm run build` OK, `node --check dist/app.js` OK, `npm test` **22/22 tests pasando**.

### Versión Portable Escolar (`portable-lan/`)
- `server.js` escucha en `0.0.0.0`, sirve por lista blanca (`index.html`, `styles.css`, `dist/app.js`), bloquea acceso a `src/`/`tests/` y muestra la IP LAN activa en consola.
- `build-portable.js` genera `portable-lan/` con `server.mjs`, `jugar-en-red.bat` y `LEEME-RED-ESCOLAR.txt` (y opcionalmente `node.exe` con `npm run build:portable:full`).
- **Pendiente menor:** Volver a ejecutar `npm run build:portable` cuando se quiera actualizar `portable-lan/` con los últimos cambios del COUT.

---

## 3. Versión 3D paralela en Google Labs Playground
- **Estado en Playground:** Prototipo 3D en React + TypeScript + Three.js (`@react-three/fiber`) con moneda `M CR` y nombres sanitizados por filtros automáticos de Playground (*Acería Ribereña del Norte*, *Parque Industrial Ribereño 500 kV*, *Terminal Portuaria Cerealera*, *Planta Maderera del Litoral*, *Frigorífico Pampeano*, *Hospital Regional Central*, *Cooperativa Agraria Central*; bloques: *Bloque de Gestión*, *Bloque Comercial y Productivo*, *Vecinalismo del Interior*, *Bloque Laboral y Ambiental*).
- **Mejoras ya aplicadas en Playground:** Rutas y vías continuas 3D, eliminación del agua alrededor de los bordes oeste/sur, Paraje Las Bahamas reubicado al sudeste, ajuste de balance y mantenimiento de obras, 4 metas y clima dinámico del Paraná.
- **Siguiente paso en Playground:** Enviar en el chat de Playground los **2 prompts cortos con lenguaje neutral** (Paso 1: mapa COUT + 3 categorías NCA + etiquetas NCA en Sinergias; Paso 2: excepciones COUT + resguardo rural Ord. 5133/15 + rezonificación HCD + 2 ordenanzas + 2 expedientes) para evitar el bloqueo del filtro automático de Playground. A futuro se evaluará fusionar el motor visual 3D de Playground con el simulador local y los nombres reales de Ramallo.

---

## 4. Historial de conversaciones consolidadas y archivadas

| Fecha | Conversación | ID | Aporte principal |
| :--- | :--- | :--- | :--- |
| 2026-10-15 | Localidades Y Parajes De Ramallo | `3b364598-25b0-4545-ad8c-425d6053d163` | Investigación geográfica, ferroviaria (Mitre/Belgrano), vial (RN 9/RP 51) y económica real del Partido de Ramallo; base de `mapData.js`. |
| 2026-11-09 | Planteamientos Para Juego De Simulación | `94984e8f-18a9-48c1-9631-af6ae467c667` | Definición inicial de arquitectura: grilla isométrica 2D + simulación por celdas + prototipo web. |
| 2026-11-26 | Creating Portable School Network Version | `9b168af9-ed44-4dbc-b3a7-553871d8460f` | Empaquetado escolar LAN (`server.js`, `build-portable.js`, `portable-lan/`), `README.md` y mejoras climáticas/El Niño. |
| 2026-12-03 | Deploying Google AI Studio Apps | `cb33bf02-d737-4815-ab99-120dcf9acc77` | Opciones gratuitas de publicación estática fuera de cuota (GitHub Pages, Cloudflare Pages, Netlify, Firebase Spark). |
| 2026-12-05 | Prompt Para Google Playground Juegos | `862560bb-8a35-4ef4-9cc1-8080cb358066` | Prompt maestro para versión 3D en Google Labs Playground, revisión del código Three.js generado y prompts de mejora visual/balance. |
| 2026-12-06 | Investigación del COUT en Ramallo | `b3910a03-d567-4ac0-85cf-b84c807e5398` | Investigación COUT Ramallo (Ley 8912/77, Ley 11.459 NCA, Ord. 5133/15), implementación completa en `src/` (22/22 tests) y prompts en 2 pasos para Playground. |
