/* ==========================================================================
   FichaTaller — Controlador Principal (Login -> Inicio -> Nuevo -> Base Datos)
   ========================================================================== */
(function (global) {
  'use strict';

  var FT = (global.FT = global.FT || {});
  var PHOTO_LABELS = ['Frente', 'Atrás', 'Lateral Izq.', 'Lateral Der.'];
  var MIN_ZOOM = 1;
  var MAX_ZOOM = 3.2;

  function $(id) {
    return document.getElementById(id);
  }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function nextOrderCode(orders) {
    var base = 1001 + (Array.isArray(orders) ? orders.length : 0);
    return 'ORD-' + base;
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

  function compressImageDataUrl(dataUrl, maxDim, cb) {
    var im = new Image();
    im.onload = function () {
      try {
        var w = im.naturalWidth || 800;
        var h = im.naturalHeight || 600;
        var scale = Math.min(1, (maxDim || 960) / Math.max(w, h));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * scale));
        c.height = Math.max(1, Math.round(h * scale));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.78));
      } catch (e) {
        cb(dataUrl);
      }
    };
    im.onerror = function () { cb(dataUrl); };
    im.src = dataUrl;
  }

  // Convierte una foto de ejemplo local a dataURL cuando corre en http/https (evita errores en file://)
  function urlToSafeDataUrl(url, cb) {
    if (!url) return cb('');
    if (url.indexOf('data:image/') === 0) return cb(url);
    try {
      fetch(url)
        .then(function (r) { return r.blob(); })
        .then(function (blob) {
          var rd = new FileReader();
          rd.onload = function () {
            compressImageDataUrl(rd.result, 900, cb);
          };
          rd.onerror = function () { cb(''); };
          rd.readAsDataURL(blob);
        })
        .catch(function () { cb(''); });
    } catch (e) {
      cb('');
    }
  }

  var q = FT.parseQuery();
  var slug = FT.slugify(q.n || 'fichataller-principal');
  var TENANT_KEY = 'ft_tenant_' + slug;
  var ORDERS_KEY = 'ft_orders_' + slug;
  var SESSION_KEY = 'ft_logged_' + slug;

  var state = {
    loggedIn: false,
    screen: 'home', // home | new | list | detail | settings
    wizStep: 1,
    vehicleType: 'auto',
    vehicleView: 'side',
    fuel: 50,
    billingMode: 'particular',
    zoom: 1,
    panX: 0,
    panY: 0,
    pendingTap: null,
    draftCode: 'ORD-1001',
    pins: [],
    photos: ['', '', '', ''],
    sigHasStroke: false,
    listSearch: '',
    listFilter: 'Todos',
    activeOrderCode: '',
    tenant: null,
    orders: [],
  };

  function defaultTenant() {
    return {
      businessName: 'Taller Chapa y Pintura Norte',
      city: 'Rosario',
      whatsapp: '5493410000000',
      currency: 'ARS',
      alias: 'mitaller.mp',
      pin: '1234',
      logoDataUrl: '',
      legalClause:
        'El cliente deja constancia de que el estado exterior de carrocería, kilometraje, combustible y elementos declarados arriba corresponden al ingreso real del vehículo.',
    };
  }

  function loadStorage() {
    var t = defaultTenant();
    try {
      var rawT = global.localStorage.getItem(TENANT_KEY);
      if (rawT) {
        var parsed = JSON.parse(rawT);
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
    if (q.alias) t.alias = q.alias;
    state.tenant = t;

    try {
      var rawO = global.localStorage.getItem(ORDERS_KEY);
      state.orders = rawO ? JSON.parse(rawO) : [];
      if (!Array.isArray(state.orders)) state.orders = [];
    } catch (e) {
      state.orders = [];
    }

    try {
      state.loggedIn = global.sessionStorage.getItem(SESSION_KEY) === '1';
    } catch (e) {
      state.loggedIn = false;
    }
  }

  function saveTenant() {
    try {
      global.localStorage.setItem(TENANT_KEY, JSON.stringify(state.tenant));
    } catch (e) {}
  }

  function saveOrders() {
    try {
      global.localStorage.setItem(ORDERS_KEY, JSON.stringify(state.orders.slice(0, 80)));
    } catch (e) {
      try {
        global.localStorage.setItem(ORDERS_KEY, JSON.stringify(state.orders.slice(0, 30)));
      } catch (e2) {}
    }
  }

  function setLoggedIn(flag) {
    state.loggedIn = !!flag;
    try {
      if (flag) global.sessionStorage.setItem(SESSION_KEY, '1');
      else global.sessionStorage.removeItem(SESSION_KEY);
    } catch (e) {}
    syncAuthVisibility();
  }

  function getInitials(name) {
    return (
      String(name || 'FT')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(function (w) { return w[0].toUpperCase(); })
        .join('') || 'FT'
    );
  }

  function applyTenantBranding() {
    var t = state.tenant;
    var curCfg = FT.CURRENCY_CFG[t.currency] || FT.CURRENCY_CFG.ARS;

    $('login-biz-name').textContent = t.businessName;
    $('login-biz-city').textContent = t.city || 'Argentina';
    $('top-biz-name').textContent = t.businessName;
    $('top-biz-city').textContent = (t.city || '') + ' · ' + curCfg.code;
    $('top-logo-initials').textContent = getInitials(t.businessName);

    var hasLogo = !!(t.logoDataUrl && t.logoDataUrl.indexOf('data:image/') === 0);
    $('login-logo-img').classList.toggle('is-hidden', !hasLogo);
    $('login-logo-svg').classList.toggle('is-hidden', hasLogo);
    $('top-logo-img').classList.toggle('is-hidden', !hasLogo);
    $('top-logo-initials').classList.toggle('is-hidden', hasLogo);
    if (hasLogo) {
      $('login-logo-img').src = t.logoDataUrl;
      $('top-logo-img').src = t.logoDataUrl;
    }

    $('lbl-patente').textContent = curCfg.plateLabel + ' *';
    $('lbl-price').textContent = 'Presupuesto (' + curCfg.code + ')';
    $('lbl-deposit').textContent = curCfg.depositLabel + ' recibida';
  }

  function syncAuthVisibility() {
    $('screen-login').classList.toggle('is-hidden', state.loggedIn);
    $('app-shell').classList.toggle('is-hidden', !state.loggedIn);
    if (state.loggedIn) {
      navigateTo(state.screen || 'home');
    }
  }

  function navigateTo(scr) {
    state.screen = scr;
    ['home', 'new', 'list', 'detail', 'settings'].forEach(function (k) {
      var el = $('screen-' + k);
      if (el) el.classList.toggle('is-hidden', k !== scr);
    });

    if (scr === 'home') renderHome();
    if (scr === 'list') renderVehiclesList();
    if (scr === 'detail') renderOrderDetail();
    if (scr === 'settings') populateSettingsForm();
    global.scrollTo(0, 0);
  }

  // =========================================================================
  // PANTALLA INICIO (HOME)
  // =========================================================================
  function renderHome() {
    var inCnt = state.orders.filter(function (o) { return o.status === 'Ingresado'; }).length;
    var workCnt = state.orders.filter(function (o) { return o.status === 'En trabajo'; }).length;
    var readyCnt = state.orders.filter(function (o) { return o.status === 'Listo para retirar'; }).length;

    $('stat-in').textContent = String(inCnt);
    $('stat-work').textContent = String(workCnt);
    $('stat-ready').textContent = String(readyCnt);
    $('home-total-count').textContent = String(state.orders.length);

    var recentBox = $('home-recent-list');
    if (!state.orders.length) {
      recentBox.innerHTML =
        '<div class="empty-box">Todavía no hay vehículos cargados en el taller.<br/>Tocá <strong>Ingresar Nuevo Vehículo</strong> arriba para empezar.</div>';
      return;
    }

    recentBox.innerHTML = state.orders
      .slice(0, 4)
      .map(renderVehicleCardHtml)
      .join('');
  }

  function statusClass(st) {
    if (st === 'Listo para retirar') return 'status-pill is-ready';
    if (st === 'En trabajo') return 'status-pill is-work';
    return 'status-pill';
  }

  function renderVehicleCardHtml(o) {
    var vehMeta = FT.getVehicleMeta(o.vehicleType);
    var priceInfo = o.workPrice > 0 ? FT.formatMoney(o.workPrice, state.tenant.currency) : 'Sin importe';
    return (
      '<div class="veh-row-card" data-open-order="' + esc(o.code) + '">' +
      '<div class="veh-row-main">' +
      '<div class="veh-row-top">' +
      '<span class="plate-tag">' + esc(o.patente) + '</span>' +
      '<span class="' + statusClass(o.status) + '">' + esc(o.status) + '</span>' +
      '<span class="mono" style="font-size:11.5px;color:var(--ink-muted);">' + esc(o.code) + '</span>' +
      '</div>' +
      '<div class="veh-row-sub">' + esc(vehMeta.label) + ' · ' + esc(o.modelo) + '</div>' +
      '<div class="veh-row-meta">' +
      esc(o.clientName) + ' · ' + esc(o.workDesc || 'Ingreso a taller') + ' · ' + esc(priceInfo) +
      '</div>' +
      '</div>' +
      '<span class="veh-row-arrow">›</span>' +
      '</div>'
    );
  }

  // =========================================================================
  // PANTALLA NUEVO VEHÍCULO (FLUJO DE 3 PASOS)
  // =========================================================================
  function startNewVehicleFlow() {
    state.wizStep = 1;
    state.vehicleType = 'auto';
    state.vehicleView = 'side';
    state.fuel = 50;
    state.billingMode = 'particular';
    state.draftCode = nextOrderCode(state.orders);
    state.pins = [];
    state.photos = ['', '', '', ''];
    state.sigHasStroke = false;
    resetZoom();

    $('new-order-code').textContent = state.draftCode;
    ['inp-patente', 'inp-km', 'inp-modelo', 'inp-client-name', 'inp-client-wa', 'inp-insurer', 'inp-work-desc', 'inp-price', 'inp-deposit', 'inp-eta'].forEach(function (id) {
      if ($(id)) $(id).value = '';
    });
    if ($('chk-dirty')) $('chk-dirty').checked = false;
    if ($('chk-warning-light')) $('chk-warning-light').checked = false;

    renderCategoryButtons();
    renderModelChips();
    renderFuelButtons();
    renderBelongingsChecks();
    renderPhotosSlots();
    renderInspectorStage();
    updateBillingSwitch();
    updateBalanceBox();
    clearSignaturePad();
    setWizardStep(1);
    navigateTo('new');
  }

  function setWizardStep(n) {
    var step = Math.max(1, Math.min(3, Number(n) || 1));
    state.wizStep = step;
    for (var i = 1; i <= 3; i++) {
      $('wiz-panel-' + i).classList.toggle('is-hidden', i !== step);
    }
    document.querySelectorAll('[data-wiz-step]').forEach(function (b) {
      b.classList.toggle('is-active', Number(b.getAttribute('data-wiz-step')) === step);
    });
    if (step === 3) {
      updateSummaryBeforeSign();
      setTimeout(resizeSigCanvas, 30);
    }
    global.scrollTo(0, 0);
  }

  function renderCategoryButtons() {
    var cur = FT.normalizeVehicleId(state.vehicleType);
    $('veh-category-grid').innerHTML = FT.VEHICLE_TYPES.map(function (v) {
      var act = v.id === cur ? ' is-active' : '';
      return (
        '<button type="button" class="veh-cat-btn' + act + '" data-pick-veh="' + v.id + '">' +
        '<strong>' + esc(v.label) + '</strong>' +
        '<span>' + esc(v.sub) + '</span>' +
        '</button>'
      );
    }).join('');
  }

  function renderModelChips() {
    var meta = FT.getVehicleMeta(state.vehicleType);
    $('model-presets-row').innerHTML = (meta.presets || [])
      .map(function (m) {
        return '<button type="button" class="chip-btn" data-model-chip="' + esc(m) + '">' + esc(m) + '</button>';
      })
      .join('');
  }

  function renderFuelButtons() {
    $('fuel-selector').innerHTML = FT.FUEL_LEVELS.map(function (f) {
      var act = f.val === state.fuel ? ' is-active' : '';
      return '<button type="button" class="fuel-btn' + act + '" data-fuel-val="' + f.val + '">' + esc(f.label) + '</button>';
    }).join('');
  }

  function renderBelongingsChecks() {
    var items = FT.getBelongingsFor(state.vehicleType);
    $('belongings-grid').innerHTML = items
      .map(function (lbl) {
        return '<label class="check-item"><input type="checkbox" value="' + esc(lbl) + '" /><span>' + esc(lbl) + '</span></label>';
      })
      .join('');
  }

  function renderWorkAndEtaChips() {
    $('work-presets-row').innerHTML = FT.WORK_PRESETS.map(function (w, idx) {
      return '<button type="button" class="chip-btn" data-work-idx="' + idx + '">' + esc(w.label) + '</button>';
    }).join('');

    $('eta-presets-row').innerHTML = FT.DELIVERY_PRESETS.map(function (lbl) {
      return '<button type="button" class="chip-btn" data-eta-chip="' + esc(lbl) + '">' + esc(lbl) + '</button>';
    }).join('');

    $('damage-types-grid').innerHTML = FT.DAMAGE_TYPES.map(function (d) {
      return (
        '<button type="button" class="dmg-choice-btn" data-pick-dmg="' + d.id + '">' +
        '<span class="dmg-dot" style="background:' + d.color + ';"></span>' +
        '<span>' + esc(d.label) + '</span>' +
        '</button>'
      );
    }).join('');
  }

  // =========================================================================
  // INSPECTOR FOTOGRÁFICO DE 4 ÁNGULOS COHERENTES + ZOOM
  // =========================================================================
  function clampPan() {
    var st = $('photo-stage');
    if (!st || state.zoom <= 1.01) {
      state.panX = 0;
      state.panY = 0;
      return;
    }
    var r = st.getBoundingClientRect();
    var mx = ((r.width || 340) * (state.zoom - 1)) * 0.46;
    var my = ((r.height || 320) * (state.zoom - 1)) * 0.46;
    state.panX = Math.max(-mx, Math.min(mx, state.panX));
    state.panY = Math.max(-my, Math.min(my, state.panY));
  }

  function applyZoomTransform() {
    clampPan();
    var pz = $('stage-panzoom');
    if (pz) {
      pz.style.transform =
        'translate3d(' + state.panX.toFixed(1) + 'px,' + state.panY.toFixed(1) + 'px,0) scale(' + state.zoom.toFixed(3) + ')';
    }
    document.documentElement.style.setProperty('--stage-zoom', String(state.zoom.toFixed(3)));
    if ($('stage-zoom-badge')) $('stage-zoom-badge').textContent = state.zoom.toFixed(1) + '×';
  }

  function setZoom(z) {
    state.zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(z) || 1));
    if (state.zoom <= 1.02) {
      state.zoom = 1;
      state.panX = 0;
      state.panY = 0;
    }
    applyZoomTransform();
  }

  function resetZoom() {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    applyZoomTransform();
  }

  function renderInspectorStage() {
    var meta = FT.getVehicleMeta(state.vehicleType);
    var curView = FT.normalizeViewId(state.vehicleView);
    var imgSrc = FT.getVehicleViewImg(state.vehicleType, curView);

    $('inspector-veh-title').textContent = meta.label + ' — Tocá sobre la imagen para marcar';
    $('stage-view-badge').textContent = meta.label + ' · ' + FT.getViewLabel(curView);

    var imgEl = $('vehicle-stage-img');
    if (imgEl.getAttribute('src') !== imgSrc) {
      imgEl.setAttribute('src', imgSrc);
    }

    // Tabs de las 4 vistas con contador por vista
    $('view-angle-bar').innerHTML = FT.VEHICLE_VIEWS.map(function (vw) {
      var act = vw.id === curView ? ' is-active' : '';
      var count = state.pins.filter(function (p) { return FT.normalizeViewId(p.view) === vw.id; }).length;
      var badge = count > 0 ? '<span class="angle-badge">' + count + '</span>' : '';
      return '<button type="button" class="angle-tab' + act + '" data-angle-btn="' + vw.id + '"><span>' + esc(vw.label) + '</span>' + badge + '</button>';
    }).join('');

    // Pines sólo de la vista activa
    $('pins-layer').innerHTML = state.pins
      .map(function (p, idx) {
        if (FT.normalizeViewId(p.view) !== curView) return '';
        var dt = FT.DAMAGE_TYPES.find(function (d) { return d.id === p.type; }) || FT.DAMAGE_TYPES[0];
        return (
          '<button type="button" class="damage-pin" data-del-pin="' + idx + '" ' +
          'style="left:' + p.xPct.toFixed(1) + '%;top:' + p.yPct.toFixed(1) + '%;background:' + dt.color + ';" ' +
          'title="Quitar marca #' + (idx + 1) + '">' + (idx + 1) + '</button>'
        );
      })
      .join('');

    $('btn-clear-pins').classList.toggle('is-hidden', state.pins.length === 0);

    // Lista inferior de todas las marcas del vehículo
    if (!state.pins.length) {
      $('damage-items-list').innerHTML = '';
    } else {
      $('damage-items-list').innerHTML = state.pins
        .map(function (p, idx) {
          var dt = FT.DAMAGE_TYPES.find(function (d) { return d.id === p.type; }) || FT.DAMAGE_TYPES[0];
          var notePart = p.note ? ' — "' + esc(p.note) + '"' : '';
          return (
            '<div class="mark-row" data-jump-pin="' + idx + '">' +
            '<div class="mark-row-left">' +
            '<span class="mark-num" style="background:' + dt.color + ';">' + (idx + 1) + '</span>' +
            '<span><strong>' + esc(FT.getViewLabel(p.view)) + ' · ' + esc(p.zone) + ':</strong> ' + esc(dt.label) + notePart + '</span>' +
            '</div>' +
            '<button type="button" class="mark-del-btn" data-del-pin="' + idx + '" aria-label="Eliminar">✕</button>' +
            '</div>'
          );
        })
        .join('');
    }
  }

  function renderPhotosSlots() {
    $('photos-grid-4').innerHTML = PHOTO_LABELS.map(function (lbl, idx) {
      var src = state.photos[idx];
      var imgTag = src ? '<img src="' + src + '" alt="' + esc(lbl) + '" />' : '';
      return (
        '<label class="photo-box">' +
        imgTag +
        '<span>' + (src ? '✓ ' + esc(lbl) : '📷 ' + esc(lbl)) + '</span>' +
        '<input type="file" accept="image/*" capture="environment" class="is-hidden" data-photo-idx="' + idx + '" />' +
        '</label>'
      );
    }).join('');
  }

  function updateBillingSwitch() {
    document.querySelectorAll('[data-bill]').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-bill') === state.billingMode);
    });
    $('insurer-box').classList.toggle('is-hidden', state.billingMode !== 'seguro');
  }

  function updateBalanceBox() {
    var p = Math.max(0, Number($('inp-price').value) || 0);
    var d = Math.max(0, Number($('inp-deposit').value) || 0);
    var bal = Math.max(0, p - d);
    $('calc-balance-box').textContent = p > 0 ? FT.formatMoney(bal, state.tenant.currency) : 'A confirmar';
  }

  function updateSummaryBeforeSign() {
    var pat = ($('inp-patente').value || '').trim().toUpperCase() || 'Sin patente';
    var mod = ($('inp-modelo').value || '').trim() || FT.getVehicleMeta(state.vehicleType).label;
    $('summary-before-sign').textContent =
      pat + ' · ' + mod + ' · ' + state.pins.length + ' observación(es) marcada(s).';
  }

  // =========================================================================
  // FIRMA TÁCTIL
  // =========================================================================
  var sigReady = false;
  function clearSignaturePad() {
    var c = $('sig-canvas');
    if (!c) return;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    state.sigHasStroke = false;
    $('sig-placeholder').classList.remove('is-hidden');
  }

  function resizeSigCanvas() {
    var c = $('sig-canvas');
    if (!c) return;
    var r = c.getBoundingClientRect();
    if (!r.width || c.width === Math.round(r.width)) return;
    var prev = state.sigHasStroke ? c.toDataURL('image/png') : '';
    c.width = Math.round(r.width);
    c.height = 155;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    if (prev) {
      var im = new Image();
      im.onload = function () { ctx.drawImage(im, 0, 0); };
      im.src = prev;
    }
  }

  function initSigPad() {
    var c = $('sig-canvas');
    if (!c || sigReady) return;
    sigReady = true;
    var ctx = c.getContext('2d');
    var drawing = false;
    clearSignaturePad();

    function pos(ev) {
      var r = c.getBoundingClientRect();
      var t = ev.touches && ev.touches[0];
      var cx = t ? t.clientX : ev.clientX;
      var cy = t ? t.clientY : ev.clientY;
      return {
        x: ((cx - r.left) / (r.width || 1)) * c.width,
        y: ((cy - r.top) / (r.height || 1)) * c.height,
      };
    }

    function start(ev) {
      drawing = true;
      $('sig-placeholder').classList.add('is-hidden');
      var p = pos(ev);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0F172A';
    }
    function move(ev) {
      if (!drawing) return;
      ev.preventDefault();
      var p = pos(ev);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      state.sigHasStroke = true;
    }
    function stop() { drawing = false; }

    c.addEventListener('mousedown', start);
    c.addEventListener('mousemove', move);
    global.addEventListener('mouseup', stop);
    c.addEventListener('touchstart', start, { passive: true });
    c.addEventListener('touchmove', move, { passive: false });
    c.addEventListener('touchend', stop);
  }

  function saveCurrentNewOrder() {
    var checkedBelongings = [];
    document.querySelectorAll('#belongings-grid input:checked').forEach(function (cb) {
      checkedBelongings.push(cb.value);
    });

    var sigUrl = '';
    if (state.sigHasStroke && $('sig-canvas')) {
      try { sigUrl = $('sig-canvas').toDataURL('image/png'); } catch (e) {}
    }

    var rawKm = ($('inp-km').value || '').trim();
    var order = {
      code: state.draftCode,
      dateLabel: new Date().toLocaleDateString('es-AR'),
      timeLabel: new Date().toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }),
      vehicleType: FT.normalizeVehicleId(state.vehicleType),
      patente: ($('inp-patente').value || '').trim().toUpperCase() || 'SIN PATENTE',
      modelo: ($('inp-modelo').value || '').trim() || FT.getVehicleMeta(state.vehicleType).label,
      km: rawKm === '' ? null : Number(rawKm),
      fuel: state.fuel,
      clientName: ($('inp-client-name').value || '').trim() || 'Cliente en taller',
      clientWa: FT.normalizeWhatsApp($('inp-client-wa').value, state.tenant.currency),
      pins: state.pins.slice(),
      photos: state.photos.slice(),
      belongings: checkedBelongings,
      dirtyVehicle: !!$('chk-dirty').checked,
      dashWarning: !!$('chk-warning-light').checked,
      billingMode: state.billingMode,
      insurer: state.billingMode === 'seguro' ? ($('inp-insurer').value || '').trim() : '',
      workDesc: ($('inp-work-desc').value || '').trim() || 'Revisión y presupuesto',
      workPrice: Math.max(0, Number($('inp-price').value) || 0),
      depositAmount: Math.max(0, Number($('inp-deposit').value) || 0),
      deliveryEta: ($('inp-eta').value || '').trim() || 'A confirmar',
      signatureDataUrl: sigUrl,
      status: 'Ingresado',
    };

    state.orders.unshift(order);
    saveOrders();
    state.activeOrderCode = order.code;
    showToast('Vehículo guardado correctamente (' + order.patente + ')');
    navigateTo('detail');
  }

  // =========================================================================
  // BASE DE DATOS DE VEHÍCULOS (LISTA Y FILTROS)
  // =========================================================================
  function renderVehiclesList() {
    var filters = ['Todos'].concat(FT.STATUS_LIST);
    $('list-filter-pills').innerHTML = filters.map(function (f) {
      var act = f === state.listFilter ? ' is-active' : '';
      return '<button type="button" class="filter-pill' + act + '" data-status-filter="' + esc(f) + '">' + esc(f) + '</button>';
    }).join('');

    var qTxt = (state.listSearch || '').toLowerCase().trim();
    var rows = state.orders.filter(function (o) {
      if (state.listFilter !== 'Todos' && o.status !== state.listFilter) return false;
      if (!qTxt) return true;
      return (
        (o.patente || '').toLowerCase().indexOf(qTxt) !== -1 ||
        (o.modelo || '').toLowerCase().indexOf(qTxt) !== -1 ||
        (o.clientName || '').toLowerCase().indexOf(qTxt) !== -1 ||
        (o.code || '').toLowerCase().indexOf(qTxt) !== -1
      );
    });

    var container = $('vehicles-db-list');
    if (!rows.length) {
      container.innerHTML = '<div class="empty-box">No se encontraron vehículos con ese criterio.</div>';
      return;
    }
    container.innerHTML = rows.map(renderVehicleCardHtml).join('');
  }

  // =========================================================================
  // DETALLE DE ORDEN GUARDADA + DESCARGAR PDF + WHATSAPP
  // =========================================================================
  function buildOrderWhatsAppHref(order) {
    var t = state.tenant;
    var cur = t.currency || 'ARS';
    var phone = FT.normalizeWhatsApp(order.clientWa || t.whatsapp, cur);
    var priceNum = Math.max(0, Number(order.workPrice) || 0);
    var depNum = Math.max(0, Number(order.depositAmount) || 0);
    var balNum = Math.max(0, priceNum - depNum);

    var msg;
    if (order.status === 'Listo para retirar') {
      msg =
        '¡Hola ' + order.clientName + '! Te avisamos desde *' + t.businessName + '* que tu vehículo *' + order.patente + '* (' + order.modelo + ') ya está *LISTO PARA RETIRAR*.\n' +
        '• Orden: *' + order.code + '*\n' +
        (priceNum > 0 ? '• Saldo pendiente: *' + FT.formatMoney(balNum, cur) + '*\n' : '') +
        '¡Te esperamos por el taller!';
    } else {
      msg =
        'Hola ' + order.clientName + ', te enviamos el comprobante de ingreso de tu vehículo en *' + t.businessName + '*:\n' +
        '• Orden: *' + order.code + '* (' + order.dateLabel + ')\n' +
        '• Vehículo: *' + order.patente + '* — ' + order.modelo + '\n' +
        '• Estado: *' + order.status + '*\n' +
        '• Trabajo: ' + (order.workDesc || 'A revisar') + '\n' +
        (priceNum > 0 ? '• Presupuesto: *' + FT.formatMoney(priceNum, cur) + '* (Saldo: ' + FT.formatMoney(balNum, cur) + ')\n' : '') +
        '• Entrega estimada: ' + (order.deliveryEta || 'A confirmar') + '\n' +
        'Te adjuntamos también la Orden en PDF. ¡Gracias por confiar en nosotros!';
    }
    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(msg);
  }

  function renderOrderDetail() {
    var order = state.orders.find(function (o) { return o.code === state.activeOrderCode; }) || state.orders[0];
    var box = $('detail-content');
    if (!order) {
      navigateTo('home');
      return;
    }

    var cur = state.tenant.currency || 'ARS';
    var vehMeta = FT.getVehicleMeta(order.vehicleType);
    var priceNum = Math.max(0, Number(order.workPrice) || 0);
    var depNum = Math.max(0, Number(order.depositAmount) || 0);
    var balNum = Math.max(0, priceNum - depNum);

    var statusBtns = FT.STATUS_LIST.map(function (st) {
      var act = st === order.status ? ' is-active' : '';
      return '<button type="button" class="st-btn' + act + '" data-set-status="' + esc(st) + '">' + esc(st) + '</button>';
    }).join('');

    var marksHtml = !(order.pins && order.pins.length)
      ? '<p style="margin:0;color:var(--ink-muted);font-size:13.5px;">Sin detalles exteriores marcados al ingreso.</p>'
      : order.pins.map(function (p, i) {
          var dt = FT.DAMAGE_TYPES.find(function (d) { return d.id === p.type; }) || FT.DAMAGE_TYPES[0];
          return (
            '<div class="mark-row" style="cursor:default;">' +
            '<div class="mark-row-left">' +
            '<span class="mark-num" style="background:' + dt.color + ';">' + (i + 1) + '</span>' +
            '<span><strong>' + esc(FT.getViewLabel(p.view)) + ' · ' + esc(p.zone) + ':</strong> ' + esc(dt.label) + (p.note ? ' (' + esc(p.note) + ')' : '') + '</span>' +
            '</div></div>'
          );
        }).join('');

    var validPhotos = (order.photos || []).filter(Boolean);
    var photosHtml = validPhotos.length
      ? '<div class="card-section"><strong>Fotos registradas (' + validPhotos.length + ')</strong><div class="detail-photos-row">' +
        validPhotos.map(function (src) { return '<img src="' + src + '" alt="Foto vehículo" />'; }).join('') +
        '</div></div>'
      : '';

    box.innerHTML =
      '<div class="detail-hero">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
          '<span class="plate-tag" style="font-size:15px;padding:5px 11px;">' + esc(order.patente) + '</span>' +
          '<span class="mono" style="font-size:12.5px;color:var(--ink-muted);">' + esc(order.code) + ' · ' + esc(order.dateLabel) + '</span>' +
        '</div>' +
        '<h2 style="margin:10px 0 3px;font-family:var(--font-display);font-size:21px;">' + esc(vehMeta.label) + ' — ' + esc(order.modelo) + '</h2>' +
        '<p style="margin:0;color:var(--ink-muted);font-size:13.5px;">Cliente: <strong>' + esc(order.clientName) + '</strong>' + (order.clientWa ? ' · WA: ' + esc(order.clientWa) : '') + '</p>' +

        '<div class="detail-cta-grid">' +
          '<button type="button" id="btn-download-pdf" class="btn btn-primary btn-lg">📄 Descargar Orden PDF</button>' +
          '<a id="btn-send-wa" href="' + buildOrderWhatsAppHref(order) + '" target="_blank" rel="noopener" class="btn btn-wa btn-lg">💬 Enviar por WhatsApp</a>' +
        '</div>' +

        '<div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">' +
          '<span class="field-label">Estado actual en el taller (tocá para actualizar):</span>' +
          '<div class="status-selector-row">' + statusBtns + '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card-section">' +
        '<strong>Trabajo y Presupuesto</strong>' +
        '<p style="margin:0;font-size:14px;color:var(--ink-secondary);">' + esc(order.workDesc) + '</p>' +
        '<div class="detail-kv-grid">' +
          '<div class="detail-kv"><span>Presupuesto</span><strong>' + (priceNum > 0 ? FT.formatMoney(priceNum, cur) : 'A confirmar') + '</strong></div>' +
          '<div class="detail-kv"><span>Saldo pendiente</span><strong>' + (priceNum > 0 ? FT.formatMoney(balNum, cur) : 'A confirmar') + '</strong></div>' +
          '<div class="detail-kv"><span>Modalidad</span><strong>' + (order.billingMode === 'seguro' ? 'Seguro (' + esc(order.insurer || 'S/D') + ')' : 'Particular') + '</strong></div>' +
          '<div class="detail-kv"><span>Entrega estimada</span><strong>' + esc(order.deliveryEta || 'A confirmar') + '</strong></div>' +
        '</div>' +
      '</div>' +

      '<div class="card-section">' +
        '<strong>Observaciones de carrocería (' + (order.pins ? order.pins.length : 0) + ')</strong>' +
        '<div class="marks-list">' + marksHtml + '</div>' +
      '</div>' +
      photosHtml +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<button type="button" id="btn-new-from-detail" class="btn btn-secondary">+ Ingresar otro vehículo</button>' +
        '<button type="button" id="btn-delete-order" class="btn btn-danger-ghost btn-sm">Eliminar orden</button>' +
      '</div>';

    $('btn-download-pdf').addEventListener('click', function () {
      try {
        var fName = FT.exportOrderPdf(order, state.tenant);
        showToast('PDF descargado: ' + fName);
      } catch (err) {
        showToast('Error generando PDF: ' + (err.message || err));
      }
    });

    $('btn-new-from-detail').addEventListener('click', startNewVehicleFlow);

    $('btn-delete-order').addEventListener('click', function () {
      state.orders = state.orders.filter(function (x) { return x.code !== order.code; });
      saveOrders();
      showToast('Orden eliminada.');
      navigateTo('list');
    });

    box.querySelectorAll('[data-set-status]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        order.status = btn.getAttribute('data-set-status');
        saveOrders();
        renderOrderDetail();
        showToast('Estado actualizado a: ' + order.status);
      });
    });
  }

  // =========================================================================
  // AJUSTES DEL TALLER
  // =========================================================================
  function populateSettingsForm() {
    var t = state.tenant;
    $('cfg-name').value = t.businessName || '';
    $('cfg-city').value = t.city || '';
    $('cfg-wa').value = t.whatsapp || '';
    $('cfg-alias').value = t.alias || '';
    $('cfg-cur').value = t.currency || 'ARS';
    $('cfg-pin').value = t.pin || '1234';
    $('cfg-legal').value = t.legalClause || '';
  }

  // =========================================================================
  // INTERACCIÓN TÁCTIL Y ZOOM EN EL VISOR FOTOGRÁFICO
  // =========================================================================
  function setupPhotoStageInteraction() {
    var stage = $('photo-stage');
    var box = $('stage-canvas-box');
    if (!stage || !box) return;

    var drag = null;
    var suppressClick = false;
    var pinch = null;

    function isControl(el) {
      return !!(el && el.closest && (el.closest('.stage-zoom-btns') || el.closest('[data-del-pin]')));
    }

    $('btn-zoom-in').addEventListener('click', function (e) { e.stopPropagation(); setZoom(state.zoom + 0.5); });
    $('btn-zoom-out').addEventListener('click', function (e) { e.stopPropagation(); setZoom(state.zoom - 0.5); });
    $('btn-zoom-reset').addEventListener('click', function (e) { e.stopPropagation(); resetZoom(); });

    stage.addEventListener('wheel', function (e) {
      e.preventDefault();
      setZoom(state.zoom + (e.deltaY < 0 ? 0.35 : -0.35));
    }, { passive: false });

    stage.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || isControl(e.target)) return;
      drag = { sx: e.clientX, sy: e.clientY, bx: state.panX, by: state.panY, moved: 0 };
    });

    global.addEventListener('mousemove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.sx;
      var dy = e.clientY - drag.sy;
      drag.moved = Math.hypot(dx, dy);
      if (state.zoom > 1.02 && drag.moved >= 5) {
        state.panX = drag.bx + dx;
        state.panY = drag.by + dy;
        applyZoomTransform();
      }
    });

    global.addEventListener('mouseup', function () {
      if (!drag) return;
      if (drag.moved >= 7 && state.zoom > 1.02) {
        suppressClick = true;
        setTimeout(function () { suppressClick = false; }, 80);
      }
      drag = null;
    });

    stage.addEventListener('click', function (e) {
      if (suppressClick) { suppressClick = false; return; }
      var delPin = e.target.closest('[data-del-pin]');
      if (delPin) {
        state.pins.splice(Number(delPin.getAttribute('data-del-pin')), 1);
        renderInspectorStage();
        return;
      }
      if (isControl(e.target)) return;

      var rect = box.getBoundingClientRect();
      var xPct = Math.max(5, Math.min(95, ((e.clientX - rect.left) / (rect.width || 1)) * 100));
      var yPct = Math.max(5, Math.min(95, ((e.clientY - rect.top) / (rect.height || 1)) * 100));
      var zone = FT.getDetailedZoneForView(xPct, yPct, state.vehicleType, state.vehicleView);

      state.pendingTap = { view: state.vehicleView, xPct: xPct, yPct: yPct, zone: zone };
      $('modal-zone-title').textContent = FT.getViewLabel(state.vehicleView) + ' · ' + zone;
      $('inp-damage-note').value = '';
      $('damage-modal').classList.remove('is-hidden');
    });

    function dist(t1, t2) {
      return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
    }

    stage.addEventListener('touchstart', function (e) {
      if (isControl(e.target)) return;
      if (e.touches.length === 2) {
        drag = null;
        pinch = { d0: dist(e.touches[0], e.touches[1]), z0: state.zoom };
      } else if (e.touches.length === 1) {
        pinch = null;
        drag = { sx: e.touches[0].clientX, sy: e.touches[0].clientY, bx: state.panX, by: state.panY, moved: 0 };
      }
    }, { passive: true });

    stage.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2 && pinch) {
        e.preventDefault();
        var d = dist(e.touches[0], e.touches[1]);
        if (pinch.d0 > 10) setZoom(pinch.z0 * (d / pinch.d0));
      } else if (e.touches.length === 1 && drag && state.zoom > 1.02) {
        var dx = e.touches[0].clientX - drag.sx;
        var dy = e.touches[0].clientY - drag.sy;
        drag.moved = Math.hypot(dx, dy);
        if (drag.moved >= 5) {
          e.preventDefault();
          state.panX = drag.bx + dx;
          state.panY = drag.by + dy;
          applyZoomTransform();
        }
      }
    }, { passive: false });

    stage.addEventListener('touchend', function (e) {
      if (e.touches.length < 2) pinch = null;
      if (e.touches.length === 0 && drag) {
        if (drag.moved >= 7 && state.zoom > 1.02) {
          suppressClick = true;
          setTimeout(function () { suppressClick = false; }, 120);
        }
        drag = null;
      }
    });
  }

  // =========================================================================
  // EVENTOS GENERALES
  // =========================================================================
  function bindEvents() {
    // Login
    $('login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var typed = ($('inp-login-pin').value || '').trim();
      var validPin = String(state.tenant.pin || '1234');
      if (typed === validPin) {
        $('login-error').classList.add('is-hidden');
        $('inp-login-pin').value = '';
        setLoggedIn(true);
      } else {
        $('login-error').classList.remove('is-hidden');
      }
    });

    $('btn-demo-enter').addEventListener('click', function () {
      $('login-error').classList.add('is-hidden');
      setLoggedIn(true);
    });

    // Topbar
    $('btn-topbar-home').addEventListener('click', function () { navigateTo('home'); });
    $('btn-open-settings').addEventListener('click', function () { navigateTo('settings'); });
    $('btn-logout').addEventListener('click', function () { setLoggedIn(false); });

    // Home
    $('btn-home-new').addEventListener('click', startNewVehicleFlow);
    $('btn-home-list').addEventListener('click', function () {
      state.listFilter = 'Todos';
      navigateTo('list');
    });

    document.querySelectorAll('[data-go-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.listFilter = b.getAttribute('data-go-filter');
        navigateTo('list');
      });
    });

    $('btn-seed-example').addEventListener('click', function () {
      var sample = {
        code: nextOrderCode(state.orders),
        dateLabel: new Date().toLocaleDateString('es-AR'),
        timeLabel: '10:30',
        vehicleType: 'pickup',
        patente: 'AF 482 KJ',
        modelo: 'Toyota Hilux SRX Gris',
        km: 74200,
        fuel: 50,
        clientName: 'Martín Rodríguez',
        clientWa: '5493415550192',
        pins: [
          { view: 'side', xPct: 24, yPct: 54, type: 'abolladura', zone: 'Guardabarro Del. / Trompa', note: 'Bollo leve' },
          { view: 'rear', xPct: 52, yPct: 72, type: 'rayon', zone: 'Paragolpes Trasero', note: 'Raspón estacionamiento' },
        ],
        photos: [],
        belongings: ['Rueda de auxilio', 'Crique / Llave', 'Cédula / Seguro', 'Llave + Alarma'],
        dirtyVehicle: false,
        dashWarning: false,
        billingMode: 'particular',
        insurer: '',
        workDesc: 'Chapa y pintura guardabarro delantero + retoque paragolpes trasero',
        workPrice: 240000,
        depositAmount: 80000,
        deliveryEta: 'Jueves 18 hs',
        signatureDataUrl: '',
        status: 'En trabajo',
      };
      state.orders.unshift(sample);
      saveOrders();
      renderHome();
      showToast('Vehículo de ejemplo cargado (' + sample.patente + ')');
    });

    $('home-recent-list').addEventListener('click', function (e) {
      var card = e.target.closest('[data-open-order]');
      if (!card) return;
      state.activeOrderCode = card.getAttribute('data-open-order');
      navigateTo('detail');
    });

    // Wizard Navegación
    $('btn-cancel-new').addEventListener('click', function () { navigateTo('home'); });
    document.querySelectorAll('[data-wiz-step]').forEach(function (b) {
      b.addEventListener('click', function () { setWizardStep(b.getAttribute('data-wiz-step')); });
    });
    $('btn-to-step-2').addEventListener('click', function () { setWizardStep(2); });
    $('btn-back-step-1').addEventListener('click', function () { setWizardStep(1); });
    $('btn-to-step-3').addEventListener('click', function () { setWizardStep(3); });
    $('btn-back-step-2').addEventListener('click', function () { setWizardStep(2); });

    // Selección de categoría -> cambia TODAS las 4 vistas al mismo vehículo nuevo
    $('veh-category-grid').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-pick-veh]');
      if (!btn) return;
      state.vehicleType = FT.normalizeVehicleId(btn.getAttribute('data-pick-veh'));
      resetZoom();
      renderCategoryButtons();
      renderModelChips();
      renderBelongingsChecks();
      renderInspectorStage();
    });

    $('model-presets-row').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-model-chip]');
      if (!chip) return;
      $('inp-modelo').value = chip.getAttribute('data-model-chip');
    });

    $('fuel-selector').addEventListener('click', function (e) {
      var b = e.target.closest('[data-fuel-val]');
      if (!b) return;
      state.fuel = Number(b.getAttribute('data-fuel-val'));
      renderFuelButtons();
    });

    // Selector de las 4 vistas del MISMO vehículo
    $('view-angle-bar').addEventListener('click', function (e) {
      var b = e.target.closest('[data-angle-btn]');
      if (!b) return;
      state.vehicleView = FT.normalizeViewId(b.getAttribute('data-angle-btn'));
      resetZoom();
      renderInspectorStage();
    });

    setupPhotoStageInteraction();

    // Modal de tipo de detalle
    $('damage-types-grid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick-dmg]');
      if (!b || !state.pendingTap) return;
      state.pins.push({
        view: state.pendingTap.view,
        xPct: state.pendingTap.xPct,
        yPct: state.pendingTap.yPct,
        zone: state.pendingTap.zone,
        type: b.getAttribute('data-pick-dmg'),
        note: ($('inp-damage-note').value || '').trim(),
      });
      state.pendingTap = null;
      $('damage-modal').classList.add('is-hidden');
      renderInspectorStage();
    });

    $('btn-close-modal').addEventListener('click', function () {
      state.pendingTap = null;
      $('damage-modal').classList.add('is-hidden');
    });
    $('damage-modal').addEventListener('click', function (e) {
      if (e.target === $('damage-modal')) {
        state.pendingTap = null;
        $('damage-modal').classList.add('is-hidden');
      }
    });

    $('damage-items-list').addEventListener('click', function (e) {
      var del = e.target.closest('[data-del-pin]');
      if (del) {
        e.stopPropagation();
        state.pins.splice(Number(del.getAttribute('data-del-pin')), 1);
        renderInspectorStage();
        return;
      }
      var row = e.target.closest('[data-jump-pin]');
      if (row) {
        var p = state.pins[Number(row.getAttribute('data-jump-pin'))];
        if (p) {
          state.vehicleView = FT.normalizeViewId(p.view);
          resetZoom();
          renderInspectorStage();
        }
      }
    });

    $('btn-clear-pins').addEventListener('click', function () {
      state.pins = [];
      renderInspectorStage();
    });

    // Fotos reales
    $('photos-grid-4').addEventListener('change', function (e) {
      var inp = e.target.closest('[data-photo-idx]');
      if (!inp || !inp.files || !inp.files[0]) return;
      var idx = Number(inp.getAttribute('data-photo-idx'));
      var rd = new FileReader();
      rd.onload = function (ev) {
        compressImageDataUrl(ev.target.result, 960, function (compressed) {
          state.photos[idx] = compressed;
          renderPhotosSlots();
        });
      };
      rd.readAsDataURL(inp.files[0]);
    });

    $('btn-load-demo-photos').addEventListener('click', function () {
      var demoUrls = FT.DEMO_PHOTOS || [];
      var loaded = 0;
      demoUrls.forEach(function (u, i) {
        urlToSafeDataUrl(u, function (safeData) {
          state.photos[i] = safeData || u;
          loaded++;
          if (loaded === demoUrls.length) {
            renderPhotosSlots();
            showToast('4 fotos de muestra cargadas.');
          }
        });
      });
    });

    $('btn-toggle-all-belongings').addEventListener('click', function () {
      var boxes = document.querySelectorAll('#belongings-grid input[type="checkbox"]');
      var checked = document.querySelectorAll('#belongings-grid input:checked').length;
      var nextVal = checked < boxes.length;
      boxes.forEach(function (b) { b.checked = nextVal; });
    });

    // Paso 3: Seguro, Presupuesto, Firma y Guardar
    $('billing-toggle').addEventListener('click', function (e) {
      var b = e.target.closest('[data-bill]');
      if (!b) return;
      state.billingMode = b.getAttribute('data-bill') === 'seguro' ? 'seguro' : 'particular';
      updateBillingSwitch();
    });

    $('work-presets-row').addEventListener('click', function (e) {
      var b = e.target.closest('[data-work-idx]');
      if (!b) return;
      var item = FT.WORK_PRESETS[Number(b.getAttribute('data-work-idx'))];
      if (!item) return;
      $('inp-work-desc').value = item.label;
      $('inp-price').value = String(state.tenant.currency === 'CLP' ? item.priceCLP : item.priceARS);
      updateBalanceBox();
    });

    $('eta-presets-row').addEventListener('click', function (e) {
      var b = e.target.closest('[data-eta-chip]');
      if (!b) return;
      $('inp-eta').value = b.getAttribute('data-eta-chip');
    });

    $('inp-price').addEventListener('input', updateBalanceBox);
    $('inp-deposit').addEventListener('input', updateBalanceBox);
    $('btn-clear-sig').addEventListener('click', clearSignaturePad);
    $('btn-save-order').addEventListener('click', saveCurrentNewOrder);

    // Lista de vehículos
    $('btn-list-back-home').addEventListener('click', function () { navigateTo('home'); });
    $('btn-list-new').addEventListener('click', startNewVehicleFlow);
    $('inp-search-list').addEventListener('input', function (e) {
      state.listSearch = e.target.value;
      renderVehiclesList();
    });
    $('list-filter-pills').addEventListener('click', function (e) {
      var b = e.target.closest('[data-status-filter]');
      if (!b) return;
      state.listFilter = b.getAttribute('data-status-filter');
      renderVehiclesList();
    });
    $('vehicles-db-list').addEventListener('click', function (e) {
      var card = e.target.closest('[data-open-order]');
      if (!card) return;
      state.activeOrderCode = card.getAttribute('data-open-order');
      navigateTo('detail');
    });

    // Detalle y Ajustes
    $('btn-detail-back').addEventListener('click', function () { navigateTo('list'); });
    $('btn-detail-home').addEventListener('click', function () { navigateTo('home'); });
    $('btn-settings-back').addEventListener('click', function () { navigateTo('home'); });

    $('settings-form').addEventListener('submit', function (e) {
      e.preventDefault();
      state.tenant.businessName = ($('cfg-name').value || '').trim() || state.tenant.businessName;
      state.tenant.city = ($('cfg-city').value || '').trim() || state.tenant.city;
      state.tenant.whatsapp = ($('cfg-wa').value || '').replace(/\D+/g, '') || state.tenant.whatsapp;
      state.tenant.alias = ($('cfg-alias').value || '').trim();
      state.tenant.currency = $('cfg-cur').value || 'ARS';
      state.tenant.pin = ($('cfg-pin').value || '').trim() || '1234';
      state.tenant.legalClause = ($('cfg-legal').value || '').trim() || state.tenant.legalClause;
      saveTenant();
      applyTenantBranding();
      showToast('Datos del taller guardados.');
      navigateTo('home');
    });

    $('cfg-logo').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function (ev) {
        compressImageDataUrl(ev.target.result, 320, function (res) {
          state.tenant.logoDataUrl = res;
          saveTenant();
          applyTenantBranding();
        });
      };
      rd.readAsDataURL(f);
    });
  }

  function init() {
    loadStorage();
    applyTenantBranding();
    renderWorkAndEtaChips();
    initSigPad();
    bindEvents();
    syncAuthVisibility();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
