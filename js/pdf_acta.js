/* ==========================================================================
   TallerSeguro Pro — Generador A4 Legal Ejecutivo (Nivel Concesionaria Oficial)
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});

  function imageElToDataUrl(imgEl, maxW, maxH) {
    try {
      if (!imgEl || !imgEl.complete || !imgEl.naturalWidth) return '';
      var c = document.createElement('canvas');
      c.width = maxW || imgEl.naturalWidth;
      c.height = maxH || imgEl.naturalHeight;
      var ctx = c.getContext('2d');
      ctx.drawImage(imgEl, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.88);
    } catch (e) {
      return '';
    }
  }

  function safeAscii(str) {
    return String(str || '')
      .replace(/[—–]/g, '-')
      .replace(/[•·]/g, '·');
  }

  function buildVerificationId(acta) {
    var seed = String(acta.code || 'TS') + '|' + String(acta.patente || '') + '|' + String(acta.km || 0);
    var hash = 2166136261;
    for (var i = 0; i < seed.length; i++) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    var hex = (hash >>> 0).toString(16).toUpperCase();
    while (hex.length < 8) hex = '0' + hex;
    return 'TS-V5-' + hex;
  }

  function hexToRgb(hex) {
    var clean = String(hex || '#D9380E').replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    if (isNaN(n)) return [217, 56, 14];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function renderDiagramPng(acta) {
    var c = document.createElement('canvas');
    c.width = 560;
    c.height = 840;
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#0E1015';
    ctx.fillRect(0, 0, 560, 840);

    // Subtle technical crosshairs
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(280, 20); ctx.lineTo(280, 820); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20, 420); ctx.lineTo(540, 420); ctx.stroke();

    var domImg = document.getElementById('vehicle-stage-img');
    var drawnPhoto = false;
    if (domImg && domImg.complete && domImg.naturalWidth > 0) {
      try {
        var nw = domImg.naturalWidth;
        var nh = domImg.naturalHeight;
        var scale = Math.min(560 / nw, 840 / nh);
        var dw = Math.round(nw * scale);
        var dh = Math.round(nh * scale);
        var dx = Math.round((560 - dw) / 2);
        var dy = Math.round((840 - dh) / 2);
        ctx.drawImage(domImg, dx, dy, dw, dh);
        drawnPhoto = true;
      } catch (e) {}
    }

    if (!drawnPhoto) {
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(140, 120, 280, 600, 68);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FRENTE', 280, 34);
    ctx.fillText('ATRAS', 280, 816);

    var pins = acta.pins || [];
    for (var i = 0; i < pins.length; i++) {
      var pin = pins[i];
      var px = (pin.xPct / 100) * 560;
      var py = (pin.yPct / 100) * 840;
      var dt =
        TS.DAMAGE_TYPES.find(function (d) {
          return d.id === pin.type;
        }) || TS.DAMAGE_TYPES[0];
      ctx.fillStyle = dt.color;
      ctx.beginPath();
      ctx.arc(px, py, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), px, py);
    }

    return c.toDataURL('image/jpeg', 0.9);
  }

  function drawExecutiveFooter(doc, tenant, acta, pageNum, totalPages) {
    doc.setDrawColor(210, 214, 222);
    doc.setLineWidth(0.3);
    doc.line(14, 281, 196, 281);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(100, 110, 125);
    doc.text(
      safeAscii('Constancia digital emitida por ' + ((tenant && tenant.businessName) || 'TallerSeguro Pro') + '  |  Folio ' + (acta.code || '') + '  |  Verificacion ' + buildVerificationId(acta)),
      14,
      286
    );
    doc.setFont('helvetica', 'bold');
    doc.text('Pagina ' + pageNum + ' de ' + totalPages, 196, 286, { align: 'right' });
  }

  TS.exportActaPdf = function (acta, tenant) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('jsPDF no cargado');
    }

    var doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var cur = (tenant && tenant.currency) || 'ARS';
    var curCfg = TS.CURRENCY_CFG[cur] || TS.CURRENCY_CFG.ARS;
    var accent = hexToRgb((tenant && tenant.brandColor) || '#D9380E');
    var vehMeta = TS.getVehicleMeta ? TS.getVehicleMeta(acta.vehicleType) : null;
    var verifId = buildVerificationId(acta);

    // Pre-collect valid Page 2 inspection photos so page count (1 vs 2) is exact
    var loadedImgs = Array.prototype.slice.call(document.querySelectorAll('#photos-grid-4 img'));
    var validDataUrls = [];
    for (var pi = 0; pi < 4; pi++) {
      var rawSrc = (acta.photos && acta.photos[pi]) || '';
      if (rawSrc && rawSrc.indexOf('data:image/') === 0) {
        validDataUrls.push({ idx: pi, url: rawSrc });
      } else if (loadedImgs[pi]) {
        var conv = imageElToDataUrl(loadedImgs[pi], 640, 480);
        if (conv) validDataUrls.push({ idx: pi, url: conv });
      }
    }
    var totalPages = validDataUrls.length ? 2 : 1;

    // =========================================================================
    // PAGE 1 — EXECUTIVE MASTHEAD (CONCESIONARIA OFICIAL STYLE)
    // =========================================================================
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');

    // Deep Architectural Carbon vertical accent bar + thin accent rule
    doc.setFillColor(17, 19, 23);
    doc.rect(0, 0, 6, 30, 'F');
    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.rect(0, 29.5, 210, 0.9, 'F');

    // Optional real workshop logo or clean vector crest box
    var logoX = 14;
    var hasLogo = tenant && tenant.logoDataUrl && String(tenant.logoDataUrl).indexOf('data:image/') === 0;
    if (hasLogo) {
      try {
        doc.addImage(tenant.logoDataUrl, 'PNG', logoX, 7, 16, 16);
        logoX = 34;
      } catch (e) {
        hasLogo = false;
      }
    }
    if (!hasLogo) {
      doc.setFillColor(17, 19, 23);
      doc.roundedRect(14, 7, 14, 14, 2, 2, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      var initials = String((tenant && tenant.businessName) || 'TS')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(function (w) { return w[0].toUpperCase(); })
        .join('') || 'TS';
      doc.text(initials, 21, 15.5, { align: 'center' });
      logoX = 32;
    }

    doc.setTextColor(accent[0], accent[1], accent[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text('ACTA OFICIAL DE RECEPCION VEHICULAR Y ORDEN DE TRABAJO', logoX, 9.5);

    doc.setTextColor(17, 19, 23);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14.5);
    doc.text(safeAscii((tenant && tenant.businessName) || 'TallerSeguro Pro'), logoX, 16.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4);
    doc.setTextColor(92, 100, 114);
    doc.text(
      safeAscii(String((tenant && tenant.city) || '') + '  |  WhatsApp: ' + String((tenant && tenant.whatsapp) || '') + '  |  Moneda: ' + curCfg.code),
      logoX,
      22.5
    );

    // Right Folio Box
    doc.setFillColor(246, 245, 241);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(142, 6, 54, 20.5, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 110, 125);
    doc.text('FOLIO DE CONTROL', 193, 10.5, { align: 'right' });
    doc.setFontSize(11);
    doc.setTextColor(17, 19, 23);
    doc.text(String(acta.code || 'TS-0001'), 193, 16.2, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(80, 88, 100);
    doc.text(String(acta.dateLabel || '') + ' ' + String(acta.timeLabel || '') + ' hs', 193, 20.8, { align: 'right' });
    doc.text('ID: ' + verifId, 193, 24.6, { align: 'right' });

    // =========================================================================
    // 2-COLUMN STRUCTURED VEHICLE & CLIENT TECHNICAL DATASHEET
    // =========================================================================
    doc.setDrawColor(210, 214, 222);
    doc.setLineWidth(0.25);
    doc.setFillColor(246, 245, 241);
    doc.rect(14, 34, 182, 6.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(17, 19, 23);
    doc.text('1. IDENTIFICACION DEL VEHICULO Y DATOS DEL TITULAR', 17, 38.4);

    doc.setFillColor(255, 255, 255);
    doc.rect(14, 40.2, 182, 26, 'FD');
    doc.line(105, 40.2, 105, 66.2); // Center divider
    doc.line(14, 48.8, 196, 48.8);
    doc.line(14, 57.5, 196, 57.5);

    var pLabel = curCfg.plateLabel.replace(' *', '').toUpperCase();
    // Row 1
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(105, 114, 128);
    doc.text(pLabel, 17, 43.8);
    doc.text('TITULAR / RESPONSABLE', 108, 43.8);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(17, 19, 23);
    doc.text(safeAscii(String(acta.patente || 'SIN PATENTE').toUpperCase()), 17, 47.4);
    doc.text(safeAscii(acta.clientName || 'Cliente en mostrador'), 108, 47.4);

    // Row 2
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(105, 114, 128);
    doc.text('MARCA / MODELO', 17, 52.4);
    doc.text('CARROCERIA / SEGMENTO', 108, 52.4);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8); doc.setTextColor(17, 19, 23);
    doc.text(safeAscii(acta.modelo || 'No especificado'), 17, 56);
    doc.text(safeAscii((vehMeta && vehMeta.specTag) || acta.vehicleType || 'Sedan'), 108, 56);

    // Row 3: Mileage + Vector Fuel Gauge Bar + Client WA / Status
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(105, 114, 128);
    doc.text('KILOMETRAJE Y COMBUSTIBLE', 17, 61);
    doc.text('WHATSAPP Y ESTADO DE INGRESO', 108, 61);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.8); doc.setTextColor(17, 19, 23);
    doc.text(Number(acta.km || 0).toLocaleString('es-AR') + ' km', 17, 64.6);

    // Vector Fuel Bar E [████░░] F
    var fuelPct = Math.max(0, Math.min(100, Number(acta.fuel || 0)));
    doc.setFontSize(7); doc.setTextColor(90, 98, 112);
    doc.text('E', 48, 64.5);
    doc.setDrawColor(180, 186, 196);
    doc.setFillColor(235, 238, 242);
    doc.rect(52, 61.9, 32, 3, 'FD');
    doc.setFillColor(accent[0], accent[1], accent[2]);
    doc.rect(52, 61.9, Math.max(0.5, (32 * fuelPct) / 100), 3, 'F');
    doc.text('F (' + fuelPct + '%)', 86, 64.5);

    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.6); doc.setTextColor(17, 19, 23);
    doc.text(safeAscii((acta.clientWa || '-') + '  |  Estado: ' + (acta.status || 'Ingresado')), 108, 64.6);

    // =========================================================================
    // 2. VISUAL INSPECTION MAP + 3D SNAPSHOT + DAMAGE TABLE + INVENTORY
    // =========================================================================
    doc.setFillColor(246, 245, 241);
    doc.setDrawColor(210, 214, 222);
    doc.rect(14, 70, 182, 6.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(17, 19, 23);
    doc.text('2. RELEVAMIENTO VISUAL DE CARROCERIA E INVENTARIO VERIFICADO', 17, 74.4);

    // Left: Orthographic Damage Diagram
    var diagImg = renderDiagramPng(acta);
    doc.addImage(diagImg, 'JPEG', 14, 78.5, 56, 84);
    doc.setDrawColor(195, 200, 210);
    doc.rect(14, 78.5, 56, 84);

    // Color Legend strip beneath diagram
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(90, 98, 112);
    doc.text('R: Rayon  |  A: Abolladura  |  V: Vidrio  |  F: Faltante', 14, 166);

    // Right Top: Structured Damage Table (narrowed slightly if 3D snapshot present)
    var has3dSnap = !!(acta.snapshot3d && String(acta.snapshot3d).indexOf('data:image/') === 0);
    var tblX = 75;
    var tblW = has3dSnap ? 81 : 121;

    if (has3dSnap) {
      try {
        doc.addImage(acta.snapshot3d, 'JPEG', 160, 78.5, 36, 33);
        doc.setDrawColor(195, 200, 210);
        doc.rect(160, 78.5, 36, 33);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(90, 98, 112);
        doc.text('VISTA 3D 360° CAPTURADA', 178, 115, { align: 'center' });
      } catch (e) {}
    }

    doc.setFillColor(240, 242, 246);
    doc.setDrawColor(210, 214, 222);
    doc.rect(tblX, 78.5, tblW, 6, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(55, 65, 81);
    doc.text('#', tblX + 3, 82.6);
    doc.text('TIPO DE DANO', tblX + 10, 82.6);
    doc.text('PANEL / ZONA', tblX + tblW * 0.56, 82.6);

    var pins = acta.pins || [];
    var rowY = 84.5;
    if (!pins.length) {
      doc.setDrawColor(222, 226, 232);
      doc.rect(tblX, rowY, tblW, 9, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 110, 125);
      doc.text('Sin marcas exteriores registradas al ingreso.', tblX + 4, rowY + 5.8);
      rowY += 9;
    } else {
      for (var i = 0; i < Math.min(pins.length, 6); i++) {
        var dt =
          TS.DAMAGE_TYPES.find(function (d) {
            return d.id === pins[i].type;
          }) || TS.DAMAGE_TYPES[0];
        doc.setDrawColor(222, 226, 232);
        doc.rect(tblX, rowY, tblW, 5.8, 'D');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(7.6); doc.setTextColor(17, 19, 23);
        doc.text(String(i + 1), tblX + 3, rowY + 4);
        doc.setFont('helvetica', 'normal');
        doc.text(safeAscii(dt.label), tblX + 10, rowY + 4);
        doc.text(safeAscii(pins[i].zone || '-'), tblX + tblW * 0.56, rowY + 4);
        rowY += 5.8;
      }
      if (pins.length > 6) {
        doc.setFontSize(7.2); doc.setTextColor(100, 110, 125);
        doc.text('+ ' + (pins.length - 6) + ' marca(s) adicionales registradas.', tblX + 3, rowY + 4);
        rowY += 5.5;
      }
    }

    // Right Bottom: Formal 2-Col Verified Inventory Checklist [✓] / [ ]
    var invY = Math.max(122, rowY + 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(17, 19, 23);
    doc.text('INVENTARIO DE PERTENENCIAS AL INGRESO', tblX, invY);

    var checklistItems =
      acta.allBelongings && acta.allBelongings.length
        ? acta.allBelongings
        : (TS.BELONGINGS || []).map(function (b) {
            return {
              label: b.label,
              checked: (acta.belongings || []).indexOf(b.label) !== -1,
            };
          });

    var colW = 60;
    for (var bi = 0; bi < checklistItems.length; bi++) {
      var colIdx = bi % 2;
      var rowIdx = Math.floor(bi / 2);
      var bx = tblX + colIdx * colW;
      var by = invY + 4 + rowIdx * 7;
      var item = checklistItems[bi];

      doc.setDrawColor(item.checked ? 21 : 170, item.checked ? 128 : 176, item.checked ? 61 : 186);
      doc.setFillColor(item.checked ? 21 : 255, item.checked ? 128 : 255, item.checked ? 61 : 255);
      doc.rect(bx, by, 3.4, 3.4, 'FD');
      if (item.checked) {
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.55);
        doc.line(bx + 0.7, by + 1.8, bx + 1.4, by + 2.6);
        doc.line(bx + 1.4, by + 2.6, bx + 2.8, by + 0.9);
        doc.setLineWidth(0.25);
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(item.checked ? 17 : 120, item.checked ? 19 : 126, item.checked ? 23 : 136);
      doc.text(safeAscii(item.label), bx + 5.2, by + 2.8);
    }

    // =========================================================================
    // 3. FORMAL BUDGET & WORK ORDER TABLE
    // =========================================================================
    doc.setFillColor(246, 245, 241);
    doc.setDrawColor(210, 214, 222);
    doc.rect(14, 172, 182, 6.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(17, 19, 23);
    doc.text('3. DETALLE DE TAREAS SOLICITADAS Y PRESUPUESTO ESTIMADO', 17, 176.4);
    doc.text('IMPORTE', 193, 176.4, { align: 'right' });

    doc.setFillColor(255, 255, 255);
    doc.rect(14, 178.2, 182, 17.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 19, 23);
    doc.text(safeAscii(acta.workDesc || 'Revision general y diagnostico'), 17, 185.2);

    var priceTxt = acta.workPrice > 0 ? TS.formatMoney(acta.workPrice, cur) : 'A confirmar tras diagnostico';
    doc.setFontSize(10.5);
    doc.setTextColor(accent[0], accent[1], accent[2]);
    doc.text(safeAscii(priceTxt), 193, 185.4, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(100, 110, 125);
    var aliasTxt = tenant && tenant.alias ? '  |  Alias/Pago: ' + tenant.alias : '';
    doc.text(safeAscii('Valores sujetos a verificacion tecnica durante desarme.' + aliasTxt), 17, 192.2);

    // =========================================================================
    // 4. LEGAL CONFORMITY CLAUSE & DUAL SIGNATURES / STAMP
    // =========================================================================
    doc.setFillColor(249, 249, 247);
    doc.setDrawColor(215, 218, 224);
    doc.rect(14, 200, 182, 18, 'FD');
    doc.setFillColor(17, 19, 23);
    doc.rect(14, 200, 1.5, 18, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(60, 66, 77);
    var legalTxt = safeAscii(
      (tenant && tenant.legalClause) ||
        'El titular o autorizado certifica que las marcas exteriores, kilometraje, combustible y pertenencias declaradas coinciden con el ingreso real del vehiculo al taller.'
    );
    doc.text(doc.splitTextToSize(legalTxt, 174), 18.5, 205.5);

    // Left: Customer Signature Box
    doc.setDrawColor(195, 200, 210);
    doc.roundedRect(14, 223, 88, 49, 2, 2, 'D');
    if (acta.signatureDataUrl) {
      try {
        doc.addImage(acta.signatureDataUrl, 'PNG', 18, 225.5, 80, 30);
      } catch (e) {}
    }
    doc.setDrawColor(160, 166, 176);
    doc.line(20, 258, 96, 258);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(17, 19, 23);
    doc.text(safeAscii(acta.clientName || 'Titular / Autorizado'), 58, 263, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.2); doc.setTextColor(100, 110, 125);
    doc.text('Firma de Conformidad al Ingreso  |  ' + String(acta.dateLabel || ''), 58, 268, { align: 'center' });

    // Right: Workshop Reception & Circular Vector Stamp
    doc.setDrawColor(195, 200, 210);
    doc.roundedRect(108, 223, 88, 49, 2, 2, 'D');
    // Circular official workshop rubber stamp
    var stX = 174;
    var stY = 242;
    doc.setDrawColor(accent[0], accent[1], accent[2]);
    doc.setLineWidth(0.5);
    doc.circle(stX, stY, 12.5, 'D');
    doc.setLineWidth(0.2);
    doc.circle(stX, stY, 10.6, 'D');
    doc.setTextColor(accent[0], accent[1], accent[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.4);
    doc.text('RECIBIDO', stX, stY - 4.2, { align: 'center' });
    doc.text('CONFORME', stX, stY - 1.2, { align: 'center' });
    doc.setFontSize(5.8);
    doc.text(String(acta.code || ''), stX, stY + 2.8, { align: 'center' });
    doc.setFontSize(5);
    doc.text(safeAscii(String((tenant && tenant.city) || '').toUpperCase().slice(0, 14)), stX, stY + 6.2, { align: 'center' });

    doc.setTextColor(17, 19, 23);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(safeAscii(((tenant && tenant.businessName) || 'Taller').slice(0, 28)), 113, 237);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(80, 88, 100);
    doc.text('Recepcion Tecnica Autorizada', 113, 244);
    doc.text('Control: ' + String(acta.code || ''), 113, 251);
    doc.text('Verif.: ' + verifId, 113, 257);

    drawExecutiveFooter(doc, tenant, acta, 1, totalPages);

    // =========================================================================
    // PAGE 2 — CERTIFIED PHOTOGRAPHIC ANNEX (WHEN PHOTOS PRESENT)
    // =========================================================================
    if (validDataUrls.length) {
      var labels = ['ANGULO 01 · FRENTE', 'ANGULO 02 · ATRAS', 'ANGULO 03 · LATERAL IZQ.', 'ANGULO 04 · LATERAL DER.'];
      doc.addPage();
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, 210, 297, 'F');
      doc.setFillColor(17, 19, 23);
      doc.rect(0, 0, 6, 26, 'F');
      doc.setFillColor(accent[0], accent[1], accent[2]);
      doc.rect(0, 25.5, 210, 0.9, 'F');

      doc.setTextColor(accent[0], accent[1], accent[2]);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5);
      doc.text('ANEXO FOTOGRAFICO CERTIFICADO DE RESPALDO', 14, 10);
      doc.setTextColor(17, 19, 23);
      doc.setFontSize(13.5);
      doc.text(safeAscii(((tenant && tenant.businessName) || 'Taller') + '  |  Folio ' + String(acta.code || '')), 14, 17);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(92, 100, 114);
      doc.text(safeAscii(pLabel + ': ' + String(acta.patente || '') + '  |  Vehiculo: ' + String(acta.modelo || '')), 14, 22.5);

      var coords = [
        [14, 34],
        [108, 34],
        [14, 122],
        [108, 122],
      ];
      validDataUrls.forEach(function (item, k) {
        var pos = coords[k];
        if (!pos) return;
        try {
          doc.addImage(item.url, 'JPEG', pos[0], pos[1], 88, 66);
          doc.setDrawColor(195, 200, 210);
          doc.rect(pos[0], pos[1], 88, 66);
          doc.setFillColor(17, 19, 23);
          doc.rect(pos[0], pos[1] + 66, 88, 7.5, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.text(safeAscii(labels[item.idx] || 'FOTO RESPALDO'), pos[0] + 3, pos[1] + 71.2);
        } catch (e) {}
      });

      drawExecutiveFooter(doc, tenant, acta, 2, totalPages);
    }

    var safePlate = String(acta.patente || 'VEHICULO').replace(/[^A-Za-z0-9_-]/g, '').toUpperCase() || 'VEHICULO';
    var fileName = 'Acta_' + String(acta.code || 'TS-0001') + '_' + safePlate + '.pdf';
    doc.save(fileName);
    return fileName;
  };
})(window);
