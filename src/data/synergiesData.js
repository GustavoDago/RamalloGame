// Catálogo de empresas ancla del Partido de Ramallo y proyectos de Sinergia Productiva / IT

export const ANCHOR_COMPANIES = [
  {
    id: 'ternium',
    name: 'Ternium Argentina (Planta Gral. Savio)',
    localityId: 'villa_gral_savio',
    sector: 'Siderurgia Integrada',
    employees: 3500,
    outputs: ['Bobinas de acero laminado en caliente y frío', 'Chapa galvanizada y prepintada'],
    byproducts: ['Escoria de alto horno y acería', 'Sulfato de amonio (coquería)', 'Gases siderúrgicos y calor residual'],
    baseMonthlyTSIH: 725 // $725 millones/mes (Acuerdo 2026-2027 indexado por IPC)
  },
  {
    id: 'bunge',
    name: 'Complejo Portuario e Industrial Bunge',
    localityId: 'ramallo',
    sector: 'Crushing de Oleaginosas, Fertilizantes y Puerto',
    employees: 680,
    outputs: ['Aceite crudo de soja', 'Harina proteica de soja (Hi-Pro)', 'Fertilizantes nitrogenados y fosfatados'],
    byproducts: ['Cascarilla de soja', 'Lecitina de soja', 'Gomas de desgomado'],
    baseMonthlyTSIH: 210
  },
  {
    id: 'arrebeef',
    name: 'Frigorífico ArreBeef + ArreBeef Energía',
    localityId: 'perez_millan',
    sector: 'Industria Cárnica de Exportación y Bioenergía',
    employees: 1050,
    outputs: ['Cortes vacunos (Cuota Hilton, China, Kosher)', 'Energía eléctrica renovable por biogás (1,5 MW)'],
    byproducts: ['Sebo vacuno industrial', 'Harina de carne y hueso', 'Menudencias, sangre y glándulas', 'Digerido orgánico (Biol/Biosol del biodigestor)'],
    baseMonthlyTSIH: 155
  },
  {
    id: 'fiplasto',
    name: 'Fiplasto S.A.',
    localityId: 'ramallo',
    sector: 'Foresto-Industria (Tableros de Fibra)',
    employees: 340,
    outputs: ['Tableros de fibra de alta densidad (Hardboard / Chapadur)', 'Placas melamínicas y muebles'],
    byproducts: ['Biomasa forestal, aserrín y lignina'],
    baseMonthlyTSIH: 85
  },
  {
    id: 'cooperativas_agro',
    name: 'Cooperativa Agrícola de Ramallo (ACA) y AFA S.C.L.',
    localityId: 'villa_ramallo',
    sector: 'Acopio Cooperativo, Insumos y Servicios al Productor',
    employees: 420,
    outputs: ['Maíz, Soja, Trigo, Cebada y Arveja acondicionados', 'Logística granaria cooperativa'],
    byproducts: ['Grano partido y subproductos de limpieza de cereal'],
    baseMonthlyTSIH: 95
  }
];

export const SYNERGY_PROJECTS = [
  {
    id: 'syn_escoria_premoldeados',
    name: 'Planta de Premoldeados y Pavimento de Escoria Siderúrgica',
    category: 'Economía Circular / Construcción',
    ncaCategory: 2,
    ncaScore: 21,
    targetLocalityId: 'villa_gral_savio',
    gridCoords: { x: 15, y: 15 },
    fromCoords: { x: 12, y: 12 }, // Ternium
    toCoords: { x: 22, y: 22 }, // Villa Ramallo / Red Vial
    inputs: [
      { source: 'Ternium (Planta Savio)', item: 'Escoria granulada de alto horno y acería' },
      { source: 'Canteras y Areneras de Ramallo', item: 'Arena fluvial del Paraná y tosca' }
    ],
    newProduct: 'Adoquines intertrabados, bloques de hormigón siderúrgico, tubos de alcantarilla y estabilizado vial',
    investmentCost: 1350, // En millones de pesos ($M)
    monthlyTSIHBonus: 68,
    jobsCreated: 145,
    roadMaintenanceSavingPct: 25,
    description: 'Transforma miles de toneladas de escoria de Ternium en pavimento articulado y alcantarillas dentro de COMIRSA, reduciendo un 25% el costo municipal de bacheo y caminos rurales.'
  },
  {
    id: 'syn_silos_steel_framing',
    name: 'Polo Metalmecánico de Silos, Acoplados y Vivienda Modular',
    category: 'Sidero-Metalmecánica y Madera',
    ncaCategory: 2,
    ncaScore: 18,
    targetLocalityId: 'villa_ramallo',
    gridCoords: { x: 20, y: 22 },
    fromCoords: { x: 12, y: 12 }, // Ternium
    toCoords: { x: 20, y: 22 }, // Villa Ramallo
    inputs: [
      { source: 'Ternium (Planta Savio)', item: 'Bobinas de chapa galvanizada y prepintada fraccionadas' },
      { source: 'Fiplasto S.A.', item: 'Tableros de fibra de madera (Hardboard) y placas revestidas' }
    ],
    newProduct: 'Silos aéreos, acoplados tolva, perfiles de Steel Framing y módulos habitacionales termoacústicos',
    investmentCost: 1600,
    monthlyTSIHBonus: 92,
    jobsCreated: 220,
    description: 'Consorcio entre COMIRSA y talleres de Villa Ramallo para fraccionar bobinas de Ternium en origen y combinarlas con paneles de Fiplasto sin pagar flete de ida y vuelta a Buenos Aires.'
  },
  {
    id: 'syn_balanceado_proteina',
    name: 'Complejo Cooperativo de Alimentos Balanceados y Feedlot Integrado',
    category: 'Cadena Agro-Proteica',
    ncaCategory: 2,
    ncaScore: 20,
    targetLocalityId: 'perez_millan',
    gridCoords: { x: 33, y: 41 },
    fromCoords: { x: 22, y: 24 }, // Acopio ACA/AFA y Bunge
    toCoords: { x: 29, y: 41 },   // ArreBeef
    inputs: [
      { source: 'Cooperativa Agrícola (ACA) y AFA', item: 'Maíz acondicionado y grano partido local' },
      { source: 'Complejo Bunge Ramallo', item: 'Harina proteica de soja (Hi-Pro) y cascarilla pelleteada' },
      { source: 'Frigorífico ArreBeef', item: 'Harina de carne/hueso y núcleos minerales' }
    ],
    newProduct: 'Alimento balanceado terminado y novillos pesados de exportación faenados en Pérez Millán',
    investmentCost: 1750,
    monthlyTSIHBonus: 105,
    jobsCreated: 240,
    description: 'Cierra el ciclo en 30 km: convierte el maíz de las cooperativas y el expeller de soja de Bunge en carne vacuna y porcina procesada en ArreBeef.'
  },
  {
    id: 'syn_biodiesel_oleoquimica',
    name: 'Planta de Biodiésel Local y Oleoquímica de Coadyuvantes',
    category: 'Bioenergía y Química',
    ncaCategory: 3,
    ncaScore: 31,
    targetLocalityId: 'villa_gral_savio',
    gridCoords: { x: 11, y: 15 },
    fromCoords: { x: 22, y: 10 }, // Bunge
    toCoords: { x: 11, y: 15 },    // COMIRSA
    inputs: [
      { source: 'Complejo Bunge Ramallo', item: 'Aceite crudo de soja y lecitina' },
      { source: 'Frigorífico ArreBeef', item: 'Sebo vacuno industrial de rendering' },
      { source: 'Químicas de COMIRSA (Prochem Bío)', item: 'Metanol y formulación química' }
    ],
    newProduct: 'Biodiésel B100 para flotas de transportistas de Ramallo, glicerina refinada y coadyuvantes agrícolas de aceite metilado',
    investmentCost: 1900,
    monthlyTSIHBonus: 118,
    jobsCreated: 175,
    description: 'Aprovecha la grasa animal de Pérez Millán y el aceite vegetal del puerto de Ramallo para producir biocombustible y fitosanitarios en el parque COMIRSA.'
  },
  {
    id: 'syn_petfood_opoterapia',
    name: 'Planta de Pet Food Premium de Exportación y Colágeno Bovino',
    category: 'Alimentos de Alto Valor y Biotecnología',
    ncaCategory: 2,
    ncaScore: 22,
    targetLocalityId: 'perez_millan',
    gridCoords: { x: 32, y: 42 },
    fromCoords: { x: 29, y: 41 }, // ArreBeef
    toCoords: { x: 22, y: 10 },   // Puerto Ramallo
    inputs: [
      { source: 'Frigorífico ArreBeef', item: 'Menudencias frescas, hígado, recortes, plasma, cartílagos y sebo' },
      { source: 'Productores de Ramallo y El Paraíso', item: 'Arveja, arroz partido, maíz, trigo y harina de soja' }
    ],
    newProduct: 'Alimento extrusado super-premium para mascotas, snacks deshidratados y colágeno hidrolizado farmacéutico',
    investmentCost: 1550,
    monthlyTSIHBonus: 98,
    jobsCreated: 195,
    description: 'Ramallo produce el 100% de los ingredientes de la fórmula de Pet Food: multiplica por cinco el valor por tonelada de los subproductos del frigorífico.'
  },
  {
    id: 'syn_biofertilizantes',
    name: 'Fábrica de Fertilizantes Órgano-Minerales Peletizados',
    category: 'Economía Circular / Bioinsumos',
    ncaCategory: 2,
    ncaScore: 19,
    targetLocalityId: 'paraje_zino',
    gridCoords: { x: 27, y: 33 },
    fromCoords: { x: 29, y: 41 }, // Biodigestor ArreBeef Energía
    toCoords: { x: 26, y: 33 },  // Paraje Zino / Campos
    inputs: [
      { source: 'ArreBeef Energía (Biodigestor)', item: 'Digerido orgánico estabilizado (Biol y Biosol)' },
      { source: 'Ternium + Terminal Bunge', item: 'Sulfato de amonio de coquería y roca fosfórica' }
    ],
    newProduct: 'Biofertilizante granulado que regenera la materia orgánica de los Argiudoles de Ramallo',
    investmentCost: 1100,
    monthlyTSIHBonus: 58,
    jobsCreated: 95,
    description: 'Une el efluente biodigerido en Pérez Millán con el sulfato de amonio de Ternium y fósforo de Bunge para abastecer a los chacareros de Paraje Zino, Mutti y El Paraíso.'
  },
  {
    id: 'syn_datacenter_500kv',
    name: 'Campus Data Center Regional & Nube Soberana (Nodo 500 kV)',
    category: 'Infraestructura IT / Hyperscale Edge',
    ncaCategory: 1,
    ncaScore: 11,
    targetLocalityId: 'villa_gral_savio',
    gridCoords: { x: 13, y: 14 },
    fromCoords: { x: 12, y: 12 },
    toCoords: { x: 22, y: 12 },
    inputs: [
      { source: 'Anillo Eléctrico 500 kV + COOSPRAL + ArreBeef Energía', item: 'Energía firme redundante y fibra óptica oscura sobre RN 9 (2,5 ms a CABA)' },
      { source: 'Ternium + PyMEs de COMIRSA', item: 'Estructuras modulares de acero, racks y cerramientos térmicos' }
    ],
    newProduct: 'Servicios de Cloud Regional, Disaster Recovery bancario/agroexportador y cómputo de IA entre Buenos Aires y Rosario',
    investmentCost: 2600,
    monthlyTSIHBonus: 175,
    jobsCreated: 190,
    description: 'Replica el modelo de los Data Centers del Midwest (Iowa): aprovecha el nodo eléctrico de 500 kV, la fibra troncal de la RN 9 y la ingeniería de la UTN San Nicolás.'
  },
  {
    id: 'syn_cluster_indtech_logtech',
    name: 'Polo IndTech, Smart Port & Trazabilidad Agroexportadora',
    category: 'Cluster de Software Industrial (OT/IT y AgTech)',
    ncaCategory: 1,
    ncaScore: 8,
    targetLocalityId: 'ramallo',
    gridCoords: { x: 24, y: 12 },
    fromCoords: { x: 5, y: 12 },  // UTN San Nicolás
    toCoords: { x: 22, y: 10 },   // Puerto Bunge / Empresas
    inputs: [
      { source: 'UTN Reg. San Nicolás + INTA Pergamino', item: 'Ingenieros en sistemas, electrónica y agronomía de precisión' },
      { source: 'Ternium, Bunge, ArreBeef y Fiplasto (Clientes Ancla)', item: 'Demanda de visión artificial, mantenimiento predictivo IoT y turnos de camiones' }
    ],
    newProduct: 'Plataforma de Slot-Booking portuario, certificación digital libre de deforestación (UE-EUDR) y automatización industrial',
    investmentCost: 1450,
    monthlyTSIHBonus: 112,
    jobsCreated: 260,
    description: 'Inspirado en Duisburgo (Alemania) y el Food Valley neerlandés: convierte a las grandes fábricas y cooperativas de Ramallo en clientes ancla de empresas de tecnología locales.'
  }
];
