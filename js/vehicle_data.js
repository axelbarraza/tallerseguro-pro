/* ==========================================================================
   TallerSeguro Pro — 4-Category Fleet, Multi-Angle Studio Views & Presets
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});

  TS.CURRENCY_CFG = {
    ARS: { code: 'ARS', countryTag: 'REPÚBLICA ARGENTINA', plateLabel: 'Patente / Dominio *', depositLabel: 'Seña', docLabel: 'CUIT / DNI', factor: 1 },
    CLP: { code: 'CLP', countryTag: 'CHILE · PATENTE', plateLabel: 'Patente *', depositLabel: 'Abono', docLabel: 'RUT / Cédula', factor: 1 },
    USD: { code: 'USD', countryTag: 'INTERNATIONAL', plateLabel: 'Placa / Matrícula *', depositLabel: 'Seña', docLabel: 'ID / Tax', factor: 0.001 },
  };

  TS.DAMAGE_TYPES = [
    { id: 'rayon', label: 'Rayón / Pintura', short: 'R', color: '#EF4444' },
    { id: 'abolladura', label: 'Abolladura / Golpe', short: 'A', color: '#F59E0B' },
    { id: 'vidrio', label: 'Vidrio / Óptica', short: 'V', color: '#38BDF8' },
    { id: 'faltante', label: 'Faltante / Pieza floja', short: 'F', color: '#C084FC' },
  ];

  TS.VEHICLE_VIEWS = [
    { id: 'top', label: 'Arriba' },
    { id: 'front', label: 'Frente' },
    { id: 'side', label: 'Costado' },
    { id: 'rear', label: 'Atrás' },
  ];

  TS.VEHICLE_TYPES = [
    {
      id: 'auto',
      label: 'Auto',
      img: './assets/vehicles/sedan_top.jpg',
      views: {
        top: './assets/vehicles/sedan_top.jpg',
        front: './assets/vehicles/auto_front.jpg',
        side: './assets/vehicles/auto_side.jpg',
        rear: './assets/vehicles/auto_rear.jpg',
      },
      category: 'auto',
      specTag: 'AUTO · CRONOS / COROLLA / 208 / ONIX',
      presets: ['Fiat Cronos', 'Toyota Corolla', 'Peugeot 208', 'Chevrolet Onix', 'VW Polo / Vento'],
    },
    {
      id: 'camioneta',
      label: 'Camioneta',
      img: './assets/vehicles/suv_top.jpg',
      views: {
        top: './assets/vehicles/suv_top.jpg',
        front: './assets/vehicles/auto_front.jpg',
        side: './assets/vehicles/auto_side.jpg',
        rear: './assets/vehicles/auto_rear.jpg',
      },
      category: 'suv',
      specTag: 'CAMIONETA / SUV · SW4 / COMPASS / KANGOO',
      presets: ['Toyota Corolla Cross / SW4', 'Jeep Compass', 'VW Taos / T-Cross', 'Renault Kangoo / Partner'],
    },
    {
      id: 'pickup',
      label: 'Pick-Up',
      img: './assets/vehicles/pickup_top.jpg',
      views: {
        top: './assets/vehicles/pickup_top.jpg',
        front: './assets/vehicles/auto_front.jpg',
        side: './assets/vehicles/auto_side.jpg',
        rear: './assets/vehicles/auto_rear.jpg',
      },
      category: 'pickup',
      specTag: 'PICK-UP 4×4 · HILUX / AMAROK / RANGER',
      presets: ['Toyota Hilux', 'VW Amarok', 'Ford Ranger', 'Fiat Toro'],
    },
    {
      id: 'moto',
      label: 'Moto',
      img: './assets/vehicles/moto_top.jpg',
      views: {
        top: './assets/vehicles/moto_top.jpg',
        front: './assets/vehicles/auto_front.jpg',
        side: './assets/vehicles/auto_side.jpg',
        rear: './assets/vehicles/auto_rear.jpg',
      },
      category: 'moto',
      specTag: 'MOTO · CB / FZ / TORNADO / ROUSER',
      presets: ['Honda Tornado XR250', 'Honda CB 190 / 250', 'Yamaha FZ / XTZ', 'Bajaj Rouser NS200'],
    },
  ];

  var VEHICLE_ALIASES = {
    sedan: 'auto',
    hatchback: 'auto',
    suv: 'camioneta',
    furgon: 'camioneta',
    enduro: 'moto',
  };

  TS.normalizeVehicleId = function (vehType) {
    var raw = String(vehType || 'auto').toLowerCase().trim();
    return VEHICLE_ALIASES[raw] || raw;
  };

  TS.normalizeViewId = function (viewId) {
    var v = String(viewId || 'top').toLowerCase().trim();
    return v === 'front' || v === 'side' || v === 'rear' ? v : 'top';
  };

  TS.getViewLabel = function (viewId) {
    var v = TS.normalizeViewId(viewId);
    var match = TS.VEHICLE_VIEWS.find(function (item) {
      return item.id === v;
    });
    return match ? match.label : 'Arriba';
  };

  TS.DEMO_PHOTOS = [
    './assets/demo/front.jpg',
    './assets/demo/rear.jpg',
    './assets/demo/left.jpg',
    './assets/demo/right.jpg',
  ];

  TS.BELONGINGS = [
    { id: 'auxilio', label: 'Rueda de auxilio' },
    { id: 'crique', label: 'Gato / Llave cruz' },
    { id: 'matafuego', label: 'Matafuego / Botiquín' },
    { id: 'doc', label: 'Cédula / Seguro' },
    { id: 'estereo', label: 'Estéreo / Pantalla' },
    { id: 'alarma', label: 'Llave + Control alarma' },
  ];

  TS.BELONGINGS_MOTO = [
    { id: 'casco', label: 'Casco' },
    { id: 'doc_moto', label: 'Cédula / Título' },
    { id: 'llave_moto', label: 'Llave + Alarma' },
    { id: 'baul', label: 'Baúl / Alforjas' },
    { id: 'espejos', label: 'Espejos completos' },
    { id: 'herramientas', label: 'Kit herramientas' },
  ];

  TS.getBelongingsFor = function (vehType) {
    return TS.normalizeVehicleId(vehType) === 'moto' ? TS.BELONGINGS_MOTO : TS.BELONGINGS;
  };

  TS.WORK_PRESETS = [
    { label: 'Paño Chapa y Pintura', priceARS: 180000, priceCLP: 155000 },
    { label: 'Sacabollos / Granizo', priceARS: 120000, priceCLP: 105000 },
    { label: 'Tratamiento Cerámico / Detailing', priceARS: 165000, priceCLP: 145000 },
    { label: 'Service Completo + Filtros', priceARS: 85000, priceCLP: 79000 },
    { label: 'Frenos + Tren Delantero', priceARS: 110000, priceCLP: 95000 },
  ];

  TS.DELIVERY_PRESETS = ['Hoy tarde', 'Mañana', 'En 48 hs', 'A confirmar'];

  TS.slugify = function (v) {
    return (
      String(v || 'tallerseguro-demo')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'tallerseguro-demo'
    );
  };

  TS.parseQuery = function () {
    var p = new URLSearchParams(global.location ? global.location.search : '');
    var cur = (p.get('cur') || '').toUpperCase().trim();
    return {
      n: (p.get('n') || '').trim(),
      c: (p.get('c') || '').trim(),
      wa: (p.get('wa') || '').replace(/\D+/g, ''),
      cur: TS.CURRENCY_CFG[cur] ? cur : '',
      color: (p.get('color') || '').trim(),
      alias: (p.get('alias') || '').trim(),
      lic: (p.get('lic') || '').trim(),
    };
  };

  TS.normalizeWhatsApp = function (raw, curCode) {
    var d = String(raw || '').replace(/\D+/g, '').replace(/^0+/, '');
    if (!d) return '';
    if (curCode === 'CLP') {
      if (d.length === 9 && d[0] === '9') return '56' + d;
      if (d.length === 8) return '569' + d;
    } else if (!curCode || curCode === 'ARS') {
      if (d.length === 10) return '549' + d;
      if (d.length === 11 && d.indexOf('15') === 2) return '549' + d.slice(0, 2) + d.slice(4);
      if (d.length === 12 && d.indexOf('54') === 0 && d[2] !== '9') return '549' + d.slice(2);
    }
    return d;
  };

  TS.formatMoney = function (val, curCode) {
    var c = TS.CURRENCY_CFG[curCode] ? curCode : 'ARS';
    var num = Math.round(Number(val) || 0);
    if (c === 'USD') return 'USD ' + num.toLocaleString('en-US');
    if (c === 'CLP') return '$' + num.toLocaleString('es-CL') + ' CLP';
    return '$' + num.toLocaleString('es-AR');
  };

  TS.getVehicleMeta = function (vehType) {
    var norm = TS.normalizeVehicleId(vehType);
    return (
      TS.VEHICLE_TYPES.find(function (v) {
        return v.id === norm;
      }) || TS.VEHICLE_TYPES[0]
    );
  };

  TS.getVehicleViewImg = function (vehType, viewId) {
    var meta = TS.getVehicleMeta(vehType);
    var v = TS.normalizeViewId(viewId);
    return (meta.views && meta.views[v]) || meta.img;
  };

  TS.getDetailedZone = function (xPct, yPct, vehicleType) {
    var x = Number(xPct) || 50;
    var y = Number(yPct) || 50;
    var meta = TS.getVehicleMeta(vehicleType);
    var cat = meta.category;

    if (cat === 'moto') {
      if (y < 22) return 'Rueda Del. / Guardabarro';
      if (y < 36) return 'Óptica / Manillar';
      if (y < 51) return 'Tanque';
      if (y < 70) return x < 42 ? 'Motor / Lat. Izq.' : x > 58 ? 'Motor / Lat. Der.' : 'Asiento';
      return 'Colín / Rueda Tras.';
    }

    if (y < 18) return x < 34 ? 'Óptica / Esquina Del. Izq.' : x > 66 ? 'Óptica / Esquina Del. Der.' : 'Paragolpes Delantero';
    if (y < 34) return x < 30 ? 'Guardabarro Del. Izq.' : x > 70 ? 'Guardabarro Del. Der.' : 'Capot';
    if (y < 44) return x < 28 ? 'Espejo / Pilar Izq.' : x > 72 ? 'Espejo / Pilar Der.' : 'Parabrisas';
    if (y < 60) return x < 28 ? 'Puerta Del. Izq.' : x > 72 ? 'Puerta Del. Der.' : 'Techo';
    if (y < 76) return x < 28 ? 'Puerta / Lat. Tras. Izq.' : x > 72 ? 'Puerta / Lat. Tras. Der.' : cat === 'pickup' ? 'Caja de Carga' : 'Techo / Luneta';
    if (y < 88) return x < 32 ? 'Guardabarro Tras. Izq.' : x > 68 ? 'Guardabarro Tras. Der.' : cat === 'pickup' ? 'Portón Caja' : 'Baúl / Portón';
    return x < 34 ? 'Óptica Tras. Izq.' : x > 66 ? 'Óptica Tras. Der.' : 'Paragolpes Trasero';
  };

  TS.getDetailedZoneForView = function (xPct, yPct, vehicleType, viewId) {
    var x = Number(xPct) || 50;
    var y = Number(yPct) || 50;
    var v = TS.normalizeViewId(viewId);
    if (v === 'top') {
      return TS.getDetailedZone(x, y, vehicleType);
    }
    if (v === 'front') {
      if (y < 40) return x < 35 ? 'Pilar / Espejo Der.' : x > 65 ? 'Pilar / Espejo Izq.' : 'Parabrisas / Techo';
      if (y < 56) return x < 35 ? 'Guardabarro / Pasarrueda' : x > 65 ? 'Guardabarro Lateral' : 'Capot';
      if (y < 72) return x < 35 ? 'Óptica Del. Der.' : x > 65 ? 'Óptica Del. Izq.' : 'Parrilla Frontal';
      return x < 35 ? 'Llanta / Esquina Paragolpes' : x > 65 ? 'Llanta / Esquina Paragolpes' : 'Paragolpes Delantero';
    }
    if (v === 'rear') {
      if (y < 42) return x < 32 ? 'Pilar Trasero Izq.' : x > 68 ? 'Pilar Trasero Der.' : 'Luneta / Portón Sup.';
      if (y < 64) return x < 32 ? 'Óptica Tras. Izq.' : x > 68 ? 'Óptica Tras. Der.' : 'Baúl / Portón';
      return x < 35 ? 'Guardabarro / Rueda Tras.' : x > 65 ? 'Guardabarro / Rueda Tras.' : 'Paragolpes Trasero';
    }
    // side elevation
    if (y < 42) {
      if (x < 35) return 'Pilar A / Parabrisas';
      if (x < 68) return 'Techo / Ventanillas';
      return 'Pilar C / Luneta';
    }
    if (y > 68) {
      if (x < 33) return 'Llanta / Neumático Del.';
      if (x > 67) return 'Llanta / Neumático Tras.';
      return 'Zócalo Lateral';
    }
    if (x < 28) return 'Guardabarro / Trompa Del.';
    if (x < 49) return 'Puerta Delantera';
    if (x < 71) return 'Puerta Trasera / Lateral';
    return 'Cuarto Trasero / Cola';
  };
})(window);
