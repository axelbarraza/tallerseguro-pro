/* ==========================================================================
   FichaTaller — Datos de Vehículos, 4 Vistas Coherentes por Categoría y Moneda
   ========================================================================== */
(function (global) {
  'use strict';

  var FT = (global.FT = global.FT || {});

  FT.CURRENCY_CFG = {
    ARS: { code: 'ARS', countryTag: 'REPÚBLICA ARGENTINA', plateLabel: 'Patente / Dominio', depositLabel: 'Seña', docLabel: 'CUIT / DNI' },
    CLP: { code: 'CLP', countryTag: 'CHILE · PATENTE', plateLabel: 'Patente', depositLabel: 'Abono', docLabel: 'RUT' },
    USD: { code: 'USD', countryTag: 'EXTERIOR', plateLabel: 'Matrícula', depositLabel: 'Adelanto', docLabel: 'ID' },
  };

  FT.DAMAGE_TYPES = [
    { id: 'rayon', label: 'Rayón / Pintura', short: 'Rayón', color: '#DC2626' },
    { id: 'abolladura', label: 'Golpe / Bollo', short: 'Bollo', color: '#D97706' },
    { id: 'vidrio', label: 'Óptica / Vidrio', short: 'Vidrio', color: '#2563EB' },
    { id: 'faltante', label: 'Faltante / Pieza floja', short: 'Faltante', color: '#7C3AED' },
  ];

  FT.VEHICLE_VIEWS = [
    { id: 'front', label: 'Frente' },
    { id: 'side', label: 'Costado' },
    { id: 'rear', label: 'Atrás' },
    { id: 'top', label: 'Arriba' },
  ];

  // CADA CATEGORÍA TIENE SUS PROPIAS 4 FOTOGRAFÍAS REALES DEL MISMO VEHÍCULO (CERO MEZCLAS)
  FT.VEHICLE_TYPES = [
    {
      id: 'auto',
      label: 'Auto',
      sub: 'Sedán / Hatchback',
      views: {
        front: './assets/vehicles/auto_front.jpg',
        side: './assets/vehicles/auto_side.jpg',
        rear: './assets/vehicles/auto_rear.jpg',
        top: './assets/vehicles/sedan_top.jpg',
      },
      presets: ['Fiat Cronos', 'Toyota Corolla', 'Peugeot 208', 'Chevrolet Onix', 'VW Gol / Polo'],
    },
    {
      id: 'camioneta',
      label: 'Camioneta',
      sub: 'SUV / Utilitario',
      views: {
        front: './assets/vehicles/camioneta_front.jpg',
        side: './assets/vehicles/camioneta_side.jpg',
        rear: './assets/vehicles/camioneta_rear.jpg',
        top: './assets/vehicles/suv_top.jpg',
      },
      presets: ['Toyota SW4 / Cross', 'Jeep Compass', 'VW Taos / T-Cross', 'Renault Kangoo', 'Peugeot Partner'],
    },
    {
      id: 'pickup',
      label: 'Pick-Up',
      sub: 'Doble Cabina / 4×4',
      views: {
        front: './assets/vehicles/pickup_front.jpg',
        side: './assets/vehicles/pickup_side.jpg',
        rear: './assets/vehicles/pickup_rear.jpg',
        top: './assets/vehicles/pickup_top.jpg',
      },
      presets: ['Toyota Hilux', 'VW Amarok', 'Ford Ranger', 'Nissan Frontier', 'Fiat Toro'],
    },
    {
      id: 'moto',
      label: 'Moto',
      sub: 'Calle / Enduro',
      views: {
        front: './assets/vehicles/moto_front.jpg',
        side: './assets/vehicles/moto_side.jpg',
        rear: './assets/vehicles/moto_rear.jpg',
        top: './assets/vehicles/moto_top.jpg',
      },
      presets: ['Honda Tornado 250', 'Honda CB / Wave', 'Yamaha FZ / XTZ', 'Bajaj Rouser', 'Motomel / Zanella'],
    },
  ];

  var VEHICLE_ALIASES = {
    sedan: 'auto',
    hatchback: 'auto',
    suv: 'camioneta',
    furgon: 'camioneta',
    enduro: 'moto',
  };

  FT.normalizeVehicleId = function (v) {
    var raw = String(v || 'auto').toLowerCase().trim();
    return VEHICLE_ALIASES[raw] || (['auto', 'camioneta', 'pickup', 'moto'].indexOf(raw) !== -1 ? raw : 'auto');
  };

  FT.normalizeViewId = function (v) {
    var s = String(v || 'side').toLowerCase().trim();
    return ['front', 'side', 'rear', 'top'].indexOf(s) !== -1 ? s : 'side';
  };

  FT.getViewLabel = function (viewId) {
    var v = FT.normalizeViewId(viewId);
    var m = FT.VEHICLE_VIEWS.find(function (x) { return x.id === v; });
    return m ? m.label : 'Costado';
  };

  FT.getVehicleMeta = function (vehType) {
    var id = FT.normalizeVehicleId(vehType);
    return FT.VEHICLE_TYPES.find(function (x) { return x.id === id; }) || FT.VEHICLE_TYPES[0];
  };

  FT.getVehicleViewImg = function (vehType, viewId) {
    var meta = FT.getVehicleMeta(vehType);
    var v = FT.normalizeViewId(viewId);
    return (meta.views && meta.views[v]) || meta.views.side;
  };

  FT.FUEL_LEVELS = [
    { val: 10, label: 'Reserva' },
    { val: 25, label: '1/4' },
    { val: 50, label: '1/2' },
    { val: 75, label: '3/4' },
    { val: 100, label: 'Lleno' },
  ];

  FT.BELONGINGS_CAR = ['Rueda de auxilio', 'Crique / Llave', 'Matafuego', 'Cédula / Seguro', 'Llave + Alarma', 'Frente estéreo'];
  FT.BELONGINGS_MOTO = ['Casco', 'Cédula / Seguro', 'Llave + Alarma', 'Baúl / Linga', 'Espejos sanos', 'Herramientas'];

  FT.getBelongingsFor = function (vehType) {
    return FT.normalizeVehicleId(vehType) === 'moto' ? FT.BELONGINGS_MOTO : FT.BELONGINGS_CAR;
  };

  FT.WORK_PRESETS = [
    { label: 'Chapa y pintura de paño', priceARS: 185000, priceCLP: 160000 },
    { label: 'Reparación de paragolpes', priceARS: 150000, priceCLP: 130000 },
    { label: 'Sacabollos / Granizo', priceARS: 130000, priceCLP: 115000 },
    { label: 'Pulido / Tratamiento acrílico', priceARS: 160000, priceCLP: 140000 },
    { label: 'Service mecánico / Frenos', priceARS: 110000, priceCLP: 95000 },
  ];

  FT.DELIVERY_PRESETS = ['Hoy', 'Mañana', '48 hs', 'Esta semana', 'A confirmar'];

  FT.STATUS_LIST = ['Ingresado', 'En trabajo', 'Listo para retirar', 'Entregado'];

  FT.DEMO_PHOTOS = [
    './assets/demo/front.jpg',
    './assets/demo/rear.jpg',
    './assets/demo/left.jpg',
    './assets/demo/right.jpg',
  ];

  FT.slugify = function (v) {
    return (
      String(v || 'fichataller-demo')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'fichataller-demo'
    );
  };

  FT.parseQuery = function () {
    var p = new URLSearchParams(global.location ? global.location.search : '');
    var cur = (p.get('cur') || '').toUpperCase().trim();
    return {
      n: (p.get('n') || '').trim(),
      c: (p.get('c') || '').trim(),
      wa: (p.get('wa') || p.get('tel') || '').replace(/\D+/g, ''),
      cur: FT.CURRENCY_CFG[cur] ? cur : '',
      alias: (p.get('alias') || '').trim(),
      lic: (p.get('lic') || '').trim(),
    };
  };

  FT.normalizeWhatsApp = function (raw, curCode) {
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

  FT.formatMoney = function (val, curCode) {
    var c = FT.CURRENCY_CFG[curCode] ? curCode : 'ARS';
    var num = Math.round(Number(val) || 0);
    if (c === 'USD') return 'USD ' + num.toLocaleString('en-US');
    if (c === 'CLP') return '$' + num.toLocaleString('es-CL') + ' CLP';
    return '$' + num.toLocaleString('es-AR');
  };

  FT.getDetailedZoneForView = function (xPct, yPct, vehicleType, viewId) {
    var x = Number(xPct) || 50;
    var y = Number(yPct) || 50;
    var v = FT.normalizeViewId(viewId);
    var isMoto = FT.normalizeVehicleId(vehicleType) === 'moto';
    var isPickup = FT.normalizeVehicleId(vehicleType) === 'pickup';

    if (isMoto) {
      if (v === 'front') return y < 42 ? 'Manillar / Espejos' : y < 65 ? 'Óptica / Cristo' : 'Rueda / Guardabarro Del.';
      if (v === 'rear') return y < 42 ? 'Manillar / Asiento' : y < 65 ? 'Colín / Faro Trasero' : 'Rueda Trasera / Escape';
      if (v === 'top') return y < 32 ? 'Frente / Manillar' : y < 62 ? 'Tanque / Motor' : 'Asiento / Colín';
      return x < 34 ? 'Rueda / Horquilla Del.' : x < 64 ? 'Tanque / Cachas / Motor' : 'Colín / Escape / Rueda Tras.';
    }

    if (v === 'front') {
      if (y < 42) return x < 30 ? 'Espejo Der.' : x > 70 ? 'Espejo Izq.' : 'Parabrisas / Techo';
      if (y < 60) return x < 34 ? 'Guardabarro / Óptica Der.' : x > 66 ? 'Guardabarro / Óptica Izq.' : 'Capot / Parrilla';
      return x < 34 ? 'Puntera Paragolpes Der.' : x > 66 ? 'Puntera Paragolpes Izq.' : 'Paragolpes Delantero';
    }
    if (v === 'rear') {
      if (y < 44) return 'Luneta / Techo Trasero';
      if (y < 66) return x < 34 ? 'Faro / Guardabarro Izq.' : x > 66 ? 'Faro / Guardabarro Der.' : isPickup ? 'Portón de Caja' : 'Baúl / Portón';
      return x < 34 ? 'Puntera Paragolpes Izq.' : x > 66 ? 'Puntera Paragolpes Der.' : 'Paragolpes Trasero';
    }
    if (v === 'top') {
      if (y < 28) return x < 34 ? 'Guardabarro Del. Izq.' : x > 66 ? 'Guardabarro Del. Der.' : 'Capot / Trompa';
      if (y < 68) return x < 30 ? 'Lateral Izquierdo' : x > 70 ? 'Lateral Derecho' : 'Techo / Parabrisas';
      return x < 34 ? 'Guardabarro Tras. Izq.' : x > 66 ? 'Guardabarro Tras. Der.' : isPickup ? 'Caja de Carga' : 'Baúl / Cola';
    }
    // side (left profile)
    if (y < 42) return x < 38 ? 'Parabrisas / Parante' : x < 70 ? 'Techo / Ventanillas' : 'Parante Trasero';
    if (y > 68) return x < 34 ? 'Rueda Delantera' : x > 66 ? 'Rueda Trasera' : 'Zócalo / Estribo';
    if (x < 27) return 'Guardabarro Del. / Trompa';
    if (x < 50) return 'Puerta Delantera';
    if (x < 73) return isPickup ? 'Puerta Trasera' : 'Puerta Trasera / Lateral';
    return isPickup ? 'Lateral de Caja' : 'Guardabarro Trasero';
  };
})(window);
