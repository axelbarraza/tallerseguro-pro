/* ==========================================================================
   AutoFlow — Catálogo Técnico, Diagramas SVG 2D (5 Vistas), Reglas y Presets
   ========================================================================== */
(function (global) {
  'use strict';

  var AF = (global.AF = global.AF || {});
  global.FT = AF; // Compatibilidad con referencias previas

  AF.CURRENCY_CFG = {
    ARS: { code: 'ARS', symbol: '$', countryTag: 'REPÚBLICA ARGENTINA', plateLabel: 'Patente / Dominio', depositLabel: 'Seña', docLabel: 'CUIT / DNI', taxDefault: 0 },
    CLP: { code: 'CLP', symbol: '$', countryTag: 'CHILE', plateLabel: 'Patente', depositLabel: 'Abono', docLabel: 'RUT', taxDefault: 19 },
    USD: { code: 'USD', symbol: 'US$', countryTag: 'INTERNACIONAL', plateLabel: 'Matrícula / Placa', depositLabel: 'Adelanto', docLabel: 'ID / Tax ID', taxDefault: 0 },
  };

  AF.WORKSHOP_TYPES = [
    { id: 'ambos', label: 'Chapa, Pintura y Mecánica', short: 'Integral' },
    { id: 'chapa', label: 'Chapa y Pintura / Detailing', short: 'Chapa y Pintura' },
    { id: 'mecanica', label: 'Mecánica', short: 'Mecánica' },
    { id: 'lubricentro', label: 'Lubricentro / Service Rápido', short: 'Lubricentro' },
  ];

  AF.DEFAULT_MODULES = {
    modInspection2d: true,
    modPhotos: true,
    modBudgets: true,
    modWorkOrders: true,
    modExitControl: true,
    modChapa: true,
    modMecanica: true,
    modSignatures: true,
  };

  AF.RUBRO_MODULE_PRESETS = {
    ambos: {
      workshopType: 'ambos',
      modules: { modInspection2d: true, modPhotos: true, modBudgets: true, modWorkOrders: true, modExitControl: true, modChapa: true, modMecanica: true, modSignatures: true },
      services: [
        'Desabollado y reparación de paño',
        'Pintura bicapa + laca cabina',
        'Service completo (aceite sintético + filtros)',
        'Diagnóstico computarizado (Scanner)',
      ],
    },
    chapa: {
      workshopType: 'chapa',
      modules: { modInspection2d: true, modPhotos: true, modBudgets: true, modWorkOrders: true, modExitControl: true, modChapa: true, modMecanica: false, modSignatures: true },
      services: [
        'Desabollado y reparación de paño',
        'Pintura bicapa + laca cabina por paño',
        'Reparación y pintura de paragolpes',
        'Sacabollos / Granizo',
        'Pulido integral y tratamiento acrílico',
      ],
    },
    mecanica: {
      workshopType: 'mecanica',
      modules: { modInspection2d: true, modPhotos: true, modBudgets: true, modWorkOrders: true, modExitControl: true, modChapa: false, modMecanica: true, modSignatures: true },
      services: [
        'Diagnóstico computarizado (Scanner)',
        'Cambio de pastillas y discos de freno',
        'Control de tren delantero y suspensión',
        'Cambio de kit de distribución',
        'Service completo (aceite + filtros)',
      ],
    },
    lubricentro: {
      workshopType: 'lubricentro',
      modules: { modInspection2d: false, modPhotos: true, modBudgets: true, modWorkOrders: true, modExitControl: true, modChapa: false, modMecanica: true, modSignatures: true },
      services: [
        'Cambio de aceite sintético + 3 filtros',
        'Service 10.000 km completo',
        'Control y reposición de fluidos',
        'Cambio de filtro de habitáculo y combustible',
        'Control de batería y escobillas',
      ],
    },
  };

  AF.ROLES = [
    { id: 'Administrador', label: 'Administrador', desc: 'Acceso total al taller, configuración, usuarios y respaldos' },
    { id: 'Encargado', label: 'Encargado', desc: 'Opera expedientes, presupuestos, órdenes y reportes' },
    { id: 'Empleado', label: 'Empleado', desc: 'Registra ingresos, inspecciones, fotos y avanza órdenes' },
  ];

  AF.DEFAULT_PERMISSIONS = {
    Administrador: { manageSettings: true, manageUsers: true, editBudget: true, deleteRecords: true, changeStatus: true, exportPdf: true },
    Encargado: { manageSettings: false, manageUsers: false, editBudget: true, deleteRecords: false, changeStatus: true, exportPdf: true },
    Empleado: { manageSettings: false, manageUsers: false, editBudget: false, deleteRecords: false, changeStatus: true, exportPdf: true },
  };

  AF.DAMAGE_TYPES = [
    { id: 'abolladura', label: 'Abolladura', short: 'Abolladura' },
    { id: 'rayon', label: 'Rayón', short: 'Rayón' },
    { id: 'pintura', label: 'Pintura saltada', short: 'Pintura' },
    { id: 'golpe', label: 'Golpe', short: 'Golpe' },
    { id: 'fisura', label: 'Fisura', short: 'Fisura' },
    { id: 'rotura', label: 'Rotura', short: 'Rotura' },
    { id: 'oxido', label: 'Óxido', short: 'Óxido' },
    { id: 'faltante', label: 'Pieza faltante', short: 'Faltante' },
    { id: 'desgaste', label: 'Desgaste', short: 'Desgaste' },
    { id: 'otro', label: 'Otro', short: 'Otro' },
  ];

  AF.SEVERITY_LEVELS = [
    { id: 'leve', label: 'Leve', color: '#4285DB', bg: '#EDF4FD' },
    { id: 'moderado', label: 'Moderado', color: '#E9AE36', bg: '#FEF6E6' },
    { id: 'grave', label: 'Grave', color: '#DF5757', bg: '#FCECEC' },
  ];

  AF.DAMAGE_STATES = ['Registrado', 'En reparación', 'Reparado', 'Sin intervención'];

  AF.INSPECTION_VIEWS = [
    { id: 'left', label: 'Lateral izquierdo', short: 'Lat. Izq.' },
    { id: 'top', label: 'Vista superior', short: 'Superior' },
    { id: 'right', label: 'Lateral derecho', short: 'Lat. Der.' },
    { id: 'front', label: 'Frente', short: 'Frente' },
    { id: 'rear', label: 'Parte trasera', short: 'Trasera' },
  ];

  AF.PHOTO_CATEGORIES = [
    { id: 'exterior', label: 'Exterior' },
    { id: 'interior', label: 'Interior' },
    { id: 'motor', label: 'Motor' },
    { id: 'danos', label: 'Daños' },
    { id: 'documentacion', label: 'Documentación' },
    { id: 'reparacion', label: 'Reparación' },
    { id: 'final', label: 'Estado final' },
  ];

  AF.WORK_ORDER_STATUSES = [
    { id: 'Recibido', color: '#4285DB', bg: '#EDF4FD' },
    { id: 'En diagnóstico', color: '#6366F1', bg: '#EEF2FF' },
    { id: 'Presupuestado', color: '#0EA5E9', bg: '#E0F2FE' },
    { id: 'Esperando aprobación', color: '#D97706', bg: '#FEF6E6' },
    { id: 'En reparación', color: '#E9AE36', bg: '#FFF7E0' },
    { id: 'En control de calidad', color: '#7C3AED', bg: '#F3E8FF' },
    { id: 'Terminado', color: '#15803D', bg: '#DCFCE7' },
    { id: 'Entregado', color: '#475569', bg: '#F1F5F9' },
  ];

  AF.BUDGET_STATUSES = ['Borrador', 'Enviado', 'Pendiente de aprobación', 'Aprobado', 'Rechazado'];

  AF.BUDGET_CATEGORIES = [
    'Reparación de piezas',
    'Pintura',
    'Mano de obra',
    'Repuestos',
    'Materiales',
    'Servicios externos',
    'Otros conceptos',
  ];

  AF.VEHICLE_TYPES = [
    {
      id: 'auto',
      label: 'Auto / Sedán',
      sub: 'Sedán / Hatchback',
      views: {
        front: './assets/vehicles/auto_front.jpg',
        side: './assets/vehicles/auto_side.jpg',
        rear: './assets/vehicles/auto_rear.jpg',
        top: './assets/vehicles/sedan_top.jpg',
      },
      presets: [
        { brand: 'Volkswagen', model: 'Golf', version: 'Highline 1.4 TSI' },
        { brand: 'Toyota', model: 'Corolla', version: 'SEG 2.0' },
        { brand: 'Fiat', model: 'Cronos', version: 'Precision 1.3' },
        { brand: 'Peugeot', model: '208', version: 'Feline' },
        { brand: 'Ford', model: 'Focus', version: 'Titanium' },
      ],
    },
    {
      id: 'camioneta',
      label: 'Camioneta / SUV',
      sub: 'SUV / Utilitario',
      views: {
        front: './assets/vehicles/camioneta_front.jpg',
        side: './assets/vehicles/camioneta_side.jpg',
        rear: './assets/vehicles/camioneta_rear.jpg',
        top: './assets/vehicles/suv_top.jpg',
      },
      presets: [
        { brand: 'Toyota', model: 'Corolla Cross', version: 'SEG HV' },
        { brand: 'Volkswagen', model: 'Taos', version: 'Highline' },
        { brand: 'Jeep', model: 'Compass', version: 'Limited' },
        { brand: 'Renault', model: 'Kangoo', version: 'Express' },
      ],
    },
    {
      id: 'pickup',
      label: 'Pick-Up',
      sub: 'Doble Cabina / 4x4',
      views: {
        front: './assets/vehicles/pickup_front.jpg',
        side: './assets/vehicles/pickup_side.jpg',
        rear: './assets/vehicles/pickup_rear.jpg',
        top: './assets/vehicles/pickup_top.jpg',
      },
      presets: [
        { brand: 'Toyota', model: 'Hilux', version: 'SRX 4x4' },
        { brand: 'Volkswagen', model: 'Amarok', version: 'V6 Extreme' },
        { brand: 'Ford', model: 'Ranger', version: 'Limited' },
        { brand: 'Fiat', model: 'Toro', version: 'Volcano' },
      ],
    },
    {
      id: 'moto',
      label: 'Moto',
      sub: 'Calle / Enduro / Scooter',
      views: {
        front: './assets/vehicles/moto_front.jpg',
        side: './assets/vehicles/moto_side.jpg',
        rear: './assets/vehicles/moto_rear.jpg',
        top: './assets/vehicles/moto_top.jpg',
      },
      presets: [
        { brand: 'Honda', model: 'XR 250 Tornado', version: '250cc' },
        { brand: 'Yamaha', model: 'FZ-S', version: 'FI 3.0' },
        { brand: 'Bajaj', model: 'Rouser NS 200', version: 'FI' },
        { brand: 'Honda', model: 'Wave 110', version: 'Base' },
      ],
    },
  ];

  AF.FUEL_LEVELS = [
    { val: 10, label: 'Reserva' },
    { val: 25, label: '1/4' },
    { val: 50, label: '1/2' },
    { val: 75, label: '3/4' },
    { val: 100, label: 'Lleno' },
  ];

  AF.GENERAL_CONDITIONS = ['Excelente', 'Bueno', 'Regular', 'Con daños previos', 'Ingresado en grúa'];

  AF.ACCESSORIES_CAR = [
    'Rueda de auxilio',
    'Crique y llave cruz',
    'Matafuego',
    'Balizas',
    'Estéreo / Pantalla',
    'Alfombras',
    'Cobertor / Lona',
    'Cargador / Cables',
  ];

  AF.ACCESSORIES_MOTO = [
    'Casco',
    'Espejos completos',
    'Baúl / Portaequipaje',
    'Linga / Traba disco',
    'Kit herramientas',
    'Cubre puños',
  ];

  AF.DOCS_ITEMS = ['Cédula verde / azul', 'Póliza de seguro', 'VTV / RTO vigente', 'Manual de servicio'];

  AF.CHAPA_PANELS = [
    'Paragolpes delantero',
    'Capó',
    'Guardabarros del. izq.',
    'Guardabarros del. der.',
    'Puerta delantera izq.',
    'Puerta delantera der.',
    'Puerta trasera izq.',
    'Puerta trasera der.',
    'Techo',
    'Guardabarros tras. izq.',
    'Guardabarros tras. der.',
    'Portón / Baúl',
    'Paragolpes trasero',
  ];

  AF.MECANICA_SYSTEMS = [
    { id: 'motor', label: 'Motor y distribución' },
    { id: 'aceite', label: 'Aceite, filtros y fluidos' },
    { id: 'frenos', label: 'Sistema de frenos' },
    { id: 'suspension', label: 'Suspensión y tren delantero' },
    { id: 'transmision', label: 'Embrague y transmisión' },
    { id: 'electricidad', label: 'Electricidad, batería y scanner' },
  ];

  AF.WORK_PRESETS = {
    chapa: [
      { category: 'Reparación de piezas', desc: 'Desabollado y reparación de paño', priceARS: 120000, priceCLP: 95000 },
      { category: 'Pintura', desc: 'Pintura bicapa + laca cabina por paño', priceARS: 165000, priceCLP: 135000 },
      { category: 'Materiales', desc: 'Insumos de preparación, masilla y lija', priceARS: 45000, priceCLP: 38000 },
      { category: 'Mano de obra', desc: 'Pulido integral y tratamiento acrílico', priceARS: 140000, priceCLP: 115000 },
    ],
    mecanica: [
      { category: 'Mano de obra', desc: 'Diagnóstico computarizado (Scanner)', priceARS: 35000, priceCLP: 28000 },
      { category: 'Repuestos', desc: 'Cambio de aceite sintético + 3 filtros', priceARS: 115000, priceCLP: 92000 },
      { category: 'Repuestos', desc: 'Juego pastillas de freno + rectificado', priceARS: 98000, priceCLP: 78000 },
      { category: 'Mano de obra', desc: 'Control de tren delantero y alineación', priceARS: 55000, priceCLP: 45000 },
    ],
  };

  AF.DEMO_PHOTOS = [
    { url: './assets/demo/front.jpg', category: 'exterior', caption: 'Frente al ingreso' },
    { url: './assets/demo/left.jpg', category: 'danos', caption: 'Lateral izquierdo / puerta' },
    { url: './assets/demo/rear.jpg', category: 'exterior', caption: 'Parte trasera al ingreso' },
    { url: './assets/demo/right.jpg', category: 'danos', caption: 'Lateral derecho / guardabarros' },
  ];

  var VEHICLE_ALIASES = { sedan: 'auto', hatchback: 'auto', suv: 'camioneta', furgon: 'camioneta', enduro: 'moto' };

  AF.normalizeVehicleId = function (v) {
    var raw = String(v || 'auto').toLowerCase().trim();
    return VEHICLE_ALIASES[raw] || (['auto', 'camioneta', 'pickup', 'moto'].indexOf(raw) !== -1 ? raw : 'auto');
  };

  AF.normalizeViewId = function (v) {
    var s = String(v || 'left').toLowerCase().trim();
    if (s === 'side') return 'left';
    return ['left', 'top', 'right', 'front', 'rear'].indexOf(s) !== -1 ? s : 'left';
  };

  AF.getViewMeta = function (viewId) {
    var id = AF.normalizeViewId(viewId);
    return AF.INSPECTION_VIEWS.find(function (x) { return x.id === id; }) || AF.INSPECTION_VIEWS[0];
  };

  AF.getVehicleMeta = function (vehType) {
    var id = AF.normalizeVehicleId(vehType);
    return AF.VEHICLE_TYPES.find(function (x) { return x.id === id; }) || AF.VEHICLE_TYPES[0];
  };

  AF.getSeverityMeta = function (sev) {
    var s = String(sev || 'leve').toLowerCase();
    return AF.SEVERITY_LEVELS.find(function (x) { return x.id === s; }) || AF.SEVERITY_LEVELS[0];
  };

  AF.getDamageTypeMeta = function (dt) {
    var s = String(dt || 'abolladura').toLowerCase();
    return AF.DAMAGE_TYPES.find(function (x) { return x.id === s; }) || AF.DAMAGE_TYPES[0];
  };

  AF.getWorkOrderStatusMeta = function (st) {
    return AF.WORK_ORDER_STATUSES.find(function (x) { return x.id === st; }) || AF.WORK_ORDER_STATUSES[0];
  };

  AF.getAccessoriesFor = function (vehType) {
    return AF.normalizeVehicleId(vehType) === 'moto' ? AF.ACCESSORIES_MOTO : AF.ACCESSORIES_CAR;
  };

  AF.getZoneForView = function (vehType, viewId, xPct, yPct) {
    var vType = AF.normalizeVehicleId(vehType);
    var vw = AF.normalizeViewId(viewId);
    var x = Number(xPct) || 50;
    var y = Number(yPct) || 50;

    if (vType === 'moto') {
      if (vw === 'front') return y < 40 ? 'Óptica / Tablero / Cúpula' : y < 68 ? 'Horquilla / Guardabarro del.' : 'Rueda delantera';
      if (vw === 'rear') return y < 48 ? 'Colín / Stop trasero' : 'Escape / Rueda trasera';
      if (vw === 'top') return y < 32 ? 'Manillar / Tablero' : y < 60 ? 'Tanque de combustible' : 'Asiento / Colín';
      return x < 35 ? 'Trompa / Horquilla' : x < 68 ? 'Tanque / Motor' : 'Asiento / Colín / Escape';
    }

    if (vw === 'front') {
      if (y > 68) return x < 30 ? 'Paragolpes / Neblinero der.' : x > 70 ? 'Paragolpes / Neblinero izq.' : 'Paragolpes delantero / Parrilla';
      if (y < 42) return 'Parabrisas / Techo';
      return x < 30 ? 'Óptica del. derecha' : x > 70 ? 'Óptica del. izquierda' : 'Capó';
    }
    if (vw === 'rear') {
      if (y > 68) return x < 30 ? 'Paragolpes tras. izq.' : x > 70 ? 'Paragolpes tras. der.' : 'Paragolpes trasero';
      if (y < 42) return 'Luneta trasera / Techo';
      return x < 28 ? 'Faro tras. izquierdo' : x > 72 ? 'Faro tras. derecho' : 'Portón / Tapa de baúl';
    }
    if (vw === 'top') {
      if (y < 24) return x < 34 ? 'Guardabarros del. izq.' : x > 66 ? 'Guardabarros del. der.' : 'Capó';
      if (y < 42) return 'Parabrisas delantero';
      if (y < 68) return x < 28 ? 'Puertas / Lateral izq.' : x > 72 ? 'Puertas / Lateral der.' : 'Techo';
      if (y < 82) return vType === 'pickup' ? 'Caja de carga' : 'Luneta / Baúl';
      return 'Paragolpes trasero';
    }
    if (vw === 'left') {
      // Lateral izquierdo: frente hacia la izquierda (x=0 -> frente, x=100 -> atrás)
      if (y > 72) return x < 36 ? 'Rueda / Zócalo del. izq.' : x > 64 ? 'Rueda / Zócalo tras. izq.' : 'Zócalo izquierdo';
      if (x < 28) return 'Guardabarros delantero izq.';
      if (x < 50) return y < 44 ? 'Vidrio / Pilar del. izq.' : 'Puerta delantera izquierda';
      if (x < 72) return y < 44 ? 'Vidrio / Pilar tras. izq.' : (vType === 'pickup' ? 'Puerta tras. izq. / Cabina' : 'Puerta trasera izquierda');
      return vType === 'pickup' ? 'Lateral caja izquierda' : 'Guardabarros trasero izq.';
    }
    // Lateral derecho: frente hacia la derecha (x=100 -> frente, x=0 -> atrás)
    if (y > 72) return x > 64 ? 'Rueda / Zócalo del. der.' : x < 36 ? 'Rueda / Zócalo tras. der.' : 'Zócalo derecho';
    if (x > 72) return 'Guardabarros delantero der.';
    if (x > 50) return y < 44 ? 'Vidrio / Pilar del. der.' : 'Puerta delantera derecha';
    if (x > 28) return y < 44 ? 'Vidrio / Pilar tras. der.' : (vType === 'pickup' ? 'Puerta tras. der. / Cabina' : 'Puerta trasera derecha');
    return vType === 'pickup' ? 'Lateral caja derecha' : 'Guardabarros trasero der.';
  };

  // =========================================================================
  // GENERADOR DE ILUSTRACIONES TÉCNICAS SVG 2D PROPIAS (5 VISTAS)
  // =========================================================================
  AF.getBlueprintSvg = function (vehType, viewId) {
    var vType = AF.normalizeVehicleId(vehType);
    var vw = AF.normalizeViewId(viewId);
    var stroke = '#1E293B';
    var subStroke = '#64748B';
    var bodyFill = '#F8FAFC';
    var glassFill = '#DCE5EE';
    var wheelFill = '#E2E8F0';

    if (vType === 'moto') {
      if (vw === 'top') {
        return '<svg viewBox="0 0 220 340" class="bp-svg" xmlns="http://www.w3.org/2000/svg">' +
          '<rect x="96" y="24" width="28" height="44" rx="12" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
          '<path d="M52 84 Q110 74 168 84" fill="none" stroke="' + stroke + '" stroke-width="3.2" stroke-linecap="round"/>' +
          '<rect x="92" y="70" width="36" height="22" rx="8" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="2"/>' +
          '<path d="M84 96 C84 88 136 88 136 96 L140 158 C140 170 80 170 80 158 Z" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
          '<path d="M86 164 L134 164 L126 248 L94 248 Z" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="2"/>' +
          '<rect x="93" y="250" width="34" height="58" rx="14" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
          '</svg>';
      }
      if (vw === 'front' || vw === 'rear') {
        return '<svg viewBox="0 0 320 190" class="bp-svg" xmlns="http://www.w3.org/2000/svg">' +
          '<line x1="90" y1="54" x2="230" y2="54" stroke="' + stroke + '" stroke-width="3" stroke-linecap="round"/>' +
          '<circle cx="102" cy="40" r="9" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="2"/>' +
          '<circle cx="218" cy="40" r="9" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="2"/>' +
          '<rect x="136" y="42" width="48" height="36" rx="12" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
          '<circle cx="160" cy="60" r="11" fill="' + (vw === 'front' ? '#EEF8E0' : '#FCECEC') + '" stroke="' + stroke + '" stroke-width="2"/>' +
          '<path d="M126 84 L194 84 L188 122 L132 122 Z" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="2"/>' +
          '<rect x="148" y="88" width="24" height="84" rx="10" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.5"/>' +
          '</svg>';
      }
      var flipM = vw === 'right' ? ' transform="translate(320,0) scale(-1,1)"' : '';
      return '<svg viewBox="0 0 320 190" class="bp-svg" xmlns="http://www.w3.org/2000/svg">' +
        '<g' + flipM + '>' +
        '<circle cx="74" cy="134" r="32" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.6"/><circle cx="74" cy="134" r="16" fill="#fff" stroke="' + subStroke + '" stroke-width="1.8"/>' +
        '<circle cx="244" cy="134" r="32" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.6"/><circle cx="244" cy="134" r="16" fill="#fff" stroke="' + subStroke + '" stroke-width="1.8"/>' +
        '<line x1="74" y1="134" x2="108" y2="52" stroke="' + stroke + '" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M96 46 L116 42 M88 64 Q112 62 114 78" fill="none" stroke="' + stroke + '" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M114 76 Q148 56 178 78 L166 102 L120 100 Z" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
        '<path d="M174 80 L236 74 L256 86 L204 102 Z" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="2"/>' +
        '<rect x="132" y="102" width="54" height="34" rx="8" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="2"/>' +
        '<path d="M178 134 L254 114 L256 126 L184 142 Z" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="1.8"/>' +
        '</g></svg>';
    }

    if (vw === 'top') {
      var roofEndY = vType === 'pickup' ? 216 : (vType === 'camioneta' ? 270 : 248);
      var bedLine = vType === 'pickup'
        ? '<rect x="50" y="218" width="120" height="84" rx="8" fill="#EEF2F6" stroke="' + subStroke + '" stroke-width="1.6"/>' +
          '<line x1="70" y1="224" x2="70" y2="296" stroke="' + subStroke + '" stroke-width="1.2"/>' +
          '<line x1="110" y1="224" x2="110" y2="296" stroke="' + subStroke + '" stroke-width="1.2"/>' +
          '<line x1="150" y1="224" x2="150" y2="296" stroke="' + subStroke + '" stroke-width="1.2"/>'
        : '<path d="M54 234 L166 234 L158 278 L62 278 Z" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="1.8"/>';
      return '<svg viewBox="0 0 220 340" class="bp-svg" xmlns="http://www.w3.org/2000/svg">' +
        '<path d="M36 96 L18 104 L18 118 L36 114 Z M184 96 L202 104 L202 118 L184 114 Z" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="1.8"/>' +
        '<path d="M38 44 Q110 18 182 44 L186 294 Q186 318 110 318 Q34 318 34 294 Z" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="2.4"/>' +
        '<path d="M50 56 Q110 40 170 56 L166 96 L54 96 Z" fill="none" stroke="' + subStroke + '" stroke-width="1.5"/>' +
        '<path d="M50 100 L170 100 L158 142 L62 142 Z" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="1.8"/>' +
        '<rect x="58" y="142" width="104" height="' + (roofEndY - 142) + '" rx="6" fill="#FFFFFF" stroke="' + stroke + '" stroke-width="1.8"/>' +
        bedLine +
        '<line x1="36" y1="168" x2="56" y2="168" stroke="' + subStroke + '" stroke-width="1.4"/><line x1="164" y1="168" x2="184" y2="168" stroke="' + subStroke + '" stroke-width="1.4"/>' +
        '<line x1="36" y1="226" x2="56" y2="226" stroke="' + subStroke + '" stroke-width="1.4"/><line x1="164" y1="226" x2="184" y2="226" stroke="' + subStroke + '" stroke-width="1.4"/>' +
        '<rect x="54" y="29" width="26" height="8" rx="3" fill="#EEF8E0" stroke="' + stroke + '" stroke-width="1.5"/>' +
        '<rect x="140" y="29" width="26" height="8" rx="3" fill="#EEF8E0" stroke="' + stroke + '" stroke-width="1.5"/>' +
        '<rect x="52" y="305" width="28" height="8" rx="3" fill="#FCECEC" stroke="' + stroke + '" stroke-width="1.5"/>' +
        '<rect x="140" y="305" width="28" height="8" rx="3" fill="#FCECEC" stroke="' + stroke + '" stroke-width="1.5"/>' +
        '</svg>';
    }

    if (vw === 'front') {
      var roofY = vType === 'auto' ? 38 : 26;
      var bodyY = vType === 'auto' ? 84 : 78;
      return '<svg viewBox="0 0 320 190" class="bp-svg" xmlns="http://www.w3.org/2000/svg">' +
        '<rect x="48" y="128" width="28" height="38" rx="5" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
        '<rect x="244" y="128" width="28" height="38" rx="5" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
        '<path d="M56 72 L30 74 L30 88 L52 88 Z M264 72 L290 74 L290 88 L268 88 Z" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="1.8"/>' +
        '<path d="M72 ' + roofY + ' Q160 ' + (roofY - 12) + ' 248 ' + roofY + ' L268 ' + bodyY + ' L52 ' + bodyY + ' Z" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
        '<path d="M44 ' + bodyY + ' Q160 ' + (bodyY - 8) + ' 276 ' + bodyY + ' L282 138 Q160 148 38 138 Z" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="2.4"/>' +
        '<path d="M52 94 L94 98 L90 112 L48 110 Z" fill="#EEF8E0" stroke="' + stroke + '" stroke-width="1.8"/>' +
        '<path d="M268 94 L226 98 L230 112 L272 110 Z" fill="#EEF8E0" stroke="' + stroke + '" stroke-width="1.8"/>' +
        '<rect x="108" y="96" width="104" height="24" rx="8" fill="#E2E8F0" stroke="' + stroke + '" stroke-width="1.8"/>' +
        '<rect x="134" y="125" width="52" height="12" rx="3" fill="#fff" stroke="' + subStroke + '" stroke-width="1.4"/>' +
        '</svg>';
    }

    if (vw === 'rear') {
      var rRoofY = vType === 'auto' ? 38 : 26;
      var rBodyY = vType === 'auto' ? 82 : 76;
      return '<svg viewBox="0 0 320 190" class="bp-svg" xmlns="http://www.w3.org/2000/svg">' +
        '<rect x="48" y="128" width="28" height="38" rx="5" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
        '<rect x="244" y="128" width="28" height="38" rx="5" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
        '<path d="M72 ' + rRoofY + ' Q160 ' + (rRoofY - 10) + ' 248 ' + rRoofY + ' L266 ' + rBodyY + ' L54 ' + rBodyY + ' Z" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="2.2"/>' +
        '<path d="M44 ' + rBodyY + ' L276 ' + rBodyY + ' L282 138 Q160 148 38 138 Z" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="2.4"/>' +
        '<rect x="48" y="88" width="44" height="16" rx="4" fill="#FCECEC" stroke="' + stroke + '" stroke-width="1.8"/>' +
        '<rect x="228" y="88" width="44" height="16" rx="4" fill="#FCECEC" stroke="' + stroke + '" stroke-width="1.8"/>' +
        '<rect x="128" y="100" width="64" height="16" rx="3" fill="#fff" stroke="' + subStroke + '" stroke-width="1.4"/>' +
        '<line x1="42" y1="124" x2="278" y2="124" stroke="' + subStroke + '" stroke-width="1.5"/>' +
        '</svg>';
    }

    // Lateral Izquierdo (frente a la izquierda) / Lateral Derecho (espejado)
    var flipSide = vw === 'right' ? ' transform="translate(320,0) scale(-1,1)"' : '';
    var upperPath = '';
    var doorsLines = '';
    if (vType === 'pickup') {
      upperPath = '<path d="M98 84 L126 44 L212 44 L216 84 Z" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="2.2"/>';
      doorsLines = '<line x1="166" y1="45" x2="166" y2="128" stroke="' + stroke + '" stroke-width="1.7"/><line x1="106" y1="84" x2="106" y2="128" stroke="' + subStroke + '" stroke-width="1.5"/><line x1="216" y1="45" x2="216" y2="128" stroke="' + stroke + '" stroke-width="1.8"/>';
    } else if (vType === 'camioneta') {
      upperPath = '<path d="M92 84 L126 42 L256 42 L286 84 Z" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="2.2"/>';
      doorsLines = '<line x1="168" y1="43" x2="168" y2="128" stroke="' + stroke + '" stroke-width="1.7"/><line x1="226" y1="43" x2="226" y2="128" stroke="' + stroke + '" stroke-width="1.7"/><line x1="102" y1="84" x2="102" y2="128" stroke="' + subStroke + '" stroke-width="1.5"/>';
    } else {
      upperPath = '<path d="M96 84 L138 46 L232 46 L270 84 Z" fill="' + glassFill + '" stroke="' + stroke + '" stroke-width="2.2"/>';
      doorsLines = '<line x1="176" y1="47" x2="176" y2="128" stroke="' + stroke + '" stroke-width="1.7"/><line x1="232" y1="47" x2="232" y2="128" stroke="' + stroke + '" stroke-width="1.7"/><line x1="102" y1="84" x2="102" y2="128" stroke="' + subStroke + '" stroke-width="1.5"/>';
    }
    var bodyPath = vType === 'pickup'
      ? '<path d="M22 106 Q24 84 68 82 L216 82 L216 84 L296 84 Q304 98 302 128 L272 130 A24 24 0 0 0 222 130 L102 130 A24 24 0 0 0 52 130 L22 128 Z" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="2.3"/>'
      : '<path d="M22 106 Q26 84 96 82 L286 84 Q302 98 300 128 L272 130 A24 24 0 0 0 222 130 L102 130 A24 24 0 0 0 52 130 L22 128 Z" fill="' + bodyFill + '" stroke="' + stroke + '" stroke-width="2.3"/>';

    return '<svg viewBox="0 0 320 190" class="bp-svg" xmlns="http://www.w3.org/2000/svg">' +
      '<g' + flipSide + '>' +
      upperPath +
      bodyPath +
      doorsLines +
      '<circle cx="77" cy="130" r="21" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.5"/><circle cx="77" cy="130" r="10" fill="#fff" stroke="' + subStroke + '" stroke-width="1.6"/>' +
      '<circle cx="247" cy="130" r="21" fill="' + wheelFill + '" stroke="' + stroke + '" stroke-width="2.5"/><circle cx="247" cy="130" r="10" fill="#fff" stroke="' + subStroke + '" stroke-width="1.6"/>' +
      '<rect x="148" y="92" width="12" height="4" rx="2" fill="' + subStroke + '"/>' +
      '<rect x="206" y="92" width="12" height="4" rx="2" fill="' + subStroke + '"/>' +
      '</g></svg>';
  };

  AF.slugify = function (v) {
    return (
      String(v || 'autoflow-demo')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'autoflow-demo'
    );
  };

  function decodeB64Json(b64str) {
    if (!b64str) return null;
    try {
      var std = b64str.replace(/-/g, '+').replace(/_/g, '/');
      while (std.length % 4) std += '=';
      var bin = global.atob(std);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var txt = typeof global.TextDecoder !== 'undefined' ? new global.TextDecoder('utf-8').decode(bytes) : bin;
      var parsed = JSON.parse(txt);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  AF.parseQuery = function () {
    var p = new URLSearchParams(global.location ? global.location.search : '');
    var cur = (p.get('cur') || '').toUpperCase().trim();
    return {
      n: (p.get('n') || '').trim(),
      ciudad: (p.get('ciudad') || p.get('c') || '').trim(),
      wa: (p.get('wa') || p.get('tel') || '').replace(/\D+/g, ''),
      cur: AF.CURRENCY_CFG[cur] ? cur : '',
      alias: (p.get('alias') || '').trim(),
      lic: (p.get('lic') || '').trim(),
      cfg: decodeB64Json((p.get('cfg') || '').trim()),
    };
  };

  AF.normalizeWhatsApp = function (raw, curCode) {
    var d = String(raw || '').replace(/\D+/g, '').replace(/^0+/, '');
    if (!d) return '';
    if (curCode === 'CLP') {
      if (d.length === 9 && d[0] === '9') return '56' + d;
      if (d.length === 8) return '569' + d;
    } else if (!curCode || curCode === 'ARS') {
      if (d.length === 10) return '549' + d;
      if (d.length === 11 && d[0] === '9') return '54' + d;
      if (d.length === 12 && d.slice(0, 2) === '54' && d[2] !== '9') return '549' + d.slice(2);
    }
    return d;
  };

  AF.formatMoney = function (val, curCode) {
    var n = Math.round(Number(val) || 0);
    if (curCode === 'USD') return 'US$ ' + n.toLocaleString('en-US');
    if (curCode === 'CLP') return '$' + n.toLocaleString('es-CL') + ' CLP';
    return '$' + n.toLocaleString('es-AR');
  };

  AF.calcBudgetTotals = function (budget) {
    var items = (budget && Array.isArray(budget.items)) ? budget.items : [];
    var subtotal = 0;
    items.forEach(function (it) {
      subtotal += Math.max(0, (Number(it.qty) || 0) * (Number(it.unitPrice) || 0));
    });
    var discountPct = Math.max(0, Math.min(100, Number(budget && budget.discountPct) || 0));
    var discountAmt = Math.round(subtotal * (discountPct / 100));
    var taxable = Math.max(0, subtotal - discountAmt);
    var taxPct = Math.max(0, Math.min(50, Number(budget && budget.taxPct) || 0));
    var taxAmt = Math.round(taxable * (taxPct / 100));
    var total = taxable + taxAmt;
    var deposit = Math.max(0, Number(budget && budget.deposit) || 0);
    var balance = Math.max(0, total - deposit);
    return { subtotal: subtotal, discountPct: discountPct, discountAmt: discountAmt, taxPct: taxPct, taxAmt: taxAmt, total: total, deposit: deposit, balance: balance };
  };
})(window);
