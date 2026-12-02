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
    var st = strokeCol || '#2C3440';
    var fl = fillCol || '#E6E4DC';
    var glass = '#1E242E';
    var gridFrame =
      '<g opacity="0.48" font-family="IBM Plex Mono, monospace" font-size="10.5" font-weight="600" fill="#68707D">' +
      '<path d="M26 36 L26 22 L40 22 M760 22 L774 22 L774 36 M26 464 L26 478 L40 478 M760 478 L774 478 L774 464" fill="none" stroke="' + st + '" stroke-width="1.5"/>' +
      '<text x="42" y="34">SEC-A1</text><text x="714" y="34">SEC-D1</text>' +
      '<text x="26" y="254">FRENTE ▸</text><text x="716" y="254">◂ ATRÁS</text>' +
      '<text x="364" y="42">LATERAL IZQ.</text><text x="364" y="472">LATERAL DER.</text>' +
      '</g>';

    if (vehType === 'moto') {
      return (
        '<svg id="vehicle-map-svg" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg">' +
        gridFrame +
        '<line x1="110" y1="250" x2="690" y2="250" stroke="' + st + '" stroke-width="1.2" stroke-dasharray="6 5" opacity="0.45"/>' +
        '<rect x="116" y="218" width="106" height="64" rx="28" fill="#181C22" stroke="' + st + '" stroke-width="2.5"/>' +
        '<rect x="572" y="214" width="114" height="72" rx="30" fill="#181C22" stroke="' + st + '" stroke-width="2.5"/>' +
        '<path d="M188 250 C206 186, 286 174, 344 196 L430 198 L546 206 C600 212, 636 228, 636 250 C636 272, 600 288, 546 294 L430 302 L344 304 C286 326, 206 314, 188 250 Z" fill="' + fl + '" stroke="' + st + '" stroke-width="3.8"/>' +
        '<path d="M226 112 C236 146, 246 182, 260 208" fill="none" stroke="' + st + '" stroke-width="9" stroke-linecap="round"/>' +
        '<path d="M226 388 C236 354, 246 318, 260 292" fill="none" stroke="' + st + '" stroke-width="9" stroke-linecap="round"/>' +
        '<ellipse cx="225" cy="112" rx="14" ry="8" fill="' + glass + '"/>' +
        '<ellipse cx="225" cy="388" rx="14" ry="8" fill="' + glass + '"/>' +
        '<rect x="292" y="206" width="136" height="88" rx="34" fill="' + fl + '" stroke="' + st + '" stroke-width="2.8"/>' +
        '<rect x="442" y="214" width="142" height="72" rx="22" fill="' + glass + '"/>' +
        '<rect x="540" y="302" width="104" height="16" rx="8" fill="#64748B" stroke="' + st + '" stroke-width="1.5"/>' +
        '<path d="M188 232 C194 232, 198 240, 198 250 C198 260, 194 268, 188 268 Z" fill="#FBBF24"/>' +
        '<rect x="626" y="236" width="8" height="28" rx="4" fill="#EF4444"/>' +
        '</svg>'
      );
    }

    var isPickup = vehType === 'pickup';
    var isSuv = vehType === 'suv';
    var shellPath = isPickup
      ? 'M110 156 C110 118, 152 104, 212 104 L672 106 C696 108, 704 128, 704 166 L704 334 C704 372, 696 392, 672 394 L212 396 C152 396, 110 382, 110 344 Z'
      : 'M110 158 C110 116, 154 104, 224 104 L636 108 C678 112, 698 134, 698 176 L698 324 C698 366, 678 388, 636 392 L224 396 C154 396, 110 384, 110 342 Z';

    var roofX = 338;
    var roofW = isSuv ? 202 : isPickup ? 124 : 168;
    var rearFeature = isSuv
      ? '<path d="M542 146 L596 160 L596 340 L542 354 Z" fill="' + glass + '"/>'
      : isPickup
      ? '<rect x="478" y="128" width="206" height="244" rx="14" fill="rgba(148,163,184,0.2)" stroke="' + st + '" stroke-width="2.5"/>' +
        '<line x1="508" y1="142" x2="664" y2="142" stroke="' + st + '" stroke-width="2" opacity="0.45"/>' +
        '<line x1="508" y1="196" x2="664" y2="196" stroke="' + st + '" stroke-width="2" opacity="0.45"/>' +
        '<line x1="508" y1="250" x2="664" y2="250" stroke="' + st + '" stroke-width="2" opacity="0.45"/>' +
        '<line x1="508" y1="304" x2="664" y2="304" stroke="' + st + '" stroke-width="2" opacity="0.45"/>' +
        '<line x1="508" y1="358" x2="664" y2="358" stroke="' + st + '" stroke-width="2" opacity="0.45"/>'
      : '<path d="M506 142 L572 162 L572 338 L506 358 Z" fill="' + glass + '"/>';

    return (
      '<svg id="vehicle-map-svg" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg">' +
      gridFrame +
      '<line x1="92" y1="250" x2="718" y2="250" stroke="' + st + '" stroke-width="1" stroke-dasharray="6 5" opacity="0.32"/>' +
      '<rect x="166" y="88" width="96" height="24" rx="8" fill="#181C22"/>' +
      '<rect x="524" y="88" width="96" height="24" rx="8" fill="#181C22"/>' +
      '<rect x="166" y="388" width="96" height="24" rx="8" fill="#181C22"/>' +
      '<rect x="524" y="388" width="96" height="24" rx="8" fill="#181C22"/>' +
      '<path d="' + shellPath + '" fill="' + fl + '" stroke="' + st + '" stroke-width="4.2"/>' +
      '<path d="M136 144 C180 156, 224 156, 248 152 M136 356 C180 344, 224 344, 248 348" fill="none" stroke="' + st + '" stroke-width="1.8" opacity="0.55"/>' +
      '<path d="M148 152 L240 158 C246 218, 246 282, 240 342 L148 348 C134 290, 134 210, 148 152 Z" fill="none" stroke="' + st + '" stroke-width="1.6" stroke-dasharray="4 4" opacity="0.55"/>' +
      '<path d="M250 132 C286 144, 314 146, 336 146 L336 354 C314 354, 286 356, 250 368 C240 294, 240 206, 250 132 Z" fill="' + glass + '"/>' +
      '<rect x="' + roofX + '" y="146" width="' + roofW + '" height="208" rx="18" fill="' + fl + '" stroke="' + st + '" stroke-width="2.4"/>' +
      '<rect x="' + (roofX + 18) + '" y="166" width="' + Math.max(40, roofW - 36) + '" height="168" rx="12" fill="none" stroke="' + st + '" stroke-width="1.4" opacity="0.35"/>' +
      '<path d="M268 122 L338 134 L486 134 L468 122 Z" fill="' + glass + '" opacity="0.88"/>' +
      '<path d="M268 378 L338 366 L486 366 L468 378 Z" fill="' + glass + '" opacity="0.88"/>' +
      rearFeature +
      '<path d="M242 104 L264 74 C272 72, 278 78, 276 88 L266 106 Z" fill="' + st + '"/>' +
      '<path d="M242 396 L264 426 C272 428, 278 422, 276 412 L266 394 Z" fill="' + st + '"/>' +
      '<path d="M112 136 C122 132, 128 142, 128 176 L112 178 Z" fill="#FBBF24"/>' +
      '<path d="M112 364 C122 368, 128 358, 128 324 L112 322 Z" fill="#FBBF24"/>' +
      '<rect x="' + (isPickup ? 692 : 684) + '" y="136" width="9" height="44" rx="4" fill="#EF4444"/>' +
      '<rect x="' + (isPickup ? 692 : 684) + '" y="320" width="9" height="44" rx="4" fill="#EF4444"/>' +
      '</svg>'
    );
  };
})(window);
