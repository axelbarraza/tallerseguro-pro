/* ==========================================================================
   TallerSeguro Pro — 7-Model Fleet, Anatomical Zones, Taxonomy & Localization
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});

  TS.CURRENCY_CFG = {
    ARS: { code: 'ARS', countryTag: 'REPÚBLICA ARGENTINA', plateLabel: 'Patente / Dominio *', depositLabel: 'Seña', docLabel: 'CUIT / DNI', factor: 1 },
    CLP: { code: 'CLP', countryTag: 'CHILE · PATENTE', plateLabel: 'Patente *', depositLabel: 'Abono', docLabel: 'RUT / Cédula', factor: 1 },
    USD: { code: 'USD', countryTag: 'INTERNATIONAL', plateLabel: 'Placa / Matrícula *', depositLabel: 'Seña', docLabel: 'ID / Tax', factor: 0.001 },
  };
  TS.CURRENCY_CFG.CLP.plateLabel = 'Patente *';
  TS.CURRENCY_CFG.CLP.depositLabel = 'Abono';

  TS.DAMAGE_TYPES = [
    { id: 'rayon', label: 'Rayón / Pintura', short: 'R', color: '#EF4444' },
    { id: 'abolladura', label: 'Abolladura / Golpe', short: 'A', color: '#F59E0B' },
    { id: 'vidrio', label: 'Vidrio / Óptica', short: 'V', color: '#3B82F6' },
    { id: 'faltante', label: 'Faltante / Pieza floja', short: 'F', color: '#A855F7' },
  ];

  TS.VEHICLE_TYPES = [
    {
      id: 'hatchback',
      label: 'Hatchback',
      img: './assets/vehicles/hatchback_top.jpg',
      category: 'auto',
      specTag: 'HATCHBACK · 208 / GOLF / ONIX',
      presets: ['Peugeot 208', 'VW Golf / Polo', 'Chevrolet Onix', 'Toyota Yaris'],
    },
    {
      id: 'sedan',
      label: 'Sedán',
      img: './assets/vehicles/sedan_top.jpg',
      category: 'auto',
      specTag: 'SEDÁN · COROLLA / CRONOS / VENTO',
      presets: ['Toyota Corolla', 'Fiat Cronos', 'VW Vento / Virtus', 'Honda Civic'],
    },
    {
      id: 'suv',
      label: 'SUV',
      img: './assets/vehicles/suv_top.jpg',
      category: 'auto',
      specTag: 'SUV · TRACKER / COMPASS / TAOS',
      presets: ['Chevrolet Tracker', 'Jeep Compass', 'VW Taos / T-Cross', 'Toyota Corolla Cross'],
    },
    {
      id: 'pickup',
      label: 'Pick-Up',
      img: './assets/vehicles/pickup_top.jpg',
      category: 'pickup',
      specTag: 'PICK-UP 4×4 · HILUX / AMAROK / RANGER',
      presets: ['Toyota Hilux', 'VW Amarok', 'Ford Ranger', 'Fiat Toro'],
    },
    {
      id: 'furgon',
      label: 'Furgón',
      img: './assets/vehicles/furgon_top.jpg',
      category: 'van',
      specTag: 'UTILITARIO · KANGOO / PARTNER / FIORINO',
      presets: ['Renault Kangoo', 'Peugeot Partner', 'Fiat Fiorino', 'Mercedes Sprinter'],
    },
    {
      id: 'moto',
      label: 'Moto Street',
      img: './assets/vehicles/moto_top.jpg',
      category: 'moto',
      specTag: 'MOTO STREET · CB / FZ / ROUSER',
      presets: ['Honda CB 190 / 250', 'Yamaha FZ / MT', 'Bajaj Rouser NS200', 'Benelli TNT'],
    },
    {
      id: 'enduro',
      label: 'Moto Enduro',
      img: './assets/vehicles/enduro_top.jpg',
      category: 'moto',
      specTag: 'MOTO ENDURO · TORNADO / XTZ / TRAIL',
      presets: ['Honda Tornado XR250', 'Yamaha XTZ 250', 'Honda XR 150', 'Trail / Adventure'],
    },
  ];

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
    { id: 'doc', label: 'Cédula / Padrón' },
    { id: 'estereo', label: 'Estéreo / Pantalla' },
    { id: 'alarma', label: 'Llave + Control alarma' },
  ];

  TS.WORK_PRESETS = [
    { label: 'Service Completo + Filtros', priceARS: 85000, priceCLP: 79000 },
    { label: 'Frenos + Rectificación Discos', priceARS: 110000, priceCLP: 95000 },
    { label: 'Tratamiento Cerámico / Detailing', priceARS: 165000, priceCLP: 145000 },
    { label: 'Paño Chapa y Pintura', priceARS: 180000, priceCLP: 155000 },
    { label: 'Alineación + Balanceo', priceARS: 72000, priceCLP: 65000 },
  ];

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

  TS.formatMoney = function (val, curCode) {
    var c = TS.CURRENCY_CFG[curCode] ? curCode : 'ARS';
    var num = Math.round(Number(val) || 0);
    if (c === 'USD') return 'USD ' + num.toLocaleString('en-US');
    if (c === 'CLP') return '$' + num.toLocaleString('es-CL') + ' CLP';
    return '$' + num.toLocaleString('es-AR');
  };

  TS.getVehicleMeta = function (vehType) {
    return (
      TS.VEHICLE_TYPES.find(function (v) {
        return v.id === vehType;
      }) || TS.VEHICLE_TYPES[1]
    );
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

    if (y < 20) return 'Paragolpes Del.';
    if (y < 36) {
      if (x < 34) return 'Guardabarro Del. Izq.';
      if (x > 66) return 'Guardabarro Del. Der.';
      return 'Capot';
    }
    if (y < 46) return x < 34 ? 'Guardabarro Del. Izq.' : x > 66 ? 'Guardabarro Del. Der.' : 'Parabrisas';
    if (y < 60) {
      if (x < 34) return 'Puerta Del. Izq.';
      if (x > 66) return 'Puerta Del. Der.';
      return 'Techo';
    }
    if (y < 74) {
      if (x < 34) return 'Puerta Tras. Izq.';
      if (x > 66) return 'Puerta Tras. Der.';
      return cat === 'pickup' ? 'Caja de Carga' : 'Techo';
    }
    if (y < 86) {
      if (x < 34) return 'Guardabarro Tras. Izq.';
      if (x > 66) return 'Guardabarro Tras. Der.';
      return cat === 'pickup' ? 'Caja de Carga' : 'Baúl / Portón';
    }
    return 'Paragolpes Tras.';
  };
})(window);
