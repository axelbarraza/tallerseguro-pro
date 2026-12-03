/* ==========================================================================
   TallerSeguro Pro — Generador A4 Legal Ejecutivo (Multi-Vista Fotográfica)
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});

  // Pre-cache every vehicle x angle studio photo so Patio re-downloads never depend on active DOM!
  var preloadedViewImgs = {};
  (TS.VEHICLE_TYPES || []).forEach(function (v) {
    var views = v.views || { top: v.img };
    Object.keys(views).forEach(function (vw) {
      try {
        var im = new Image();
        im.src = views[vw];
        preloadedViewImgs[v.id + '_' + vw] = im;
      } catch (e) {}
    });
  });

  function imageElToDataUrl(imgEl, maxW, maxH) {
    try {
      if (!imgEl || !imgEl.complete || !imgEl.naturalWidth) return '';
      var c = document.createElement('canvas');
      c.width = maxW || imgEl.naturalWidth;
      c.height = maxH || imgEl.naturalHeight;
      c.getContext('2d').drawImage(imgEl, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.88);
    } catch (e) {
      return '';
    }
  }

  function resolveUrlToDataUrl(url) {
    try {
      var imgs = document.querySelectorAll('#photos-grid-4 img');
      for (var i = 0; i < imgs.length; i++) {
        if (imgs[i].getAttribute('src') === url) {
          var d = imageElToDataUrl(imgs[i], 640, 480);
          if (d) return d;
        }
      }
    } catch (e) {}
    return '';
  }

  function cleanPdfText(str, maxLen) {
    var txt = String(str || '')
      .replace(/[—–]/g, '-')
      .replace(/[•·]/g, '·');
    if (maxLen && txt.length > maxLen) {
      return txt.slice(0, maxLen - 1) + '…';
    }
    return txt;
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
    var clean = String(hex || '#8CE000').replace('#', '');
    if (clean.length === 3) {
      clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    var n = parseInt(clean, 16);
    if (isNaN(n)) return [140, 224, 0];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // Darken vivid highlighter shades (like #8CE000) for crisp legibility on white A4 paper
  function toPrintInk(rgb) {
    var lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    if (lum > 0.55) {
      return [Math.round(rgb[0] * 0.42), Math.round(rgb[1] * 0.52), Math.round(rgb[2] * 0.42)];
    }
    return rgb;
  }

  function renderDiagramPng(acta, viewId) {
    var vNorm = TS.normalizeViewId ? TS.normalizeViewId(viewId || 'top') : 'top';
    var isTop = vNorm === 'top';
    var cw = isTop ? 560 : 640;
    var ch = isTop ? 840 : 480;

    var c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#080A0D';
    ctx.fillRect(0, 0, cw, ch);

    var normType = TS.normalizeVehicleId ? TS.normalizeVehicleId(acta.vehicleType) : 'auto';
    var cachedImg = preloadedViewImgs[normType + '_' + vNorm] || preloadedViewImgs[normType + '_top'];
    var domImg = document.getElementById('vehicle-stage-img');
    var srcImg =
      cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0
        ? cachedImg
        : domImg && domImg.complete && domImg.naturalWidth > 0
        ? domImg
        : null;

    var drawnPhoto = false;
    if (srcImg) {
      try {
        var nw = srcImg.naturalWidth;
        var nh = srcImg.naturalHeight;
        var scale = Math.min(cw / nw, ch / nh);
        var dw = Math.round(nw * scale);
        var dh = Math.round(nh * scale);
        var dx = Math.round((cw - dw) / 2);
        var dy = Math.round((ch - dh) / 2);
        ctx.drawImage(srcImg, dx, dy, dw, dh);
        drawnPhoto = true;
      } catch (e) {}
    }

    if (!drawnPhoto) {
      ctx.fillStyle = '#1E242E';
      ctx.fillRect(80, 80, cw - 160, ch - 160);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    var viewLabel = TS.getViewLabel ? TS.getViewLabel(vNorm).toUpperCase() : 'ARRIBA';
    ctx.fillText('VISTA: ' + viewLabel, cw / 2, 26);

    var pins = acta.pins || [];
    for (var i = 0; i < pins.length; i++) {
      var pin = pins[i];
      var pinView = TS.normalizeViewId ? TS.normalizeViewId(pin.view) : 'top';
      if (pinView !== vNorm) continue;
      var px = (pin.xPct / 100) * cw;
      var py = (pin.yPct / 100) * ch;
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
      cleanPdfText('Constancia digital emitida por ' + ((tenant && tenant.businessName) || 'TallerSeguro Pro') + '  |  Folio ' + (acta.code || '') + '  |  Verificación ' + buildVerificationId(acta)),
      14,
      286
    );
    doc.setFont('helvetica', 'bold');
    doc.text('Página ' + pageNum + ' de ' + totalPages, 196, 286, { align: 'right' });
  }

  TS.exportActaPdf = function (acta, tenant) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('jsPDF no cargado');
    }

    var doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var cur = (tenant && tenant.currency) || 'ARS';
    var curCfg = TS.CURRENCY_CFG[cur] || TS.CURRENCY_CFG.ARS;
    var rawAccent = hexToRgb((tenant && tenant.brandColor) || '#8CE000');
    var inkAccent = toPrintInk(rawAccent);
    var vehMeta = TS.getVehicleMeta ? TS.getVehicleMeta(acta.vehicleType) : null;
    var verifId = buildVerificationId(acta);

    var validDataUrls = [];
    for (var pi = 0; pi < 4; pi++) {
      var rawSrc = (acta.photos && acta.photos[pi]) || '';
      if (rawSrc && rawSrc.indexOf('data:image/') === 0) {
        validDataUrls.push({ idx: pi, url: rawSrc });
      } else if (rawSrc) {
        var resolved = resolveUrlToDataUrl(rawSrc);
        if (resolved) validDataUrls.push({ idx: pi, url: resolved });
      }
    }
    var totalPages = validDataUrls.length ? 2 : 1;

    // =========================================================================
    // PAGE 1 — EXECUTIVE MASTHEAD (CONCESIONARIA OFICIAL STYLE)
    // =========================================================================
    doc.setFillColor(255, 255, 255);
    doc.rect(0, 0, 210, 297, 'F');

    doc.setFillColor(12, 14, 18);
    doc.rect(0, 0, 6, 30, 'F');
    doc.setFillColor(rawAccent[0], rawAccent[1], rawAccent[2]);
    doc.rect(0, 29.5, 210, 1.1, 'F');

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
      doc.setFillColor(12, 14, 18);
      doc.roundedRect(14, 7, 14, 14, 1.5, 1.5, 'F');
      doc.setTextColor(rawAccent[0], rawAccent[1], rawAccent[2]);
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

    doc.setTextColor(inkAccent[0], inkAccent[1], inkAccent[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.text('ACTA OFICIAL DE RECEPCIÓN VEHICULAR Y ORDEN DE TRABAJO', logoX, 9.5);

    doc.setTextColor(17, 19, 23);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14.5);
    doc.text(cleanPdfText((tenant && tenant.businessName) || 'TallerSeguro Pro', 38), logoX, 16.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4);
    doc.setTextColor(92, 100, 114);
    doc.text(
      cleanPdfText(String((tenant && tenant.city) || '') + '  |  WhatsApp: ' + String((tenant && tenant.whatsapp) || '') + '  |  Moneda: ' + curCfg.code),
      logoX,
      22.5
    );

    doc.setFillColor(246, 247, 249);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(142, 6, 54, 20.5, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(100, 110, 125);
    doc.text('FOLIO DE CONTROL', 193, 10.5, { align: 'right' });

    doc.setFontSize(12);
    doc.setTextColor(17, 19, 23);
    doc.text(String(acta.code || ''), 193, 16.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(90, 98, 112);
    doc.text(String(acta.dateLabel || '') + ' ' + String(acta.timeLabel || '') + ' hs', 193, 21.3, { align: 'right' });
    doc.text('ID: ' + verifId, 193, 24.8, { align: 'right' });

    // =========================================================================
    // 1. IDENTIFICACIÓN DEL VEHÍCULO Y TITULAR
    // =========================================================================
    doc.setFillColor(245, 246, 248);
    doc.setDrawColor(210, 214, 222);
    doc.rect(14, 34, 182, 6.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(17, 19, 23);
    doc.text('1. IDENTIFICACIÓN DEL VEHÍCULO Y DATOS DEL TITULAR', 17, 38.4);

    doc.setFillColor(255, 255, 255);
    doc.rect(14, 40.2, 91, 9, 'FD');
    doc.rect(105, 40.2, 91, 9, 'FD');
    doc.rect(14, 49.2, 91, 9, 'FD');
    doc.rect(105, 49.2, 91, 9, 'FD');
    doc.rect(14, 58.2, 91, 9, 'FD');
    doc.rect(105, 58.2, 91, 9, 'FD');

    var pLabel = curCfg.plateLabel.replace(' *', '').toUpperCase();
    doc.setFont('helvetica', 'bold'); doc.setFontSize(6.8); doc.setTextColor(100, 110, 125);
    doc.text(pLabel, 17, 43.4);
    doc.text('TITULAR / RESPONSABLE', 108, 43.4);
    doc.text('MARCA / MODELO', 17, 52.4);
    doc.text('ORDEN / ENTREGA', 108, 52.4);
    doc.text('KILOMETRAJE Y COMBUSTIBLE', 17, 61.4);
    doc.text('WHATSAPP Y ESTADO', 108, 61.4);

    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(17, 19, 23);
    doc.text(cleanPdfText(acta.patente || '-', 22), 17, 47.4);
    doc.text(cleanPdfText(acta.clientName || '-', 32), 108, 47.4);

    doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
    var catName = vehMeta ? vehMeta.label : 'Auto';
    doc.text(cleanPdfText((acta.modelo || catName), 36), 17, 56.4);
    var orderTag = acta.billingMode === 'seguro' ? 'Seguro: ' + (acta.insurer || 'A confirmar') : 'Orden Particular';
    doc.text(cleanPdfText(orderTag + ' · Entr: ' + (acta.deliveryEta || 'A confirmar'), 44), 108, 56.4);

    var kmText = acta.km === null || acta.km === undefined ? 'No informado' : Number(acta.km).toLocaleString('es-AR') + ' km';
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.8);
    doc.text(kmText, 17, 65.4);

    var fuelPct = Math.max(0, Math.min(100, Number(acta.fuel) || 0));
    doc.setFontSize(7); doc.setTextColor(90, 98, 112);
    doc.text('E', 50, 64.5);
    doc.setDrawColor(180, 186, 196);
    doc.setFillColor(235, 238, 242);
    doc.rect(54, 61.9, 30, 3, 'FD');
    doc.setFillColor(inkAccent[0], inkAccent[1], inkAccent[2]);
    doc.rect(54, 61.9, Math.max(0.5, (30 * fuelPct) / 100), 3, 'F');
    doc.text('F (' + fuelPct + '%)', 86, 64.5);

    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.6); doc.setTextColor(17, 19, 23);
    doc.text(cleanPdfText((acta.clientWa || '-') + '  |  Estado: ' + (acta.status || 'Ingresado'), 46), 108, 64.6);

    // =========================================================================
    // 2. RELEVAMIENTO VISUAL DE CARROCERÍA E INVENTARIO VERIFICADO
    // =========================================================================
    doc.setFillColor(245, 246, 248);
    doc.setDrawColor(210, 214, 222);
    doc.rect(14, 70, 182, 6.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(17, 19, 23);
    doc.text('2. RELEVAMIENTO VISUAL POR ÁNGULOS E INVENTARIO VERIFICADO', 17, 74.4);

    var pins = acta.pins || [];
    var markedViews = [];
    pins.forEach(function (p) {
      var vId = TS.normalizeViewId ? TS.normalizeViewId(p.view) : 'top';
      if (markedViews.indexOf(vId) === -1) markedViews.push(vId);
    });
    var primaryView = markedViews.indexOf('top') !== -1 ? 'top' : (markedViews[0] || 'top');
    var secondaryView = markedViews.find(function (v) { return v !== primaryView; }) || '';

    var diagImg = renderDiagramPng(acta, primaryView);
    var pBoxH = primaryView === 'top' ? 84 : 42;
    doc.addImage(diagImg, 'JPEG', 14, 78.5, 56, pBoxH);
    doc.setDrawColor(195, 200, 210);
    doc.rect(14, 78.5, 56, pBoxH);

    // Secondary angle photo diagram if marks exist on multiple views
    if (secondaryView && primaryView === 'top') {
      var secImg = renderDiagramPng(acta, secondaryView);
      doc.addImage(secImg, 'JPEG', 156, 78.5, 40, 30);
      doc.setDrawColor(195, 200, 210);
      doc.rect(156, 78.5, 40, 30);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(90, 98, 112);
      doc.text('ÁNGULO SEC.: ' + TS.getViewLabel(secondaryView).toUpperCase(), 176, 111.5, { align: 'center' });
    }

    var legendItems = [
      { lbl: 'Rayón', col: [239, 68, 68], x: 15 },
      { lbl: 'Golpe', col: [245, 158, 11], x: 29 },
      { lbl: 'Vidrio', col: [56, 189, 248], x: 43 },
      { lbl: 'Faltante', col: [168, 85, 247], x: 57 },
    ];
    legendItems.forEach(function (li) {
      doc.setFillColor(li.col[0], li.col[1], li.col[2]);
      doc.circle(li.x, 165.4, 1.15, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(75, 82, 95);
      doc.text(li.lbl, li.x + 2.1, 166.2);
    });

    var hasSec = !!(secondaryView && primaryView === 'top');
    var tblX = 75;
    var tblW = hasSec ? 77 : 121;

    doc.setFillColor(240, 242, 246);
    doc.setDrawColor(210, 214, 222);
    doc.rect(tblX, 78.5, tblW, 5.8, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(55, 65, 81);
    doc.text('#', tblX + 2.5, 82.4);
    doc.text('TIPO DE DAÑO', tblX + 8.5, 82.4);
    doc.text('ÁNGULO / PANEL', tblX + tblW * 0.50, 82.4);

    var rowY = 84.3;
    if (!pins.length) {
      doc.setDrawColor(222, 226, 232);
      doc.rect(tblX, rowY, tblW, 8.5, 'D');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(100, 110, 125);
      doc.text('Sin marcas exteriores registradas al ingreso.', tblX + 3.5, rowY + 5.5);
      rowY += 8.5;
    } else {
      for (var i = 0; i < Math.min(pins.length, 9); i++) {
        var dt =
          TS.DAMAGE_TYPES.find(function (d) {
            return d.id === pins[i].type;
          }) || TS.DAMAGE_TYPES[0];
        var vName = TS.getViewLabel ? TS.getViewLabel(pins[i].view) : 'Arriba';
        doc.setDrawColor(222, 226, 232);
        doc.rect(tblX, rowY, tblW, 5.2, 'D');
        doc.setFont('helvetica', 'bold'); doc.setFontSize(6.7); doc.setTextColor(17, 19, 23);
        doc.text(String(i + 1), tblX + 2.3, rowY + 3.7);
        doc.setFont('helvetica', 'normal');
        doc.text(cleanPdfText(dt.label, hasSec ? 17 : 26), tblX + 7.5, rowY + 3.7);
        doc.text(cleanPdfText(vName + ' · ' + (pins[i].zone || '-'), hasSec ? 21 : 34), tblX + tblW * 0.50, rowY + 3.7);
        rowY += 5.2;
      }
      if (pins.length > 9) {
        doc.setFontSize(6.8); doc.setTextColor(100, 110, 125);
        doc.text('+ ' + (pins.length - 9) + ' marca(s) adicionales registradas.', tblX + 2.5, rowY + 3.6);
        rowY += 4.5;
      }
    }

    var invY = Math.max(120, rowY + 4);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(17, 19, 23);
    doc.text('INVENTARIO DE PERTENENCIAS AL INGRESO', tblX, invY);

    var checklistItems =
      acta.allBelongings && acta.allBelongings.length
        ? acta.allBelongings
        : (TS.getBelongingsFor ? TS.getBelongingsFor(acta.vehicleType) : TS.BELONGINGS || []).map(function (b) {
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
      var by = invY + 3.5 + rowIdx * 6.5;
      var item = checklistItems[bi];

      doc.setDrawColor(item.checked ? 21 : 170, item.checked ? 128 : 176, item.checked ? 61 : 186);
      doc.setFillColor(item.checked ? 21 : 255, item.checked ? 128 : 255, item.checked ? 61 : 255);
      doc.rect(bx, by, 3.2, 3.2, 'FD');
      if (item.checked) {
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.55);
        doc.line(bx + 0.65, by + 1.7, bx + 1.35, by + 2.45);
        doc.line(bx + 1.35, by + 2.45, bx + 2.65, by + 0.85);
        doc.setLineWidth(0.25);
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(item.checked ? 17 : 120, item.checked ? 19 : 126, item.checked ? 23 : 136);
      doc.text(cleanPdfText(item.label, 26), bx + 4.8, by + 2.6);
    }

    var notesList = [];
    if (acta.dirtyVehicle) notesList.push('Ingresa sucio/mojado (pueden existir micro-rayas ocultas)');
    if (acta.dashWarning) notesList.push('Testigo encendido en tablero al ingreso (Check/ABS)');
    if (notesList.length) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.9);
      doc.setTextColor(185, 28, 28);
      doc.text(doc.splitTextToSize(cleanPdfText('OBS. ESTADO: ' + notesList.join('  |  ')), 118), tblX, invY + 24.8);
    }

    // =========================================================================
    // 3. DETALLE DE TAREAS Y PRESUPUESTO ESTIMADO
    // =========================================================================
    doc.setFillColor(245, 246, 248);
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
    doc.text(cleanPdfText(acta.workDesc || 'Presupuesto / Diagnóstico', 64), 17, 185.2);

    var priceTxt = acta.workPrice > 0 ? TS.formatMoney(acta.workPrice, cur) : 'A confirmar tras inspección';
    doc.setFontSize(10.5);
    doc.setTextColor(inkAccent[0], inkAccent[1], inkAccent[2]);
    doc.text(cleanPdfText(priceTxt), 193, 185.4, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(100, 110, 125);
    var aliasTxt = tenant && tenant.alias ? '  |  Alias/CBU: ' + tenant.alias : '';
    doc.text(cleanPdfText('Presupuesto estimado sujeto a inspección técnica previa al inicio del servicio.' + aliasTxt), 17, 192.2);

    // =========================================================================
    // 4. CLÁUSULA LEGAL Y FIRMAS
    // =========================================================================
    doc.setFillColor(248, 249, 251);
    doc.setDrawColor(215, 218, 224);
    doc.rect(14, 200, 182, 18, 'FD');
    doc.setFillColor(12, 14, 18);
    doc.rect(14, 200, 1.8, 18, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.7);
    doc.setTextColor(60, 66, 77);
    var legalTxt = cleanPdfText(
      (tenant && tenant.legalClause) ||
        'El titular o autorizado certifica que las marcas exteriores, kilometraje, combustible y pertenencias declaradas coinciden con el ingreso real del vehículo al taller.'
    );
    if (acta.dirtyVehicle) {
      legalTxt += ' El vehículo ingresa sin lavar, dejando constancia de posibles marcas ocultas bajo suciedad.';
    }
    doc.text(doc.splitTextToSize(legalTxt, 174), 18.5, 205.3);

    doc.setDrawColor(195, 200, 210);
    doc.roundedRect(14, 223, 88, 49, 1.5, 1.5, 'D');
    if (acta.signatureDataUrl) {
      try {
        doc.addImage(acta.signatureDataUrl, 'PNG', 18, 225.5, 80, 30);
      } catch (e) {}
    }
    doc.setDrawColor(160, 166, 176);
    doc.line(20, 258, 96, 258);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(17, 19, 23);
    doc.text(cleanPdfText(acta.clientName || 'Titular / Autorizado', 38), 58, 263, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.2); doc.setTextColor(100, 110, 125);
    doc.text('Firma de Conformidad al Ingreso  |  ' + String(acta.dateLabel || ''), 58, 268, { align: 'center' });

    doc.setDrawColor(195, 200, 210);
    doc.roundedRect(108, 223, 88, 49, 1.5, 1.5, 'D');
    var stX = 174;
    var stY = 242;
    doc.setDrawColor(inkAccent[0], inkAccent[1], inkAccent[2]);
    doc.setLineWidth(0.5);
    doc.circle(stX, stY, 12.5, 'D');
    doc.setLineWidth(0.2);
    doc.circle(stX, stY, 10.6, 'D');
    doc.setTextColor(inkAccent[0], inkAccent[1], inkAccent[2]);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.4);
    doc.text('RECIBIDO', stX, stY - 4.2, { align: 'center' });
    doc.text('CONFORME', stX, stY - 1.2, { align: 'center' });
    doc.setFontSize(5.8);
    doc.text(String(acta.code || ''), stX, stY + 2.8, { align: 'center' });
    doc.setFontSize(5);
    doc.text(cleanPdfText(String((tenant && tenant.city) || '').toUpperCase().slice(0, 14)), stX, stY + 6.2, { align: 'center' });

    doc.setTextColor(17, 19, 23);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(cleanPdfText((tenant && tenant.businessName) || 'Taller', 28), 113, 237);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(80, 88, 100);
    doc.text('Recepción Técnica Autorizada', 113, 244);
    doc.text('Control: ' + String(acta.code || ''), 113, 251);
    doc.text('Verif.: ' + verifId, 113, 257);

    drawExecutiveFooter(doc, tenant, acta, 1, totalPages);

    // =========================================================================
    // PAGE 2 — ANEXO FOTOGRÁFICO CERTIFICADO
    // =========================================================================
    if (validDataUrls.length) {
      var labels = ['ÁNGULO 01 · FRENTE', 'ÁNGULO 02 · ATRÁS', 'ÁNGULO 03 · LATERAL IZQ.', 'ÁNGULO 04 · LATERAL DER.'];
      doc.addPage();
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, 210, 297, 'F');
      doc.setFillColor(12, 14, 18);
      doc.rect(0, 0, 6, 26, 'F');
      doc.setFillColor(rawAccent[0], rawAccent[1], rawAccent[2]);
      doc.rect(0, 25.5, 210, 1.1, 'F');

      doc.setTextColor(inkAccent[0], inkAccent[1], inkAccent[2]);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5);
      doc.text('ANEXO FOTOGRÁFICO CERTIFICADO DE RESPALDO', 14, 10);
      doc.setTextColor(17, 19, 23);
      doc.setFontSize(13.5);
      doc.text(cleanPdfText(((tenant && tenant.businessName) || 'Taller') + '  |  Folio ' + String(acta.code || ''), 48), 14, 17);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(92, 100, 114);
      doc.text(cleanPdfText(pLabel + ': ' + String(acta.patente || '') + '  |  Vehículo: ' + String(acta.modelo || ''), 70), 14, 22.5);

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
          doc.setFillColor(12, 14, 18);
          doc.rect(pos[0], pos[1] + 66, 88, 7.5, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.text(cleanPdfText(labels[item.idx] || 'FOTO RESPALDO'), pos[0] + 3, pos[1] + 71.2);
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
