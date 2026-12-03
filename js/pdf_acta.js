/* ==========================================================================
   FichaTaller — Orden de Trabajo y Recepción A4 (100% Vectorial + Descarga Segura)
   Cero fondos negros pesados, cero errores file:// CORS, lista para imprimir
   ========================================================================== */
(function (global) {
  'use strict';

  var FT = (global.FT = global.FT || {});

  function cleanText(str, maxLen) {
    var txt = String(str || '')
      .replace(/[—–]/g, '-')
      .replace(/[•·]/g, '·')
      .replace(/[◄►]/g, '')
      .trim();
    if (maxLen && txt.length > maxLen) {
      return txt.slice(0, maxLen - 3) + '...';
    }
    return txt;
  }

  function hexToRgb(hex) {
    var clean = String(hex || '#1D4ED8').replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    if (isNaN(n)) return [29, 78, 216];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // Dibuja un esquema técnico limpio en líneas sobre papel blanco (sin fotos oscuras ni canvas contaminado)
  function drawTechnicalVehicleDiagram(doc, x, y, w, h, vehType, pins) {
    var vType = FT.normalizeVehicleId ? FT.normalizeVehicleId(vehType) : 'auto';

    // Marco técnico blanco limpio
    doc.setFillColor(250, 251, 253);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, w, h, 1.5, 1.5, 'FD');

    // Título interno
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text('CROQUIS TÉCNICO DE CARROCERÍA (' + vType.toUpperCase() + ')', x + w / 2, y + 4.8, { align: 'center' });

    // Dividimos en 2 cuadrantes limpios: Vista Lateral (arriba) y Vista Superior / Frente-Atrás (abajo)
    var midY = y + h * 0.52;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(x + 4, midY, x + w - 4, midY);

    // 1. DIBUJO TÉCNICO LATERAL (Arriba)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(120, 130, 145);
    doc.text('LATERAL / COSTADO', x + 4, y + 9.2);

    doc.setDrawColor(71, 85, 105);
    doc.setFillColor(255, 255, 255);
    doc.setLineWidth(0.45);

    var sx = x + 10;
    var sy = y + 13;
    var sw = w - 20;

    if (vType === 'moto') {
      // Silueta técnica limpia de Moto lateral
      doc.circle(sx + sw * 0.2, sy + 16, 5.2, 'FD');
      doc.circle(sx + sw * 0.8, sy + 16, 5.2, 'FD');
      doc.circle(sx + sw * 0.2, sy + 16, 2.2, 'D');
      doc.circle(sx + sw * 0.8, sy + 16, 2.2, 'D');
      doc.line(sx + sw * 0.2, sy + 16, sx + sw * 0.34, sy + 4);
      doc.line(sx + sw * 0.3, sy + 4, sx + sw * 0.42, sy + 4);
      doc.roundedRect(sx + sw * 0.34, sy + 7, sw * 0.24, 5.5, 2, 2, 'FD');
      doc.line(sx + sw * 0.58, sy + 10, sx + sw * 0.82, sy + 8);
      doc.line(sx + sw * 0.42, sy + 12.5, sx + sw * 0.8, sy + 16);
    } else if (vType === 'pickup') {
      // Silueta técnica Doble Cabina Pick-Up
      doc.roundedRect(sx, sy + 8, sw, 8.5, 1.8, 1.8, 'FD');
      doc.roundedRect(sx + sw * 0.22, sy + 2, sw * 0.38, 7.5, 1.8, 1.8, 'FD');
      doc.line(sx + sw * 0.41, sy + 2, sx + sw * 0.41, sy + 16.5);
      doc.line(sx + sw * 0.60, sy + 8, sx + sw * 0.60, sy + 16.5);
      doc.setFillColor(241, 245, 249);
      doc.circle(sx + sw * 0.2, sy + 16.5, 4.4, 'FD');
      doc.circle(sx + sw * 0.78, sy + 16.5, 4.4, 'FD');
    } else if (vType === 'camioneta') {
      // Silueta técnica SUV / Camioneta
      doc.roundedRect(sx, sy + 8, sw, 8.5, 2, 2, 'FD');
      doc.roundedRect(sx + sw * 0.2, sy + 1.8, sw * 0.68, 7.8, 2.2, 2.2, 'FD');
      doc.line(sx + sw * 0.46, sy + 2, sx + sw * 0.46, sy + 16.5);
      doc.line(sx + sw * 0.68, sy + 2, sx + sw * 0.68, sy + 16.5);
      doc.setFillColor(241, 245, 249);
      doc.circle(sx + sw * 0.2, sy + 16.5, 4.4, 'FD');
      doc.circle(sx + sw * 0.78, sy + 16.5, 4.4, 'FD');
    } else {
      // Silueta técnica Sedán / Auto
      doc.roundedRect(sx, sy + 8.5, sw, 7.5, 2.2, 2.2, 'FD');
      doc.roundedRect(sx + sw * 0.22, sy + 2.5, sw * 0.54, 7.2, 2.8, 2.8, 'FD');
      doc.line(sx + sw * 0.49, sy + 2.6, sx + sw * 0.49, sy + 16);
      doc.setFillColor(241, 245, 249);
      doc.circle(sx + sw * 0.2, sy + 16, 4.1, 'FD');
      doc.circle(sx + sw * 0.78, sy + 16, 4.1, 'FD');
    }

    // 2. DIBUJO TÉCNICO PLANTA SUPERIOR (Abajo: Frente <- -> Atrás)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.8);
    doc.setTextColor(120, 130, 145);
    doc.text('PLANTA SUPERIOR (IZQ: FRENTE  |  DER: ATRÁS)', x + 4, midY + 4.4);

    var tx = x + 12;
    var ty = midY + 7.5;
    var tw = w - 24;
    var th = vType === 'moto' ? 8 : 19;
    var tyCentered = vType === 'moto' ? ty + 5.5 : ty;

    doc.setDrawColor(71, 85, 105);
    doc.setFillColor(255, 255, 255);
    doc.setLineWidth(0.45);
    doc.roundedRect(tx, tyCentered, tw, th, vType === 'moto' ? 3 : 4.5, vType === 'moto' ? 3 : 4.5, 'FD');

    if (vType !== 'moto') {
      // Parabrisas, techo y luneta en planta
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(tx + tw * 0.24, tyCentered + 2.2, tw * 0.50, th - 4.4, 2, 2, 'FD');
      doc.line(tx + tw * 0.36, tyCentered + 2.2, tx + tw * 0.36, tyCentered + th - 2.2);
      doc.line(tx + tw * 0.63, tyCentered + 2.2, tx + tw * 0.63, tyCentered + th - 2.2);
    }

    // 3. UBICACIÓN DE MARCAS NUMERADAS EN EL CROQUIS TÉCNICO
    var list = pins || [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var vw = FT.normalizeViewId ? FT.normalizeViewId(p.view) : 'side';
      var dt =
        (FT.DAMAGE_TYPES || []).find(function (d) { return d.id === p.type; }) ||
        { color: '#DC2626' };
      var rgb = hexToRgb(dt.color);

      var mx, my;
      if (vw === 'side') {
        mx = sx + ((Number(p.xPct) || 50) / 100) * sw;
        my = sy + 2 + ((Number(p.yPct) || 50) / 100) * 16;
      } else if (vw === 'front') {
        mx = tx + 2;
        my = tyCentered + ((Number(p.xPct) || 50) / 100) * th;
      } else if (vw === 'rear') {
        mx = tx + tw - 2;
        my = tyCentered + ((Number(p.xPct) || 50) / 100) * th;
      } else {
        // top (en imagen top: yPct=0 es Frente, yPct=100 es Atrás; rotamos a horizontal izq=Frente, der=Atrás)
        mx = tx + ((Number(p.yPct) || 50) / 100) * tw;
        my = tyCentered + ((Number(p.xPct) || 50) / 100) * th;
      }

      doc.setFillColor(rgb[0], rgb[1], rgb[2]);
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(0.4);
      doc.circle(mx, my, 2.5, 'FD');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.text(String(i + 1), mx, my + 0.7, { align: 'center' });
    }
  }

  function drawFooter(doc, tenant, order, pageNum, totalPages) {
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.line(14, 282, 196, 282);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      cleanText(((tenant && tenant.businessName) || 'FichaTaller') + '  ·  Orden ' + (order.code || '') + '  ·  Fecha ' + (order.dateLabel || '')),
      14,
      286.8
    );
    doc.setFont('helvetica', 'bold');
    doc.text('Hoja ' + pageNum + ' de ' + totalPages, 196, 286.8, { align: 'right' });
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

  FT.exportOrderPdf = function (order, tenant) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('Generador PDF no disponible');
    }

    var doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var cur = (tenant && tenant.currency) || 'ARS';
    var curCfg = (FT.CURRENCY_CFG && FT.CURRENCY_CFG[cur]) || { code: 'ARS', plateLabel: 'Patente / Dominio', depositLabel: 'Seña' };
    var vehMeta = FT.getVehicleMeta ? FT.getVehicleMeta(order.vehicleType) : { label: 'Vehículo' };

    // Sólo fotos data:image seguras en memoria (nunca ensucia canvas con URLs file://)
    var safePhotos = [];
    (order.photos || []).forEach(function (src, idx) {
      if (src && String(src).indexOf('data:image/') === 0) {
        safePhotos.push({ idx: idx, dataUrl: src });
      }
    });
    var totalPages = safePhotos.length > 0 ? 2 : 1;

    // =========================================================================
    // HOJA 1 — ORDEN DE RECEPCIÓN Y PRESUPUESTO DE TALLER (BLANCO LIMPIO)
    // =========================================================================
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');

    // Franja superior institucional sobria
    doc.setFillColor(15, 23, 42);
    doc.rect(14, 10, 182, 22, 'F');

    var titleX = 20;
    if (tenant && tenant.logoDataUrl && String(tenant.logoDataUrl).indexOf('data:image/') === 0) {
      try {
        doc.addImage(tenant.logoDataUrl, 'JPEG', 18, 13, 16, 16);
        titleX = 38;
      } catch (e) {}
    }

    doc.setTextColor(147, 197, 253);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text('ORDEN DE RECEPCIÓN VEHICULAR Y PRESUPUESTO', titleX, 16.2);

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.text(cleanText((tenant && tenant.businessName) || 'Taller Automotor', 36), titleX, 23);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(203, 213, 225);
    var contactLine = [tenant && tenant.city, tenant && tenant.whatsapp ? 'Tel/WA: ' + tenant.whatsapp : ''].filter(Boolean).join('  |  ');
    doc.text(cleanText(contactLine, 58), titleX, 28.2);

    // Recuadro derecho de Orden
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(148, 12.5, 44, 17, 1.5, 1.5, 'F');
    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text('ORDEN N°', 189, 16.8, { align: 'right' });
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(11.5);
    doc.text(cleanText(order.code || 'ORD-0001', 14), 189, 22.5, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(203, 213, 225);
    doc.text(cleanText((order.dateLabel || '') + ' ' + (order.timeLabel || '')), 189, 27, { align: 'right' });

    // =========================================================================
    // SECCIÓN 1 — DATOS DEL VEHÍCULO Y CLIENTE
    // =========================================================================
    var y1 = 37;
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.rect(14, y1, 182, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('1. IDENTIFICACIÓN DEL VEHÍCULO Y CLIENTE', 17, y1 + 4.2);

    var gY = y1 + 6;
    var rowH = 9.5;
    for (var r = 0; r < 3; r++) {
      doc.rect(14, gY + r * rowH, 91, rowH, 'D');
      doc.rect(105, gY + r * rowH, 91, rowH, 'D');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(100, 116, 139);
    doc.text(curCfg.plateLabel.toUpperCase(), 17, gY + 3.4);
    doc.text('CLIENTE / TITULAR', 108, gY + 3.4);
    doc.text('VEHÍCULO / MODELO', 17, gY + rowH + 3.4);
    doc.text('TELÉFONO / WHATSAPP', 108, gY + rowH + 3.4);
    doc.text('KILOMETRAJE Y COMBUSTIBLE', 17, gY + rowH * 2 + 3.4);
    doc.text('COBERTURA Y ENTREGA ESTIMADA', 108, gY + rowH * 2 + 3.4);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(cleanText(order.patente || 'SIN INFORMAR', 22), 17, gY + 7.7);
    doc.setFontSize(9.2);
    doc.text(cleanText(order.clientName || 'Cliente en taller', 34), 108, gY + 7.7);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(cleanText((vehMeta.label || '') + ' — ' + (order.modelo || 'Sin especificar'), 42), 17, gY + rowH + 7.7);
    doc.text(cleanText(order.clientWa || '-', 28), 108, gY + rowH + 7.7);

    var kmLabel = order.km === null || order.km === '' || order.km === undefined ? 'No informado' : Number(order.km).toLocaleString('es-AR') + ' km';
    var fuelMap = { 10: 'Reserva', 25: '1/4 tanque', 50: '1/2 tanque', 75: '3/4 tanque', 100: 'Lleno' };
    var fuelLabel = fuelMap[order.fuel] || (String(order.fuel || 50) + '%');
    doc.text(cleanText(kmLabel + '   |   Combustible: ' + fuelLabel, 44), 17, gY + rowH * 2 + 7.7);

    var billTxt = order.billingMode === 'seguro' ? 'Seguro: ' + (order.insurer || 'A confirmar') : 'Particular';
    var billFull = cleanText(billTxt + '   |   Entrega: ' + (order.deliveryEta || 'A confirmar'));
    doc.setFontSize(billFull.length > 46 ? 7.4 : 9);
    var billLines = doc.splitTextToSize(billFull, 86).slice(0, 2);
    if (billLines.length > 1) {
      doc.text(billLines, 108, gY + rowH * 2 + 6.2);
    } else {
      doc.text(billLines[0] || '', 108, gY + rowH * 2 + 7.7);
    }
    doc.setFontSize(9);

    // =========================================================================
    // SECCIÓN 2 — CROQUIS TÉCNICO LIMPIO + TABLA DE DETALLES PREEXISTENTES
    // =========================================================================
    var y2 = gY + rowH * 3 + 5;
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(14, y2, 182, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('2. ESTADO EXTERIOR DE CARROCERÍA E INVENTARIO AL INGRESO', 17, y2 + 4.2);

    var diagY = y2 + 8;
    drawTechnicalVehicleDiagram(doc, 14, diagY, 68, 68, order.vehicleType, order.pins || []);

    // Tabla derecha de detalles marcados
    var tx0 = 86;
    var tw0 = 110;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.rect(tx0, diagY, tw0, 5.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(51, 65, 85);
    doc.text('#', tx0 + 2.5, diagY + 4);
    doc.text('VISTA / ZONA', tx0 + 8.5, diagY + 4);
    doc.text('DETALLE OBSERVADO', tx0 + 52, diagY + 4);

    var pins = order.pins || [];
    var curRowY = diagY + 5.8;
    if (!pins.length) {
      doc.rect(tx0, curRowY, tw0, 8, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(100, 116, 139);
      doc.text('Sin detalles ni daños exteriores asentados al momento de recibir.', tx0 + 3, curRowY + 5.2);
      curRowY += 8;
    } else {
      for (var i = 0; i < Math.min(pins.length, 7); i++) {
        var p = pins[i];
        var dt = (FT.DAMAGE_TYPES || []).find(function (d) { return d.id === p.type; }) || { label: 'Detalle' };
        var vwName = FT.getViewLabel ? FT.getViewLabel(p.view) : 'Vista';
        var descFull = dt.label + (p.note ? ' (' + p.note + ')' : '');
        doc.setDrawColor(226, 232, 240);
        doc.rect(tx0, curRowY, tw0, 5.4, 'D');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(15, 23, 42);
        doc.text(String(i + 1), tx0 + 2.5, curRowY + 3.8);
        doc.setFont('helvetica', 'normal');
        doc.text(cleanText(vwName + ' · ' + (p.zone || ''), 30), tx0 + 8.5, curRowY + 3.8);
        doc.text(cleanText(descFull, 48), tx0 + 54, curRowY + 3.8);
        curRowY += 5.4;
      }
      if (pins.length > 7) {
        doc.setFontSize(6.6);
        doc.setTextColor(100, 116, 139);
        doc.text('+ ' + (pins.length - 7) + ' observación(es) adicional(es).', tx0 + 2.5, curRowY + 3.8);
        curRowY += 4.5;
      }
    }

    // Elementos recibidos + alertas debajo de la tabla
    var invTop = Math.max(curRowY + 4, diagY + 46);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(51, 65, 85);
    doc.text('ELEMENTOS VERIFICADOS:', tx0, invTop);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(15, 23, 42);
    var belTxt = (order.belongings && order.belongings.length) ? order.belongings.join('  ·  ') : 'Ninguno declarado';
    doc.text(doc.splitTextToSize(cleanText(belTxt, 140), tw0), tx0, invTop + 4.3);

    var alerts = [];
    if (order.dirtyVehicle) alerts.push('Vehículo ingresa sucio/mojado (sujeto a revisión tras lavado)');
    if (order.dashWarning) alerts.push('Testigo luminoso encendido en tablero al ingreso');
    if (alerts.length) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(180, 83, 9);
      doc.text(doc.splitTextToSize(cleanText('NOTA: ' + alerts.join(' | ')), tw0), tx0, invTop + 12.2);
    }

    // =========================================================================
    // SECCIÓN 3 — TRABAJO SOLICITADO, PRESUPUESTO, SEÑA Y SALDO
    // =========================================================================
    var y3 = diagY + 74;
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(14, y3, 182, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text('3. DETALLE DE TRABAJOS Y LIQUIDACIÓN ESTIMADA', 17, y3 + 4.2);

    doc.setFillColor(255, 255, 255);
    doc.rect(14, y3 + 6, 182, 16, 'D');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(100, 116, 139);
    doc.text('DESCRIPCIÓN DE TAREAS A REALIZAR', 17, y3 + 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(doc.splitTextToSize(cleanText(order.workDesc || 'Revisión y presupuesto en taller', 170), 176), 17, y3 + 15);

    // 3 Cajas financieras claras: Presupuesto | Seña | Saldo
    var finY = y3 + 22;
    var priceNum = Math.max(0, Number(order.workPrice) || 0);
    var depNum = Math.max(0, Number(order.depositAmount) || 0);
    var balNum = Math.max(0, priceNum - depNum);

    doc.setFillColor(248, 250, 252);
    doc.rect(14, finY, 60.6, 12, 'FD');
    doc.rect(74.6, finY, 60.6, 12, 'FD');
    doc.setFillColor(239, 246, 255);
    doc.rect(135.2, finY, 60.8, 12, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text('PRESUPUESTO ESTIMADO', 17, finY + 4);
    doc.text(curCfg.depositLabel.toUpperCase() + ' RECIBIDA', 78, finY + 4);
    doc.setTextColor(29, 78, 216);
    doc.text('SALDO PENDIENTE', 138.5, finY + 4);

    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(priceNum > 0 ? FT.formatMoney(priceNum, cur) : 'A confirmar', 17, finY + 9.5);
    doc.text(FT.formatMoney(depNum, cur), 78, finY + 9.5);
    doc.setTextColor(29, 78, 216);
    doc.text(priceNum > 0 ? FT.formatMoney(balNum, cur) : 'A confirmar', 138.5, finY + 9.5);

    if (tenant && tenant.alias) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(100, 116, 139);
      doc.text(cleanText('Datos para transferencia / ' + curCfg.depositLabel.toLowerCase() + ':  ' + tenant.alias), 14, finY + 16.5);
    }

    // =========================================================================
    // SECCIÓN 4 — CONFORMIDAD Y FIRMAS
    // =========================================================================
    var legY = finY + 20;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.rect(14, legY, 182, 14, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(71, 85, 105);
    var legalNote = cleanText(
      (tenant && tenant.legalClause) ||
        'El cliente deja constancia de que el estado exterior de carrocería, kilometraje, nivel de combustible y elementos declarados arriba corresponden al ingreso real del vehículo.'
    );
    doc.text(doc.splitTextToSize(legalNote, 176), 17, legY + 5);

    var sigY = legY + 18;
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(14, sigY, 88, 36, 1.5, 1.5, 'D');
    doc.roundedRect(108, sigY, 88, 36, 1.5, 1.5, 'D');

    if (order.signatureDataUrl && String(order.signatureDataUrl).indexOf('data:image/') === 0) {
      try {
        doc.addImage(order.signatureDataUrl, 'PNG', 20, sigY + 2, 76, 22);
      } catch (e) {}
    }
    doc.setDrawColor(148, 163, 184);
    doc.line(22, sigY + 26, 94, sigY + 26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    doc.text(cleanText(order.clientName || 'Firma del Cliente', 34), 58, sigY + 30.5, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text('Conformidad de Ingreso', 58, sigY + 34, { align: 'center' });

    // Sello limpio del Taller
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(cleanText((tenant && tenant.businessName) || 'Taller', 30), 152, sigY + 13, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Recepción de Vehículo · ' + String(order.status || 'Ingresado'), 152, sigY + 18.5, { align: 'center' });
    doc.setDrawColor(148, 163, 184);
    doc.line(118, sigY + 26, 186, sigY + 26);
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text('Responsable de Taller  |  Orden ' + String(order.code || ''), 152, sigY + 31, { align: 'center' });

    drawFooter(doc, tenant, order, 1, totalPages);

    // =========================================================================
    // HOJA 2 — REGISTRO FOTOGRÁFICO REAL (SÓLO SI SE CARGARON FOTOS EN MEMORIA)
    // =========================================================================
    if (safePhotos.length > 0) {
      var photoTitles = ['FOTO 1 · FRENTE', 'FOTO 2 · ATRÁS', 'FOTO 3 · LATERAL IZQ.', 'FOTO 4 · LATERAL DER.'];
      doc.addPage();
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, 210, 297, 'F');

      doc.setFillColor(15, 23, 42);
      doc.rect(14, 10, 182, 16, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(cleanText('ANEXO FOTOGRÁFICO DE INGRESO  —  ' + (order.patente || '') + ' (' + (order.code || '') + ')'), 18, 20);

      var slots = [
        [14, 34],
        [108, 34],
        [14, 122],
        [108, 122],
      ];
      safePhotos.forEach(function (item, k) {
        var pos = slots[k];
        if (!pos) return;
        try {
          doc.addImage(item.dataUrl, 'JPEG', pos[0], pos[1], 88, 66);
          doc.setDrawColor(203, 213, 225);
          doc.rect(pos[0], pos[1], 88, 66, 'D');
          doc.setFillColor(241, 245, 249);
          doc.rect(pos[0], pos[1] + 66, 88, 7, 'FD');
          doc.setTextColor(15, 23, 42);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.text(photoTitles[item.idx] || 'FOTO DE INGRESO', pos[0] + 3, pos[1] + 70.8);
        } catch (e) {}
      });

      drawFooter(doc, tenant, order, 2, totalPages);
    }

    var safePlate = String(order.patente || 'VEHICULO').replace(/[^A-Za-z0-9_-]/g, '').toUpperCase() || 'VEHICULO';
    var fileName = 'Orden_' + String(order.code || 'ORD') + '_' + safePlate + '.pdf';
    triggerReliablePdfDownload(doc, fileName);
    return fileName;
  };
})(window);
