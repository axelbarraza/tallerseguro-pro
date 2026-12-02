/* ==========================================================================
   TallerSeguro Pro — Recepción Vehicular, Mapa Táctil, Firma, Patio & PDF A4
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});
  var PHOTO_ANGLES = ['Frente', 'Trasera', 'Lateral Izq.', 'Lateral Der.'];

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
  var AUTH_KEY = 'ts_auth_' + slug;

  var state = {
    slug: slug,
    view: 'reception',
    ownerUnlocked: false,
    ownerTab: 'patio',
    darkMode: false,
    vehicleType: 'sedan',
    activeDamageType: 'rayon',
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
      brandColor: '#C2410C',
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
    } catch (e2) {
      state.actas = [];
    }
    saveTenant();
  }

  function saveTenant() {
    try {
      global.localStorage.setItem(TENANT_KEY, JSON.stringify(state.tenant));
    } catch (e) {}
  }

  function saveActas() {
    try {
      global.localStorage.setItem(ACTAS_KEY, JSON.stringify(state.actas));
    } catch (e) {}
  }

  function applyBrand() {
    var t = state.tenant;
    var root = document.documentElement;
    root.style.setProperty('--brand-color', t.brandColor || '#C2410C');

    $('header-brand-name').textContent = t.businessName;
    $('header-brand-city').textContent = t.city;
    $('header-brand-cur').textContent = t.currency;
    $('hero-city-kicker').textContent = (t.city || 'TALLER').toUpperCase() + ' · RECEPCIÓN DIGITAL 30 SEG';
    $('acta-code-display').textContent = state.actaCode;

    var curCfg = TS.CURRENCY_CFG[t.currency] || TS.CURRENCY_CFG.ARS;
    $('lbl-patente').textContent = curCfg.plateLabel;
    $('lbl-work-price').textContent = 'Presupuesto estimado (' + t.currency + ' · opcional)';
    $('lbl-deposit-badge').textContent = curCfg.depositLabel + ' / Orden segura · ' + curCfg.docLabel;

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
    document.title = t.businessName + ' — TallerSeguro Pro';
  }

  function renderVehiclePills() {
    $('veh-type-pills').innerHTML = TS.VEHICLE_TYPES.map(function (v) {
      var active = state.vehicleType === v.id ? ' is-active' : '';
      return '<button type="button" class="seg-pill veh-type-btn' + active + '" data-veh="' + v.id + '">' + escHtml(v.label) + '</button>';
    }).join('');
  }

  function renderDamagePills() {
    $('dmg-type-pills').innerHTML = TS.DAMAGE_TYPES.map(function (d) {
      var active = state.activeDamageType === d.id ? ' is-active' : '';
      return '<button type="button" class="seg-pill dmg-pill dmg-type-btn' + active + '" data-dmg="' + d.id + '">' + escHtml(d.label) + '</button>';
    }).join('');
  }

  function renderBlueprint() {
    var stage = $('blueprint-stage');
    var stroke = state.darkMode ? '#94A3B8' : '#334155';
    var fill = state.darkMode ? '#1E293B' : '#E2E8F0';
    var pinsHtml = state.pins.map(function (pin, idx) {
      var dt = TS.DAMAGE_TYPES.find(function (d) { return d.id === pin.type; }) || TS.DAMAGE_TYPES[0];
      return (
        '<button type="button" class="damage-pin" data-pin-idx="' + idx + '" ' +
        'style="left:' + pin.xPct.toFixed(1) + '%;top:' + pin.yPct.toFixed(1) + '%;background:' + dt.color + ';" ' +
        'title="Tocá para quitar marca #' + (idx + 1) + '">' + (idx + 1) + '</button>'
      );
    }).join('');
    stage.innerHTML = TS.getBlueprintSvgMarkup(state.vehicleType, stroke, fill) + pinsHtml;
    renderDamageList();
  }

  function renderDamageList() {
    var box = $('damage-list');
    if (!state.pins.length) {
      box.innerHTML = '<div class="damage-chip" style="color:var(--ink-muted);">Sin daños marcados aún. Tocá sobre cualquier parte del vehículo para fijar una marca.</div>';
      return;
    }
    box.innerHTML = state.pins.map(function (pin, idx) {
      var dt = TS.DAMAGE_TYPES.find(function (d) { return d.id === pin.type; }) || TS.DAMAGE_TYPES[0];
      return (
        '<div class="damage-chip">' +
        '<span><strong style="color:' + dt.color + ';">#' + (idx + 1) + '</strong> · ' + escHtml(dt.label) + ' <span style="color:var(--ink-muted);">(' + escHtml(pin.zone) + ')</span></span>' +
        '<button type="button" class="btn btn-sm btn-ghost" data-del-pin="' + idx + '">Quitar</button>' +
        '</div>'
      );
    }).join('');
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
  }

  function generateProceduralDemoPhotos() {
    var palettes = [
      ['#1E293B', '#334155', 'FRENTE · ÓPTICAS Y PARAGOLPES OK'],
      ['#0F172A', '#1E3A5F', 'TRASERA · BAÚL Y FAROS'],
      ['#1F2937', '#3F3F46', 'LATERAL IZQ. · PUERTAS'],
      ['#172554', '#1E40AF', 'LATERAL DER. · GUARDABARROS'],
    ];
    for (var i = 0; i < 4; i++) {
      var c = document.createElement('canvas');
      c.width = 480;
      c.height = 360;
      var ctx = c.getContext('2d');
      var g = ctx.createLinearGradient(0, 0, 480, 360);
      g.addColorStop(0, palettes[i][0]);
      g.addColorStop(1, palettes[i][1]);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 480, 360);
      // Stylized car silhouette inside inspection photo
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(70, 145, 340, 95, 22);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(130, 92, 220, 70, 18);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath(); ctx.arc(145, 240, 34, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(335, 240, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FBBF24';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(palettes[i][2], 24, 38);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(state.actaCode + ' · VERIFICADO', 24, 336);
      state.photos[i] = c.toDataURL('image/jpeg', 0.85);
    }
    renderPhotosGrid();
    showToast('4 fotos de inspección demo cargadas.');
  }

  function renderChecklistAndPresets() {
    $('belongings-checks').innerHTML = TS.BELONGINGS.map(function (b) {
      return (
        '<label class="check-tile"><input type="checkbox" class="chk-belong" value="' + escHtml(b.label) + '" checked />' +
        '<span>' + escHtml(b.label) + '</span></label>'
      );
    }).join('');

    $('work-presets-pills').innerHTML = TS.WORK_PRESETS.map(function (p, i) {
      return '<button type="button" class="seg-pill work-preset-btn" data-preset="' + i + '">' + escHtml(p.label) + '</button>';
    }).join('');
  }

  function setupSignaturePad() {
    var canvas = $('sig-canvas');
    var ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var drawing = false;

    function pos(ev) {
      var rect = canvas.getBoundingClientRect();
      var touch = ev.touches && ev.touches[0];
      var clientX = touch ? touch.clientX : ev.clientX;
      var clientY = touch ? touch.clientY : ev.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * canvas.width,
        y: ((clientY - rect.top) / rect.height) * canvas.height,
      };
    }

    function start(ev) {
      drawing = true;
      state.sigHasStroke = true;
      var pt = pos(ev);
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
    }
    function move(ev) {
      if (!drawing) return;
      var pt = pos(ev);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
    function stop() {
      drawing = false;
    }

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    global.addEventListener('mouseup', stop);
    canvas.addEventListener('touchstart', function (e) { e.preventDefault(); start(e); }, { passive: false });
    canvas.addEventListener('touchmove', function (e) { e.preventDefault(); move(e); }, { passive: false });
    canvas.addEventListener('touchend', stop);

    $('btn-clear-sig').addEventListener('click', function () {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      state.sigHasStroke = false;
    });
  }

  function collectCurrentActa() {
    var belongs = [];
    document.querySelectorAll('.chk-belong:checked').forEach(function (chk) {
      belongs.push(chk.value);
    });
    var sigData = state.sigHasStroke ? $('sig-canvas').toDataURL('image/png') : '';
    return {
      code: state.actaCode,
      dateLabel: new Date().toLocaleDateString('es-AR'),
      createdAt: new Date().toISOString(),
      status: 'Ingresado',
      vehicleType: state.vehicleType,
      patente: ($('inp-patente').value || '').trim().toUpperCase() || 'SIN-PATENTE',
      modelo: ($('inp-modelo').value || '').trim() || 'Vehículo en recepción',
      km: Number($('inp-km').value || 0),
      fuel: Number($('inp-fuel').value || 50),
      clientName: ($('inp-client-name').value || '').trim() || 'Cliente mostrador',
      clientWa: ($('inp-client-wa').value || '').replace(/\D+/g, ''),
      workDesc: ($('inp-work-desc').value || '').trim() || 'Revisión general y diagnóstico',
      workPrice: Number($('inp-work-price').value || 0),
      belongings: belongs,
      pins: state.pins.slice(),
      photos: state.photos.slice(),
      signatureDataUrl: sigData,
    };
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

  function sfx(name) {
    try {
      if (global.SoundFX && typeof global.SoundFX[name] === 'function') {
        global.SoundFX[name]();
      }
    } catch (e) {}
  }

  function updateSoundButtonLabel() {
    var btn = $('btn-sound-toggle');
    if (!btn || !global.SoundFX) return;
    var on = global.SoundFX.isEnabled();
    btn.textContent = on ? '🔊 Sonido ON' : '🔇 Silencio';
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

  function updateTelemetrySteps() {
    var hasMap = state.pins.length > 0;
    var hasPhotos = state.photos.some(Boolean);
    var hasData = Boolean(($('inp-patente') && $('inp-patente').value.trim()) && ($('inp-modelo') && $('inp-modelo').value.trim()));
    var hasSig = !!state.sigHasStroke;
    var map = { map: hasMap, photos: hasPhotos, data: hasData, sig: hasSig };
    Object.keys(map).forEach(function (k) {
      var el = document.querySelector('[data-tel-step="' + k + '"]');
      if (el) el.classList.toggle('is-done', !!map[k]);
    });
  }

  function updateWaHref() {
    var acta = collectCurrentActa();
    $('btn-wa-acta').href = buildWhatsAppActaHref(acta);
    updateTelemetrySteps();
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
      listEl.innerHTML = '<div class="bento-card" style="text-align:center;color:var(--ink-muted);">Todavía no hay actas registradas. Guardá una recepción y aparecerá acá.</div>';
      return;
    }

    listEl.innerHTML = filtered.map(function (a) {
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
        '<div style="font-size:13px;color:var(--ink-secondary);margin-top:4px;">' +
        escHtml(a.modelo) + ' · ' + escHtml(a.clientName) + ' · ' + a.pins.length + ' marca(s)' +
        '</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
        '<button type="button" class="btn btn-sm btn-ghost" data-patio-advance="' + escHtml(a.code) + '">' + nextBtnLbl + '</button>' +
        '<button type="button" class="btn btn-sm btn-ghost" data-patio-pdf="' + escHtml(a.code) + '">PDF</button>' +
        '<a class="btn btn-sm btn-wa" href="' + waHref + '" target="_blank" rel="noopener">Avisar WhatsApp</a>' +
        '</div>' +
        '</div>'
      );
    }).join('');
  }

  function syncOwnerView() {
    $('reception-view').classList.toggle('is-hidden', state.view !== 'reception');
    $('owner-panel').classList.toggle('is-hidden', state.view !== 'owner');
    $('thumb-dock').classList.toggle('is-hidden', state.view !== 'reception');

    if (state.view === 'owner') {
      $('owner-pin-gate').classList.toggle('is-hidden', state.ownerUnlocked);
      $('owner-workspace').classList.toggle('is-hidden', !state.ownerUnlocked);
      if (state.ownerUnlocked) {
        document.querySelectorAll('[data-owner-tab-btn]').forEach(function (b) {
          b.classList.toggle('is-active', b.getAttribute('data-owner-tab-btn') === state.ownerTab);
        });
        $('owner-tab-patio').classList.toggle('is-hidden', state.ownerTab !== 'patio');
        $('owner-tab-brand').classList.toggle('is-hidden', state.ownerTab !== 'brand');
        renderPatio();
        $('cfg-biz-name').value = state.tenant.businessName;
        $('cfg-city').value = state.tenant.city;
        $('cfg-wa').value = state.tenant.whatsapp;
        $('cfg-cur').value = state.tenant.currency;
        $('cfg-color').value = state.tenant.brandColor || '#C2410C';
        $('cfg-legal').value = state.tenant.legalClause || '';
      }
    }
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
      state.darkMode = !state.darkMode;
      document.body.classList.toggle('theme-dark', state.darkMode);
      $('btn-theme-toggle').textContent = state.darkMode ? '☀ Modo Día' : '☾ Modo Taller';
      renderBlueprint();
    });

    $('veh-type-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-veh]');
      if (!btn) return;
      sfx('click');
      state.vehicleType = btn.getAttribute('data-veh');
      renderVehiclePills();
      renderBlueprint();
    });

    $('dmg-type-pills').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-dmg]');
      if (!btn) return;
      sfx('click');
      state.activeDamageType = btn.getAttribute('data-dmg');
      renderDamagePills();
    });

    $('blueprint-stage').addEventListener('click', function (e) {
      var pinBtn = e.target.closest('[data-pin-idx]');
      if (pinBtn) {
        sfx('click');
        var idx = Number(pinBtn.getAttribute('data-pin-idx'));
        state.pins.splice(idx, 1);
        renderBlueprint();
        updateWaHref();
        return;
      }
      sfx('pin');
      var rect = $('blueprint-stage').getBoundingClientRect();
      var xPct = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
      var yPct = Math.max(6, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
      var zone = xPct < 33 ? 'Frente' : xPct > 67 ? 'Atrás' : yPct < 50 ? 'Lat. Izq' : 'Lat. Der';
      state.pins.push({ xPct: xPct, yPct: yPct, type: state.activeDamageType, zone: zone });
      renderBlueprint();
      updateWaHref();
    });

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

    $('photos-grid-4').addEventListener('change', function (e) {
      var inp = e.target.closest('[data-photo-file]');
      if (!inp || !inp.files || !inp.files[0]) return;
      var idx = Number(inp.getAttribute('data-photo-file'));
      var reader = new FileReader();
      reader.onload = function (ev) {
        sfx('shutter');
        state.photos[idx] = ev.target.result;
        renderPhotosGrid();
        updateTelemetrySteps();
      };
      reader.readAsDataURL(inp.files[0]);
    });

    $('btn-load-demo-photos').addEventListener('click', function () {
      sfx('shutter');
      generateProceduralDemoPhotos();
      updateTelemetrySteps();
    });

    $('btn-km-minus').addEventListener('click', function () {
      sfx('tick');
      var v = Math.max(0, Number($('inp-km').value || 0) - 1000);
      $('inp-km').value = String(v);
      updateWaHref();
    });
    $('btn-km-plus').addEventListener('click', function () {
      sfx('tick');
      var v = Number($('inp-km').value || 0) + 1000;
      $('inp-km').value = String(v);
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
    });

    // Owner panel & auth
    $('btn-open-owner').addEventListener('click', function () {
      sfx('click');
      state.view = state.view === 'owner' ? 'reception' : 'owner';
      syncOwnerView();
    });
    $('btn-back-reception').addEventListener('click', function () {
      state.view = 'reception';
      syncOwnerView();
    });

    $('owner-pin-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var pin = ($('owner-pin-form').querySelector('input[name="pin"]').value || '').trim();
      if (pin === (state.tenant.pin || '1234')) {
        state.ownerUnlocked = true;
        $('owner-pin-error').classList.add('is-hidden');
        syncOwnerView();
      } else {
        $('owner-pin-error').classList.remove('is-hidden');
      }
    });

    document.querySelectorAll('[data-owner-tab-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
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
      state.tenant.brandColor = $('cfg-color').value || '#C2410C';
      state.tenant.legalClause = $('cfg-legal').value.trim() || state.tenant.legalClause;
      saveTenant();
      applyBrand();
      updateWaHref();
      showToast('Configuración del taller guardada.');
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
    if (!el || el.classList.contains('is-done')) return;
    el.classList.add('is-done');
  }

  function init() {
    loadData();
    applyBrand();
    if ($('boot-brand-label') && state.tenant) {
      $('boot-brand-label').textContent = state.tenant.businessName;
    }
    var splash = $('boot-splash');
    if (splash) {
      splash.addEventListener('click', dismissBootSplash);
      setTimeout(dismissBootSplash, 760);
    }
    updateSoundButtonLabel();
    renderVehiclePills();
    renderDamagePills();
    renderBlueprint();
    renderPhotosGrid();
    renderChecklistAndPresets();
    setupSignaturePad();
    bindEvents();
    updateFuelGauge($('inp-fuel') ? $('inp-fuel').value : 50);
    updateWaHref();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
