/* ==========================================================================
   TallerSeguro Pro — One-Handed 4-Step Reception, Zoom/Pan Bay & Patio
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});
  var PHOTO_ANGLES = ['Frente', 'Atrás', 'Lateral Izq.', 'Lateral Der.'];
  var NEXT_LABELS = {
    1: 'Siguiente: Fotos →',
    2: 'Siguiente: Datos →',
    3: 'Siguiente: Firma y PDF →',
  };
  var MIN_ZOOM = 1;
  var MAX_ZOOM = 3.5;

  function $(id) {
    return document.getElementById(id);
  }

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function randomActaCode() {
    return 'TS-' + Math.floor(1000 + Math.random() * 9000);
  }

  function sfx(name) {
    try {
      if (global.SoundFX && typeof global.SoundFX[name] === 'function') {
        global.SoundFX[name]();
      }
    } catch (e) {}
  }

  function showToast(msg) {
    var el = $('app-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('is-hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      el.classList.add('is-hidden');
    }, 3200);
  }

  var q = TS.parseQuery();
  var slug = TS.slugify(q.n || 'tallerseguro-demo');
  var TENANT_KEY = 'ts_tenant_' + slug;
  var ACTAS_KEY = 'ts_actas_' + slug;

  var state = {
    slug: slug,
    view: 'reception',
    step: 1,
    ownerUnlocked: false,
    ownerTab: 'patio',
    lightMode: false,
    vehicleType: 'sedan',
    zoom: 1,
    panX: 0,
    panY: 0,
    activeDamageType: 'rayon',
    pendingTap: null,
    actaCode: randomActaCode(),
    pins: [],
    photos: ['', '', '', ''],
    sigHasStroke: false,
    patioSearch: '',
    tenant: null,
    actas: [],
  };

  function defaultTenant() {
    return {
      businessName: 'Mecánica & Detailing Integral',
      city: 'Rosario',
      whatsapp: '5493410000000',
      currency: 'ARS',
      brandColor: '#FF4500',
      alias: 'tallerseguro.mp',
      lic: '',
      pin: '1234',
      logoDataUrl: '',
      legalClause:
        'El titular o autorizado certifica que las marcas exteriores, kilometraje, combustible y pertenencias declaradas coinciden con el ingreso real del vehículo al taller.',
    };
  }

  function loadData() {
    var t = defaultTenant();
    try {
      var raw = global.localStorage.getItem(TENANT_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        for (var k in parsed) {
          if (Object.prototype.hasOwnProperty.call(parsed, k) && parsed[k] !== undefined) {
            t[k] = parsed[k];
          }
        }
      }
    } catch (e) {}
    if (q.n) t.businessName = q.n;
    if (q.c) t.city = q.c;
    if (q.wa) t.whatsapp = q.wa;
    if (q.cur) t.currency = q.cur;
    if (q.color && /^#[0-9a-f]{6}$/i.test(q.color)) t.brandColor = q.color;
    if (q.alias) t.alias = q.alias;
    if (q.lic) t.lic = q.lic;
    state.tenant = t;

    try {
      var rawActas = global.localStorage.getItem(ACTAS_KEY);
      state.actas = rawActas ? JSON.parse(rawActas) : [];
      if (!Array.isArray(state.actas)) state.actas = [];
    } catch (e) {
      state.actas = [];
    }
  }

  function saveTenant() {
    try {
      global.localStorage.setItem(TENANT_KEY, JSON.stringify(state.tenant));
    } catch (e) {}
  }

  function saveActas() {
    try {
      global.localStorage.setItem(ACTAS_KEY, JSON.stringify(state.actas.slice(0, 60)));
    } catch (e) {}
  }

  function applyBrand() {
    var t = state.tenant;
    var col = t.brandColor || '#FF4500';
    document.documentElement.style.setProperty('--accent', col);
    $('header-brand-name').textContent = t.businessName;
    $('header-brand-city').textContent = t.city;
    $('header-brand-cur').textContent = t.currency;
    $('acta-code-display').textContent = state.actaCode;

    if ($('boot-brand-label')) $('boot-brand-label').textContent = t.businessName;

    var curCfg = TS.CURRENCY_CFG[t.currency] || TS.CURRENCY_CFG.ARS;
    $('lbl-patente').textContent = curCfg.plateLabel;
    if ($('plate-country-band')) $('plate-country-band').textContent = curCfg.countryTag;
    $('lbl-deposit-badge').textContent = curCfg.depositLabel + ' / Orden segura · ' + curCfg.docLabel;
    $('lbl-work-price').textContent = 'Presupuesto estimado (' + curCfg.code + ')';

    var img = $('header-logo-img');
    var svg = $('header-logo-svg');
    if (t.logoDataUrl) {
      img.src = t.logoDataUrl;
      img.classList.remove('is-hidden');
      svg.classList.add('is-hidden');
    } else {
      img.classList.add('is-hidden');
      svg.classList.remove('is-hidden');
    }

    if ($('pv-biz-name')) $('pv-biz-name').textContent = t.businessName;
    if ($('pv-biz-sub')) $('pv-biz-sub').textContent = t.city + ' · ' + curCfg.code;
    if ($('pv-legal')) $('pv-legal').textContent = t.legalClause;
  }

  function updateSoundButtonLabel() {
    var btn = $('btn-sound-toggle');
    if (!btn || !global.SoundFX) return;
    btn.textContent = global.SoundFX.isEnabled() ? '🔊' : '🔇';
  }

  function updateFuelGauge(val) {
    var pct = Math.max(0, Math.min(100, Number(val) || 0));
    if ($('fuel-pct-badge')) $('fuel-pct-badge').textContent = pct + '%';
    var arc = $('fuel-gauge-arc');
    if (arc) {
      var len = 135.1;
      arc.style.strokeDashoffset = String(len - (len * pct) / 100);
    }
  }

  /* Stage Zoom & Pan Mechanics */
  function clampPan() {
    var stage = $('blueprint-stage');
    if (!stage || state.zoom <= 1.01) {
      state.panX = 0;
      state.panY = 0;
      return;
    }
    var rect = stage.getBoundingClientRect();
    var maxX = ((rect.width || 360) * (state.zoom - 1)) * 0.48;
    var maxY = ((rect.height || 396) * (state.zoom - 1)) * 0.48;
    state.panX = Math.max(-maxX, Math.min(maxX, state.panX));
    state.panY = Math.max(-maxY, Math.min(maxY, state.panY));
  }

  function applyStageTransform() {
    clampPan();
    var pz = $('vehicle-panzoom');
    if (pz) {
      pz.style.transform =
        'translate3d(' + state.panX.toFixed(1) + 'px, ' + state.panY.toFixed(1) + 'px, 0) scale(' + state.zoom.toFixed(3) + ')';
    }
    document.documentElement.style.setProperty('--stage-zoom', String(state.zoom.toFixed(3)));
    if ($('hud-zoom-val')) $('hud-zoom-val').textContent = state.zoom.toFixed(1) + '×';
    var stage = $('blueprint-stage');
    if (stage) {
      stage.style.cursor = state.zoom > 1.02 ? 'grab' : 'crosshair';
    }
  }

  function setZoom(nextZoom) {
    state.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextZoom) || 1));
    if (state.zoom <= 1.02) {
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
    }
    applyStageTransform();
  }

  function resetZoom() {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    applyStageTransform();
  }

  function renderVehiclePills() {
    $('veh-type-pills').innerHTML = TS.VEHICLE_TYPES.map(function (v) {
      var active = v.id === state.vehicleType ? ' is-active' : '';
      return '<button type="button" class="veh-type-btn' + active + '" data-veh="' + v.id + '">' + escHtml(v.label) + '</button>';
    }).join('');
  }

  function renderQuickModelChips() {
    var box = $('model-quick-chips');
    if (!box) return;
    var meta = TS.getVehicleMeta(state.vehicleType);
    var presets = meta.presets || [];
    box.innerHTML = presets
      .map(function (name) {
        return '<button type="button" class="model-chip-btn" data-model-chip="' + escHtml(name) + '">' + escHtml(name) + '</button>';
      })
      .join('');
  }

  function renderDamageSheetPills() {
    $('dmg-type-pills').innerHTML = TS.DAMAGE_TYPES.map(function (d) {
      return (
        '<button type="button" class="dmg-type-btn" data-dmg="' + d.id + '">' +
        '<span class="dmg-dot" style="background:' + d.color + ';"></span>' +
        '<span>' + escHtml(d.label) + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function renderPinsMarkup() {
    return state.pins
      .map(function (pin, idx) {
        var dt =
          TS.DAMAGE_TYPES.find(function (d) {
            return d.id === pin.type;
          }) || TS.DAMAGE_TYPES[0];
        return (
          '<button type="button" class="damage-pin" data-pin-idx="' + idx + '" ' +
          'style="left:' + pin.xPct.toFixed(1) + '%;top:' + pin.yPct.toFixed(1) + '%;background:' + dt.color + ';" ' +
          'title="Tocá para quitar #' + (idx + 1) + '">' + (idx + 1) + '</button>'
        );
      })
      .join('');
  }

  function renderBlueprint() {
    var meta = TS.getVehicleMeta(state.vehicleType);
    var stageImg = $('vehicle-stage-img');
    if (stageImg && stageImg.getAttribute('src') !== meta.img) {
      stageImg.setAttribute('src', meta.img);
    }
    if ($('hud-veh-tag')) $('hud-veh-tag').textContent = meta.specTag || meta.label.toUpperCase();
    $('pins-layer').innerHTML = renderPinsMarkup();

    if ($('btn-clear-pins')) {
      $('btn-clear-pins').classList.toggle('is-hidden', state.pins.length === 0);
    }
    renderDamageList();
    syncLivePaper();
  }

  function renderDamageList() {
    var box = $('damage-list');
    if (!state.pins.length) {
      box.innerHTML = '';
      return;
    }
    box.innerHTML = state.pins
      .map(function (pin, idx) {
        var dt =
          TS.DAMAGE_TYPES.find(function (d) {
            return d.id === pin.type;
          }) || TS.DAMAGE_TYPES[0];
        return (
          '<div class="damage-chip">' +
          '<span style="color:' + dt.color + ';font-weight:800;">#' + (idx + 1) + '</span>' +
          '<span>' + escHtml(dt.label) + ' · ' + escHtml(pin.zone) + '</span>' +
          '<button type="button" data-del-pin="' + idx + '" aria-label="Quitar marca">✕</button>' +
          '</div>'
        );
      })
      .join('');
  }

  function renderPhotosGrid() {
    $('photos-grid-4').innerHTML = PHOTO_ANGLES.map(function (lbl, idx) {
      var src = state.photos[idx];
      var imgHtml = src ? '<img src="' + src + '" alt="Foto ' + escHtml(lbl) + '" />' : '';
      return (
        '<label class="photo-slot" data-photo-idx="' + idx + '">' +
        imgHtml +
        '<span class="photo-slot-label">' + (src ? '✓ ' + escHtml(lbl) : '+ ' + escHtml(lbl)) + '</span>' +
        '<input type="file" accept="image/*" class="is-hidden" data-photo-file="' + idx + '" />' +
        '</label>'
      );
    }).join('');
    syncLivePaper();
  }

  function renderChecklistAndPresets() {
    $('belongings-checks').innerHTML = TS.BELONGINGS.map(function (b) {
      return (
        '<label class="check-tile">' +
        '<input type="checkbox" value="' + escHtml(b.label) + '" checked />' +
        '<span>' + escHtml(b.label) + '</span>' +
        '</label>'
      );
    }).join('');

    $('work-presets-pills').innerHTML = TS.WORK_PRESETS.map(function (p, i) {
      return '<button type="button" class="seg-pill" data-preset="' + i + '">' + escHtml(p.label) + '</button>';
    }).join('');
  }

  function getCheckedBelongingsCount() {
    return document.querySelectorAll('#belongings-checks input:checked').length;
  }

  function goToStep(stepNum) {
    var nextStep = Math.max(1, Math.min(4, Number(stepNum) || 1));
    state.step = nextStep;

    for (var s = 1; s <= 4; s++) {
      var panel = $('step-panel-' + s);
      if (panel) panel.classList.toggle('is-hidden', s !== nextStep);
    }

    document.querySelectorAll('[data-step-btn]').forEach(function (btn) {
      var num = Number(btn.getAttribute('data-step-btn'));
      btn.classList.toggle('is-current', num === nextStep);
      btn.classList.toggle('is-done', num < nextStep);
    });

    if ($('btn-step-prev')) $('btn-step-prev').classList.toggle('is-hidden', nextStep === 1);
    if ($('wizard-nav-actions')) $('wizard-nav-actions').classList.toggle('is-hidden', nextStep === 4);
    if ($('final-cta-actions')) $('final-cta-actions').classList.toggle('is-hidden', nextStep !== 4);
    if ($('btn-step-next') && NEXT_LABELS[nextStep]) {
      $('btn-step-next').textContent = NEXT_LABELS[nextStep];
    }

    if (nextStep === 4) {
      setTimeout(resizeSignatureCanvas, 30);
    }
  }

  function openDamageSheet(xPct, yPct, zone) {
    state.pendingTap = { xPct: xPct, yPct: yPct, zone: zone };
    if ($('sheet-zone-label')) $('sheet-zone-label').textContent = 'Zona: ' + zone + ' — Elegí el daño';
    var sheet = $('damage-sheet');
    if (sheet) {
      sheet.classList.remove('is-hidden');
      sheet.setAttribute('aria-hidden', 'false');
    }
  }

  function closeDamageSheet() {
    var sheet = $('damage-sheet');
    if (sheet) {
      sheet.classList.add('is-hidden');
      sheet.setAttribute('aria-hidden', 'true');
    }
    state.pendingTap = null;
  }

  /* Signature Pad */
  var sigPadReady = false;
  function resizeSignatureCanvas() {
    var canvas = $('sig-canvas');
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    if (canvas.width !== Math.round(rect.width)) {
      var prev = state.sigHasStroke ? canvas.toDataURL('image/png') : '';
      canvas.width = Math.round(rect.width);
      canvas.height = 160;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (prev) {
        var im = new Image();
        im.onload = function () {
          ctx.drawImage(im, 0, 0);
        };
        im.src = prev;
      }
    }
  }

  function setupSignaturePad() {
    var canvas = $('sig-canvas');
    if (!canvas || sigPadReady) return;
    sigPadReady = true;
    var ctx = canvas.getContext('2d');
    var drawing = false;

    function resetCanvas() {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      state.sigHasStroke = false;
      syncLivePaper();
    }
    resetCanvas();

    function getPos(ev) {
      var rect = canvas.getBoundingClientRect();
      var touch = ev.touches && ev.touches[0];
      var cx = touch ? touch.clientX : ev.clientX;
      var cy = touch ? touch.clientY : ev.clientY;
      return {
        x: ((cx - rect.left) / (rect.width || 1)) * canvas.width,
        y: ((cy - rect.top) / (rect.height || 1)) * canvas.height,
      };
    }

    function startDraw(ev) {
      drawing = true;
      var p = getPos(ev);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0F172A';
    }

    function moveDraw(ev) {
      if (!drawing) return;
      ev.preventDefault();
      var p = getPos(ev);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      state.sigHasStroke = true;
    }

    function endDraw() {
      if (drawing) {
        drawing = false;
        syncLivePaper();
      }
    }

    canvas.addEventListener('mousedown', startDraw);
    canvas.addEventListener('mousemove', moveDraw);
    window.addEventListener('mouseup', endDraw);
    canvas.addEventListener('touchstart', startDraw, { passive: true });
    canvas.addEventListener('touchmove', moveDraw, { passive: false });
    canvas.addEventListener('touchend', endDraw);

    $('btn-clear-sig').addEventListener('click', function () {
      sfx('click');
      resetCanvas();
    });
  }

  function collectCurrentActa() {
    var belongings = [];
    document.querySelectorAll('#belongings-checks input:checked').forEach(function (inp) {
      belongings.push(inp.value);
    });
    var sigCanvas = $('sig-canvas');
    var sigData = '';
    if (sigCanvas && state.sigHasStroke) {
      try {
        sigData = sigCanvas.toDataURL('image/png');
      } catch (e) {}
    }

    return {
      code: state.actaCode,
      dateLabel: new Date().toLocaleDateString('es-AR'),
      vehicleType: state.vehicleType,
      patente: ($('inp-patente').value || '').trim().toUpperCase() || 'SIN PATENTE',
      modelo: ($('inp-modelo').value || '').trim() || 'Vehículo ingresado',
      km: Number($('inp-km').value || 0),
      fuel: Number($('inp-fuel').value || 50),
      clientName: ($('inp-client-name').value || '').trim() || 'Cliente en taller',
      clientWa: ($('inp-client-wa').value || '').replace(/\D+/g, ''),
      pins: state.pins.slice(),
      photos: state.photos.slice(),
      belongings: belongings,
      workDesc: ($('inp-work-desc').value || '').trim() || 'Revisión general y diagnóstico',
      workPrice: Number($('inp-work-price').value || 0),
      signatureDataUrl: sigData,
      status: 'Ingresado',
    };
  }

  function syncLivePaper() {
    if (!$('live-acta-paper')) return;
    var acta = collectCurrentActa();
    var meta = TS.getVehicleMeta(state.vehicleType);
    if ($('pv-code')) $('pv-code').textContent = acta.code;
    if ($('pv-plate')) $('pv-plate').textContent = acta.patente === 'SIN PATENTE' ? '—' : acta.patente;
    if ($('pv-model')) $('pv-model').textContent = acta.modelo;
    if ($('pv-km-fuel')) $('pv-km-fuel').textContent = acta.km.toLocaleString('es-AR') + ' km · ' + acta.fuel + '%';
    if ($('pv-client')) $('pv-client').textContent = acta.clientName;
    if ($('pv-car-img') && $('pv-car-img').getAttribute('src') !== meta.img) {
      $('pv-car-img').setAttribute('src', meta.img);
    }
    if ($('pv-pins-overlay')) $('pv-pins-overlay').innerHTML = renderPinsMarkup();

    if ($('pv-damage-items')) {
      if (!acta.pins.length) {
        $('pv-damage-items').textContent = 'Sin daños marcados aún.';
      } else {
        $('pv-damage-items').innerHTML = acta.pins
          .map(function (pin, idx) {
            var dt =
              TS.DAMAGE_TYPES.find(function (d) {
                return d.id === pin.type;
              }) || TS.DAMAGE_TYPES[0];
            return '<div><strong>#' + (idx + 1) + '</strong> ' + escHtml(dt.label) + ' (' + escHtml(pin.zone) + ')</div>';
          })
          .join('');
      }
    }

    if ($('pv-work')) {
      var priceStr = acta.workPrice > 0 ? TS.formatMoney(acta.workPrice, state.tenant.currency) : 'A confirmar';
      $('pv-work').textContent = acta.workDesc + ' · ' + priceStr;
    }

    if ($('pv-photos-strip')) {
      $('pv-photos-strip').innerHTML = acta.photos
        .filter(Boolean)
        .map(function (src) {
          return '<img src="' + src + '" alt="Foto acta" />';
        })
        .join('');
    }

    if ($('pv-sig-img') && $('pv-sig-empty')) {
      if (acta.signatureDataUrl) {
        $('pv-sig-img').src = acta.signatureDataUrl;
        $('pv-sig-img').classList.remove('is-hidden');
        $('pv-sig-empty').classList.add('is-hidden');
      } else {
        $('pv-sig-img').classList.add('is-hidden');
        $('pv-sig-empty').classList.remove('is-hidden');
      }
    }
  }

  function buildWhatsAppActaHref(acta) {
    var t = state.tenant;
    var targetWa = acta.clientWa || t.whatsapp;
    var curCfg = TS.CURRENCY_CFG[t.currency] || TS.CURRENCY_CFG.ARS;
    var priceTxt = acta.workPrice > 0 ? TS.formatMoney(acta.workPrice, t.currency) : 'A confirmar';
    var msg =
      'Hola ' + acta.clientName + ', te enviamos tu *Acta Digital de Recepción* de *' + t.businessName + '*:\n' +
      '• Control: ' + acta.code + '\n' +
      '• ' + curCfg.plateLabel.replace(' *', '') + ': ' + acta.patente + ' (' + acta.modelo + ')\n' +
      '• Kilometraje: ' + acta.km + ' km | Combustible: ' + acta.fuel + '%\n' +
      '• Marcas previas registradas: ' + acta.pins.length + '\n' +
      '• Trabajo: ' + acta.workDesc + ' (' + priceTxt + ')\n' +
      'Quedamos a disposición. ¡Gracias por elegirnos!';
    return 'https://wa.me/' + targetWa + '?text=' + encodeURIComponent(msg);
  }

  function updateWaHref() {
    var acta = collectCurrentActa();
    $('btn-wa-acta').href = buildWhatsAppActaHref(acta);
    syncLivePaper();
  }

  function renderPatio() {
    var totalIn = state.actas.filter(function (a) { return a.status === 'Ingresado'; }).length;
    var totalProc = state.actas.filter(function (a) { return a.status === 'En Proceso'; }).length;
    var totalDone = state.actas.filter(function (a) { return a.status === 'Listo para Retirar'; }).length;
    $('kpi-patio-in').textContent = String(totalIn);
    $('kpi-patio-proc').textContent = String(totalProc);
    $('kpi-patio-done').textContent = String(totalDone);

    var qSearch = (state.patioSearch || '').toLowerCase().trim();
    var filtered = state.actas.filter(function (a) {
      if (!qSearch) return true;
      return (
        (a.patente || '').toLowerCase().includes(qSearch) ||
        (a.clientName || '').toLowerCase().includes(qSearch) ||
        (a.code || '').toLowerCase().includes(qSearch)
      );
    });

    var listEl = $('patio-list');
    if (!filtered.length) {
      listEl.innerHTML = '<div style="text-align:center;color:var(--ink-muted);padding:18px;">Todavía no hay actas registradas. Guardá una recepción y aparecerá acá.</div>';
      return;
    }

    listEl.innerHTML = filtered
      .map(function (a) {
        var badgeCls = a.status === 'Listo para Retirar' ? 'pill-badge success' : 'pill-badge';
        var nextBtnLbl = a.status === 'Ingresado' ? 'Pasar a En Proceso' : a.status === 'En Proceso' ? 'Marcar Listo ✓' : 'Reabrir';
        var waMsg = encodeURIComponent(
          '¡Hola ' + a.clientName + '! Te avisamos desde *' + state.tenant.businessName + '* que tu vehículo *' + a.patente + '* (' + a.modelo + ') ya está *LISTO PARA RETIRAR* (Acta ' + a.code + '). ¡Te esperamos!'
        );
        var waHref = 'https://wa.me/' + (a.clientWa || state.tenant.whatsapp) + '?text=' + waMsg;
        return (
          '<div class="patio-item">' +
          '<div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
          '<strong class="mono">' + escHtml(a.code) + ' · ' + escHtml(a.patente) + '</strong>' +
          '<span class="' + badgeCls + '">' + escHtml(a.status) + '</span>' +
          '</div>' +
          '<div style="font-size:12.5px;color:var(--ink-muted);margin-top:4px;">' +
          escHtml(a.modelo) + ' · ' + escHtml(a.clientName) + ' · ' + a.pins.length + ' marca(s)' +
          '</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
          '<button type="button" class="btn btn-sm btn-secondary" data-patio-advance="' + escHtml(a.code) + '">' + nextBtnLbl + '</button>' +
          '<button type="button" class="btn btn-sm btn-secondary" data-patio-pdf="' + escHtml(a.code) + '">PDF</button>' +
          '<a class="btn btn-sm btn-wa" href="' + waHref + '" target="_blank" rel="noopener">Avisar WhatsApp</a>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function syncOwnerView() {
    $('reception-view').classList.toggle('is-hidden', state.view !== 'reception');
    $('owner-panel').classList.toggle('is-hidden', state.view !== 'owner');

    if (state.view === 'owner') {
      $('owner-pin-gate').classList.toggle('is-hidden', state.ownerUnlocked);
      $('owner-workspace').classList.toggle('is-hidden', !state.ownerUnlocked);
      if (state.ownerUnlocked) {
        document.querySelectorAll('[data-owner-tab-btn]').forEach(function (b) {
          b.classList.toggle('is-current', b.getAttribute('data-owner-tab-btn') === state.ownerTab);
        });
        $('owner-tab-patio').classList.toggle('is-hidden', state.ownerTab !== 'patio');
        $('owner-tab-brand').classList.toggle('is-hidden', state.ownerTab !== 'brand');
        renderPatio();
        $('cfg-biz-name').value = state.tenant.businessName;
        $('cfg-city').value = state.tenant.city;
        $('cfg-wa').value = state.tenant.whatsapp;
        $('cfg-cur').value = state.tenant.currency;
        $('cfg-color').value = state.tenant.brandColor || '#FF4500';
        $('cfg-legal').value = state.tenant.legalClause || '';
      }
    }
  }

  function setupStageZoomPanAndTap() {
    var stage = $('blueprint-stage');
    var canvasBox = $('vehicle-canvas-box');
    if (!stage || !canvasBox) return;

    function getCanvasRelCoords(clientX, clientY) {
      var rect = canvasBox.getBoundingClientRect();
      var xPct = Math.max(6, Math.min(94, ((clientX - rect.left) / (rect.width || 1)) * 100));
      var yPct = Math.max(5, Math.min(95, ((clientY - rect.top) / (rect.height || 1)) * 100));
      return { xPct: xPct, yPct: yPct };
    }

    function updateLiveZoneHint(clientX, clientY) {
      var hint = $('hud-zone-live');
      if (!hint) return;
      var rect = canvasBox.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return;
      var coords = getCanvasRelCoords(clientX, clientY);
      var zone = TS.getDetailedZone(coords.xPct, coords.yPct, state.vehicleType);
      hint.textContent = 'Zona: ' + zone;
    }

    // Zoom HUD Buttons
    if ($('btn-zoom-in')) {
      $('btn-zoom-in').addEventListener('click', function (e) {
        e.stopPropagation();
        sfx('tick');
        setZoom(state.zoom + 0.5);
      });
    }
    if ($('btn-zoom-out')) {
      $('btn-zoom-out').addEventListener('click', function (e) {
        e.stopPropagation();
        sfx('tick');
        setZoom(state.zoom - 0.5);
      });
    }
    if ($('btn-zoom-reset')) {
      $('btn-zoom-reset').addEventListener('click', function (e) {
        e.stopPropagation();
        sfx('click');
        resetZoom();
      });
    }

    // Wheel Zoom on Stage
    stage.addEventListener(
      'wheel',
      function (e) {
        e.preventDefault();
        var delta = e.deltaY < 0 ? 0.35 : -0.35;
        setZoom(state.zoom + delta);
      },
      { passive: false }
    );

    stage.addEventListener('dblclick', function (e) {
      if (e.target.closest('.zoom-controls') || e.target.closest('[data-pin-idx]')) return;
      sfx('click');
      if (state.zoom > 1.05) resetZoom();
      else setZoom(2.0);
    });

    // Hover Zone Telemetry
    stage.addEventListener('mousemove', function (e) {
      updateLiveZoneHint(e.clientX, e.clientY);
    });

    // Unified Pointer Drag-Pan vs Tap-Pin (Mouse & 1-Finger Touch)
    var dragState = null;
    var suppressNextClick = false;
    var pinchState = null;

    function handleTapAt(clientX, clientY, target) {
      if (target && (target.closest('.zoom-controls') || target.closest('.stage-hud-top') || target.closest('.stage-hud-bottom'))) {
        return;
      }
      var pinBtn = target && target.closest ? target.closest('[data-pin-idx]') : null;
      if (pinBtn) {
        sfx('click');
        state.pins.splice(Number(pinBtn.getAttribute('data-pin-idx')), 1);
        renderBlueprint();
        updateWaHref();
        return;
      }
      var coords = getCanvasRelCoords(clientX, clientY);
      var zone = TS.getDetailedZone(coords.xPct, coords.yPct, state.vehicleType);
      sfx('click');
      openDamageSheet(coords.xPct, coords.yPct, zone);
    }

    stage.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || e.target.closest('.zoom-controls') || e.target.closest('[data-pin-idx]')) return;
      dragState = {
        startX: e.clientX,
        startY: e.clientY,
        basePanX: state.panX,
        basePanY: state.panY,
        moved: 0,
      };
    });

    window.addEventListener('mousemove', function (e) {
      if (!dragState) return;
      var dx = e.clientX - dragState.startX;
      var dy = e.clientY - dragState.startY;
      dragState.moved = Math.hypot(dx, dy);
      if (state.zoom > 1.02 && dragState.moved >= 4) {
        state.panX = dragState.basePanX + dx;
        state.panY = dragState.basePanY + dy;
        applyStageTransform();
      }
    });

    window.addEventListener('mouseup', function (e) {
      if (!dragState) return;
      var moved = dragState.moved;
      var isZoomed = state.zoom > 1.02;
      dragState = null;
      if (moved >= 8 && isZoomed) {
        suppressNextClick = true;
        setTimeout(function () {
          suppressNextClick = false;
        }, 60);
      }
    });

    stage.addEventListener('click', function (e) {
      if (suppressNextClick) {
        suppressNextClick = false;
        return;
      }
      handleTapAt(e.clientX, e.clientY, e.target);
    });

    // Mobile Touch: 2-Finger Pinch-to-Zoom & 1-Finger Pan when Zoomed
    function touchDist(t1, t2) {
      return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
    }

    stage.addEventListener(
      'touchstart',
      function (e) {
        if (e.target.closest('.zoom-controls')) return;
        if (e.touches.length === 2) {
          dragState = null;
          pinchState = {
            startDist: touchDist(e.touches[0], e.touches[1]),
            startZoom: state.zoom,
          };
        } else if (e.touches.length === 1) {
          pinchState = null;
          var t = e.touches[0];
          updateLiveZoneHint(t.clientX, t.clientY);
          dragState = {
            startX: t.clientX,
            startY: t.clientY,
            basePanX: state.panX,
            basePanY: state.panY,
            moved: 0,
          };
        }
      },
      { passive: true }
    );

    stage.addEventListener(
      'touchmove',
      function (e) {
        if (e.touches.length === 2 && pinchState) {
          e.preventDefault();
          var d = touchDist(e.touches[0], e.touches[1]);
          if (pinchState.startDist > 10) {
            setZoom(pinchState.startZoom * (d / pinchState.startDist));
          }
          return;
        }
        if (e.touches.length === 1 && dragState) {
          var t = e.touches[0];
          var dx = t.clientX - dragState.startX;
          var dy = t.clientY - dragState.startY;
          dragState.moved = Math.hypot(dx, dy);
          if (state.zoom > 1.02 && dragState.moved >= 5) {
            e.preventDefault();
            state.panX = dragState.basePanX + dx;
            state.panY = dragState.basePanY + dy;
            applyStageTransform();
          }
        }
      },
      { passive: false }
    );

    stage.addEventListener('touchend', function (e) {
      if (e.touches.length < 2) pinchState = null;
      if (e.touches.length === 0 && dragState) {
        var moved = dragState.moved;
        var isZoomed = state.zoom > 1.02;
        dragState = null;
        if (moved >= 8 && isZoomed) {
          suppressNextClick = true;
          setTimeout(function () {
            suppressNextClick = false;
          }, 120);
        }
      }
    });
  }

  function bindEvents() {
    if ($('btn-sound-toggle')) {
      $('btn-sound-toggle').addEventListener('click', function () {
        if (global.SoundFX) {
          global.SoundFX.setEnabled(!global.SoundFX.isEnabled());
          updateSoundButtonLabel();
        }
      });
    }

    $('btn-theme-toggle').addEventListener('click', function () {
      sfx('toggle');
      state.lightMode = !state.lightMode;
      document.body.classList.toggle('theme-light', state.lightMode);
      document.documentElement.setAttribute('data-theme', state.lightMode ? 'light' : 'dark');
      $('btn-theme-toggle').textContent = state.lightMode ? '☾' : '☀';
    });

    /* Step Wizard Pills & Buttons */
    document.querySelectorAll('[data-step-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        sfx('click');
        goToStep(btn.getAttribute('data-step-btn'));
      });
    });
    if ($('btn-step-next')) {
      $('btn-step-next').addEventListener('click', function () {
        sfx('click');
        goToStep(state.step + 1);
      });
    }
    if ($('btn-step-prev')) {
      $('btn-step-prev').addEventListener('click', function () {
        sfx('click');
        goToStep(state.step - 1);
      });
    }

    /* 7-Model Vehicle Selector */
    $('veh-type-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-veh]');
      if (!btn) return;
      sfx('click');
      state.vehicleType = btn.getAttribute('data-veh');
      resetZoom();
      renderVehiclePills();
      renderQuickModelChips();
      renderBlueprint();
    });

    /* Quick Model Chips in Step 3 */
    if ($('model-quick-chips')) {
      $('model-quick-chips').addEventListener('click', function (e) {
        var chip = e.target.closest('[data-model-chip]');
        if (!chip) return;
        sfx('tick');
        $('inp-modelo').value = chip.getAttribute('data-model-chip');
        updateWaHref();
      });
    }

    setupStageZoomPanAndTap();

    $('dmg-type-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-dmg]');
      if (!btn || !state.pendingTap) return;
      sfx('pin');
      state.pins.push({
        xPct: state.pendingTap.xPct,
        yPct: state.pendingTap.yPct,
        type: btn.getAttribute('data-dmg'),
        zone: state.pendingTap.zone,
      });
      closeDamageSheet();
      renderBlueprint();
      updateWaHref();
    });

    if ($('btn-close-sheet')) $('btn-close-sheet').addEventListener('click', closeDamageSheet);
    if ($('damage-sheet')) {
      $('damage-sheet').addEventListener('click', function (e) {
        if (e.target === $('damage-sheet')) closeDamageSheet();
      });
    }

    $('damage-list').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-del-pin]');
      if (!btn) return;
      sfx('click');
      state.pins.splice(Number(btn.getAttribute('data-del-pin')), 1);
      renderBlueprint();
      updateWaHref();
    });

    $('btn-clear-pins').addEventListener('click', function () {
      sfx('click');
      state.pins = [];
      renderBlueprint();
      updateWaHref();
    });

    /* Photos (4 real slots + photorealistic workshop demo photos) */
    $('photos-grid-4').addEventListener('change', function (e) {
      var inp = e.target.closest('[data-photo-file]');
      if (!inp || !inp.files || !inp.files[0]) return;
      var idx = Number(inp.getAttribute('data-photo-file'));
      var reader = new FileReader();
      reader.onload = function (ev) {
        sfx('shutter');
        state.photos[idx] = ev.target.result;
        renderPhotosGrid();
      };
      reader.readAsDataURL(inp.files[0]);
    });

    $('btn-load-demo-photos').addEventListener('click', function () {
      sfx('shutter');
      state.photos = (TS.DEMO_PHOTOS || []).slice();
      renderPhotosGrid();
      showToast('4 fotos reales de taller cargadas.');
    });

    /* Step 3 Telemetry Inputs */
    $('btn-km-minus').addEventListener('click', function () {
      sfx('tick');
      $('inp-km').value = String(Math.max(0, Number($('inp-km').value || 0) - 1000));
      updateWaHref();
    });
    $('btn-km-plus').addEventListener('click', function () {
      sfx('tick');
      $('inp-km').value = String(Number($('inp-km').value || 0) + 1000);
      updateWaHref();
    });
    $('inp-fuel').addEventListener('input', function (e) {
      sfx('tick');
      updateFuelGauge(e.target.value);
      updateWaHref();
    });

    ['inp-patente', 'inp-modelo', 'inp-km', 'inp-client-name', 'inp-client-wa', 'inp-work-desc', 'inp-work-price'].forEach(function (id) {
      $(id).addEventListener('input', updateWaHref);
    });

    $('belongings-checks').addEventListener('change', function () {
      if ($('belongings-count')) $('belongings-count').textContent = String(getCheckedBelongingsCount());
    });

    /* Step 4 Presets & Save PDF */
    $('work-presets-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-preset]');
      if (!btn) return;
      var p = TS.WORK_PRESETS[Number(btn.getAttribute('data-preset'))];
      if (!p) return;
      sfx('click');
      $('inp-work-desc').value = p.label;
      $('inp-work-price').value = String(state.tenant.currency === 'CLP' ? p.priceCLP : p.priceARS);
      updateWaHref();
    });

    $('btn-save-acta').addEventListener('click', function () {
      sfx('stamp');
      var acta = collectCurrentActa();
      state.actas.unshift(acta);
      saveActas();
      updateWaHref();
      var pdfName = TS.exportActaPdf(acta, state.tenant);
      showToast('Acta guardada y PDF descargado: ' + pdfName);
      state.actaCode = randomActaCode();
      $('acta-code-display').textContent = state.actaCode;
      syncLivePaper();
    });

    /* Owner Patio Panel */
    $('btn-open-owner').addEventListener('click', function () {
      sfx('click');
      state.view = state.view === 'owner' ? 'reception' : 'owner';
      syncOwnerView();
    });
    $('btn-back-reception').addEventListener('click', function () {
      sfx('click');
      state.view = 'reception';
      syncOwnerView();
    });

    $('owner-pin-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var pin = ($('owner-pin-form').querySelector('input[name="pin"]').value || '').trim();
      if (pin === (state.tenant.pin || '1234')) {
        sfx('stamp');
        state.ownerUnlocked = true;
        $('owner-pin-error').classList.add('is-hidden');
        syncOwnerView();
      } else {
        $('owner-pin-error').classList.remove('is-hidden');
      }
    });

    document.querySelectorAll('[data-owner-tab-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        sfx('click');
        state.ownerTab = btn.getAttribute('data-owner-tab-btn');
        syncOwnerView();
      });
    });

    $('patio-search').addEventListener('input', function (e) {
      state.patioSearch = e.target.value;
      renderPatio();
    });

    $('patio-list').addEventListener('click', function (e) {
      var adv = e.target.closest('[data-patio-advance]');
      if (adv) {
        var code = adv.getAttribute('data-patio-advance');
        var item = state.actas.find(function (x) { return x.code === code; });
        if (item) {
          sfx('toggle');
          item.status =
            item.status === 'Ingresado'
              ? 'En Proceso'
              : item.status === 'En Proceso'
              ? 'Listo para Retirar'
              : 'Ingresado';
          saveActas();
          renderPatio();
          showToast('Estado de ' + item.patente + ': ' + item.status);
        }
        return;
      }
      var pdfBtn = e.target.closest('[data-patio-pdf]');
      if (pdfBtn) {
        var c2 = pdfBtn.getAttribute('data-patio-pdf');
        var a2 = state.actas.find(function (x) { return x.code === c2; });
        if (a2) TS.exportActaPdf(a2, state.tenant);
      }
    });

    $('brand-settings-form').addEventListener('submit', function (e) {
      e.preventDefault();
      state.tenant.businessName = $('cfg-biz-name').value.trim() || state.tenant.businessName;
      state.tenant.city = $('cfg-city').value.trim() || state.tenant.city;
      state.tenant.whatsapp = $('cfg-wa').value.replace(/\D+/g, '') || state.tenant.whatsapp;
      state.tenant.currency = $('cfg-cur').value || 'ARS';
      state.tenant.brandColor = $('cfg-color').value || '#FF4500';
      state.tenant.legalClause = $('cfg-legal').value.trim() || state.tenant.legalClause;
      saveTenant();
      applyBrand();
      updateWaHref();
      showToast('Configuración guardada.');
    });

    $('cfg-logo-file').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function (ev) {
        state.tenant.logoDataUrl = ev.target.result;
        saveTenant();
        applyBrand();
      };
      rd.readAsDataURL(f);
    });
  }

  function dismissBootSplash() {
    var el = $('boot-splash');
    if (el && !el.classList.contains('is-done')) el.classList.add('is-done');
  }

  function init() {
    loadData();
    applyBrand();
    var splash = $('boot-splash');
    if (splash) {
      splash.addEventListener('click', dismissBootSplash);
      setTimeout(dismissBootSplash, 650);
    }
    updateSoundButtonLabel();
    renderVehiclePills();
    renderQuickModelChips();
    renderDamageSheetPills();
    renderBlueprint();
    renderPhotosGrid();
    renderChecklistAndPresets();
    applyStageTransform();
    setupSignaturePad();
    bindEvents();
    updateFuelGauge($('inp-fuel') ? $('inp-fuel').value : 50);
    goToStep(1);
    updateWaHref();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
