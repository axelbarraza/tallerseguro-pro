/* ==========================================================================
   TallerSeguro Pro — Vehicle Blueprints, Damage Taxonomy, Localization & URL Query
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});

  TS.CURRENCY_CFG = {
    ARS: { code: 'ARS', plateLabel: 'Patente / Dominio *', depositLabel: 'Seña', docLabel: 'CUIT / DNI', factor: 1 },
    CLP: { code: 'CLP', plateLabel: 'Patente *', depositLabel: 'Abono', docLabel: 'RUT / Cédula', factor: 1 },
    USD: { code: 'USD', plateLabel: 'Placa / Matrícula *', depositLabel: 'Seña', docLabel: 'ID / Tax', factor: 0.001 },
  };

  TS.DAMAGE_TYPES = [
    { id: 'rayon', label: 'Rayón / Pintura', short: 'R', color: '#DC2626' },
    { id: 'abolladura', label: 'Abolladura / Golpe', short: 'A', color: '#D97706' },
    { id: 'vidrio', label: 'Vidrio / Óptica', short: 'V', color: '#2563EB' },
    { id: 'faltante', label: 'Faltante / Pieza floja', short: 'F', color: '#7C3AED' },
  ];

  TS.VEHICLE_TYPES = [
    { id: 'sedan', label: 'Auto / Sedán' },
    { id: 'suv', label: 'SUV / Rural' },
    { id: 'pickup', label: 'Pick-Up / Camioneta' },
    { id: 'moto', label: 'Moto' },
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
    { label: 'Alineación + Balanceo + Tren Delantero', priceARS: 72000, priceCLP: 65000 },
  ];

  TS.slugify = function (v) {
    return String(v || 'tallerseguro-demo')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'tallerseguro-demo';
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

  TS.getBlueprintSvgMarkup = function (vehType, strokeCol, fillCol) {
    var st = strokeCol || '#334155';
    var fl = fillCol || '#E2E8F0';
    if (vehType === 'moto') {
      return (
        '<svg id="vehicle-map-svg" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg">' +
        '<text x="46" y="256" font-size="14" font-weight="700" fill="#64748B">FRENTE</text>' +
        '<text x="692" y="256" font-size="14" font-weight="700" fill="#64748B">ATRAS</text>' +
        '<rect x="115" y="220" width="95" height="60" rx="22" fill="#1E293B"/>' +
        '<rect x="590" y="220" width="95" height="60" rx="22" fill="#1E293B"/>' +
        '<path d="M180 250 C205 180, 290 170, 360 198 L545 205 C600 212, 625 225, 625 250 C625 275, 600 288, 545 295 L360 302 C290 330, 205 320, 180 250 Z" fill="' + fl + '" stroke="' + st + '" stroke-width="4"/>' +
        '<line x1="230" y1="120" x2="255" y2="210" stroke="' + st + '" stroke-width="10" stroke-linecap="round"/>' +
        '<line x1="230" y1="380" x2="255" y2="290" stroke="' + st + '" stroke-width="10" stroke-linecap="round"/>' +
        '<rect x="305" y="210" width="125" height="80" rx="28" fill="#CBD5E1" stroke="' + st + '" stroke-width="3"/>' +
        '<rect x="440" y="216" width="145" height="68" rx="18" fill="#334155"/>' +
        '<line x1="165" y1="250" x2="645" y2="250" stroke="' + st + '" stroke-width="1.5" stroke-dasharray="6 6" opacity="0.5"/>' +
        '</svg>'
      );
    }
    var isPickup = vehType === 'pickup';
    var isSuv = vehType === 'suv';
    var bodyX = 105;
    var bodyW = isPickup ? 600 : 590;
    var cabW = isSuv ? 215 : isPickup ? 128 : 175;
    var rearWindow = isSuv
      ? '<rect x="550" y="138" width="60" height="224" rx="12" fill="#334155"/>'
      : isPickup
      ? '<rect x="472" y="128" width="212" height="244" rx="14" fill="#CBD5E1" stroke="' + st + '" stroke-width="3"/><line x1="485" y1="185" x2="665" y2="185" stroke="' + st + '" stroke-width="2" opacity="0.45"/><line x1="485" y1="250" x2="665" y2="250" stroke="' + st + '" stroke-width="2" opacity="0.45"/><line x1="485" y1="315" x2="665" y2="315" stroke="' + st + '" stroke-width="2" opacity="0.45"/>'
      : '<path d="M510 132 L575 152 L575 348 L510 368 Z" fill="#334155"/>';

    return (
      '<svg id="vehicle-map-svg" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg">' +
      '<text x="38" y="255" font-size="13" font-weight="700" fill="#64748B">FRENTE</text>' +
      '<text x="718" y="255" font-size="13" font-weight="700" fill="#64748B">ATRAS</text>' +
      '<text x="365" y="48" font-size="12" font-weight="700" fill="#64748B">LATERAL IZQ.</text>' +
      '<text x="365" y="468" font-size="12" font-weight="700" fill="#64748B">LATERAL DER.</text>' +
      '<rect x="165" y="88" width="96" height="26" rx="8" fill="#1E293B"/>' +
      '<rect x="525" y="88" width="96" height="26" rx="8" fill="#1E293B"/>' +
      '<rect x="165" y="386" width="96" height="26" rx="8" fill="#1E293B"/>' +
      '<rect x="525" y="386" width="96" height="26" rx="8" fill="#1E293B"/>' +
      '<rect x="' + bodyX + '" y="106" width="' + bodyW + '" height="288" rx="54" fill="' + fl + '" stroke="' + st + '" stroke-width="4.5"/>' +
      '<path d="M250 128 L335 144 L335 356 L250 372 Z" fill="#334155"/>' +
      '<rect x="335" y="144" width="' + cabW + '" height="212" rx="18" fill="#FFFFFF" stroke="' + st + '" stroke-width="2.5" opacity="0.72"/>' +
      rearWindow +
      '<rect x="148" y="138" width="102" height="224" rx="20" fill="none" stroke="' + st + '" stroke-width="2" stroke-dasharray="5 5"/>' +
      '<path d="M235 106 L258 78 L272 86 L262 106 Z" fill="' + st + '"/>' +
      '<path d="M235 394 L258 422 L272 414 L262 394 Z" fill="' + st + '"/>' +
      '<rect x="108" y="136" width="14" height="44" rx="5" fill="#FBBF24"/>' +
      '<rect x="108" y="320" width="14" height="44" rx="5" fill="#FBBF24"/>' +
      '</svg>'
    );
  };
})(window);
