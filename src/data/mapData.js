// Datos geográficos, localidades, parajes, corredores y partidos vecinos del Partido de Ramallo (Grilla 56x56)

export const GRID_SIZE = 56;

export const TILE_TYPES = {
  PAMPA: 'pampa',               // Suelo agrícola Argiudol (Zona Núcleo)
  BARRANCA: 'barranca',         // Barrancas costeras del Paraná
  RIVER: 'river',               // Río Paraná (Canal de la Hidrovía)
  ISLAND: 'island',             // Islas de las Lechiguanas (Entre Ríos)
  CREEK: 'creek',               // Arroyo Ramallo y Arroyo Las Hermanas
  WETLAND: 'wetland',           // Humedales y bosque nativo (El Tonelero)
  URBAN: 'urban',               // Ejido urbano
  INDUSTRIAL: 'industrial',     // Predio industrial pesado (Ternium, COMIRSA, Bunge, ArreBeef, Fiplasto)
  PORT: 'port',                 // Terminales portuarias sobre el Paraná
  NEIGHBOR_LAND: 'neighbor'     // Territorio de partidos vecinos (San Nicolás, San Pedro, Pergamino/Arrecifes)
};

export const LOCALITIES = [
  {
    id: 'ramallo',
    name: 'Ramallo (Cabecera)',
    kind: 'localidad',
    subtitle: 'Cabecera Administrativa, Puerto, Industria Forestal y Turismo Ribereño',
    coords: { x: 22, y: 12 },
    footprint: [
      { x: 20, y: 10 }, { x: 21, y: 10 }, { x: 22, y: 10 }, { x: 23, y: 10 }, { x: 24, y: 10 },
      { x: 20, y: 11 }, { x: 21, y: 11 }, { x: 22, y: 11 }, { x: 23, y: 11 }, { x: 24, y: 11 },
      { x: 20, y: 12 }, { x: 21, y: 12 }, { x: 22, y: 12 }, { x: 23, y: 12 }, { x: 24, y: 12 },
      { x: 21, y: 13 }, { x: 22, y: 13 }, { x: 23, y: 13 },
      { x: 21, y: 14 }, { x: 22, y: 14 }
    ],
    population: 16200,
    employment: 5400,
    unemploymentRate: 6.8,
    satisfaction: 74,
    servicesLevel: 76,
    roadCondition: 78,
    color: '#2563eb',
    corridors: ['Río Paraná (Hidrovía km 325)', 'Km 0 de la Ruta Provincial 51', 'Acceso Este a RN 9'],
    fixedTraits: [
      'Cabecera política y administrativa del partido (Palacio Municipal y HCD)',
      'Sede del Ente Descentralizado Hospital José María Gomendio (390 cargos)',
      'Complejo Portuario y Agroindustrial Bunge (molienda de soja, aceites y terminal de fertilizantes)',
      'Planta industrial Fiplasto S.A. (100 ha, tableros de fibra de madera / chapadur)',
      'Sede de COOSPRAL (distribución eléctrica, fibra óptica y servicios sociales)',
      'Costanera, playas de arena, Club Náutico y Caleta de Pescadores Artesanales'
    ],
    keyActors: ['Bunge Argentina', 'Fiplasto S.A.', 'Hospital J. M. Gomendio', 'COOSPRAL', 'Cooperativa de Pescadores Artesanales'],
    localWorks: [
      {
        id: 'work_hospital_gomendio',
        name: 'Guardia de Alta Complejidad en Hospital Gomendio',
        cost: 1400,
        monthlyMaintenance: 65,
        description: 'Amplía quirófanos e internación en el Hospital Gomendio, reduciendo derivaciones a San Nicolás y bajando el riesgo de intervención sanitaria.',
        effects: { satisfaction: 9, servicesLevel: 12, interventionRiskDelta: -8, hcdBlocDeltas: { gremial_ambiental: 9, oficialismo: 6 } }
      },
      {
        id: 'work_caleta_costanera',
        name: 'Dragado de Caleta de Pescadores y Paseo Ribereño',
        cost: 950,
        monthlyMaintenance: 35,
        description: 'Desbloquea el ingreso de agua a la caleta artesanal afectada por sedimentos y potencia la gastronomía y el turismo de escapadas.',
        effects: { satisfaction: 7, employment: 180, commercialRevenueBonus: 45, hcdBlocDeltas: { gremial_ambiental: 7, oposicion_productiva: 5 } }
      },
      {
        id: 'work_defensa_costanera_ramallo',
        name: 'Defensas Costeras, Reconstrucción de Playas y Desagües Pluviales',
        cost: 880,
        monthlyMaintenance: 28,
        description: 'Protege las playas y la costanera frente a crecidas del Paraná y sudestadas, amortiguando un 45% las pérdidas turísticas y comerciales.',
        effects: { satisfaction: 7, commercialRevenueBonus: 35, interventionRiskDelta: -4, floodMitigation: 0.45, hcdBlocDeltas: { oficialismo: 5, oposicion_productiva: 5, gremial_ambiental: 6 } }
      }
    ]
  },
  {
    id: 'villa_ramallo',
    name: 'Villa Ramallo',
    kind: 'localidad',
    subtitle: 'Motor Comercial, Bancario, Ferroviario (Mitre) y Cooperativo del Partido',
    coords: { x: 22, y: 22 },
    footprint: [
      { x: 20, y: 21 }, { x: 21, y: 21 }, { x: 22, y: 21 }, { x: 23, y: 21 }, { x: 24, y: 21 },
      { x: 20, y: 22 }, { x: 21, y: 22 }, { x: 22, y: 22 }, { x: 23, y: 22 }, { x: 24, y: 22 },
      { x: 20, y: 23 }, { x: 21, y: 23 }, { x: 22, y: 23 }, { x: 23, y: 23 }, { x: 24, y: 23 },
      { x: 21, y: 24 }, { x: 22, y: 24 }, { x: 23, y: 24 }
    ],
    population: 13800,
    employment: 4950,
    unemploymentRate: 6.2,
    satisfaction: 76,
    servicesLevel: 79,
    roadCondition: 80,
    color: '#059669',
    corridors: ['Ferrocarril Gral. Mitre (Estación Ramallo)', 'Ruta Provincial 51', 'Cruce estratégico con Autopista RN 9'],
    fixedTraits: [
      'Nuclea la mayor actividad comercial, bancaria y de servicios profesionales al agro',
      'Estación Ramallo del FC Mitre (1886): parada de trenes de pasajeros Retiro–Rosario–Córdoba–Tucumán',
      'Casa matriz de la Cooperativa Agrícola de Ramallo Ltda. (ACA) y Centro Primario de AFA S.C.L.',
      'Talleres metalmecánicos, tornerías, agropartes y Centros de Transportistas de Cargas',
      'Conectada a Ramallo Pueblo por la Av. Savio / RP 51 y la Línea 500 (San Sebastián)'
    ],
    keyActors: ['Cooperativa Agrícola de Ramallo (ACA)', 'Agricultores Federados Argentinos (AFA)', 'Centro de Comercio e Industria', 'Centro de Transportistas'],
    localWorks: [
      {
        id: 'work_playa_camiones_vr',
        name: 'Playa Logística Multimodal y Desvío de Tránsito Pesado',
        cost: 1250,
        monthlyMaintenance: 40,
        description: 'Ordena la espera de camiones cerealeros entre la RP 51, la RN 9 y los acopios de ACA/AFA sin romper el pavimento urbano.',
        effects: { satisfaction: 8, roadCondition: 12, truckTaxBonus: 55 }
      },
      {
        id: 'work_centro_comercial_vr',
        name: 'Digitalización Comercial y Paseo Estación Ramallo',
        cost: 780,
        monthlyMaintenance: 25,
        description: 'Mejora el entorno de la estación ferroviaria y bonifica habilitaciones en el sistema SIATSEH para comercios y pymes.',
        effects: { satisfaction: 6, employment: 140, commercialRevenueBonus: 60 }
      }
    ]
  },
  {
    id: 'villa_gral_savio',
    name: 'Villa Gral. Savio (Sánchez)',
    kind: 'localidad',
    subtitle: 'Corazón Siderúrgico (Ternium) y Parque Industrial COMIRSA',
    coords: { x: 12, y: 15 },
    footprint: [
      { x: 11, y: 12 }, { x: 12, y: 12 }, { x: 13, y: 12 }, { x: 14, y: 12 },
      { x: 10, y: 13 }, { x: 11, y: 13 }, { x: 12, y: 13 }, { x: 13, y: 13 }, { x: 14, y: 13 },
      { x: 10, y: 14 }, { x: 11, y: 14 }, { x: 12, y: 14 }, { x: 13, y: 14 }, { x: 14, y: 14 }, { x: 15, y: 14 },
      { x: 10, y: 15 }, { x: 11, y: 15 }, { x: 12, y: 15 }, { x: 13, y: 15 }, { x: 14, y: 15 }, { x: 15, y: 15 },
      { x: 11, y: 16 }, { x: 12, y: 16 }, { x: 13, y: 16 }, { x: 14, y: 16 }
    ],
    population: 3400,
    employment: 5800, // Incluye los ~3.500 commuters que cruzan el puente desde San Nicolás
    commutersFromSanNicolas: 3500,
    unemploymentRate: 5.5,
    satisfaction: 68,
    servicesLevel: 66,
    roadCondition: 64,
    color: '#dc2626',
    corridors: ['Autopista RN 9 (Acceso km 214)', 'Ferrocarril Gral. Mitre (Estación Sánchez)', 'Puente sobre el Arroyo Ramallo (hacia San Nicolás)'],
    fixedTraits: [
      'Alberga físicamente la Planta General Savio (Ternium / ex-SOMISA) al sur del Arroyo Ramallo',
      'Recibe a diario más de 3.500 trabajadores que cruzan el puente desde San Nicolás en chárters y línea 342',
      'Sede del Parque Industrial COMIRSA (485 ha, cogestionado por Ramallo, San Nicolás y PBA)',
      'Polo de pymes metalmecánicas, químicas (Prochem Bío) y bases de transporte pesado',
      'Genera la mayor recaudación por Tasa de Seguridad e Higiene (TSIH) de todo el partido'
    ],
    keyActors: ['Ternium Argentina (Grupo Techint)', 'Consorcio COMIRSA', 'UOM Seccional San Nicolás-Ramallo', 'Prochem Bío'],
    localWorks: [
      {
        id: 'work_acceso_sanchez',
        name: 'Repavimentación Pesada y Arco de Pesaje en Acceso Sánchez',
        cost: 1500,
        monthlyMaintenance: 50,
        description: 'Reconstruye con hormigón de alta resistencia el acceso industrial desde la RN 9 hasta COMIRSA y Ternium.',
        effects: { satisfaction: 7, roadCondition: 22, truckTaxBonus: 85 }
      },
      {
        id: 'work_subestacion_comirsa',
        name: 'Ampliación de Red de Agua, Gas y Alta Tensión en COMIRSA',
        cost: 1650,
        monthlyMaintenance: 45,
        description: 'Prepara lotes industriales para nuevas radicaciones metalmecánicas y tecnológicas.',
        effects: { employment: 250, servicesLevel: 10, industrialRevenueBonus: 90 }
      }
    ]
  },
  {
    id: 'perez_millan',
    name: 'Pérez Millán',
    kind: 'localidad',
    subtitle: 'Polo Frigorífico Exportador (ArreBeef), Biogás y Ferrocarril Belgrano',
    coords: { x: 31, y: 41 },
    footprint: [
      { x: 29, y: 40 }, { x: 30, y: 40 }, { x: 31, y: 40 }, { x: 32, y: 40 }, { x: 33, y: 40 },
      { x: 29, y: 41 }, { x: 30, y: 41 }, { x: 31, y: 41 }, { x: 32, y: 41 }, { x: 33, y: 41 },
      { x: 29, y: 42 }, { x: 30, y: 42 }, { x: 31, y: 42 }, { x: 32, y: 42 }, { x: 33, y: 42 },
      { x: 30, y: 43 }, { x: 31, y: 43 }, { x: 32, y: 43 }
    ],
    population: 5400,
    employment: 2350,
    unemploymentRate: 6.4,
    satisfaction: 71,
    servicesLevel: 69,
    roadCondition: 67,
    color: '#d97706',
    corridors: ['Ferrocarril Gral. Belgrano (Ramal CC - Trocha angosta)', 'Conexión vial a Ruta Provincial 51 y RN 9', 'Camino interdistrital a San Pedro / La Violeta'],
    fixedTraits: [
      'Nacida en 1908 junto a la estación del Ferrocarril Central Córdoba (hoy Belgrano Cargas)',
      'Asentada en el amplio lóbulo sur del partido, con mayor superficie agrícola-ganadera circundante que el ala oeste',
      'Sede de Frigorífico ArreBeef S.A., uno de los mayores exportadores de carne vacuna del país',
      'Planta pionera ArreBeef Energía: megabiodigestor (5.000 m³) que inyecta 1,5 MW renovables a la red nacional',
      'Fuerte integración comunitaria, laboral y cooperativa con La Violeta (Pergamino) y Santa Lucía (San Pedro)'
    ],
    keyActors: ['Frigorífico ArreBeef', 'ArreBeef Energía', 'Sindicato de Trabajadores de la Carne', 'Cooperativa de Servicios de Pérez Millán'],
    localWorks: [
      {
        id: 'work_saneamiento_pm',
        name: 'Red Cloacal y Planta Potabilizadora en Pérez Millán',
        cost: 1100,
        monthlyMaintenance: 35,
        description: 'Refuerza la infraestructura sanitaria junto a la cooperativa local para acompañar el crecimiento poblacional.',
        effects: { satisfaction: 11, servicesLevel: 15, interventionRiskDelta: -4 }
      },
      {
        id: 'work_enlace_la_violeta_rp51',
        name: 'Consolidación del Corredor Vial Pérez Millán – RP 51 – La Violeta',
        cost: 1200,
        monthlyMaintenance: 40,
        description: 'Asegura el tránsito de camiones jaula y térmicos del frigorífico en días de lluvia intensa.',
        effects: { satisfaction: 7, roadCondition: 18, employment: 110, hcdBlocDeltas: { vecinalismo: 9, oposicion_productiva: 4 } }
      },
      {
        id: 'work_corrales_emergencia_ganado',
        name: 'Corrales y Pasturas de Contingencia para Hacienda Isleña',
        cost: 740,
        monthlyMaintenance: 24,
        description: 'Infraestructura rural en campos altos para recibir vacas evacuadas desde las Islas de las Lechiguanas sin saturar la faena ni los caminos.',
        effects: { satisfaction: 6, employment: 85, cattleMitigation: 0.5, hcdBlocDeltas: { vecinalismo: 10, oposicion_productiva: 6 } }
      }
    ]
  },
  {
    id: 'el_paraiso',
    name: 'El Paraíso',
    kind: 'localidad',
    subtitle: 'Pueblo Histórico Ferroviario, Estancias y Turismo Rural',
    coords: { x: 38, y: 27 },
    footprint: [
      { x: 37, y: 26 }, { x: 38, y: 26 }, { x: 39, y: 26 }, { x: 40, y: 26 },
      { x: 37, y: 27 }, { x: 38, y: 27 }, { x: 39, y: 27 }, { x: 40, y: 27 },
      { x: 37, y: 28 }, { x: 38, y: 28 }, { x: 39, y: 28 }, { x: 40, y: 28 },
      { x: 38, y: 29 }, { x: 39, y: 29 }
    ],
    population: 650,
    employment: 290,
    unemploymentRate: 5.0,
    satisfaction: 81,
    servicesLevel: 72,
    roadCondition: 70,
    color: '#7c3aed',
    corridors: ['Ferrocarril Gral. Mitre (Estación El Paraíso)', 'Acceso desde Autopista RN 9 (km 196)', 'Cercanía al límite recto con Gobernador Castro (San Pedro)'],
    fixedTraits: [
      'Fundado en torno a la histórica estación del Ferrocarril Mitre y estancias tradicionales',
      'Planta de silos y sucursal de la Cooperativa Agrícola de Ramallo Ltda. (ACA)',
      'Escuelas rurales de referencia (EP Nº 7, Nº 12 y Nº 21) y almacenes de época',
      'Atractivo creciente para turismo rural, cicloturismo, gastronomía criolla y posadas de campo'
    ],
    keyActors: ['Sucursal Cooperativa Agrícola (ACA)', 'Emprendedores de Turismo Rural', 'Delegación Municipal El Paraíso'],
    localWorks: [
      {
        id: 'work_circuito_turismo_rural',
        name: 'Circuito Histórico-Gastronómico y Señalética de El Paraíso',
        cost: 620,
        monthlyMaintenance: 20,
        description: 'Pone en valor la estación ferroviaria, los almacenes de campo y el acceso desde el km 196 de la RN 9.',
        effects: { satisfaction: 9, employment: 75, commercialRevenueBonus: 35 }
      }
    ]
  }
];

export const PARAJES = [
  {
    id: 'el_tonelero',
    name: 'Paso El Tonelero',
    kind: 'paraje',
    subtitle: 'Sitio Histórico Nacional (Mansilla), Barrancas y Reserva de Humedales',
    coords: { x: 16, y: 9 },
    footprint: [
      { x: 15, y: 8 }, { x: 16, y: 8 }, { x: 17, y: 8 }, { x: 18, y: 8 },
      { x: 15, y: 9 }, { x: 16, y: 9 }, { x: 17, y: 9 }, { x: 18, y: 9 },
      { x: 15, y: 10 }, { x: 16, y: 10 }, { x: 17, y: 10 }, { x: 18, y: 10 }
    ],
    population: 95,
    employment: 45,
    satisfaction: 78,
    roadCondition: 60,
    environmentalHealth: 92,
    color: '#0d9488',
    corridors: ['Ribera del Río Paraná', 'Camino costero norte'],
    fixedTraits: [
      'Escenario histórico de la Guerra del Paraná (1846) y el combate de 1851 bajo mando de Lucio N. Mansilla',
      'Último gran relicto de humedales, barrancas y bosque ribereño nativo del partido',
      'Eje de disputas judiciales y socioambientales entre conservación ecológica y proyectos portuarios/industriales'
    ],
    keyActors: ['Organizaciones Ambientalistas', 'Pescadores y Apicultores Ribereños', 'Patrimonio Histórico'],
    localWorks: [
      {
        id: 'work_parque_historico_tonelero',
        name: 'Reserva Natural y Parque Histórico Soberanía en El Tonelero',
        cost: 580,
        monthlyMaintenance: 18,
        description: 'Blinda legalmente el humedal y las baterías históricas de Mansilla, integrando ecoturismo con Vuelta de Obligado.',
        effects: { satisfaction: 8, commercialRevenueBonus: 30, interventionRiskDelta: -6 }
      }
    ]
  },
  {
    id: 'paraje_zino',
    name: 'Paraje Zino',
    kind: 'paraje',
    subtitle: 'Núcleo Chacarero sobre la RP 51 y Club Centenario (1926)',
    coords: { x: 26, y: 33 },
    footprint: [
      { x: 25, y: 32 }, { x: 26, y: 32 }, { x: 27, y: 32 },
      { x: 25, y: 33 }, { x: 26, y: 33 }, { x: 27, y: 33 },
      { x: 25, y: 34 }, { x: 26, y: 34 }, { x: 27, y: 34 }
    ],
    population: 180,
    employment: 110,
    satisfaction: 75,
    roadCondition: 72,
    color: '#65a30d',
    corridors: ['Ruta Provincial 51 (km 17)', 'Red de caminos rurales hacia Pérez Millán y Arrecifes'],
    fixedTraits: [
      'Emplazado a la vera de la Ruta Provincial 51 en pleno corazón agrícola',
      'Sede del centenario Deportivo Atlétic Club Paraje Zino (fundado en 1926) y su tradicional almacén de campo',
      'Termómetro del humor de los productores agropecuarios frente al estado vial y las retenciones/tasas'
    ],
    keyActors: ['Deportivo Atlétic Club Paraje Zino', 'Productores de Soja, Maíz y Trigo', 'Sociedad Rural / FAA'],
    localWorks: [
      {
        id: 'work_acceso_zino_rp51',
        name: 'Dársena Segura en RP 51 y Conectividad por Fibra en Paraje Zino',
        cost: 480,
        monthlyMaintenance: 15,
        description: 'Iluminación LED en el cruce de la RP 51 y nodo de internet rural junto a COOSPRAL.',
        effects: { satisfaction: 8, roadCondition: 10, ruralTaxComplianceBonus: 8 }
      }
    ]
  },
  {
    id: 'las_bahamas',
    name: 'Paraje Las Bahamas',
    kind: 'paraje',
    subtitle: 'Nodo Vial sobre Autopista RN 9 (km 190) y Producción Mixta',
    coords: { x: 42, y: 33 },
    footprint: [
      { x: 41, y: 32 }, { x: 42, y: 32 }, { x: 43, y: 32 },
      { x: 41, y: 33 }, { x: 42, y: 33 }, { x: 43, y: 33 },
      { x: 41, y: 34 }, { x: 42, y: 34 }, { x: 43, y: 34 }
    ],
    population: 140,
    employment: 85,
    satisfaction: 73,
    roadCondition: 74,
    color: '#ca8a04',
    corridors: ['Autopista Buenos Aires – Rosario (RN 9 km 190-191)', 'Caminos vecinales del sudeste'],
    fixedTraits: [
      'Situado sobre el corredor de la Ruta Nacional 9 cerca del ingreso sur al partido',
      'Tradición de paradores ruteros, base operativa de mantenimiento vial rural y establecimientos ganaderos/agrícolas'
    ],
    keyActors: ['Productores Agroganaderos', 'Base Vial Municipal', 'Patrulla Rural'],
    localWorks: [
      {
        id: 'work_base_vial_bahamas',
        name: 'Centro Operativo de Maquinaria Vial y Patrulla Rural en Las Bahamas',
        cost: 520,
        monthlyMaintenance: 20,
        description: 'Equipa con motoniveladoras la base sur para mantener los caminos de los cuarteles XII y XIII.',
        effects: { roadCondition: 14, ruralTaxComplianceBonus: 10, satisfaction: 5 }
      }
    ]
  },
  {
    id: 'el_jupiter',
    name: 'Paraje El Júpiter',
    kind: 'paraje',
    subtitle: 'Cuartel X, EP Nº 17 "Ignacio V. Aguirre" y Campos Agrícolas',
    coords: { x: 37, y: 37 },
    footprint: [
      { x: 36, y: 36 }, { x: 37, y: 36 }, { x: 38, y: 36 },
      { x: 36, y: 37 }, { x: 37, y: 37 }, { x: 38, y: 37 },
      { x: 36, y: 38 }, { x: 37, y: 38 }, { x: 38, y: 38 }
    ],
    population: 160,
    employment: 90,
    satisfaction: 72,
    roadCondition: 65,
    color: '#0284c7',
    corridors: ['Camino rural hacia Pérez Millán', 'Conexión a RN 9, RP 51, El Paraíso y Las Bahamas'],
    fixedTraits: [
      'Ubicado en el Cuartel X del partido, en una zona netamente rural y agrícola entre El Paraíso, Las Bahamas y el camino hacia Pérez Millán',
      'Sede de la Escuela de Educación Primaria Nº 17 "Ignacio V. Aguirre", referencia educativa y comunitaria del paraje',
      'Campos dedicados a cultivos de soja y maíz y actividad ganadera bajo buenas prácticas agrícolas'
    ],
    keyActors: ['Comunidad Educativa EP Nº 17 "Ignacio V. Aguirre"', 'Productores Agropecuarios del Cuartel X'],
    localWorks: [
      {
        id: 'work_acceso_el_jupiter',
        name: 'Consolidación de Caminos y Alcantarillas en Paraje El Júpiter',
        cost: 550,
        monthlyMaintenance: 18,
        description: 'Evita el aislamiento de la EP Nº 17 y los campos de El Júpiter durante lluvias intensas y temporales de El Niño.',
        effects: { roadCondition: 15, satisfaction: 7, ruralTaxComplianceBonus: 7 }
      }
    ]
  },
  {
    id: 'paraje_mutti',
    name: 'Paraje Mutti',
    kind: 'paraje',
    subtitle: 'Corazón de Cuarteles Rurales y Escuela Nº 15 "Mariano S. Mutti"',
    coords: { x: 16, y: 31 },
    footprint: [
      { x: 15, y: 30 }, { x: 16, y: 30 }, { x: 17, y: 30 },
      { x: 15, y: 31 }, { x: 16, y: 31 }, { x: 17, y: 31 },
      { x: 15, y: 32 }, { x: 16, y: 32 }, { x: 17, y: 32 }
    ],
    population: 130,
    employment: 80,
    satisfaction: 70,
    roadCondition: 62,
    color: '#4f46e5',
    corridors: ['Red de caminos de tierra de cuarteles del ala oeste', 'Conexión rural hacia RP 51 y Paraje Zino'],
    fixedTraits: [
      'Articulado alrededor de la centenaria Escuela Primaria Rural Nº 15 "Mariano Santos Mutti"',
      'Emplazado en el sector occidental más estrecho del partido, lindero al límite con Pergamino',
      'Zona de producción extensiva pura (soja, maíz, trigo y silobolsas) que tributa la Tasa de Red Vial'
    ],
    keyActors: ['Cooperadora Escuela Nº 15', 'Chacareros y Contratistas Rurales'],
    localWorks: [
      {
        id: 'work_entoscado_mutti',
        name: 'Plan de Entoscado y Abovedado de Caminos de la Producción (Mutti)',
        cost: 680,
        monthlyMaintenance: 22,
        description: 'Utiliza tosca y escoria siderúrgica para garantizar transitabilidad permanente a camiones y transporte escolar.',
        effects: { roadCondition: 20, ruralTaxComplianceBonus: 14, satisfaction: 6 }
      }
    ]
  }
];

export const NEIGHBORS = [
  {
    id: 'san_nicolas',
    name: 'Partido de San Nicolás',
    direction: 'Norte (al otro lado del Arroyo Ramallo)',
    coords: { x: 5, y: 12 },
    role: 'Simbiosis Industrial, Judicial, Educativa (UTN) y Sanitaria',
    summary: 'Separado de Ramallo por el Arroyo Ramallo. Aporta 3.500 trabajadores diarios que cruzan el puente hacia la planta de Ternium en suelo ramallense, cogestiona el Parque COMIRSA, aloja la UTN Regional y recibe derivaciones médicas complejas.',
    metrics: {
      dailyCommutersToRamallo: 3500,
      comirsaCooperation: 82,
      hospitalReferralsLoad: 24,
      utnTalentSupply: 78
    }
  },
  {
    id: 'pergamino_arrecifes',
    name: 'Pergamino (La Violeta) y Arrecifes',
    direction: 'Oeste y Sudoeste (Corredor RP 51)',
    coords: { x: 18, y: 46 },
    role: 'Hinterland Agrícola, INTA y Comunidad Integrada con Pérez Millán',
    summary: 'La localidad pergaminense de La Violeta funciona como una sola comunidad con Pérez Millán (empleo en ArreBeef y cooperativas). Por la RP 51 bajan miles de camiones de cereal desde Arrecifes y Pergamino hacia el Puerto de Ramallo.',
    metrics: {
      grainTrucksPerMonth: 14500,
      laVioletaIntegration: 88,
      intaTechTransfer: 80
    }
  },
  {
    id: 'san_pedro',
    name: 'Partido de San Pedro',
    direction: 'Sudeste (Línea recta El Paraíso – Gobernador Castro)',
    coords: { x: 48, y: 29 },
    role: 'Corredor Histórico del Paraná, Frutihorticultura y Frontera Rural',
    summary: 'El límite sur es la línea geodésica entre El Paraíso (Ramallo) y Gobernador Castro (San Pedro). Comparten el corredor histórico de la Soberanía (Vuelta de Obligado y El Tonelero), caminos vecinales como La Buena Moza y el eje turístico de barrancas.',
    metrics: {
      tourismSynergy: 75,
      ruralBorderCooperation: 79,
      agroExchange: 72
    }
  },
  {
    id: 'entre_rios',
    name: 'Entre Ríos (Islas de las Lechiguanas)',
    direction: 'Noreste (Cruzando el Canal del Río Paraná)',
    coords: { x: 28, y: 2 },
    role: 'Ganadería de Islas, Apicultura Fluvial y Riesgo de Incendios en Humedales',
    summary: 'Frente a la costa de Ramallo se extienden las islas entrerrianas del Dpto. Gualeguay. Productores ramallenses cruzan hacienda en barcazas jaula para pastoreo insular y llevan colmenas, pero en épocas de sequía las quemas generan humo sobre Ramallo y la RN 9.',
    metrics: {
      islandCattleHeads: 18500,
      mainlandEvacuatedCattle: 0,
      beachStatus: 'Habilitadas',
      smokeRisk: 18,
      riverLevelMeters: 3.1
    }
  },
  {
    id: 'hidrovia_mundo',
    name: 'Hidrovía Paraná-Paraguay y Mercado Global',
    direction: 'Corredor Fluvial de Ultramar (Km 322–332)',
    coords: { x: 40, y: 8 },
    role: 'Precios de Commodities (Soja, Carne, Acero) y Calado de Buques Panamax',
    summary: 'Conecta los muelles de Bunge y el frigorífico ArreBeef con China, la Unión Europea (Cuota Hilton y reglamento EUDR libre de deforestación), EE. UU. y Brasil.',
    metrics: {
      soyPriceUSD: 410,
      beefExportIndex: 100,
      steelDemandIndex: 100,
      panamaxShipsPerMonth: 26
    }
  }
];

// Polilíneas exactas sobre la grilla 56x56 para el tránsito de vehículos, trenes y buques
export const FLOW_ROUTES = [
  {
    id: 'flow_panamax_bunge',
    kind: 'ship',
    label: 'Buque Panamax (Bunge)',
    speed: 0.0014,
    startT: 0.1,
    waypoints: [
      { x: 10, y: 4.5 },
      { x: 22, y: 7.5 },
      { x: 38, y: 11.5 },
      { x: 52, y: 15.0 }
    ]
  },
  {
    id: 'flow_ship_fert',
    kind: 'ship',
    label: 'Buque Fertilizantes',
    speed: 0.0012,
    startT: 0.62,
    waypoints: [
      { x: 52, y: 14.0 },
      { x: 38, y: 10.5 },
      { x: 22, y: 7.0 },
      { x: 12, y: 4.5 }
    ]
  },
  {
    id: 'flow_barge_islands',
    kind: 'barge',
    label: 'Barcaza Hacienda',
    speed: 0.0022,
    startT: 0.25,
    waypoints: [
      { x: 22, y: 10 },
      { x: 25, y: 6 },
      { x: 28, y: 2 }
    ]
  },
  {
    id: 'flow_commuters_ternium',
    kind: 'bus',
    label: 'Operarios Ternium (Línea 342)',
    speed: 0.0035,
    startT: 0.18,
    waypoints: [
      { x: 5, y: 12 },
      { x: 7, y: 14 },
      { x: 12, y: 14 },
      { x: 12, y: 12 }
    ]
  },
  {
    id: 'flow_train_mitre',
    kind: 'train_mitre',
    label: 'Tren FC Mitre',
    speed: 0.0018,
    startT: 0.35,
    waypoints: [
      { x: 48, y: 32 },
      { x: 38, y: 28 },
      { x: 22, y: 21 },
      { x: 12, y: 16 },
      { x: 5, y: 13 }
    ]
  },
  {
    id: 'flow_train_belgrano',
    kind: 'train_belgrano',
    label: 'FC Belgrano Cargas',
    speed: 0.0019,
    startT: 0.48,
    waypoints: [
      { x: 40, y: 44 },
      { x: 31, y: 41 },
      { x: 20, y: 37 }
    ]
  },
  {
    id: 'flow_truck_rp51',
    kind: 'truck_grain',
    label: 'Cereal RP 51',
    speed: 0.0024,
    startT: 0.12,
    waypoints: [
      { x: 25, y: 48 },
      { x: 25, y: 37 },
      { x: 26, y: 33 },
      { x: 24, y: 28 },
      { x: 22, y: 24 },
      { x: 22, y: 10 }
    ]
  },
  {
    id: 'flow_truck_arrebeef',
    kind: 'truck_beef',
    label: 'Frigorífico ArreBeef',
    speed: 0.0032,
    startT: 0.55,
    waypoints: [
      { x: 31, y: 41 },
      { x: 25, y: 41 },
      { x: 26, y: 33 },
      { x: 24, y: 27 }
    ]
  },
  {
    id: 'flow_truck_rn9',
    kind: 'truck_rn9',
    label: 'Logística RN 9',
    speed: 0.0026,
    startT: 0.72,
    waypoints: [
      { x: 50, y: 36 },
      { x: 42, y: 32 },
      { x: 38, y: 30 },
      { x: 22, y: 23 },
      { x: 12, y: 19 },
      { x: 4, y: 15 }
    ]
  }
];

// Construye la grilla 56x56 con la topología y morfología real del Partido de Ramallo
export function buildInitialGrid() {
  const grid = [];

  for (let y = 0; y < GRID_SIZE; y++) {
    const row = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      let type = TILE_TYPES.PAMPA;
      let elevation = 1;
      let label = null;
      let road = null;
      let rail = null;
      let creek = null;
      let borderLine = false;

      // 1. Noreste: Islas de las Lechiguanas (Entre Ríos) y Río Paraná (Hidrovía)
      const riverCenterY = Math.round(2.2 + x * 0.25);
      if (y < riverCenterY - 1) {
        type = TILE_TYPES.ISLAND;
        elevation = 0.5;
      } else if (y >= riverCenterY - 1 && y <= riverCenterY + 1) {
        type = TILE_TYPES.RIVER;
        elevation = 0;
      } else if (y === riverCenterY + 2) {
        type = TILE_TYPES.BARRANCA;
        elevation = 2;
      }

      // 2. Arroyo Ramallo (Límite Noroeste con el Partido de San Nicolás)
      // Desemboca en el Paraná en (x=10, y=7) y baja hasta (x=5, y=30)
      const arroyoRamalloX = Math.round(10 - (y - 7) * 0.22);
      if (y > riverCenterY + 1 && y <= 30) {
        if (x === arroyoRamalloX) {
          type = TILE_TYPES.CREEK;
          creek = 'Arroyo Ramallo (Límite con San Nicolás)';
          elevation = 0.6;
        } else if (x < arroyoRamalloX) {
          type = TILE_TYPES.NEIGHBOR_LAND;
        }
      }

      // 3. Morfología real de los límites sur/oeste/sudeste (Pérez Millán tiene mucha más superficie que Mutti)
      if (y > riverCenterY + 1) {
        if (x < 22) {
          // Ala Oeste (Zona Paraje Mutti - Límite con Pergamino): cierra temprano entre y=30 y y=37
          const westBorderY = Math.round(30 + Math.max(0, x - 6) * 0.42);
          if (y > westBorderY) {
            type = TILE_TYPES.NEIGHBOR_LAND;
          }
          if (y === westBorderY && x >= 6) {
            borderLine = 'Límite Oeste con Pergamino (Zona Mutti)';
          }
        } else {
          // Lóbulo Sur/Sudeste (Zona Pérez Millán) y Límite Recto con San Pedro (El Paraíso - Gobernador Castro)
          const southEastBorderX = Math.round(47 - Math.max(0, y - 18) * 0.25);
          const southPocketY =
            x <= 41
              ? Math.round(46 + Math.sin(((x - 22) / 20) * Math.PI) * 4)
              : 45;

          if (y >= 18 && x > southEastBorderX) {
            type = TILE_TYPES.NEIGHBOR_LAND;
          } else if (y > southPocketY) {
            type = TILE_TYPES.NEIGHBOR_LAND;
          }

          if (y >= 18 && x === southEastBorderX && y <= southPocketY) {
            borderLine = 'Límite Recto El Paraíso – Gob. Castro (San Pedro)';
          } else if (y === southPocketY && x >= 22 && x <= southEastBorderX) {
            borderLine = 'Límite Sur Lóbulo Pérez Millán (Arrecifes / San Pedro)';
          } else if (x === 22 && y >= 37 && y <= 46) {
            borderLine = 'Escalón Sudoeste hacia Lóbulo Pérez Millán';
          }
        }
      }

      // 4. Arroyo Las Hermanas (discurre por dentro del partido hacia el Paraná)
      if (
        (x === 32 && y >= 13 && y <= 20) ||
        (x === 30 && y >= 20 && y <= 26) ||
        (x === 28 && y >= 26 && y <= 30)
      ) {
        if (type !== TILE_TYPES.RIVER && type !== TILE_TYPES.ISLAND) {
          creek = 'Arroyo Las Hermanas';
        }
      }

      // 5. Humedal y Bosque Nativo en Paso El Tonelero (x=15..18, y=8..10)
      if (x >= 15 && x <= 18 && y >= 8 && y <= 10 && type !== TILE_TYPES.RIVER && type !== TILE_TYPES.ISLAND) {
        type = TILE_TYPES.WETLAND;
        elevation = 1.8;
      }

      // 6. Traza de la Autopista Ruta Nacional 9 (cruza de SE a NO)
      const rn9Y = Math.round(16 + (x - 6) * 0.45);
      if (y === rn9Y && x >= 2 && x <= 53) {
        road = 'RN 9 (Autopista Bs. As. - Rosario)';
      }

      // 7. Traza de la Ruta Provincial 51 (Km 0 en Ramallo Costa -> Villa Ramallo -> Paraje Zino -> Arrecifes)
      if (
        (x === 22 && y >= 10 && y <= 27) ||
        (x === 23 && y === 27) ||
        (x === 24 && y >= 27 && y <= 31) ||
        (x === 25 && y === 31) ||
        (x === 26 && y >= 31 && y <= 37) ||
        (x === 25 && y >= 37 && y <= 49)
      ) {
        road = road ? `${road} + RP 51` : 'Ruta Provincial 51';
      }

      // Acceso industrial a Villa Gral. Savio / Ternium / Puente Arroyo Ramallo (San Nicolás)
      if ((y === 14 && x >= 7 && x <= 12) || (x === 12 && y >= 14 && y <= 19)) {
        road = road ? `${road} + Acceso Sánchez / Puente Arroyo Ramallo` : 'Acceso Sánchez / Puente Siderúrgico';
      }

      // Conexión vial a Paraje Mutti (hacia el oeste) y Acceso a Pérez Millán (hacia el este) desde RP 51
      if (y === 31 && x >= 12 && x <= 26) {
        road = road ? `${road} + Camino a Paraje Mutti` : 'Camino rural a Paraje Mutti (Cuarteles Oeste)';
      }
      if (y === 41 && x >= 25 && x <= 35) {
        road = road ? `${road} + Acceso Pérez Millán` : 'Acceso a Pérez Millán (desde RP 51)';
      }

      // 8. Ferrocarril General Mitre (Trocha ancha: San Nicolás -> Sánchez [12,16] -> Villa Ramallo [22,21] -> El Paraíso [38,28] -> San Pedro)
      const mitreY = Math.round(13.5 + (x - 6) * 0.45);
      if (y === mitreY && x >= 2 && x <= 53) {
        rail = 'Ferrocarril Gral. Mitre (Retiro - Rosario)';
      }

      // 9. Ferrocarril General Belgrano (Ramal CC - Trocha angosta: cruza el sur por Pérez Millán [31,41])
      const belgranoY = Math.round(41 + (x - 31) * 0.35);
      if (y === belgranoY && x >= 18 && x <= 42) {
        rail = rail ? `${rail} + FC Belgrano` : 'Ferrocarril Gral. Belgrano (Ramal CC)';
      }

      row.push({
        x,
        y,
        type,
        elevation,
        road,
        rail,
        creek,
        borderLine,
        coutZone: null,
        originalCoutZone: null,
        nodeId: null,
        nodeKind: null,
        building: null,
        synergyId: null,
        label
      });
    }
    grid.push(row);
  }

  // Marcar localidades y sus edificios emblemáticos
  for (const loc of LOCALITIES) {
    for (const cell of loc.footprint) {
      if (grid[cell.y] && grid[cell.y][cell.x]) {
        grid[cell.y][cell.x].type = TILE_TYPES.URBAN;
        grid[cell.y][cell.x].nodeId = loc.id;
        grid[cell.y][cell.x].nodeKind = 'localidad';
      }
    }
    const center = grid[loc.coords.y][loc.coords.x];
    center.label = loc.name;
  }

  // Polos industriales y portuarios específicos en la grilla 56x56
  // 1. Planta General Savio (Ternium) al sur del Arroyo Ramallo + COMIRSA
  grid[12][12].type = TILE_TYPES.INDUSTRIAL;
  grid[12][12].building = 'Planta Gral. Savio (Ternium)';
  grid[12][12].nodeId = 'villa_gral_savio';

  grid[14][14].type = TILE_TYPES.INDUSTRIAL;
  grid[14][14].building = 'Parque Industrial COMIRSA';
  grid[14][14].nodeId = 'villa_gral_savio';

  // 2. Puerto Bunge, Planta Fiplasto y Hospital Gomendio en Ramallo
  grid[10][22].type = TILE_TYPES.PORT;
  grid[10][22].building = 'Complejo Portuario Bunge';
  grid[10][22].nodeId = 'ramallo';

  grid[10][24].type = TILE_TYPES.INDUSTRIAL;
  grid[10][24].building = 'Planta Fiplasto (Chapadur)';
  grid[10][24].nodeId = 'ramallo';

  grid[12][22].building = 'Hospital J. M. Gomendio';

  // 3. Cooperativas (ACA / AFA) y Estación Ramallo en Villa Ramallo
  grid[22][22].building = 'Estación Ramallo (FC Mitre)';
  grid[24][22].type = TILE_TYPES.INDUSTRIAL;
  grid[24][22].building = 'Acopio Cooperativa Agrícola (ACA) y AFA';

  // 4. Frigorífico ArreBeef y Estación Belgrano en Pérez Millán
  grid[41][29].type = TILE_TYPES.INDUSTRIAL;
  grid[41][29].building = 'Frigorífico ArreBeef + Planta Biogás 1,5 MW';
  grid[41][29].nodeId = 'perez_millan';
  grid[41][31].building = 'Estación Pérez Millán (FC Belgrano)';

  // 5. Estación El Paraíso
  grid[27][38].building = 'Estación El Paraíso (FC Mitre)';

  // Marcar Parajes
  for (const paraje of PARAJES) {
    for (const cell of paraje.footprint) {
      if (grid[cell.y] && grid[cell.y][cell.x]) {
        grid[cell.y][cell.x].nodeId = paraje.id;
        grid[cell.y][cell.x].nodeKind = 'paraje';
      }
    }
    const center = grid[paraje.coords.y][paraje.coords.x];
    center.label = paraje.name;
    center.building = paraje.name;
  }

  // Marcar Nodos Vecinos
  for (const nb of NEIGHBORS) {
    if (grid[nb.coords.y] && grid[nb.coords.y][nb.coords.x]) {
      const cell = grid[nb.coords.y][nb.coords.x];
      cell.nodeId = nb.id;
      cell.nodeKind = 'vecino';
      cell.label = nb.name;
      cell.building = nb.name;
    }
  }

  // Asignación oficial de Zonificación COUT 2024 sobre todas las parcelas dentro de Ramallo
  const isRamalloLand = (c) =>
    c &&
    c.type !== TILE_TYPES.RIVER &&
    c.type !== TILE_TYPES.ISLAND &&
    c.type !== TILE_TYPES.CREEK &&
    c.type !== TILE_TYPES.NEIGHBOR_LAND;

  // 1. Base: Área Rural Productiva (R) y Área Urbana (U) en ejidos
  const urbanCoords = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const cell = grid[y][x];
      if (!isRamalloLand(cell)) continue;
      if (cell.type === TILE_TYPES.URBAN) {
        cell.coutZone = 'U';
        urbanCoords.push({ x, y });
      } else {
        cell.coutZone = 'R';
      }
    }
  }

  // 2. Área Complementaria (C): anillo de expansión radio 2 alrededor de ejidos urbanos + corredor RP 51 + Zino
  for (const uc of urbanCoords) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const nx = uc.x + dx;
        const ny = uc.y + dy;
        if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
        const c = grid[ny][nx];
        if (isRamalloLand(c) && c.coutZone === 'R') {
          c.coutZone = 'C';
        }
      }
    }
  }

  // Corredor RP 51 entre Ramallo y Villa Ramallo (y = 13..26)
  for (let y = 13; y <= 26; y++) {
    for (let x = 21; x <= 23; x++) {
      const c = grid[y]?.[x];
      if (isRamalloLand(c) && c.coutZone === 'R') {
        c.coutZone = 'C';
      }
    }
  }

  // Polo de servicios agro-cooperativos en Paraje Zino y bordes productivos para sedes sugeridas
  for (const pt of [
    { x: 26, y: 33 },
    { x: 27, y: 33 },
    { x: 20, y: 22 },
    { x: 33, y: 41 },
    { x: 32, y: 42 }
  ]) {
    const c = grid[pt.y]?.[pt.x];
    if (isRamalloLand(c)) {
      c.coutZone = 'C';
    }
  }

  // 3. Zona Industrial Exclusiva (IE): Savio/Ternium/COMIRSA, Fiplasto, ACA/AFA y ArreBeef
  const markIndustrialBox = (x0, x1, y0, y1) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const c = grid[y]?.[x];
        if (isRamalloLand(c) && c.type !== TILE_TYPES.WETLAND) {
          c.coutZone = 'IE';
        }
      }
    }
  };
  markIndustrialBox(10, 15, 11, 16); // Savio + Ternium + COMIRSA
  markIndustrialBox(24, 25, 10, 11); // Fiplasto Ramallo Este
  markIndustrialBox(21, 23, 24, 25); // Acopio ACA/AFA Villa Ramallo Sur
  markIndustrialBox(28, 30, 40, 42); // ArreBeef Pérez Millán Oeste

  // 4. Zona Portuaria (ZP): franjas costeras habilitadas linderas al Río Paraná
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const c = grid[y][x];
      if (!isRamalloLand(c) || c.type === TILE_TYPES.WETLAND) continue;
      const touchesRiver =
        grid[y - 1]?.[x]?.type === TILE_TYPES.RIVER ||
        grid[y + 1]?.[x]?.type === TILE_TYPES.RIVER ||
        grid[y]?.[x - 1]?.type === TILE_TYPES.RIVER ||
        grid[y]?.[x + 1]?.type === TILE_TYPES.RIVER;
      if (!touchesRiver) continue;
      if ((x >= 11 && x <= 14) || (x >= 21 && x <= 23) || (x >= 27 && x <= 31)) {
        c.coutZone = 'ZP';
      }
    }
  }

  // 5. Protección Ambiental (PA): Humedal El Tonelero, barrancas protegidas y Arroyo Las Hermanas
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const c = grid[y][x];
      if (!isRamalloLand(c)) continue;
      if (c.type === TILE_TYPES.WETLAND) {
        c.coutZone = 'PA';
      } else if (
        c.type === TILE_TYPES.BARRANCA &&
        ((x >= 15 && x <= 20) || (x >= 32 && x <= 46))
      ) {
        c.coutZone = 'PA';
      } else if (c.creek && c.coutZone !== 'U' && c.coutZone !== 'IE') {
        c.coutZone = 'PA';
      }
      c.originalCoutZone = c.coutZone;
    }
  }

  return grid;
}
