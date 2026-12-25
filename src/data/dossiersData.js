// Datos institucionales del Honorable Concejo Deliberante (16 bancas), Ordenanzas y Expedientes Interactivos de Ramallo

export const HCD_INITIAL_BLOCS = [
  {
    id: 'oficialismo',
    name: 'Bloque Oficialista',
    seats: 7,
    color: '#3b82f6',
    support: 80,
    focus: 'Estabilidad fiscal, obra pública y empleo local'
  },
  {
    id: 'vecinalismo',
    name: 'Vecinalismo del Interior',
    seats: 3,
    color: '#22c55e',
    support: 60,
    focus: 'Pérez Millán, El Paraíso y caminos de los parajes'
  },
  {
    id: 'oposicion_productiva',
    name: 'Juntos / Hechos',
    seats: 4,
    color: '#f59e0b',
    support: 44,
    focus: 'Alivio tributario, comercio SIATSEH, campo y COMIRSA'
  },
  {
    id: 'gremial_ambiental',
    name: 'Bloque Gremial y Ambiental',
    seats: 2,
    color: '#ec4899',
    support: 56,
    focus: 'Hospital Gomendio, paritarias y humedal El Tonelero'
  }
];

export const HCD_ORDINANCES = [
  {
    id: 'ord_rendicion_aval',
    name: 'Aval Institucional a la Rendición de Cuentas',
    cost: 0,
    focusBlocId: 'oficialismo',
    repeatableYearly: true,
    description:
      'Ratifica en sesión especial las cuentas municipales y el cierre presupuestario ante el Honorable Tribunal de Cuentas. Renovable una vez por año calendario.',
    effects: {
      riskDelta: -10,
      rejectRiskDelta: 5,
      blocSupportDeltas: { oficialismo: 4 }
    }
  },
  {
    id: 'ord_promocion_comirsa',
    name: 'Ordenanza de Promoción Industrial y Polo IT COMIRSA',
    cost: 220,
    focusBlocId: 'oposicion_productiva',
    repeatableYearly: false,
    description:
      'Estabilidad tributaria de 5 años y exención de habilitaciones para PyMEs metalmecánicas, tecnológicas y proveedoras de Ternium en Villa Gral. Savio.',
    effects: {
      riskDelta: -3,
      employmentNodeId: 'villa_gral_savio',
      employmentDelta: 140,
      blocSupportDeltas: { oposicion_productiva: 12, oficialismo: 3 }
    }
  },
  {
    id: 'ord_consorcio_vial',
    name: 'Consorcio Caminero Rural (Mutti, Zino, Costa Brava, Las Bahamas)',
    cost: 350,
    focusBlocId: 'vecinalismo',
    repeatableYearly: false,
    description:
      'Crea un ente mixto con productores de la RP 51 y cuarteles rurales para abovedado, alcantarillas y entoscado permanente.',
    effects: {
      riskDelta: -4,
      allParajesRoadDelta: 10,
      blocSupportDeltas: { vecinalismo: 15, oposicion_productiva: 5 }
    }
  },
  {
    id: 'ord_reserva_tonelero',
    name: 'Ordenanza de Protección Integral Paso El Tonelero y Caleta',
    cost: 260,
    focusBlocId: 'gremial_ambiental',
    repeatableYearly: false,
    description:
      'Declara área protegida al humedal histórico de Mansilla y consolida la caleta de pescadores artesanales de Ramallo.',
    effects: {
      riskDelta: -7,
      toneleroStatus: 'protegido',
      nodeSatisfactionDeltas: { ramallo: 6, el_tonelero: 6 },
      blocSupportDeltas: { gremial_ambiental: 16 }
    }
  },
  {
    id: 'ord_plan_hidrico_nino',
    name: 'Plan Hídrico Integral y Fondo de Contingencia Climática',
    cost: 320,
    focusBlocId: 'vecinalismo',
    repeatableYearly: false,
    description:
      'Crea reservorios pluviales, alcantarillas troncales y un protocolo de alerta temprana ante crecidas del Paraná o exceso hídrico de El Niño.',
    effects: {
      riskDelta: -5,
      allParajesRoadDelta: 6,
      blocSupportDeltas: { vecinalismo: 12, gremial_ambiental: 8 }
    }
  },
  {
    id: 'ord_franja_fitosanitaria',
    name: 'Ordenanza de Resguardo Fitosanitario y Franja Rural (Ord. 5133/15)',
    cost: 190,
    focusBlocId: 'gremial_ambiental',
    repeatableYearly: false,
    description:
      'Reglamenta zonas de exclusión de 300 m en bordes urbanos/escuelas rurales y 100 m sobre arroyos, amortiguando conflictos entre loteos y productores.',
    effects: {
      riskDelta: -4,
      phytosanitaryBufferActive: true,
      blocSupportDeltas: { gremial_ambiental: 10, vecinalismo: 8 },
      agentEffects: {
        productores_rurales: { moodDelta: 6, reason: 'Reglas claras en franja de 300 m entre quintas y campo' },
        pescadores_ambiental: { moodDelta: 8, reason: 'Resguardo de 100 m sobre arroyos y cursos de agua' }
      }
    }
  },
  {
    id: 'ord_ampliacion_comirsa_cout',
    name: 'Actualización COUT: Ampliación Industrial COMIRSA y Cortinas Verdes',
    cost: 280,
    focusBlocId: 'oposicion_productiva',
    repeatableYearly: false,
    description:
      'Rezonifica lotes linderos al polo Savio/COMIRSA como Zona Industrial Exclusiva (IE) bajo Ley 11.459 con barrera forestal obligatoria.',
    effects: {
      riskDelta: -3,
      expandComirsaIE: true,
      employmentNodeId: 'villa_gral_savio',
      employmentDelta: 85,
      blocSupportDeltas: { oposicion_productiva: 11, oficialismo: 5, gremial_ambiental: -4 }
    }
  }
];

export const EMERGENCY_DOSSIERS = [
  {
    id: 'exp_emergencia_crecida_evacuacion',
    isEmergency: true,
    category: 'Emergencia Hídrica · El Niño',
    title: 'Paraná en Evacuación (>4,2 m): Traslado de Hacienda y Playas Anegadas',
    actors: 'Ganaderos Isleños · ArreBeef · Prefectura · Hoteleros y Comercio de Ramallo',
    summary:
      'La crecida inunda las Islas de las Lechiguanas obligando a evacuar miles de vacas en barcazas hacia campos en tierra firme de Ramallo, mientras el agua tapa las playas turísticas de la costa.',
    options: [
      {
        id: 'opt_crecida_asistencia_integral',
        label: 'Habilitar Campos de Pastoreo Municipal y Auxilio a Turismo Costero ($210M)',
        summary: 'Organiza el arribo de hacienda sin saturar caminos rurales, sostiene a ArreBeef y compensa tasas comerciales ribereñas.',
        effects: {
          treasuryDelta: -210,
          riskDelta: -4,
          mitigateHazard: true,
          nodeEffects: {
            ramallo: { satisfactionDelta: 6 },
            perez_millan: { satisfactionDelta: 5 }
          },
          agentEffects: {
            ganaderos_arrebeef: { moodDelta: 14, activityDelta: 10, reason: 'Operativo ordenado de evacuación de vacas hacia tierra firme' },
            turismo_comercio: { moodDelta: 13, activityDelta: 10, reason: 'Alivio de tasas SIATSEH ante cierre temporal de playas' }
          },
          blocSupportDeltas: { vecinalismo: 8, oposicion_productiva: 7, gremial_ambiental: 5 }
        }
      },
      {
        id: 'opt_crecida_priorizar_campo',
        label: 'Afectar Solo Logística Rural y Barcazas para Rescate Ganadero ($95M)',
        summary: 'Mitiga pérdidas en islas y ArreBeef con bajo gasto, pero el sector turístico costero queda sin alivio.',
        effects: {
          treasuryDelta: -95,
          riskDelta: -1,
          mitigateHazard: 'cattle',
          agentEffects: {
            ganaderos_arrebeef: { moodDelta: 10, activityDelta: 8, reason: 'Prioridad en barcazas y recepción de ganado isleño' },
            turismo_comercio: { moodDelta: -5, activityDelta: -4, reason: 'Sector costero reclama ayuda ante playas bajo agua' }
          },
          blocSupportDeltas: { vecinalismo: 7, oposicion_productiva: -4 }
        }
      },
      {
        id: 'opt_crecida_esperar_bajante',
        label: 'Mantener Guardia Mínima de Defensa Civil sin Partida Extra',
        summary: 'Cuida la tesorería municipal pero agrava el malestar de ganaderos isleños y comerciantes costeros.',
        effects: {
          treasuryDelta: 0,
          riskDelta: 7,
          agentEffects: {
            ganaderos_arrebeef: { moodDelta: -8, activityDelta: -6, reason: 'Evacuación desordenada encarece traslado y pastoreo en tierra firme' },
            turismo_comercio: { moodDelta: -9, activityDelta: -6, reason: 'Descontento por falta de contención ante temporada perdida' }
          },
          blocSupportDeltas: { vecinalismo: -7, oposicion_productiva: -6 }
        }
      }
    ]
  },
  {
    id: 'exp_emergencia_anegamiento',
    isEmergency: true,
    category: 'Emergencia Rural · El Niño',
    title: 'Anegamiento en Cuarteles Rurales: Retención de Red Vial y Caminos Cortados',
    actors: 'Sociedad Rural · FAA · Escuelas Rurales de Mutti, Zino y Costa Brava',
    summary:
      'Las precipitaciones reiteradas dejaron caminos rurales intransitables entre Paraje Mutti, Paraje Zino y Costa Brava, frenando el transporte escolar y la salida de cereal.',
    options: [
      {
        id: 'opt_anegamiento_bombeo_tosca',
        label: 'Operativo de Bombeo, Zanjeo y Tosca de Emergencia ($170M)',
        summary: 'Desagota zonas bajas, recupera transitabilidad y evita rebelión fiscal rural.',
        effects: {
          treasuryDelta: -170,
          riskDelta: -3,
          mitigateHazard: true,
          nodeEffects: {
            paraje_mutti: { roadDelta: 10, satisfactionDelta: 6 },
            paraje_zino: { roadDelta: 9, satisfactionDelta: 6 },
            costa_brava: { roadDelta: 9, satisfactionDelta: 5 }
          },
          agentEffects: {
            productores_rurales: { moodDelta: 12, activityDelta: 10, reason: 'Desagote y repaso urgente de caminos hacia RP 51' }
          },
          blocSupportDeltas: { vecinalismo: 9, oposicion_productiva: 5 }
        }
      },
      {
        id: 'opt_anegamiento_prorroga_vial',
        label: 'Prorrogar Vencimientos de Tasa de Red Vial sin Obra Extra',
        summary: 'Calma tensiones con productores sin gastar caja hoy, aunque baja la recaudación rural del mes.',
        effects: {
          treasuryDelta: -60,
          riskDelta: 0,
          agentEffects: {
            productores_rurales: { moodDelta: 6, activityDelta: 2, reason: 'Alivio financiero ante demora en cosecha' }
          },
          blocSupportDeltas: { oposicion_productiva: 5, vecinalismo: 2 }
        }
      }
    ]
  },
  {
    id: 'exp_emergencia_granizo',
    isEmergency: true,
    category: 'Emergencia Climática',
    title: 'Temporal de Granizo y Daños en El Paraíso, Zino y Redes COOSPRAL',
    actors: 'COOSPRAL · Cooperativas ACA / AFA · Productores de El Paraíso y Zino',
    summary:
      'Una fuerte tormenta con granizo dañó cultivos de maíz/soja y provocó cortes eléctricos y voladuras de techos en galpones de acopio.',
    options: [
      {
        id: 'opt_granizo_fondo_cooperativo',
        label: 'Fondo Conjunto con COOSPRAL y Declaración de Emergencia ($140M)',
        summary: 'Restablece rápidamente la red eléctrica rural y gestiona prórrogas provinciales para chacareros.',
        effects: {
          treasuryDelta: -140,
          riskDelta: -3,
          mitigateHazard: true,
          nodeEffects: {
            el_paraiso: { satisfactionDelta: 6, servicesDelta: 5 },
            paraje_zino: { satisfactionDelta: 6 }
          },
          agentEffects: {
            productores_rurales: { moodDelta: 11, activityDelta: 8, reason: 'Asistencia técnica y rápida reposición energética con COOSPRAL' },
            turismo_comercio: { moodDelta: 5, activityDelta: 4, reason: 'Normalización eléctrica en locales y galpones' }
          },
          blocSupportDeltas: { oficialismo: 5, vecinalismo: 7 }
        }
      },
      {
        id: 'opt_granizo_solo_defensa',
        label: 'Asistencia Básica con Cuadrillas Municipales ($45M)',
        summary: 'Atiende únicamente despeje de árboles y edificios públicos.',
        effects: {
          treasuryDelta: -45,
          riskDelta: 2,
          agentEffects: {
            productores_rurales: { moodDelta: -4, activityDelta: -3, reason: 'Productores esperan mayor acompañamiento municipal' }
          },
          blocSupportDeltas: { vecinalismo: -3 }
        }
      }
    ]
  },
  {
    id: 'exp_emergencia_sequia',
    isEmergency: true,
    category: 'Emergencia Hídrica · La Niña',
    title: 'Sequía y Bajante Crítica del Paraná: Calado Restringido y Rindes Bajos',
    actors: 'Bunge · Pescadores Artesanales · Sociedad Rural · Prefectura',
    summary:
      'La bajante extrema deja bancos de arena en la costa de Ramallo y la falta de lluvia recorta los rindes agrícolas en el partido.',
    options: [
      {
        id: 'opt_sequia_dragado_y_alivio',
        label: 'Dragado de Emergencia en Caleta y Crédito Puente Rural ($160M)',
        summary: 'Mantiene operativa la caleta de pescadores y amortigua la caída de actividad agropecuaria.',
        effects: {
          treasuryDelta: -160,
          riskDelta: -3,
          mitigateHazard: true,
          nodeEffects: {
            ramallo: { satisfactionDelta: 5 },
            paraje_zino: { satisfactionDelta: 4 }
          },
          agentEffects: {
            pescadores_ambiental: { moodDelta: 12, activityDelta: 10, reason: 'Dragado habilita salida de embarcaciones de la caleta' },
            productores_rurales: { moodDelta: 9, activityDelta: 6, reason: 'Acompañamiento fiscal ante pérdida de rinde por La Niña' }
          },
          blocSupportDeltas: { gremial_ambiental: 7, vecinalismo: 7 }
        }
      },
      {
        id: 'opt_sequia_ajuste_pasivo',
        label: 'Esperar Repunte desde la Alta Cuenca sin Erogación Extra',
        summary: 'Preserva reservas en caja mientras se resiente el movimiento portuario y rural.',
        effects: {
          treasuryDelta: 0,
          riskDelta: 4,
          agentEffects: {
            pescadores_ambiental: { moodDelta: -6, activityDelta: -5, reason: 'Caleta aislada por bancos de arena' }
          },
          blocSupportDeltas: { gremial_ambiental: -5 }
        }
      }
    ]
  }
];

export const DOSSIER_CATALOG = [
  {
    id: 'exp_ternium_renovacion',
    triggerMonth: 3,
    category: 'Fiscal / Gran Industria',
    title: 'Renegociación de Tasa Seguridad e Higiene con Ternium',
    actors: 'Ternium Planta Gral. Savio · HCD · UOM San Nicolás-Ramallo',
    summary:
      'Representantes de la acería solicitan revisar el esquema de liquidación de la TSIH ante la volatilidad del mercado siderúrgico. Su aporte sostiene cerca de un cuarto de los recursos propios.',
    options: [
      {
        id: 'opt_acuerdo_inversion',
        label: 'Sostener Acuerdo Indexado + Mesa de Proveedores COMIRSA',
        summary: 'Mantiene los $725M/mes indexados, evita cautelares y suma empleo local.',
        effects: {
          treasuryDelta: -90,
          riskDelta: -4,
          policyChanges: { industrialTaxRegime: 'acuerdo' },
          nodeEffects: { villa_gral_savio: { employmentDelta: 65, satisfactionDelta: 4 } },
          blocSupportDeltas: { oficialismo: 6, oposicion_productiva: 6 }
        }
      },
      {
        id: 'opt_promocion_escoria',
        label: 'Conceder Alivio Tributario (-15%) a cambio de Escoria Gratis',
        summary: 'Reduce levemente la presión fiscal, mejora la relación con la industria y abarata caminos.',
        effects: {
          treasuryDelta: 140,
          riskDelta: -2,
          policyChanges: { industrialTaxRegime: 'promocion' },
          nodeEffects: { paraje_mutti: { roadDelta: 6 }, paraje_zino: { roadDelta: 6 } },
          blocSupportDeltas: { oposicion_productiva: 12, vecinalismo: 5, gremial_ambiental: -4 }
        }
      },
      {
        id: 'opt_presion_alicuota',
        label: 'Exigir Declaración sobre Facturación Bruta (+45% TSIH)',
        summary: 'Intenta capturar mayor renta siderúrgica unilateralmente; alto riesgo de medida cautelar federal.',
        effects: {
          treasuryDelta: 0,
          riskDelta: 10,
          policyChanges: { industrialTaxRegime: 'presion_fiscal' },
          blocSupportDeltas: { gremial_ambiental: 8, oposicion_productiva: -14, oficialismo: -5 }
        }
      }
    ]
  },
  {
    id: 'exp_cout_industria_cat3',
    triggerMonth: 5,
    category: 'COUT · Ley 11.459 (NCA)',
    title: 'Planta Química Cat. 3 (NCA 34) Solicita Excepción Fuera de COMIRSA',
    actors: 'Inversor Químico · Ministerio de Ambiente PBA · UPVA · COMIRSA',
    summary:
      'Una firma química de Tercera Categoría (alto impacto ambiental) ofrece radicarse en Ramallo, pero pide una excepción al COUT sobre Área Complementaria cerca de viviendas en lugar de ir a Zona Industrial Exclusiva (IE).',
    options: [
      {
        id: 'opt_cat3_redirigir_comirsa',
        label: 'Exigir Radicación en IE COMIRSA + CAA Provincial (-$120M)',
        summary: 'Respeta el COUT 2024 y la Ley 11.459, aporta empleo en Savio y suma respaldo ambiental.',
        effects: {
          treasuryDelta: -120,
          riskDelta: -4,
          nodeEffects: { villa_gral_savio: { employmentDelta: 110, satisfactionDelta: 3 } },
          agentEffects: {
            pescadores_ambiental: { moodDelta: 8, reason: 'Cumplimiento estricto del COUT y CAA provincial para Cat. 3' }
          },
          blocSupportDeltas: { gremial_ambiental: 10, oficialismo: 5, oposicion_productiva: -2 }
        }
      },
      {
        id: 'opt_cat3_audiencia_cortina',
        label: 'Aprobar Estudio Mixto con Cortina Forestal en Borde IE (-$60M)',
        summary: 'Solución intermedia condicionada a barrera verde y monitoreo de efluentes.',
        effects: {
          treasuryDelta: -60,
          riskDelta: 1,
          nodeEffects: { villa_gral_savio: { employmentDelta: 75 } },
          blocSupportDeltas: { oposicion_productiva: 5, gremial_ambiental: -3 }
        }
      },
      {
        id: 'opt_cat3_excepcion_directa',
        label: 'Otorgar Excepción COUT por Decreto (+$380M)',
        summary: 'Ingreso fiscal inmediato, pero viola la Ley 11.459/8912 y dispara rechazo ambiental e institucional.',
        effects: {
          treasuryDelta: 380,
          riskDelta: 14,
          nodeEffects: { villa_ramallo: { satisfactionDelta: -7 } },
          agentEffects: {
            pescadores_ambiental: { moodDelta: -14, reason: 'Excepción irregular para industria contaminante Cat. 3' }
          },
          blocSupportDeltas: { gremial_ambiental: -15, vecinalismo: -6, oposicion_productiva: 6 }
        }
      }
    ]
  },
  {
    id: 'exp_paritaria_salud',
    triggerMonth: 6,
    category: 'Gremial y Salud Pública',
    title: 'Paritaria Tensa y Guardias Críticas en Hospital Gomendio',
    actors: 'STMR · ATE · SOEM · CICOP · Hospital José María Gomendio',
    summary:
      'Los cuatro sindicatos municipales reclaman recomposición del módulo salarial e insumos de guardia para evitar derivaciones masivas hacia San Nicolás.',
    options: [
      {
        id: 'opt_paritaria_plena',
        label: 'Aprobar Paritaria + Refuerzo de Guardias ($280M)',
        summary: 'Desactiva medidas de fuerza, mejora la atención sanitaria y fortalece al bloque gremial.',
        effects: {
          treasuryDelta: -280,
          riskDelta: -5,
          unionMoodDelta: 18,
          strikeActive: false,
          nodeEffects: { ramallo: { servicesDelta: 6, satisfactionDelta: 5 } },
          blocSupportDeltas: { gremial_ambiental: 12, oficialismo: 4, oposicion_productiva: -5 }
        }
      },
      {
        id: 'opt_bono_escalonado',
        label: 'Acordar Suma Fija No Remunerativa ($120M) y Diálogo Abierto',
        summary: 'Contiene parcialmente el conflicto con bajo costo fiscal, aunque sin resolver los básicos.',
        effects: {
          treasuryDelta: -120,
          riskDelta: 0,
          unionMoodDelta: 6,
          blocSupportDeltas: { oficialismo: 3, gremial_ambiental: 2 }
        }
      },
      {
        id: 'opt_techo_salarial',
        label: 'Cerrar Paritaria por Decreto sin Aumento Adicional',
        summary: 'Cuida la tesorería inmediata pero dispara conflictividad gremial y satura derivaciones.',
        effects: {
          treasuryDelta: 0,
          riskDelta: 9,
          unionMoodDelta: -22,
          neighborEffects: { san_nicolas: { hospitalReferralsLoadDelta: 14 } },
          blocSupportDeltas: { gremial_ambiental: -15, oposicion_productiva: 5, oficialismo: -6 }
        }
      }
    ]
  },
  {
    id: 'exp_quemas_bajante',
    triggerMonth: 8,
    category: 'Ambiental y Fluvial',
    title: 'Humo de Islas de las Lechiguanas y Reclamo de Pescadores',
    actors: 'Pescadores Artesanales · Entre Ríos · Prefectura · Defensa Civil',
    summary:
      'Las quemas en las islas entrerrianas cubren de humo la costa y la RN 9, mientras la bajante y las areneras dificultan el ingreso a la caleta del puerto.',
    options: [
      {
        id: 'opt_emergencia_caleta',
        label: 'Asistencia a Caleta Artesanal y Alerta Vial en RN 9 ($160M)',
        summary: 'Draga el acceso pesquero, coordina vigías en la autopista y protege la costa.',
        effects: {
          treasuryDelta: -160,
          riskDelta: -4,
          nodeEffects: {
            ramallo: { satisfactionDelta: 5, employmentDelta: 35 },
            el_tonelero: { satisfactionDelta: 6 }
          },
          neighborEffects: { entre_rios: { smokeRiskDelta: -18 } },
          blocSupportDeltas: { gremial_ambiental: 10, oficialismo: 4 }
        }
      },
      {
        id: 'opt_priorizar_areneras',
        label: 'Priorizar Extracción de Áridos y Despacho Portuario',
        summary: 'Recauda tasas de extracción costera pero agrava el malestar de pescadores y ambientalistas.',
        effects: {
          treasuryDelta: 150,
          riskDelta: 5,
          nodeEffects: {
            ramallo: { satisfactionDelta: -4 },
            el_tonelero: { satisfactionDelta: -7 }
          },
          blocSupportDeltas: { gremial_ambiental: -12, oposicion_productiva: 6 }
        }
      },
      {
        id: 'opt_comite_interprovincial',
        label: 'Convocar Comité Fluvial con Entre Ríos y San Pedro ($70M)',
        summary: 'Enfoque institucional moderado que comparte costos de patrullaje ribereño.',
        effects: {
          treasuryDelta: -70,
          riskDelta: -2,
          neighborEffects: {
            entre_rios: { smokeRiskDelta: -10 },
            san_pedro: { tourismSynergyDelta: 5 }
          },
          blocSupportDeltas: { vecinalismo: 4, gremial_ambiental: 4 }
        }
      }
    ]
  },
  {
    id: 'exp_arrebeef_china',
    triggerMonth: 10,
    category: 'Agroindustria y Empleo',
    title: 'Caída de Exportaciones Vacunas a China Impacta en ArreBeef',
    actors: 'Frigorífico ArreBeef · Sindicato de la Carne · Pérez Millán · La Violeta',
    summary:
      'El ajuste de precios y cupos en el mercado asiático reduce los turnos de faena en Pérez Millán y pone en riesgo cientos de empleos en la zona sur.',
    options: [
      {
        id: 'opt_fondo_reconversion',
        label: 'Exención Temporal TSIH + Impulso a Pet Food / Cuota Hilton ($190M)',
        summary: 'Sostiene los planteles en Pérez Millán y acelera diversificación de alto valor.',
        effects: {
          treasuryDelta: -190,
          riskDelta: -4,
          nodeEffects: { perez_millan: { employmentDelta: 90, satisfactionDelta: 6 } },
          blocSupportDeltas: { vecinalismo: 12, gremial_ambiental: 5 }
        }
      },
      {
        id: 'opt_mediacion_laboral',
        label: 'Mesa de Sostenimiento con Provincia y La Violeta ($80M)',
        summary: 'Activa programas de asistencia compartida manteniendo parte de la actividad.',
        effects: {
          treasuryDelta: -80,
          riskDelta: 0,
          nodeEffects: { perez_millan: { satisfactionDelta: 2 } },
          blocSupportDeltas: { vecinalismo: 5, oficialismo: 3 }
        }
      },
      {
        id: 'opt_cobro_estricto_pm',
        label: 'Mantener Cobro Tributario Estricto sin Subsidios',
        summary: 'Preserva caja municipal en el corto plazo pero golpea el empleo y el ánimo en Pérez Millán.',
        effects: {
          treasuryDelta: 60,
          riskDelta: 7,
          nodeEffects: { perez_millan: { employmentDelta: -120, satisfactionDelta: -8 } },
          blocSupportDeltas: { vecinalismo: -14, gremial_ambiental: -8 }
        }
      }
    ]
  },
  {
    id: 'exp_cout_loteo_rural_5133',
    triggerMonth: 11,
    category: 'COUT · Suelo Rural y Ord. 5133/15',
    title: 'Presión Inmobiliaria para Lotear Suelo Agrícola (Franja 300 m)',
    actors: 'Desarrolladores · Sociedad Rural · Vecinalismo · Escuelas Rurales',
    summary:
      'Un grupo inmobiliario propone fraccionar un campo productivo clasificado como Área Rural (R) entre Villa Ramallo y Paraje Zino. Los chacareros advierten que generará una nueva zona de exclusión de agroquímicos de 300 m.',
    options: [
      {
        id: 'opt_loteo_redirigir_complementaria',
        label: 'Rechazar Loteo Rural y Redirigir a Área Complementaria (C)',
        summary: 'Preserva la Zona Núcleo agrícola y encauza la expansión urbana donde ya existe infraestructura.',
        effects: {
          treasuryDelta: 0,
          riskDelta: -3,
          agentEffects: {
            productores_rurales: { moodDelta: 10, reason: 'Defensa del Área Rural Productiva en el COUT' }
          },
          blocSupportDeltas: { vecinalismo: 10, oficialismo: 3 }
        }
      },
      {
        id: 'opt_loteo_cortina_especial',
        label: 'Exigir Cortina Forestal de 100 m y Servicios al Desarrollador (-$110M)',
        summary: 'Habilita crecimiento acotado con mitigación ambiental y resguardo fitosanitario.',
        effects: {
          treasuryDelta: -110,
          riskDelta: 1,
          nodeEffects: { villa_ramallo: { satisfactionDelta: 3 } },
          blocSupportDeltas: { oposicion_productiva: 5, vecinalismo: -3 }
        }
      },
      {
        id: 'opt_loteo_habilitar_rural',
        label: 'Habilitar Loteo Disperso por Excepción (+$240M)',
        summary: 'Suma recaudación inmediata pero fragmenta la Zona Núcleo y enfrenta al agro.',
        effects: {
          treasuryDelta: 240,
          riskDelta: 9,
          agentEffects: {
            productores_rurales: { moodDelta: -13, activityDelta: -6, reason: 'Loteos en Área Rural recortan hectáreas productivas por Ord. 5133/15' }
          },
          blocSupportDeltas: { vecinalismo: -12, gremial_ambiental: -5, oposicion_productiva: 6 }
        }
      }
    ]
  },
  {
    id: 'exp_rebelion_red_vial',
    triggerMonth: 13,
    category: 'Ruralidad y Caminos',
    title: 'Asamblea de Sociedad Rural y FAA en Paraje Zino por Red Vial',
    actors: 'Sociedad Rural de Ramallo · FAA · Club Paraje Zino · Mutti · Costa Brava',
    summary:
      'Productores de los cuarteles interiores denuncian roturas tras las lluvias en caminos hacia la RP 51 y amenazan con retener la Tasa de Red Vial.',
    options: [
      {
        id: 'opt_plan_entoscado',
        label: 'Lanzar Plan de Motoniveladoras y Entoscado de Emergencia ($240M)',
        summary: 'Eleva el presupuesto vial rural, repara Mutti, Zino y Costa Brava y normaliza la cobrabilidad.',
        effects: {
          treasuryDelta: -240,
          riskDelta: -4,
          policyChanges: { ruralRoadBudget: 380, ruralRoadTaxMultiplier: 1.0 },
          nodeEffects: {
            paraje_mutti: { roadDelta: 12, satisfactionDelta: 7 },
            paraje_zino: { roadDelta: 10, satisfactionDelta: 7 },
            costa_brava: { roadDelta: 10, satisfactionDelta: 6 }
          },
          blocSupportDeltas: { vecinalismo: 11, oposicion_productiva: 9 }
        }
      },
      {
        id: 'opt_rebaja_tasa_vial',
        label: 'Bajar Alícuota de Red Vial al 85% sin Gasto Extra',
        summary: 'Desactiva la protesta tributaria reduciendo recaudación rural futura.',
        effects: {
          treasuryDelta: 0,
          riskDelta: -1,
          policyChanges: { ruralRoadTaxMultiplier: 0.85 },
          blocSupportDeltas: { oposicion_productiva: 8, vecinalismo: 3, oficialismo: -4 }
        }
      },
      {
        id: 'opt_intimacion_fiscal',
        label: 'Intimar Pagos de Red Vial por Vía de Apremio',
        summary: 'Endurece la recaudación pero quiebra la relación con el interior rural y el Vecinalismo.',
        effects: {
          treasuryDelta: 90,
          riskDelta: 8,
          nodeEffects: {
            paraje_mutti: { satisfactionDelta: -8 },
            paraje_zino: { satisfactionDelta: -9 }
          },
          blocSupportDeltas: { vecinalismo: -12, oposicion_productiva: -10 }
        }
      }
    ]
  },
  {
    id: 'exp_tonelero_puerto',
    triggerMonth: 16,
    category: 'Patrimonio vs. Inversión',
    title: 'Inversor Portuario Solicita Loteo sobre Barrancas de El Tonelero',
    actors: 'Operadores Privados · Suprema Corte PBA · Ambientalistas · Turismo',
    summary:
      'Un consorcio ofrece una fuerte inversión inicial para instalar dársenas privadas sobre el humedal histórico de Paso El Tonelero.',
    options: [
      {
        id: 'opt_rechazar_tonelero',
        label: 'Rechazar Loteo y Redirigir Inversión hacia Ramallo / COMIRSA ($90M)',
        summary: 'Protege el sitio histórico de Mansilla y el bosque nativo evitando amparos judiciales.',
        effects: {
          treasuryDelta: -90,
          riskDelta: -5,
          policyChanges: { toneleroStatus: 'protegido' },
          nodeEffects: {
            el_tonelero: { satisfactionDelta: 7 },
            el_paraiso: { satisfactionDelta: 4 }
          },
          blocSupportDeltas: { gremial_ambiental: 14, oficialismo: 3 }
        }
      },
      {
        id: 'opt_auditoria_ambiental',
        label: 'Exigir Estudio de Impacto y Ceder Zona Periférica Fuera del Humedal',
        summary: 'Busca un punto intermedio con bajo aporte económico y mínimo impacto ambiental.',
        effects: {
          treasuryDelta: 120,
          riskDelta: 1,
          nodeEffects: { ramallo: { employmentDelta: 55 } },
          blocSupportDeltas: { oposicion_productiva: 5, gremial_ambiental: -3 }
        }
      },
      {
        id: 'opt_habilitar_desmonte',
        label: 'Aprobar Loteo Portuario Directo en El Tonelero (+$520M)',
        summary: 'Inyección rápida en tesorería, pero dispara amparos judiciales y alto riesgo de Intervención.',
        effects: {
          treasuryDelta: 520,
          riskDelta: 16,
          policyChanges: { toneleroStatus: 'loteo_portuario_forzado' },
          nodeEffects: { el_tonelero: { satisfactionDelta: -15 } },
          blocSupportDeltas: { gremial_ambiental: -18, oposicion_productiva: 7 }
        }
      }
    ]
  },
  {
    id: 'exp_commuters_sannicolas',
    triggerMonth: 19,
    category: 'Relación Interdistrital',
    title: 'Convenio Integral con San Nicolás por Puente, UTN y Derivaciones',
    actors: 'Municipalidad de San Nicolás · UTN Reg. SN · Hospital San Felipe · COMIRSA',
    summary:
      'San Nicolás propone actualizar el convenio de cogestión de COMIRSA, becas tecnológicas en la UTN y compensación por el tráfico diario en el puente del Arroyo Ramallo.',
    options: [
      {
        id: 'opt_alianza_estrategica',
        label: 'Firmar Convenio UTN + COMIRSA + Acceso Sánchez ($170M)',
        summary: 'Potencia el talento técnico para Polo IT y mejora el vínculo con San Nicolás.',
        effects: {
          treasuryDelta: -170,
          riskDelta: -4,
          nodeEffects: { villa_gral_savio: { employmentDelta: 110, roadDelta: 8, satisfactionDelta: 5 } },
          neighborEffects: { san_nicolas: { comirsaCooperationDelta: 8, utnTalentSupplyDelta: 10 } },
          blocSupportDeltas: { oficialismo: 6, oposicion_productiva: 7 }
        }
      },
      {
        id: 'opt_peaje_puente',
        label: 'Imponer Tasa Extra al Tránsito Pesado en Acceso Sánchez',
        summary: 'Aumenta ingresos viales pero genera fricción logística con transportistas y San Nicolás.',
        effects: {
          treasuryDelta: 130,
          riskDelta: 3,
          policyChanges: { truckDimensionTaxMultiplier: 1.25 },
          neighborEffects: { san_nicolas: { comirsaCooperationDelta: -8 } },
          blocSupportDeltas: { oposicion_productiva: -7, oficialismo: 3 }
        }
      },
      {
        id: 'opt_prorroga_simple',
        label: 'Prorrogar Convenio Actual sin Nuevas Partidas',
        summary: 'Mantiene el statu quo sin comprometer caja ni sumar mejoras.',
        effects: {
          treasuryDelta: 0,
          riskDelta: 0,
          blocSupportDeltas: { oficialismo: 2 }
        }
      }
    ]
  },
  {
    id: 'exp_cosecha_playa',
    triggerMonth: 22,
    category: 'Logística y Puertos',
    title: 'Colapso de Camiones Cerealeros en RP 51 y Acceso a Puerto Bunge',
    actors: 'Bunge Argentina · ACA / AFA · Centros de Transportistas · Vecinos de Ramallo',
    summary:
      'Más de 16.000 camiones mensuales desde Arrecifes, Pergamino y la RP 51 saturan las banquinas y el acceso urbano hacia las terminales portuarias.',
    options: [
      {
        id: 'opt_turnos_digitales',
        label: 'Ordenar Turnos Digitales (Slot-Booking) + Playas Auxiliares ($210M)',
        summary: 'Descongestiona Villa Ramallo y Ramallo Pueblo y optimiza el flujo de granos.',
        effects: {
          treasuryDelta: -210,
          riskDelta: -5,
          nodeEffects: {
            ramallo: { roadDelta: 10, satisfactionDelta: 6 },
            villa_ramallo: { roadDelta: 10, satisfactionDelta: 6 }
          },
          blocSupportDeltas: { oposicion_productiva: 8, vecinalismo: 6, oficialismo: 5 }
        }
      },
      {
        id: 'opt_tasa_congestion',
        label: 'Aplicar Multas y Tasa de Estadia en Banquinas (+$180M)',
        summary: 'Recauda sobre el transporte pesado pero genera bloqueos parciales de transportistas.',
        effects: {
          treasuryDelta: 180,
          riskDelta: 4,
          policyChanges: { truckDimensionTaxMultiplier: 1.3 },
          nodeEffects: { villa_ramallo: { satisfactionDelta: -4 } },
          blocSupportDeltas: { oposicion_productiva: -6, gremial_ambiental: 3 }
        }
      },
      {
        id: 'opt_desvio_provisorio',
        label: 'Habilitar Desvíos Rurales por Costa Brava y El Paraíso ($60M)',
        summary: 'Saca los camiones de la planta urbana a costa de mayor desgaste en caminos vecinales.',
        effects: {
          treasuryDelta: -60,
          riskDelta: 1,
          nodeEffects: {
            ramallo: { satisfactionDelta: 4 },
            costa_brava: { roadDelta: -7, satisfactionDelta: -4 }
          },
          blocSupportDeltas: { vecinalismo: -5, oficialismo: 3 }
        }
      }
    ]
  }
];
