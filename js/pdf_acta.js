/* ==========================================================================
   TallerSeguro Pro — Generador A4 Legal PDF de Acta de Recepción Vehicular
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});

  function renderDiagramPng(acta) {
    var c = document.createElement('canvas');
    c.width = 800;
    c.height = 500;
    var ctx = c.getContext('2d');

    ctx.fillStyle = '#FAF9F5';
    ctx.fillRect(0, 0, 800, 500);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    for (var gx = 0; gx < 800; gx += 40) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, 500); ctx.stroke();
    }
    for (var gy = 0; gy < 500; gy += 40) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(800, gy); ctx.stroke();
    }

    // Labels
    ctx.fillStyle = '#64748B';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('FRENTE', 32, 255);
    ctx.fillText('ATRAS', 715, 255);

    var vt = acta.vehicleType || 'sedan';
    if (vt === 'moto') {
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.roundRect(115, 220, 95, 60, 22); ctx.fill();
      ctx.beginPath(); ctx.roundRect(590, 220, 95, 60, 22); ctx.fill();
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(185, 192, 440, 116, 48); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.roundRect(440, 216, 145, 68, 18); ctx.fill();
    } else {
      // 4 tires
      ctx.fillStyle = '#1E293B';
      ctx.beginPath(); ctx.roundRect(165, 88, 96, 26, 8); ctx.fill();
      ctx.beginPath(); ctx.roundRect(525, 88, 96, 26, 8); ctx.fill();
      ctx.beginPath(); ctx.roundRect(165, 386, 96, 26, 8); ctx.fill();
      ctx.beginPath(); ctx.roundRect(525, 386, 96, 26, 8); ctx.fill();
      // Body shell
      ctx.fillStyle = '#E2E8F0';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.roundRect(105, 106, vt === 'pickup' ? 600 : 590, 288, 54); ctx.fill(); ctx.stroke();
      // Windshield + roof + rear/bed
      ctx.fillStyle = '#334155';
      ctx.beginPath(); ctx.roundRect(250, 134, 82, 232, 12); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.5;
      var cabW = vt === 'suv' ? 215 : vt === 'pickup' ? 128 : 175;
      ctx.beginPath(); ctx.roundRect(335, 144, cabW, 212, 18); ctx.fill(); ctx.stroke();
      if (vt === 'pickup') {
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath(); ctx.roundRect(472, 128, 212, 244, 14); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.roundRect(vt === 'suv' ? 550 : 515, 138, 60, 224, 12); ctx.fill();
      }
    }

    // Pins
    var pins = acta.pins || [];
    for (var i = 0; i < pins.length; i++) {
      var pin = pins[i];
      var px = (pin.xPct / 100) * 800;
      var py = (pin.yPct / 100) * 500;
      var dt = TS.DAMAGE_TYPES.find(function (d) { return d.id === pin.type; }) || TS.DAMAGE_TYPES[0];
      ctx.fillStyle = dt.color;
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), px, py);
    }

    return c.toDataURL('image/png');
  }

  TS.exportActaPdf = function (acta, tenant) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('jsPDF no cargado');
    }
    var doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    var cur = (tenant && tenant.currency) || 'ARS';
    var curCfg = TS.CURRENCY_CFG[cur] || TS.CURRENCY_CFG.ARS;

    // Header band
    doc.setFillColor(20, 22, 25);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setFillColor(194, 65, 12);
    doc.rect(0, 32, 210, 2, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text(String((tenant && tenant.businessName) || 'TallerSeguro Pro'), 14, 15);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(210, 214, 220);
    doc.text(
      String((tenant && tenant.city) || '') + '  |  WhatsApp: ' + String((tenant && tenant.whatsapp) || ''),
      14,
      23
    );

    doc.setTextColor(251, 191, 36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('ACTA RECEPCION Nro ' + String(acta.code || 'TS-0001'), 196, 14, { align: 'right' });
    doc.setTextColor(220, 225, 232);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text('Fecha: ' + String(acta.dateLabel || new Date().toLocaleDateString()), 196, 23, { align: 'right' });

    // Vehicle & Owner Box
    doc.setDrawColor(210, 214, 220);
    doc.setFillColor(248, 247, 243);
    doc.roundedRect(14, 40, 182, 32, 3, 3, 'FD');

    doc.setTextColor(20, 22, 25);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('DATOS DEL VEHICULO Y CLIENTE', 18, 48);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    var pLabel = curCfg.plateLabel.replace(' *', '');
    doc.text(pLabel + ': ' + String(acta.patente || 'SIN PATENTE').toUpperCase(), 18, 56);
    doc.text('Vehiculo: ' + String(acta.modelo || 'No especificado'), 76, 56);
    doc.text('Km: ' + String(acta.km || 0) + '  |  Combustible: ' + String(acta.fuel || 50) + '%', 142, 56);
    doc.text('Titular / Cliente: ' + String(acta.clientName || 'Cliente en mostrador'), 18, 65);
    doc.text('WhatsApp Cliente: ' + String(acta.clientWa || '-'), 112, 65);

    // Damage Blueprint Diagram
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('INSPECCION VISUAL DE CARROCERIA Y DANOS PREEXISTENTES', 14, 82);
    var diagImg = renderDiagramPng(acta);
    doc.addImage(diagImg, 'PNG', 14, 86, 110, 68);
    doc.setDrawColor(200, 205, 212);
    doc.rect(14, 86, 110, 68);

    // Damage Table right side
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Detalle de Marcas (' + (acta.pins || []).length + ')', 130, 91);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    var dy = 98;
    var pins = acta.pins || [];
    if (!pins.length) {
      doc.setTextColor(90, 96, 108);
      doc.text('Sin danos visibles marcados al ingreso.', 130, dy);
    } else {
      for (var i = 0; i < Math.min(pins.length, 8); i++) {
        var dt = TS.DAMAGE_TYPES.find(function (d) { return d.id === pins[i].type; }) || TS.DAMAGE_TYPES[0];
        doc.setTextColor(20, 22, 25);
        doc.text('#' + (i + 1) + '  ' + dt.label + ' (' + pins[i].zone + ')', 130, dy);
        dy += 6.5;
      }
    }

    // Belongings & Work Summary
    doc.setTextColor(20, 22, 25);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('INVENTARIO Y PERTENENCIAS VERIFICADAS', 14, 166);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    var checked = (acta.belongings || []).join('  |  ') || 'Sin pertenencias declaradas';
    var splitChecks = doc.splitTextToSize(checked, 182);
    doc.text(splitChecks, 14, 173);

    doc.setFillColor(240, 253, 244);
    doc.setDrawColor(21, 128, 61);
    doc.roundedRect(14, 186, 182, 24, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(21, 128, 61);
    doc.setFontSize(10);
    doc.text('TRABAJO SOLICITADO Y PRESUPUESTO ESTIMADO', 18, 194);
    doc.setTextColor(20, 22, 25);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text('Detalle: ' + String(acta.workDesc || 'Revision general y diagnostico'), 18, 203);
    var priceTxt = acta.workPrice > 0 ? TS.formatMoney(acta.workPrice, cur) : 'A confirmar';
    doc.setFont('helvetica', 'bold');
    doc.text('Estimado: ' + priceTxt, 192, 203, { align: 'right' });

    // Legal Conformity & Customer Signature
    doc.setTextColor(70, 76, 86);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    var legalTxt = String(
      (tenant && tenant.legalClause) ||
        'El titular o autorizado certifica que el estado exterior, kilometraje y pertenencias declaradas coinciden con el ingreso del vehiculo al taller.'
    );
    doc.text(doc.splitTextToSize(legalTxt, 182), 14, 220);

    doc.setDrawColor(190, 196, 205);
    doc.roundedRect(14, 236, 92, 38, 2, 2);
    if (acta.signatureDataUrl) {
      try {
        doc.addImage(acta.signatureDataUrl, 'PNG', 17, 238, 86, 30);
      } catch (e) {}
    }
    doc.setFontSize(8.5);
    doc.setTextColor(40, 44, 52);
    doc.text('Firma de Conformidad Cliente / Titular', 18, 271);

    doc.roundedRect(114, 236, 82, 38, 2, 2);
    doc.setFont('helvetica', 'bold');
    doc.text(String((tenant && tenant.businessName) || 'Taller'), 119, 252);
    doc.setFont('helvetica', 'normal');
    doc.text('Responsable de Recepcion', 119, 260);
    doc.text('Codigo Control: ' + String(acta.code || ''), 119, 271);

    var safePlate = String(acta.patente || 'VEHICULO').replace(/[^A-Za-z0-9_-]/g, '').toUpperCase() || 'VEHICULO';
    var fileName = 'Acta_' + String(acta.code || 'TS-0001') + '_' + safePlate + '.pdf';
    doc.save(fileName);
    return fileName;
  };
})(window);
