/* ==========================================================================
   AutoFlow — Generador Editorial de PDFs Profesionales (5 Plantillas)
   100% Vectorial, Multi-Página, Configurable y Descarga Confiable en file:///
   ========================================================================== */
(function (global) {
  'use strict';

  var AF = (global.AF = global.AF || {});

  var DOC_TITLES = {
    recepcion: 'INFORME DE RECEPCIÓN Y ESTADO DEL VEHÍCULO',
    inspeccion: 'INFORME TÉCNICO DE INSPECCIÓN Y DAÑOS',
    presupuesto: 'PRESUPUESTO DE REPARACIÓN',
    orden: 'ORDEN DE TRABAJO DE TALLER',
    entrega: 'INFORME DE CONTROL FINAL Y ENTREGA',
  };

  function cleanText(str, maxLen) {
    var txt = String(str || '')
      .replace(/[—–]/g, '-')
      .replace(/[•]/g, '·')
      .replace(/[◄►◀▶▲▼]/g, '')
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/…/g, '...')
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (maxLen && txt.length > maxLen) {
      return txt.slice(0, Math.max(4, maxLen - 3)) + '...';
    }
    return txt;
  }

  function hexToRgb(hex) {
    var clean = String(hex || '#82C832').replace('#', '');
    if (clean.length === 3) clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    var n = parseInt(clean, 16);
    if (isNaN(n)) return [130, 200, 50];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function fmtDateTime(iso) {
    try {
      var d = iso ? new Date(iso) : new Date();
      return d.toLocaleDateString('es-AR') + ' - ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) + ' hs';
    } catch (e) {
      return '-';
    }
  }

  function ensureSpace(ctx, neededH) {
    if (ctx.y + neededH > 274) {
      ctx.doc.addPage();
      ctx.doc.setFillColor(255, 255, 255);
      ctx.doc.rect(0, 0, 210, 297, 'F');
      drawMiniPageHeader(ctx);
      ctx.y = 26;
    }
  }

  function drawMiniPageHeader(ctx) {
    var doc = ctx.doc;
    doc.setDrawColor(130, 200, 50);
    doc.setLineWidth(0.7);
    doc.line(14, 18, 196, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(24, 33, 43);
    doc.text(cleanText(ctx.tenant.businessName || 'AutoFlow'), 14, 14.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(119, 129, 141);
    doc.text(cleanText(ctx.docTitle + '  |  Exp. #' + ctx.exp.seqNumber), 196, 14.5, { align: 'right' });
  }

  function drawEditorialHeader(ctx) {
    var doc = ctx.doc;
    var t = ctx.tenant;

    // Fondo blanco limpio
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');

    // Logo taller o marca vectorial AutoFlow
    var hasLogo = t.logoDataUrl && String(t.logoDataUrl).indexOf('data:image/') === 0;
    if (hasLogo) {
      try {
        doc.addImage(t.logoDataUrl, 'JPEG', 14, 10, 15, 15);
      } catch (e) {
        hasLogo = false;
      }
    }
    if (!hasLogo) {
      doc.setFillColor(238, 248, 224);
      doc.roundedRect(14, 11, 13, 13, 3, 3, 'F');
      doc.setFillColor(130, 200, 50);
      doc.roundedRect(16.2, 14.5, 8.6, 5.2, 1.5, 1.5, 'F');
      doc.setFillColor(255, 255, 255);
      doc.rect(17.5, 13.3, 6, 2.2, 'F');
    }

    var brandX = 30.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(24, 33, 43);
    doc.text(cleanText(t.businessName || 'AutoFlow', 34), brandX, 17);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(119, 129, 141);
    var subBrand = [
      t.workshopType === 'chapa' ? 'Chapa y Pintura' : (t.workshopType === 'mecanica' ? 'Taller Mecánico' : 'Gestión Integral de Taller'),
      t.cuit ? 'CUIT ' + t.cuit : '',
    ].filter(Boolean).join('  ·  ');
    doc.text(cleanText(subBrand, 48), brandX, 21.8);

    // Datos de contacto del taller a la derecha
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(24, 33, 43);
    doc.text(cleanText(t.legalName || t.businessName || 'Taller Automotor', 38), 196, 13.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(119, 129, 141);
    var addrLine = [t.address, t.city].filter(Boolean).join(', ');
    if (addrLine) doc.text(cleanText(addrLine, 54), 196, 17.8, { align: 'right' });
    var telLine = [t.phone || t.whatsapp ? 'Tel: ' + (t.phone || t.whatsapp) : '', t.email || ''].filter(Boolean).join('  |  ');
    if (telLine) doc.text(cleanText(telLine, 56), 196, 21.8, { align: 'right' });

    // Línea verde distintiva AutoFlow
    doc.setDrawColor(130, 200, 50);
    doc.setLineWidth(0.9);
    doc.line(14, 27.5, 196, 27.5);

    // Título del documento
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.2);
    doc.setTextColor(24, 33, 43);
    doc.text(cleanText(ctx.docTitle), 105, 35.5, { align: 'center' });

    if (t.pdfHeaderNote) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(119, 129, 141);
      doc.text(cleanText(t.pdfHeaderNote, 90), 105, 40, { align: 'center' });
      ctx.y = 44;
    } else {
      ctx.y = 41;
    }
  }

  function drawSectionBar(ctx, title) {
    ensureSpace(ctx, 14);
    var doc = ctx.doc;
    doc.setFillColor(245, 247, 248);
    doc.setDrawColor(230, 234, 237);
    doc.setLineWidth(0.3);
    doc.roundedRect(14, ctx.y, 182, 6.4, 1.2, 1.2, 'FD');
    doc.setFillColor(130, 200, 50);
    doc.rect(14, ctx.y, 2.2, 6.4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(24, 33, 43);
    doc.text(cleanText(title), 19, ctx.y + 4.4);
    ctx.y += 8.6;
  }

  function drawMetaGrid(ctx) {
    ensureSpace(ctx, 26);
    var doc = ctx.doc;
    var exp = ctx.exp;
    var v = exp.vehicle || {};
    var c = exp.clientSnapshot || {};
    var rec = exp.reception || {};
    var y = ctx.y;

    doc.setDrawColor(230, 234, 237);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, y, 182, 22, 1.8, 1.8, 'FD');
    doc.line(105, y + 2, 105, y + 20);

    var leftRows = [
      ['Nro. de expediente:', '#' + exp.seqNumber + (exp.workOrder && exp.workOrder.orderNumber ? ' (' + exp.workOrder.orderNumber + ')' : '')],
      ['Fecha de ingreso:', fmtDateTime(rec.receivedAt || exp.createdAt)],
      ['Cliente:', c.name || '-'],
    ];
    if (c.phone || c.whatsapp) leftRows.push(['Teléfono / WA:', c.phone || c.whatsapp]);

    var vehTitle = [v.brand, v.model, v.version].filter(Boolean).join(' ') || 'Vehículo';
    var rightRows = [
      ['Vehículo:', vehTitle + (v.year ? ' (' + v.year + ')' : '')],
      ['Patente / Color:', (v.plate || 'Sin patente') + (v.color ? '  ·  ' + v.color : '')],
      ['Kilometraje:', rec.km !== null && rec.km !== undefined && rec.km !== '' ? Number(rec.km).toLocaleString('es-AR') + ' km' : 'No informado'],
    ];
    var fuelMap = { 10: 'Reserva', 25: '1/4', 50: '1/2', 75: '3/4', 100: 'Lleno' };
    var fuelStr = fuelMap[rec.fuel] || (rec.fuel + '%');
    rightRows.push(['Combustible / Estado:', fuelStr + (rec.generalCondition ? '  ·  ' + rec.generalCondition : '')]);

    for (var i = 0; i < 4; i++) {
      var ry = y + 5 + i * 4.6;
      if (leftRows[i]) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.6);
        doc.setTextColor(119, 129, 141);
        doc.text(cleanText(leftRows[i][0]), 17, ry);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(24, 33, 43);
        doc.text(cleanText(leftRows[i][1], 36), 49, ry);
      }
      if (rightRows[i]) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.6);
        doc.setTextColor(119, 129, 141);
        doc.text(cleanText(rightRows[i][0]), 108, ry);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(24, 33, 43);
        doc.text(cleanText(rightRows[i][1], 36), 140, ry);
      }
    }

    var extraParts = [];
    if (v.vin) extraParts.push('VIN/Chasis: ' + v.vin);
    if (c.dni) extraParts.push('DNI/CUIT: ' + c.dni);
    if (rec.keysCount) extraParts.push('Llaves: ' + rec.keysCount);
    if (rec.docs && rec.docs.length) extraParts.push('Docs: ' + rec.docs.join(', '));

    ctx.y += 24;
    if (extraParts.length) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(119, 129, 141);
      doc.text(cleanText(extraParts.join('  |  '), 112), 14, ctx.y + 1.5);
      ctx.y += 5;
    }
    ctx.y += 2;
  }

  var BP_PNG_CACHE = {};

  function svgToPngDataUrl(svgStr, pxW, pxH, cb) {
    try {
      var im = new Image();
      im.onload = function () {
        try {
          var c = global.document.createElement('canvas');
          c.width = pxW;
          c.height = pxH;
          var g = c.getContext('2d');
          g.fillStyle = '#FFFFFF';
          g.fillRect(0, 0, pxW, pxH);
          g.drawImage(im, 0, 0, pxW, pxH);
          cb(c.toDataURL('image/jpeg', 0.92));
        } catch (e) { cb(''); }
      };
      im.onerror = function () { cb(''); };
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    } catch (e) { cb(''); }
  }

  function warmBlueprintCache() {
    if (!AF.getBlueprintSvg || !global.document) return;
    ['auto', 'camioneta', 'pickup', 'moto'].forEach(function (vt) {
      ['left', 'top', 'right', 'front', 'rear'].forEach(function (vw) {
        var key = vt + '_' + vw;
        if (BP_PNG_CACHE[key]) return;
        var svg = AF.getBlueprintSvg(vt, vw);
        var wPx = vw === 'top' ? 330 : 480;
        var hPx = vw === 'top' ? 510 : 285;
        svgToPngDataUrl(svg, wPx, hPx, function (pngUrl) {
          if (pngUrl) BP_PNG_CACHE[key] = pngUrl;
        });
      });
    });
  }

  if (global.document) {
    if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', warmBlueprintCache);
    } else {
      setTimeout(warmBlueprintCache, 30);
    }
  }

  // Dibuja diagrama técnico limpio de las 5 vistas usando los mismos SVG 2D de la web
  function drawDiagramVectorBox(doc, x, y, w, h, vType, damages) {
    var normType = AF.normalizeVehicleId ? AF.normalizeVehicleId(vType) : 'auto';
    doc.setFillColor(250, 251, 252);
    doc.setDrawColor(230, 234, 237);
    doc.setLineWidth(0.35);
    doc.roundedRect(x, y, w, h, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(119, 129, 141);
    doc.text('DIAGRAMA DE INSPECCIÓN 2D (' + cleanText(normType).toUpperCase() + ')', x + w / 2, y + 4.8, { align: 'center' });

    // 5 sub-vistas organizadas: Lat. Izq (izq arriba), Frente (izq abajo), Superior (centro), Lat. Der (der arriba), Atrás (der abajo)
    var pad = 4;
    var leftW = w * 0.30;
    var midW = w * 0.28;
    var rightW = w * 0.30;
    var gap = (w - pad * 2 - leftW - midW - rightW) / 2;

    var lx = x + pad;
    var mx = lx + leftW + gap;
    var rx = mx + midW + gap;

    var boxTopY = y + 8;
    var rowH = (h - 14) / 2;

    var boxes = {
      left: { x: lx, y: boxTopY, w: leftW, h: rowH - 1.5, lbl: 'LAT. IZQ.' },
      front: { x: lx, y: boxTopY + rowH + 1.5, w: leftW, h: rowH - 1.5, lbl: 'FRENTE' },
      top: { x: mx, y: boxTopY, w: midW, h: rowH * 2, lbl: 'SUPERIOR' },
      right: { x: rx, y: boxTopY, w: rightW, h: rowH - 1.5, lbl: 'LAT. DER.' },
      rear: { x: rx, y: boxTopY + rowH + 1.5, w: rightW, h: rowH - 1.5, lbl: 'TRASERA' },
    };

    Object.keys(boxes).forEach(function (key) {
      var b = boxes[key];
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.roundedRect(b.x, b.y, b.w, b.h, 1.2, 1.2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5);
      doc.setTextColor(148, 163, 184);
      doc.text(b.lbl, b.x + b.w / 2, b.y + 3.1, { align: 'center' });

      var cx = b.x + 1.5;
      var cy = b.y + 4.0;
      var cw = b.w - 3.0;
      var ch = b.h - 5.2;

      var cachedPng = BP_PNG_CACHE[normType + '_' + key];
      if (cachedPng) {
        var aspect = key === 'top' ? (220 / 340) : (320 / 190);
        var drawW = cw;
        var drawH = drawW / aspect;
        if (drawH > ch) {
          drawH = ch;
          drawW = drawH * aspect;
        }
        var dx = cx + (cw - drawW) / 2;
        var dy = cy + (ch - drawH) / 2;
        try {
          doc.addImage(cachedPng, 'JPEG', dx, dy, drawW, drawH);
          return;
        } catch (e) {}
      }

      // Fallback vectorial mínimo si el caché aún no estuviera listo
      doc.setDrawColor(71, 85, 105);
      doc.setFillColor(248, 250, 252);
      doc.setLineWidth(0.35);
      if (key === 'top') {
        var vw = Math.min(cw * 0.72, ch * 0.56);
        var vx = b.x + (b.w - vw) / 2;
        doc.roundedRect(vx, cy + 1, vw, ch - 2, vw * 0.25, vw * 0.25, 'FD');
      } else {
        doc.roundedRect(cx + cw * 0.08, cy + ch * 0.2, cw * 0.84, ch * 0.55, 1.8, 1.8, 'FD');
      }
    });

    // Ubicar marcadores numerados por vista y gravedad
    var list = damages || [];
    for (var i = 0; i < list.length; i++) {
      var dm = list[i];
      var vwKey = AF.normalizeViewId ? AF.normalizeViewId(dm.view) : 'left';
      var b = boxes[vwKey] || boxes.left;
      var sev = AF.getSeverityMeta ? AF.getSeverityMeta(dm.severity) : { color: '#4285DB' };
      var rgb = hexToRgb(sev.color);
      var px = b.x + 2 + ((Number(dm.xPct) || 50) / 100) * (b.w - 4);
      var py = b.y + 4.5 + ((Number(dm.yPct) || 50) / 100) * (b.h - 6.5);

      doc.setFillColor(rgb[0], rgb[1], rgb[2]);
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.35);
      doc.circle(px, py, 2.2, 'FD');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.2);
      doc.text(String(i + 1), px, py + 0.65, { align: 'center' });
    }
  }

  function drawInspectionSection(ctx) {
    var exp = ctx.exp;
    var damages = exp.damages || [];
    var doc = ctx.doc;

    drawSectionBar(ctx, 'INSPECCIÓN VISUAL Y DETALLE DE DAÑOS (' + damages.length + ')');
    ensureSpace(ctx, 56);

    var y0 = ctx.y;
    var diagW = 98;
    var diagH = 54;
    drawDiagramVectorBox(doc, 14, y0, diagW, diagH, (exp.vehicle && exp.vehicle.type) || 'auto', damages);

    // Tabla de daños al lado derecho del diagrama
    var tx = 115;
    var tw = 81;
    doc.setFillColor(245, 247, 248);
    doc.setDrawColor(230, 234, 237);
    doc.rect(tx, y0, tw, 5.6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(119, 129, 141);
    doc.text('#', tx + 2.2, y0 + 3.9);
    doc.text('ZONA / VISTA', tx + 7.5, y0 + 3.9);
    doc.text('DAÑO / GRAV.', tx + 47, y0 + 3.9);

    var ry = y0 + 5.6;
    if (!damages.length) {
      doc.rect(tx, ry, tw, 12, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(119, 129, 141);
      doc.text('Sin daños previos asentados al ingreso.', tx + 3, ry + 7);
    } else {
      for (var i = 0; i < Math.min(damages.length, 8); i++) {
        var dm = damages[i];
        var dt = AF.getDamageTypeMeta ? AF.getDamageTypeMeta(dm.type) : { label: dm.type };
        var sev = AF.getSeverityMeta ? AF.getSeverityMeta(dm.severity) : { label: dm.severity, color: '#4285DB' };
        var vw = AF.getViewMeta ? AF.getViewMeta(dm.view) : { short: dm.view };
        var rgb = hexToRgb(sev.color);

        doc.setDrawColor(230, 234, 237);
        doc.rect(tx, ry, tw, 6, 'D');

        doc.setFillColor(rgb[0], rgb[1], rgb[2]);
        doc.circle(tx + 3.6, ry + 3, 1.8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.4);
        doc.text(String(i + 1), tx + 3.6, ry + 3.6, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.4);
        doc.setTextColor(24, 33, 43);
        doc.text(cleanText(dm.zone || vw.short, 23), tx + 7.5, ry + 2.8);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.7);
        doc.setTextColor(119, 129, 141);
        doc.text(cleanText(vw.short, 16), tx + 7.5, ry + 5.1);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.3);
        doc.setTextColor(24, 33, 43);
        doc.text(cleanText(dt.label + ' (' + sev.label + ')', 21), tx + 47, ry + 3.8);
        ry += 6;
      }
      if (damages.length > 8) {
        doc.setFontSize(6.5);
        doc.setTextColor(119, 129, 141);
        doc.text('+' + (damages.length - 8) + ' daños adicionales detallados abajo.', tx + 2, ry + 4);
      }
    }

    ctx.y = y0 + diagH + 4;

    // Ficha detallada de daños cuando el documento es Inspección o hay descripciones ricas
    if (damages.length && (ctx.docType === 'inspeccion' || damages.length > 8)) {
      damages.forEach(function (dm, idx) {
        ensureSpace(ctx, 16);
        var dt = AF.getDamageTypeMeta ? AF.getDamageTypeMeta(dm.type) : { label: dm.type };
        var sev = AF.getSeverityMeta ? AF.getSeverityMeta(dm.severity) : { label: dm.severity };
        doc.setDrawColor(230, 234, 237);
        doc.setFillColor(252, 253, 254);
        doc.roundedRect(14, ctx.y, 182, 13, 1.2, 1.2, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.6);
        doc.setTextColor(24, 33, 43);
        doc.text(cleanText('#' + (idx + 1) + '  ' + dm.zone + '  -  ' + dt.label + ' (' + sev.label + ')'), 17, ctx.y + 4.8);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.1);
        doc.setTextColor(71, 85, 105);
        var line2 = [dm.description, dm.suggestedRepair ? 'Reparación: ' + dm.suggestedRepair : ''].filter(Boolean).join('  |  ');
        doc.text(cleanText(line2 || 'Registrado durante la inspección visual.', 102), 17, ctx.y + 9.8);
        ctx.y += 15;
      });
    }

    // Accesorios y notas de recepción si existen
    var rec = exp.reception || {};
    if ((rec.accessories && rec.accessories.length) || rec.notes) {
      ensureSpace(ctx, 14);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(71, 85, 105);
      if (rec.accessories && rec.accessories.length) {
        var accStr = cleanText('Accesorios recibidos: ' + rec.accessories.join(' · '));
        var accLines = doc.splitTextToSize(accStr, 182);
        doc.text(accLines, 14, ctx.y + 2);
        ctx.y += accLines.length * 3.8 + 2;
      }
      if (rec.notes) {
        var noteLines = doc.splitTextToSize(cleanText('Observaciones de recepción: ' + rec.notes), 182);
        doc.text(noteLines, 14, ctx.y + 2);
        ctx.y += noteLines.length * 3.8 + 3;
      }
    }
  }

  function drawBudgetSection(ctx) {
    var exp = ctx.exp;
    var b = exp.budget || { items: [] };
    var cur = ctx.tenant.currency || 'ARS';
    var totals = AF.calcBudgetTotals(b);
    var doc = ctx.doc;

    drawSectionBar(ctx, 'PRESUPUESTO DETALLADO (' + cleanText(b.status || 'Borrador') + ')');

    var items = b.items || [];
    if (!items.length) {
      ensureSpace(ctx, 12);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(119, 129, 141);
      doc.text('Presupuesto pendiente de carga de conceptos.', 14, ctx.y + 3);
      ctx.y += 9;
      return;
    }

    ensureSpace(ctx, 14);
    doc.setFillColor(245, 247, 248);
    doc.setDrawColor(230, 234, 237);
    doc.rect(14, ctx.y, 182, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(119, 129, 141);
    doc.text('CONCEPTO / DESCRIPCIÓN', 17, ctx.y + 4.1);
    doc.text('RUBRO', 105, ctx.y + 4.1);
    doc.text('CANT.', 142, ctx.y + 4.1, { align: 'right' });
    doc.text('UNITARIO', 168, ctx.y + 4.1, { align: 'right' });
    doc.text('IMPORTE', 193, ctx.y + 4.1, { align: 'right' });
    ctx.y += 6;

    items.forEach(function (it) {
      ensureSpace(ctx, 7);
      var lineTotal = Math.max(0, (Number(it.qty) || 0) * (Number(it.unitPrice) || 0));
      doc.setDrawColor(238, 242, 245);
      doc.rect(14, ctx.y, 182, 6.2, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(24, 33, 43);
      doc.text(cleanText(it.desc || 'Concepto', 48), 17, ctx.y + 4.2);
      doc.setFontSize(6.8);
      doc.setTextColor(119, 129, 141);
      doc.text(cleanText(it.category || '-', 20), 105, ctx.y + 4.2);
      doc.setFontSize(7.6);
      doc.setTextColor(24, 33, 43);
      doc.text(String(it.qty || 1), 142, ctx.y + 4.2, { align: 'right' });
      doc.text(AF.formatMoney(it.unitPrice, cur), 168, ctx.y + 4.2, { align: 'right' });
      doc.setFont('helvetica', 'bold');
      doc.text(AF.formatMoney(lineTotal, cur), 193, ctx.y + 4.2, { align: 'right' });
      ctx.y += 6.2;
    });

    ensureSpace(ctx, 22);
    ctx.y += 2;
    var bx = 114;
    var bw = 82;
    doc.setFillColor(250, 251, 252);
    doc.setDrawColor(230, 234, 237);
    doc.roundedRect(bx, ctx.y, bw, 20, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(119, 129, 141);
    doc.text('Subtotal:', bx + 4, ctx.y + 4.8);
    doc.setTextColor(24, 33, 43);
    doc.text(AF.formatMoney(totals.subtotal, cur), bx + bw - 4, ctx.y + 4.8, { align: 'right' });

    var metaMoney = [];
    if (totals.discountPct > 0) metaMoney.push('Desc. ' + totals.discountPct + '% (-' + AF.formatMoney(totals.discountAmt, cur) + ')');
    if (totals.taxPct > 0) metaMoney.push('Imp. ' + totals.taxPct + '% (+' + AF.formatMoney(totals.taxAmt, cur) + ')');
    if (totals.deposit > 0) metaMoney.push('Seña/Abono: ' + AF.formatMoney(totals.deposit, cur));
    doc.setFontSize(6.8);
    doc.setTextColor(119, 129, 141);
    doc.text(cleanText(metaMoney.join('  |  ') || 'Sin descuentos ni impuestos extra', 46), bx + 4, ctx.y + 9.4);

    doc.setFillColor(238, 248, 224);
    doc.rect(bx, ctx.y + 11.8, bw, 8.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(24, 33, 43);
    doc.text(totals.deposit > 0 ? 'SALDO PENDIENTE:' : 'TOTAL PRESUPUESTADO:', bx + 4, ctx.y + 17.1);
    doc.setFontSize(10);
    doc.setTextColor(68, 120, 18);
    doc.text(AF.formatMoney(totals.deposit > 0 ? totals.balance : totals.total, cur), bx + bw - 4, ctx.y + 17.1, { align: 'right' });

    // Aviso honesto a la izquierda
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(119, 129, 141);
    var discNote = 'Presupuesto de referencia (v' + (b.version || 1) + '). No válido como comprobante ni factura fiscal.';
    var leftNote = [discNote, ctx.tenant.alias ? 'Alias para señas: ' + ctx.tenant.alias : ''].filter(Boolean).join('\n');
    doc.text(doc.splitTextToSize(cleanText(leftNote), 94), 14, ctx.y + 5);
    if (b.approvedAt && b.status === 'Aprobado') {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(21, 128, 61);
      doc.text('Aprobado el ' + fmtDateTime(b.approvedAt), 14, ctx.y + 17);
    }

    ctx.y += 24;
  }

  function drawWorkOrderSection(ctx) {
    var exp = ctx.exp;
    var wo = exp.workOrder || {};
    var doc = ctx.doc;

    drawSectionBar(ctx, 'ORDEN DE TRABAJO Y TAREAS (' + cleanText(wo.status || 'Recibido') + ')');
    ensureSpace(ctx, 24);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(119, 129, 141);
    doc.text('Trabajos solicitados:', 14, ctx.y + 2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(24, 33, 43);
    var reqLines = doc.splitTextToSize(cleanText(wo.requestedWork || 'Revisión y trabajos según ingreso.'), 182);
    doc.text(reqLines, 14, ctx.y + 6.5);
    ctx.y += 6 + reqLines.length * 4;

    var woMeta = [
      wo.assignee ? 'Responsable: ' + wo.assignee : '',
      wo.workshopArea ? 'Área: ' + wo.workshopArea : '',
      wo.etaDate ? 'Entrega estimada: ' + wo.etaDate : '',
    ].filter(Boolean);
    if (woMeta.length) {
      doc.setFontSize(7.4);
      doc.setTextColor(119, 129, 141);
      doc.text(cleanText(woMeta.join('   |   ')), 14, ctx.y + 2);
      ctx.y += 6;
    }

    if (wo.tasks && wo.tasks.length) {
      wo.tasks.forEach(function (tk) {
        ensureSpace(ctx, 6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.6);
        doc.setTextColor(24, 33, 43);
        doc.text(cleanText((tk.done ? '[OK] ' : '[ ] ') + tk.label, 96), 17, ctx.y + 2);
        ctx.y += 4.6;
      });
      ctx.y += 2;
    }
    if (wo.systemsChecked && wo.systemsChecked.length) {
      ensureSpace(ctx, 8);
      doc.setFontSize(7.4);
      doc.setTextColor(71, 85, 105);
      doc.text(cleanText('Sistemas mecánicos revisados: ' + wo.systemsChecked.join(' · '), 104), 14, ctx.y + 2);
      ctx.y += 6;
    }
  }

  function drawPhotosSection(ctx, onlyBeforeAfter) {
    var photos = (ctx.exp.photos || []).filter(function (p) {
      return p && p.dataUrl && String(p.dataUrl).indexOf('data:image/') === 0;
    });
    if (!photos.length) return;
    var doc = ctx.doc;

    if (onlyBeforeAfter) {
      var exitPhotos = photos.filter(function (p) { return p.category === 'final'; });
      var intakePhotos = photos.filter(function (p) { return p.category !== 'final'; });
      if (!exitPhotos.length && !intakePhotos.length) return;
      ensureSpace(ctx, 74);
      drawSectionBar(ctx, 'REGISTRO FOTOGRÁFICO DE SALIDA Y COMPARATIVA ANTES / DESPUÉS');
      var list = intakePhotos.slice(0, 2).concat(exitPhotos.slice(0, 2));
      photos = list.length ? list : photos.slice(0, 4);
    } else {
      ensureSpace(ctx, 74);
      drawSectionBar(ctx, 'REGISTRO FOTOGRÁFICO ADJUNTO (' + photos.length + ')');
    }

    var pw = 88;
    var ph = 52;
    for (var i = 0; i < photos.length; i += 2) {
      ensureSpace(ctx, ph + 10);
      for (var col = 0; col < 2; col++) {
        var phObj = photos[i + col];
        if (!phObj) break;
        var px = col === 0 ? 14 : 108;
        var py = ctx.y;
        doc.setDrawColor(230, 234, 237);
        doc.setFillColor(250, 251, 252);
        doc.roundedRect(px, py, pw, ph + 7, 1.5, 1.5, 'FD');
        try {
          doc.addImage(phObj.dataUrl, 'JPEG', px + 1.5, py + 1.5, pw - 3, ph - 2);
        } catch (e) {}
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(24, 33, 43);
        var catTag = String(phObj.category || 'general').toUpperCase();
        var cap = cleanText(catTag + (phObj.caption ? ' · ' + phObj.caption : ''), 44);
        doc.text(cap, px + 3, py + ph + 4.3);
      }
      ctx.y += ph + 11;
    }
  }

  function drawExitSection(ctx) {
    var exp = ctx.exp;
    var ex = exp.exitInspection || {};
    var doc = ctx.doc;

    drawSectionBar(ctx, 'CONTROL FINAL Y CONFORMIDAD DE ENTREGA');
    ensureSpace(ctx, 22);
    doc.setFillColor(250, 251, 252);
    doc.setDrawColor(230, 234, 237);
    doc.roundedRect(14, ctx.y, 182, 18, 1.5, 1.5, 'FD');

    var kmIn = exp.reception && exp.reception.km !== null ? Number(exp.reception.km).toLocaleString('es-AR') + ' km' : '-';
    var kmOut = ex.exitKm !== null && ex.exitKm !== undefined && ex.exitKm !== '' ? Number(ex.exitKm).toLocaleString('es-AR') + ' km' : 'No informado';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(24, 33, 43);
    doc.text('Km ingreso: ' + kmIn + '   |   Km salida: ' + kmOut + '   |   Entrega: ' + (ex.deliveredAt ? fmtDateTime(ex.deliveredAt) : 'En proceso'), 17, ctx.y + 5.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(71, 85, 105);
    var confTxt = [
      ex.workConfirmed ? '[OK] Trabajos verificados' : '[ ] Pendiente verificación trabajos',
      ex.accessoriesConfirmed ? '[OK] Elementos y llaves entregados' : '[ ] Pendiente verificación elementos',
    ].join('    ');
    doc.text(confTxt, 17, ctx.y + 10.5);
    if (ex.notes) {
      doc.text(cleanText('Obs. salida: ' + ex.notes, 104), 17, ctx.y + 15.2);
    }
    ctx.y += 22;
  }

  function drawSignaturesSection(ctx) {
    var exp = ctx.exp;
    var doc = ctx.doc;
    var useExitSigs = ctx.docType === 'entrega' && exp.exitInspection && (exp.exitInspection.clientSignature || exp.exitInspection.staffSignature);
    var sigClient = useExitSigs ? exp.exitInspection.clientSignature : (exp.intakeSignature && exp.intakeSignature.clientSignature);
    var sigStaff = useExitSigs ? exp.exitInspection.staffSignature : (exp.intakeSignature && exp.intakeSignature.staffSignature);

    ensureSpace(ctx, 44);
    var clause = ctx.tenant.pdfLegalClause || 'Constancia de recepción y conformidad de estado.';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(119, 129, 141);
    var clLines = doc.splitTextToSize(cleanText(clause + ' La firma registrada vale como constancia de aceptación ante el taller y no constituye firma digital certificada.'), 182);
    doc.text(clLines, 14, ctx.y + 2);
    ctx.y += clLines.length * 3.6 + 4;

    var y = ctx.y;
    // Caja izquierda: Firma del cliente
    doc.setDrawColor(230, 234, 237);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, y, 87, 29, 1.5, 1.5, 'FD');
    if (sigClient && String(sigClient).indexOf('data:image/') === 0) {
      try { doc.addImage(sigClient, 'PNG', 26, y + 2.5, 62, 16); } catch (e) {}
    }
    doc.setDrawColor(203, 213, 225);
    doc.line(22, y + 20, 93, y + 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(24, 33, 43);
    doc.text(cleanText((exp.clientSnapshot && exp.clientSnapshot.name) || 'Cliente / Titular', 34), 57.5, y + 24.2, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(119, 129, 141);
    doc.text('Firma del cliente / Conformidad', 57.5, y + 27.5, { align: 'center' });

    // Caja derecha: Firma del taller
    doc.setDrawColor(230, 234, 237);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(109, y, 87, 29, 1.5, 1.5, 'FD');
    if (sigStaff && String(sigStaff).indexOf('data:image/') === 0) {
      try { doc.addImage(sigStaff, 'PNG', 121, y + 2.5, 62, 16); } catch (e) {}
    }
    doc.setDrawColor(203, 213, 225);
    doc.line(117, y + 20, 188, y + 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(24, 33, 43);
    doc.text(cleanText(ctx.tenant.businessName || 'Responsable de Taller', 34), 152.5, y + 24.2, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.6);
    doc.setTextColor(119, 129, 141);
    doc.text('Responsable del taller · ' + fmtDateTime((exp.intakeSignature && exp.intakeSignature.signedAt) || exp.updatedAt), 152.5, y + 27.5, { align: 'center' });

    ctx.y += 32;
  }

  function applyPageFooters(doc, tenant, exp) {
    var total = doc.getNumberOfPages();
    for (var i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.setDrawColor(230, 234, 237);
      doc.setLineWidth(0.3);
      doc.line(14, 282, 196, 282);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(119, 129, 141);
      doc.text(cleanText((tenant.businessName || 'AutoFlow') + '  ·  Expediente #' + exp.seqNumber), 14, 287);
      doc.setFont('helvetica', 'bold');
      doc.text('Página ' + i + ' de ' + total, 196, 287, { align: 'right' });
    }
  }

  function triggerReliablePdfDownload(doc, fileName) {
    try {
      var blob = doc.output('blob');
      var url = global.URL.createObjectURL(blob);
      var a = global.document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = fileName;
      global.document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try {
          global.document.body.removeChild(a);
          global.URL.revokeObjectURL(url);
        } catch (e) {}
      }, 1500);
      return true;
    } catch (err) {
      doc.save(fileName);
      return true;
    }
  }

  AF.exportPdf = function (exp, tenant, options) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('Motor PDF no cargado en esta página.');
    }
    var opts = options || {};
    var docType = DOC_TITLES[opts.docType] ? opts.docType : 'recepcion';
    var defaultSections = {
      recepcion: { diagram: true, photos: true, budget: true, workOrder: false, exitComparison: false, signatures: true },
      inspeccion: { diagram: true, photos: true, budget: false, workOrder: false, exitComparison: false, signatures: true },
      presupuesto: { diagram: false, photos: false, budget: true, workOrder: true, exitComparison: false, signatures: true },
      orden: { diagram: true, photos: false, budget: false, workOrder: true, exitComparison: false, signatures: true },
      entrega: { diagram: true, photos: true, budget: true, workOrder: true, exitComparison: true, signatures: true },
    }[docType];

    var sec = Object.assign({}, defaultSections, opts.sections || {});
    var doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var ctx = {
      doc: doc,
      exp: exp,
      tenant: tenant || {},
      docType: docType,
      docTitle: DOC_TITLES[docType],
      y: 41,
    };

    drawEditorialHeader(ctx);
    drawMetaGrid(ctx);

    if (sec.diagram) drawInspectionSection(ctx);
    if (sec.workOrder) drawWorkOrderSection(ctx);
    if (sec.exitComparison) drawExitSection(ctx);
    if (sec.budget) drawBudgetSection(ctx);
    if (sec.photos) drawPhotosSection(ctx, docType === 'entrega');
    if (sec.signatures) drawSignaturesSection(ctx);

    applyPageFooters(doc, tenant || {}, exp);

    var plateSafe = String((exp.vehicle && exp.vehicle.plate) || 'VEHICULO').replace(/[^A-Za-z0-9_-]+/g, '');
    var fileName = 'AutoFlow_' + docType + '_' + exp.seqNumber + '_' + plateSafe + '.pdf';
    triggerReliablePdfDownload(doc, fileName);
    return fileName;
  };

  // Alias compatibilidad
  AF.exportOrderPdf = AF.exportPdf;
})(window);
