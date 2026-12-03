/* ==========================================================================
   TallerSeguro Pro — Vehicle Studio Assets, Damage Taxonomy, Localization & Query
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});

  TS.CURRENCY_CFG = {
    ARS: { code: 'ARS', countryTag: 'REPÚBLICA ARGENTINA', plateLabel: 'Patente / Dominio *', depositLabel: 'Seña', docLabel: 'CUIT / DNI', factor: 1 },
    CLP: { code: 'CLP', countryTag: 'CHILE · PATENTE', depositLabel: 'Patente *', docLabel: 'RUT / Cédula', factor: 1 },
    USD: { code: 'USD', countryTag: 'INTERNATIONAL', plateLabel: 'Placa / Matrícula *', depositLabel: 'Seña', docLabel: 'ID / Tax', factor: 0.001 },
  };
  // Keep CL depositLabel accurate ("Abono")
  TS.CURRENCY_CFG.CLP.plateLabel = 'Patente *';
  TS.CURRENCY_CFG.CLP.depositLabel = 'Abono';

  TS.DAMAGE_TYPES = [
    { id: 'rayon', label: 'Rayón / Pintura', short: 'R', color: '#EF4444' },
    { id: 'abolladura', label: 'Abolladura / Golpe', short: 'A', color: '#F59E0B' },
    { id: 'vidrio', label: 'Vidrio / Óptica', short: 'V', color: '#3B82F6' },
    { id: 'faltante', label: 'Faltante / Pieza floja', short: 'F', color: '#A855F7' },
  ];

  TS.VEHICLE_TYPES = [
    { id: 'sedan', label: 'Sedán', img: './assets/vehicles/sedan_top.jpg' },
    { id: 'suv', label: 'SUV', img: './assets/vehicles/suv_top.jpg' },
    { id: 'pickup', label: 'Pick-Up', img: './assets/vehicles/pickup_top.jpg' },
    { id: 'moto', label: 'Moto', img: './assets/vehicles/moto_top.jpg' },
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
      }) || TS.VEHICLE_TYPES[0]
    );
  };
})(window);
