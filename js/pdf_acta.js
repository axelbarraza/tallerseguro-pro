/* ==========================================================================
   TallerSeguro Pro — Generador A4 Legal PDF (Con Vehículo Real + 4 Fotos)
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

  function renderDiagramPng(acta) {
    var c = document.createElement('canvas');
    c.width = 560;
    c.height = 840;
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#0E1117';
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
        // Aspect-preserving contain framing inside 560x840 matching full-body viewport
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

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FRENTE', 280, 34);
    ctx.fillText('ATRÁS', 280, 816);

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

  TS.exportActaPdf = function (acta, tenant) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('jsPDF no cargado');
    }
    var doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var cur = (tenant && tenant.currency) || 'ARS';
    var curCfg = TS.CURRENCY_CFG[cur] || TS.CURRENCY_CFG.ARS;

    // Header band
    doc.setFillColor(12, 14, 18);
    doc.rect(0, 0, 210, 30, 'F');
    doc.setFillColor(255, 77, 26);
    doc.rect(0, 30, 210, 1.8, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(String((tenant && tenant.businessName) || 'TallerSeguro Pro'), 14, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(200, 206, 216);
    doc.text(String((tenant && tenant.city) || '') + '  |  WhatsApp: ' + String((tenant && tenant.whatsapp) || ''), 14, 22);

    doc.setTextColor(255, 130, 82);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('ACTA RECEPCION Nro ' + String(acta.code || 'TS-0001'), 196, 14, { align: 'right' });
    doc.setTextColor(215, 220, 228);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.text('Fecha: ' + String(acta.dateLabel || new Date().toLocaleDateString()), 196, 22, { align: 'right' });

    // Vehicle & Owner Box
    doc.setDrawColor(212, 216, 224);
    doc.setFillColor(248, 248, 250);
    doc.roundedRect(14, 38, 182, 30, 3, 3, 'FD');

    doc.setTextColor(18, 20, 24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('DATOS DEL VEHICULO Y TITULAR', 18, 45);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    var pLabel = curCfg.plateLabel.replace(' *', '');
    var vehMeta = TS.getVehicleMeta ? TS.getVehicleMeta(acta.vehicleType) : null;
    doc.text(pLabel + ': ' + String(acta.patente || 'SIN PATENTE').toUpperCase(), 18, 53);
    doc.text('Vehiculo: ' + String(acta.modelo || 'No especificado'), 76, 53);
    doc.text('Km: ' + String(acta.km || 0) + '  |  Combustible: ' + String(acta.fuel || 50) + '%', 142, 53);
    doc.text('Titular: ' + String(acta.clientName || 'Cliente en mostrador'), 18, 62);
    doc.text('Carroceria: ' + String((vehMeta && vehMeta.specTag) || acta.vehicleType || 'Sedán'), 76, 62);
    doc.text('WA: ' + String(acta.clientWa || '-'), 156, 62);

    // Visual Vehicle Map + Damage List
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('MAPA DE CARROCERIA Y DANOS PREEXISTENTES', 14, 77);
    var diagImg = renderDiagramPng(acta);
    doc.addImage(diagImg, 'JPEG', 14, 81, 66, 99);
    doc.setDrawColor(190, 195, 205);
    doc.rect(14, 81, 66, 99);

    // Right Column: Damage items + Belongings
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Marcas registradas (' + (acta.pins || []).length + ')', 88, 86);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    var dy = 93;
    var pins = acta.pins || [];
    if (!pins.length) {
      doc.setTextColor(100, 108, 120);
      doc.text('Sin danos visibles marcados al ingreso.', 88, dy);
      dy += 8;
    } else {
      for (var i = 0; i < Math.min(pins.length, 9); i++) {
        var dt =
          TS.DAMAGE_TYPES.find(function (d) {
            return d.id === pins[i].type;
          }) || TS.DAMAGE_TYPES[0];
        doc.setTextColor(20, 22, 26);
        doc.text('#' + (i + 1) + '  ' + dt.label + ' (' + pins[i].zone + ')', 88, dy);
        dy += 6.2;
      }
    }

    doc.setTextColor(20, 22, 26);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('INVENTARIO VERIFICADO', 88, Math.max(dy + 8, 146));
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    var checked = (acta.belongings || []).join('  ·  ') || 'Sin pertenencias declaradas';
    doc.text(doc.splitTextToSize(checked, 108), 88, Math.max(dy + 14, 152));

    // Work summary
    doc.setFillColor(240, 253, 244);
    doc.setDrawColor(21, 128, 61);
    doc.roundedRect(14, 188, 182, 22, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(21, 128, 61);
    doc.setFontSize(9.5);
    doc.text('TRABAJO SOLICITADO Y PRESUPUESTO ESTIMADO', 18, 195);
    doc.setTextColor(20, 22, 25);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.text('Detalle: ' + String(acta.workDesc || 'Revision general y diagnostico'), 18, 203);
    var priceTxt = acta.workPrice > 0 ? TS.formatMoney(acta.workPrice, cur) : 'A confirmar';
    doc.setFont('helvetica', 'bold');
    doc.text('Estimado: ' + priceTxt, 192, 203, { align: 'right' });

    // Legal Conformity & Customer Signature
    doc.setTextColor(75, 82, 92);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.1);
    var legalTxt = String(
      (tenant && tenant.legalClause) ||
        'El titular o autorizado certifica que el estado exterior, kilometraje y pertenencias declaradas coinciden con el ingreso del vehiculo al taller.'
    );
    doc.text(doc.splitTextToSize(legalTxt, 182), 14, 218);

    doc.setDrawColor(190, 196, 205);
    doc.roundedRect(14, 234, 92, 38, 2, 2);
    if (acta.signatureDataUrl) {
      try {
        doc.addImage(acta.signatureDataUrl, 'PNG', 17, 236, 86, 29);
      } catch (e) {}
    }
    doc.setFontSize(8.5);
    doc.setTextColor(40, 44, 52);
    doc.text('Firma de Conformidad Cliente / Titular', 18, 269);

    doc.roundedRect(114, 234, 82, 38, 2, 2);
    doc.setFont('helvetica', 'bold');
    doc.text(String((tenant && tenant.businessName) || 'Taller'), 119, 250);
    doc.setFont('helvetica', 'normal');
    doc.text('Responsable de Recepcion', 119, 258);
    doc.text('Codigo Control: ' + String(acta.code || ''), 119, 269);

    // Embed 4 inspection photos cleanly on Page 2 when present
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
    if (validDataUrls.length) {
      var labels = ['Frente', 'Atras', 'Lateral Izquierdo', 'Lateral Derecho'];
      doc.addPage();
      doc.setFillColor(12, 14, 18);
      doc.rect(0, 0, 210, 24, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('ANEXO FOTOGRAFICO DE RESPALDO · ' + String(acta.code || ''), 14, 15);
      var coords = [
        [14, 34],
        [108, 34],
        [14, 118],
        [108, 118],
      ];
      validDataUrls.forEach(function (item, k) {
        var pos = coords[k];
        if (!pos) return;
        try {
          doc.addImage(item.url, 'JPEG', pos[0], pos[1], 88, 66);
          doc.setDrawColor(200, 204, 212);
          doc.rect(pos[0], pos[1], 88, 66);
          doc.setTextColor(30, 34, 42);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.text((k + 1) + '. ' + (labels[item.idx] || 'Foto'), pos[0], pos[1] + 72);
        } catch (e) {}
      });
    }

    var safePlate = String(acta.patente || 'VEHICULO').replace(/[^A-Za-z0-9_-]/g, '').toUpperCase() || 'VEHICULO';
    var fileName = 'Acta_' + String(acta.code || 'TS-0001') + '_' + safePlate + '.pdf';
    doc.save(fileName);
    return fileName;
  };
})(window);
