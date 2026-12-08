/* ==========================================================================
   AutoFlow — Controlador Principal SPA (Multi-Taller, 5 Pasos, Expediente,
   Inspección 2D Arrastrable, Presupuestos, Órdenes, Salida y 5 PDFs)
   ========================================================================== */
(function (global) {
  'use strict';

  var AF = global.AF;
  var Store = AF.Store;

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    var el = $('app-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('is-hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { el.classList.add('is-hidden'); }, 3200);
  }

  function fmtDate(iso) {
    return Store.fmtDateShort(iso);
  }

  function compressImageDataUrl(dataUrl, maxDim, cb) {
    var im = new Image();
    im.onload = function () {
      try {
        var w = im.naturalWidth || 900;
        var h = im.naturalHeight || 675;
        var scale = Math.min(1, (maxDim || 880) / Math.max(w, h));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w * scale));
        c.height = Math.max(1, Math.round(h * scale));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.76));
      } catch (e) { cb(dataUrl); }
    };
    im.onerror = function () { cb(dataUrl); };
    im.src = dataUrl;
  }

  function readFileAsCompressedImage(file, maxDim, cb) {
    if (!file) return cb('');
    var rd = new FileReader();
    rd.onload = function (ev) { compressImageDataUrl(ev.target.result, maxDim || 880, cb); };
    rd.readAsDataURL(file);
  }

  function urlToSafeDataUrl(url, cb) {
    if (!url) return cb('');
    if (url.indexOf('data:image/') === 0) return cb(url);
    try {
      fetch(url)
        .then(function (r) { return r.blob(); })
        .then(function (blob) {
          var rd = new FileReader();
          rd.onload = function () { compressImageDataUrl(rd.result, 860, cb); };
          rd.onerror = function () { cb(''); };
          rd.readAsDataURL(blob);
        })
        .catch(function () { cb(''); });
    } catch (e) { cb(''); }
  }

  function openConfirmModal(title, msg, confirmLabel, onConfirm) {
    var box = $('app-modal-content');
    box.innerHTML =
      '<h3 style="margin:0 0 8px;font-size:17px;">' + esc(title) + '</h3>' +
      '<p style="margin:0 0 16px;color:var(--ink-secondary);font-size:13.5px;">' + esc(msg) + '</p>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;">' +
      '<button type="button" id="cm-cancel" class="btn btn-outline">Cancelar</button>' +
      '<button type="button" id="cm-ok" class="btn btn-danger-outline">' + esc(confirmLabel || 'Confirmar') + '</button>' +
      '</div>';
    $('app-modal').classList.remove('is-hidden');
    $('cm-cancel').onclick = closeAppModal;
    $('cm-ok').onclick = function () { closeAppModal(); onConfirm(); };
  }

  function closeAppModal() {
    $('app-modal').classList.add('is-hidden');
  }

  // =========================================================================
  // ESTADO GLOBAL DE SESIÓN Y UI
  // =========================================================================
  var qParams = AF.parseQuery();
  var app = {
    session: null,
    tenant: null,
    data: null,
    view: 'dashboard', // dashboard | wizard | vehiculos | expediente | inspecciones | ordenes | clientes | informes | config
    search: '',
    statusFilter: 'Todos',
    dateFilter: 'all',
    sevFilter: 'all',
    activeExpId: '',
    activeExpTab: 'orden', // orden | inspeccion | presupuesto | fotos | salida | pdfs
    wizard: null,
    inspMode: '2d', // 2d | studio
    studioView: 'side',
    ordenesView: 'list', // list | board
    dmgModalCtx: null,
  };

  function hasPerm(permKey) {
    var role = (app.session && app.session.role) || 'Empleado';
    var matrix = (app.tenant && app.tenant.permissions) || AF.DEFAULT_PERMISSIONS;
    var rPerms = matrix[role] || AF.DEFAULT_PERMISSIONS.Administrador;
    return !!rPerms[permKey];
  }

  function isMod(modKey) {
    var mods = app.tenant && app.tenant.modules;
    if (!mods || typeof mods !== 'object') return true;
    return mods[modKey] !== false;
  }

  function getWorkshopServicePresets() {
    var t = app.tenant || {};
    if (Array.isArray(t.customServices) && t.customServices.length) {
      return t.customServices.map(function (s) {
        if (typeof s === 'string') {
          return { category: t.workshopType === 'chapa' ? 'Reparación de piezas' : 'Mano de obra', desc: s, priceARS: 65000, priceCLP: 55000 };
        }
        return s;
      });
    }
    var list = [];
    if (isMod('modChapa') && t.workshopType !== 'mecanica' && t.workshopType !== 'lubricentro') {
      list = list.concat(AF.WORK_PRESETS.chapa);
    }
    if (isMod('modMecanica') && t.workshopType !== 'chapa') {
      list = list.concat(AF.WORK_PRESETS.mecanica);
    }
    return list.length ? list : AF.WORK_PRESETS.chapa.concat(AF.WORK_PRESETS.mecanica);
  }

  function refreshState() {
    if (!app.session) return;
    app.tenant = Store.getTenant(app.session.slug);
    app.data = Store.getData(app.session.slug);
    updateShellChrome();
  }

  function updateShellChrome() {
    var t = app.tenant || {};
    var exps = (app.data && app.data.expedientes) || [];
    var initials = (t.businessName || 'AF').split(/\s+/).slice(0, 2).map(function (w) { return w[0] || ''; }).join('').toUpperCase() || 'AF';
    var wtMeta = AF.WORKSHOP_TYPES.find(function (w) { return w.id === t.workshopType; }) || AF.WORKSHOP_TYPES[0];

    $('sb-type-lbl').textContent = wtMeta.short;
    $('sb-biz-name').textContent = t.businessName || 'Taller';
    $('sb-user-role').textContent = (app.session && app.session.role) || 'Administrador';
    $('sb-avatar').textContent = initials;
    $('top-avatar').textContent = initials;
    $('top-user-name').textContent = t.businessName || 'Taller';

    if (t.logoDataUrl && String(t.logoDataUrl).indexOf('data:image/') === 0) {
      $('sb-logo-img').src = t.logoDataUrl;
      $('sb-logo-img').classList.remove('is-hidden');
      $('sb-logo-svg').classList.add('is-hidden');
    } else {
      $('sb-logo-img').classList.add('is-hidden');
      $('sb-logo-svg').classList.remove('is-hidden');
    }

    var activeCount = exps.filter(function (e) { return e.workOrder && e.workOrder.status !== 'Entregado'; }).length;
    $('nav-cnt-veh').textContent = String(exps.length);
    $('nav-cnt-ord').textContent = String(activeCount);

    var hasDemo = exps.some(function (e) { return e.isDemo; });
    $('demo-banner').classList.toggle('is-hidden', !hasDemo);

    var pendingAlerts = exps.filter(function (e) {
      var st = e.workOrder && e.workOrder.status;
      return st === 'Esperando aprobación' || st === 'Terminado' || (e.budget && e.budget.status === 'Pendiente de aprobación');
    });
    $('notif-dot').classList.toggle('is-hidden', pendingAlerts.length === 0);

    document.querySelectorAll('[data-nav="inspecciones"]').forEach(function (el) { el.classList.toggle('is-hidden', !isMod('modInspection2d')); });
    document.querySelectorAll('[data-nav="ordenes"]').forEach(function (el) { el.classList.toggle('is-hidden', !isMod('modWorkOrders')); });
  }

  function navigateTo(viewName) {
    app.view = viewName;
    document.querySelectorAll('.view-pane').forEach(function (el) { el.classList.add('is-hidden'); });
    var target = $('view-' + viewName);
    if (target) target.classList.remove('is-hidden');

    document.querySelectorAll('.nav-item, .mob-nav-btn').forEach(function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-nav') === viewName);
    });
    closeMobileSidebar();

    refreshState();
    if (viewName === 'dashboard') renderDashboard();
    else if (viewName === 'wizard') renderWizard();
    else if (viewName === 'vehiculos') renderVehiculos();
    else if (viewName === 'expediente') renderExpediente();
    else if (viewName === 'inspecciones') renderInspecciones();
    else if (viewName === 'ordenes') renderOrdenes();
    else if (viewName === 'clientes') renderClientes();
    else if (viewName === 'informes') renderInformes();
    else if (viewName === 'config') renderConfig();

    global.scrollTo(0, 0);
  }

  function closeMobileSidebar() {
    $('app-sidebar').classList.remove('is-open');
    $('sidebar-backdrop').classList.add('is-hidden');
  }

  // =========================================================================
  // HELPER FIRMA TÁCTIL / MOUSE
  // =========================================================================
  function bindSignaturePad(canvas, existingUrl, onChange) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(280, Math.round(rect.width || 480));
    canvas.height = 140;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (existingUrl && existingUrl.indexOf('data:image/') === 0) {
      var img = new Image();
      img.onload = function () { ctx.drawImage(img, 0, 0, canvas.width, canvas.height); };
      img.src = existingUrl;
    }

    var drawing = false;
    function pt(ev) {
      var r = canvas.getBoundingClientRect();
      var src = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
      return { x: (src.clientX - r.left) * (canvas.width / (r.width || 1)), y: (src.clientY - r.top) * (canvas.height / (r.height || 1)) };
    }
    function start(ev) {
      drawing = true;
      var p = pt(ev);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#18212B';
      if (canvas.nextElementSibling && canvas.nextElementSibling.classList.contains('sig-hint')) {
        canvas.nextElementSibling.classList.add('is-hidden');
      }
    }
    function move(ev) {
      if (!drawing) return;
      ev.preventDefault();
      var p = pt(ev);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    function stop() {
      if (!drawing) return;
      drawing = false;
      try { onChange(canvas.toDataURL('image/png')); } catch (e) {}
    }

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    global.addEventListener('mouseup', stop);
    canvas.addEventListener('touchstart', start, { passive: true });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', stop);
  }

  // =========================================================================
  // COMPONENTE REUTILIZABLE: TABLERO DE INSPECCIÓN 2D + MARCADORES ARRASTRABLES
  // =========================================================================
  function renderInspectionComponent(container, cfg) {
    // cfg: { vehType, damages, photos, onAddDamage(view, xPct, yPct), onEditDamage(dmgId), onMoveDamage(dmgId, xPct, yPct), onFilterChange }
    var vType = AF.normalizeVehicleId(cfg.vehType);
    var damages = cfg.damages || [];
    var filteredDamages = app.sevFilter === 'all'
      ? damages
      : damages.filter(function (d) { return d.severity === app.sevFilter; });

    function pinsForView(vwId) {
      return damages
        .map(function (d, idx) { return { dmg: d, num: idx + 1 }; })
        .filter(function (pair) {
          if (AF.normalizeViewId(pair.dmg.view) !== vwId) return false;
          if (app.sevFilter !== 'all' && pair.dmg.severity !== app.sevFilter) return false;
          return true;
        })
        .map(function (pair) {
          var sev = AF.getSeverityMeta(pair.dmg.severity);
          return (
            '<button type="button" class="dmg-pin" data-pin-id="' + esc(pair.dmg.id) + '" data-pin-view="' + vwId + '" ' +
            'style="left:' + Number(pair.dmg.xPct).toFixed(1) + '%;top:' + Number(pair.dmg.yPct).toFixed(1) + '%;background:' + sev.color + ';" ' +
            'title="Arrastrá para mover · Clic para editar #' + pair.num + '">' + pair.num + '</button>'
          );
        })
        .join('');
    }

    var studioImgUrl = AF.getVehicleMeta(vType).views[app.studioView] || AF.getVehicleMeta(vType).views.side;

    var boardHtml = app.inspMode === 'studio'
      ? (
        '<div class="studio-viewer-box">' +
          '<div class="chips-row" style="justify-content:center;margin:0 0 10px;">' +
            ['front', 'side', 'rear', 'top'].map(function (sv) {
              var lbl = sv === 'front' ? 'Frente' : (sv === 'rear' ? 'Atrás' : (sv === 'top' ? 'Arriba' : 'Costado'));
              return '<button type="button" class="chip' + (app.studioView === sv ? ' is-active' : '') + '" data-studio-ang="' + sv + '">' + lbl + '</button>';
            }).join('') +
          '</div>' +
          '<img src="' + studioImgUrl + '" alt="Vista estudio vehículo" />' +
          '<p style="color:#CBD5E1;font-size:12px;margin:8px 0 0;">Referencia fotográfica del modelo · Cambiá a "Diagrama Técnico 2D" para marcar y arrastrar daños exactos.</p>' +
        '</div>'
      )
      : (
        '<div class="bp-5grid">' +
          ['left', 'front', 'top', 'right', 'rear'].map(function (vwId) {
            var vm = AF.getViewMeta(vwId);
            return (
              '<div class="bp-slot-' + vwId + '">' +
                '<div class="bp-view-box" data-bp-view="' + vwId + '">' +
                  '<span class="bp-view-lbl">' + esc(vm.label) + '</span>' +
                  AF.getBlueprintSvg(vType, vwId) +
                  '<div class="bp-pins-layer">' + pinsForView(vwId) + '</div>' +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>'
      );

    var damagesListHtml = !filteredDamages.length
      ? '<div style="padding:20px 10px;text-align:center;color:var(--ink-muted);font-size:13px;">Tocá sobre cualquier vista del diagrama 2D o usá <strong>+ Agregar daño</strong> para registrar marcas.</div>'
      : filteredDamages.map(function (d) {
          var num = damages.indexOf(d) + 1;
          var sev = AF.getSeverityMeta(d.severity);
          var dt = AF.getDamageTypeMeta(d.type);
          var linkedPhoto = (cfg.photos || []).find(function (p) { return p.damageId === d.id || (d.photoIds && d.photoIds.indexOf(p.id) !== -1); });
          var thumbHtml = linkedPhoto ? '<img src="' + linkedPhoto.dataUrl + '" class="dmg-thumb" alt="Foto daño" />' : '';
          return (
            '<div class="dmg-item-card" data-edit-dmg="' + esc(d.id) + '">' +
              '<span class="dmg-num-dot" style="background:' + sev.color + ';">' + num + '</span>' +
              '<div style="flex:1;min-width:0;">' +
                '<strong style="display:block;font-size:13px;">' + esc(d.zone) + '</strong>' +
                '<span style="display:block;font-size:12px;color:var(--ink-muted);">' + esc(dt.label) + ' · <span style="color:' + sev.color + ';font-weight:700;">' + esc(sev.label) + '</span></span>' +
                (d.description ? '<span style="display:block;font-size:11.5px;color:var(--ink-secondary);margin-top:2px;">' + esc(d.description) + '</span>' : '') +
              '</div>' +
              thumbHtml +
            '</div>'
          );
        }).join('');

    container.innerHTML =
      '<div class="inspection-layout">' +
        '<div class="blueprint-board">' +
          '<div class="studio-toggle-bar">' +
            '<div><strong style="font-size:14px;">Inspección visual 2D interactiva</strong><span style="display:block;font-size:12px;color:var(--ink-muted);">Tocá una vista para marcar daño · Arrastrá los puntos para reubicar</span></div>' +
            '<div class="chips-row" style="margin:0;">' +
              '<button type="button" class="chip' + (app.inspMode === '2d' ? ' is-active' : '') + '" data-insp-mode="2d">Diagrama 2D (5 vistas)</button>' +
              '<button type="button" class="chip' + (app.inspMode === 'studio' ? ' is-active' : '') + '" data-insp-mode="studio">Vista Estudio</button>' +
            '</div>' +
          '</div>' +
          boardHtml +
        '</div>' +
        '<div class="damage-list-panel">' +
          '<div class="card-head" style="margin-bottom:10px;">' +
            '<strong style="font-size:14.5px;">Daños registrados (' + damages.length + ')</strong>' +
            '<button type="button" class="btn btn-outline btn-xs" id="btn-add-dmg-manual">+ Agregar daño</button>' +
          '</div>' +
          '<div class="chips-row" style="margin:0 0 12px;">' +
            [['all', 'Todos'], ['leve', 'Leve'], ['moderado', 'Moderado'], ['grave', 'Grave']].map(function (f) {
              return '<button type="button" class="chip' + (app.sevFilter === f[0] ? ' is-active' : '') + '" data-sev-filter="' + f[0] + '">' + f[1] + '</button>';
            }).join('') +
          '</div>' +
          '<div>' + damagesListHtml + '</div>' +
        '</div>' +
      '</div>';

    // Bind eventos de tablero
    container.querySelectorAll('[data-insp-mode]').forEach(function (b) {
      b.onclick = function () {
        app.inspMode = b.getAttribute('data-insp-mode');
        renderInspectionComponent(container, cfg);
      };
    });
    container.querySelectorAll('[data-studio-ang]').forEach(function (b) {
      b.onclick = function () {
        app.studioView = b.getAttribute('data-studio-ang');
        renderInspectionComponent(container, cfg);
      };
    });
    container.querySelectorAll('[data-sev-filter]').forEach(function (b) {
      b.onclick = function () {
        app.sevFilter = b.getAttribute('data-sev-filter');
        renderInspectionComponent(container, cfg);
      };
    });
    container.querySelectorAll('[data-edit-dmg]').forEach(function (el) {
      el.onclick = function () { cfg.onEditDamage(el.getAttribute('data-edit-dmg')); };
    });
    var manBtn = container.querySelector('#btn-add-dmg-manual');
    if (manBtn) manBtn.onclick = function () { cfg.onAddDamage('left', 50, 52); };

    // Clic y arrastre (drag & drop) en las 5 vistas 2D
    container.querySelectorAll('.bp-view-box').forEach(function (box) {
      box.addEventListener('click', function (ev) {
        if (ev.target.closest('.dmg-pin')) return;
        var rect = box.getBoundingClientRect();
        var xPct = Math.max(5, Math.min(95, ((ev.clientX - rect.left) / rect.width) * 100));
        var yPct = Math.max(6, Math.min(94, ((ev.clientY - rect.top) / rect.height) * 100));
        cfg.onAddDamage(box.getAttribute('data-bp-view'), Math.round(xPct), Math.round(yPct));
      });
    });

    container.querySelectorAll('.dmg-pin').forEach(function (pin) {
      var dragging = false;
      var moved = false;
      var startX = 0;
      var startY = 0;

      pin.addEventListener('pointerdown', function (ev) {
        ev.stopPropagation();
        dragging = true;
        moved = false;
        startX = ev.clientX;
        startY = ev.clientY;
        try { pin.setPointerCapture(ev.pointerId); } catch (e) {}
      });

      pin.addEventListener('pointermove', function (ev) {
        if (!dragging) return;
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 4) moved = true;
        if (!moved) return;
        var box = pin.closest('.bp-view-box');
        if (!box) return;
        var rect = box.getBoundingClientRect();
        var xPct = Math.max(5, Math.min(95, ((ev.clientX - rect.left) / rect.width) * 100));
        var yPct = Math.max(6, Math.min(94, ((ev.clientY - rect.top) / rect.height) * 100));
        pin.style.left = xPct.toFixed(1) + '%';
        pin.style.top = yPct.toFixed(1) + '%';
      });

      pin.addEventListener('pointerup', function (ev) {
        if (!dragging) return;
        dragging = false;
        try { pin.releasePointerCapture(ev.pointerId); } catch (e) {}
        if (moved) {
          var box = pin.closest('.bp-view-box');
          var rect = box.getBoundingClientRect();
          var xPct = Math.max(5, Math.min(95, ((ev.clientX - rect.left) / rect.width) * 100));
          var yPct = Math.max(6, Math.min(94, ((ev.clientY - rect.top) / rect.height) * 100));
          cfg.onMoveDamage(pin.getAttribute('data-pin-id'), Math.round(xPct), Math.round(yPct));
        } else {
          cfg.onEditDamage(pin.getAttribute('data-pin-id'));
        }
      });
    });
  }

  // =========================================================================
  // MODAL DE DAÑO (ALTA / EDICIÓN / FOTO ASOCIADA / ELIMINACIÓN)
  // =========================================================================
  function openDamageModal(opts) {
    // opts: { vehType, damages, photos, view, xPct, yPct, editId, onSave(dmgObj, newPhotoObj), onDelete(dmgId) }
    app.dmgModalCtx = opts;
    var existing = opts.editId ? (opts.damages || []).find(function (d) { return d.id === opts.editId; }) : null;
    var vw = AF.normalizeViewId(existing ? existing.view : opts.view);
    var xPct = existing ? existing.xPct : (opts.xPct || 50);
    var yPct = existing ? existing.yPct : (opts.yPct || 50);

    $('dmg-modal-title').textContent = existing ? 'Editar daño #' + ((opts.damages || []).indexOf(existing) + 1) : 'Registrar daño en el vehículo';
    $('dmg-view').value = vw;
    $('dmg-zone').value = existing ? existing.zone : AF.getZoneForView(opts.vehType, vw, xPct, yPct);

    $('dmg-type').innerHTML = AF.DAMAGE_TYPES.map(function (dt) {
      return '<option value="' + dt.id + '">' + esc(dt.label) + '</option>';
    }).join('');
    $('dmg-type').value = existing ? existing.type : 'abolladura';

    $('dmg-state').innerHTML = AF.DAMAGE_STATES.map(function (st) {
      return '<option value="' + esc(st) + '">' + esc(st) + '</option>';
    }).join('');
    $('dmg-state').value = existing ? (existing.status || 'Registrado') : 'Registrado';

    var curSev = existing ? existing.severity : 'moderado';
    function renderSevBtns(sel) {
      $('dmg-severity-bar').innerHTML = AF.SEVERITY_LEVELS.map(function (s) {
        var act = s.id === sel ? ' is-active' : '';
        return '<button type="button" class="sev-btn' + act + '" data-pick-sev="' + s.id + '" style="color:' + s.color + ';background:' + (s.id === sel ? s.bg : '#fff') + ';">' + esc(s.label) + '</button>';
      }).join('');
      $('dmg-severity-bar').querySelectorAll('[data-pick-sev]').forEach(function (b) {
        b.onclick = function () {
          app.dmgModalCtx.selectedSev = b.getAttribute('data-pick-sev');
          renderSevBtns(app.dmgModalCtx.selectedSev);
        };
      });
    }
    app.dmgModalCtx.selectedSev = curSev;
    renderSevBtns(curSev);

    $('dmg-desc').value = existing ? (existing.description || '') : '';
    $('dmg-repair').value = existing ? (existing.suggestedRepair || '') : '';
    $('dmg-obs').value = existing ? (existing.observations || '') : '';
    $('dmg-photo-file').value = '';
    app.dmgModalCtx.pendingPhotoDataUrl = '';

    var linked = existing ? (opts.photos || []).filter(function (p) { return p.damageId === existing.id; }) : [];
    $('dmg-linked-photos').innerHTML = linked.map(function (p) {
      return '<img src="' + p.dataUrl + '" alt="Foto del daño" />';
    }).join('');

    $('btn-delete-dmg').classList.toggle('is-hidden', !existing);
    $('damage-modal').classList.remove('is-hidden');
  }

  function bindDamageModalEvents() {
    $('btn-close-dmg-modal').onclick = function () { $('damage-modal').classList.add('is-hidden'); };
    $('btn-cancel-dmg').onclick = function () { $('damage-modal').classList.add('is-hidden'); };
    $('dmg-photo-file').onchange = function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file || !app.dmgModalCtx) return;
      readFileAsCompressedImage(file, 880, function (dataUrl) {
        app.dmgModalCtx.pendingPhotoDataUrl = dataUrl;
        $('dmg-linked-photos').innerHTML += '<img src="' + dataUrl + '" alt="Nueva foto" />';
      });
    };
    $('btn-delete-dmg').onclick = function () {
      var ctx = app.dmgModalCtx;
      if (!ctx || !ctx.editId) return;
      openConfirmModal('Eliminar daño', '¿Confirmás eliminar este marcador de daño del expediente?', 'Sí, eliminar', function () {
        ctx.onDelete(ctx.editId);
        $('damage-modal').classList.add('is-hidden');
      });
    };
    $('form-damage').onsubmit = function (e) {
      e.preventDefault();
      var ctx = app.dmgModalCtx;
      if (!ctx) return;
      var dmgId = ctx.editId || Store.uid('dmg');
      var existing = ctx.editId ? (ctx.damages || []).find(function (d) { return d.id === ctx.editId; }) : null;
      var newPhoto = null;
      var photoIds = existing && existing.photoIds ? existing.photoIds.slice() : [];
      if (ctx.pendingPhotoDataUrl) {
        newPhoto = {
          id: Store.uid('ph'),
          category: 'danos',
          dataUrl: ctx.pendingPhotoDataUrl,
          caption: $('dmg-zone').value.trim() || 'Foto de daño',
          capturedAt: new Date().toISOString(),
          damageId: dmgId,
        };
        photoIds.push(newPhoto.id);
      }
      var dmgObj = {
        id: dmgId,
        view: $('dmg-view').value,
        xPct: existing ? existing.xPct : (ctx.xPct || 50),
        yPct: existing ? existing.yPct : (ctx.yPct || 50),
        zone: $('dmg-zone').value.trim(),
        type: $('dmg-type').value,
        severity: ctx.selectedSev || 'moderado',
        description: $('dmg-desc').value.trim(),
        suggestedRepair: $('dmg-repair').value.trim(),
        observations: $('dmg-obs').value.trim(),
        status: $('dmg-state').value,
        photoIds: photoIds,
      };
      ctx.onSave(dmgObj, newPhoto);
      $('damage-modal').classList.add('is-hidden');
    };
  }

  // =========================================================================
  // 1. DASHBOARD PRINCIPAL
  // =========================================================================
  function renderDashboard() {
    refreshState();
    var exps = app.data.expedientes || [];
    var act = app.data.activity || [];
    var counts = {
      activos: exps.filter(function (e) { return e.workOrder.status !== 'Entregado'; }).length,
      recibidos: exps.filter(function (e) { return e.workOrder.status === 'Recibido'; }).length,
      diagnostico: exps.filter(function (e) { return e.workOrder.status === 'En diagnóstico'; }).length,
      esperando: exps.filter(function (e) { return e.workOrder.status === 'Esperando aprobación' || e.budget.status === 'Pendiente de aprobación'; }).length,
      reparacion: exps.filter(function (e) { return e.workOrder.status === 'En reparación' || e.workOrder.status === 'En control de calidad'; }).length,
      terminado: exps.filter(function (e) { return e.workOrder.status === 'Terminado'; }).length,
      entregado: exps.filter(function (e) { return e.workOrder.status === 'Entregado'; }).length,
    };

    // Gráfico simple SVG de barras horizontales por estado
    var chartRows = [
      ['Recibidos / Diag.', counts.recibidos + counts.diagnostico, '#4285DB'],
      ['Esperando aprob.', counts.esperando, '#E9AE36'],
      ['En reparación', counts.reparacion, '#82C832'],
      ['Terminados', counts.terminado, '#15803D'],
      ['Entregados', counts.entregado, '#77818D'],
    ];
    var maxVal = Math.max.apply(null, [1].concat(chartRows.map(function (r) { return r[1]; })));
    var barsHtml = chartRows.map(function (r) {
      var wPct = Math.round((r[1] / maxVal) * 100);
      return (
        '<div style="display:grid;grid-template-columns:120px 1fr 28px;align-items:center;gap:8px;margin-bottom:8px;font-size:12px;">' +
          '<span style="color:var(--ink-secondary);font-weight:600;">' + esc(r[0]) + '</span>' +
          '<div style="height:10px;background:var(--bg);border-radius:99px;overflow:hidden;"><div style="height:100%;width:' + wPct + '%;background:' + r[2] + ';border-radius:99px;"></div></div>' +
          '<strong class="mono" style="text-align:right;">' + r[1] + '</strong>' +
        '</div>'
      );
    }).join('');

    var recentRows = exps.slice(0, 6).map(function (e) {
      var stMeta = AF.getWorkOrderStatusMeta(e.workOrder.status);
      var vehName = [e.vehicle.brand, e.vehicle.model, e.vehicle.year].filter(Boolean).join(' ') || 'Vehículo';
      return (
        '<tr class="clickable-row" data-open-exp="' + esc(e.id) + '">' +
          '<td class="mono" style="font-weight:700;">#' + esc(e.seqNumber) + '</td>' +
          '<td>' + fmtDate(e.createdAt) + '</td>' +
          '<td><strong>' + esc(e.clientSnapshot.name) + '</strong></td>' +
          '<td><span class="plate-pill">' + esc(e.vehicle.plate || 'S/P') + '</span> <span style="margin-left:6px;">' + esc(vehName) + '</span></td>' +
          '<td><span class="status-badge" style="color:' + stMeta.color + ';background:' + stMeta.bg + ';">' + esc(e.workOrder.status) + '</span></td>' +
        '</tr>'
      );
    }).join('');

    var activityHtml = !act.length
      ? '<p style="color:var(--ink-muted);font-size:13px;">Sin movimientos recientes.</p>'
      : act.slice(0, 6).map(function (a) {
          return (
            '<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:12.5px;">' +
              '<div style="font-weight:600;color:var(--ink);">' + esc(a.text) + '</div>' +
              '<div style="font-size:11.5px;color:var(--ink-muted);">' + esc(a.user) + ' · ' + fmtDate(a.ts) + '</div>' +
            '</div>'
          );
        }).join('');

    $('view-dashboard').innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1 class="page-title">Bienvenido, ' + esc(app.tenant.businessName) + '</h1>' +
          '<p class="page-sub">Resumen de actividad y estado del taller</p>' +
        '</div>' +
        '<button type="button" id="btn-dash-new" class="btn btn-green btn-lg">+ Nuevo vehículo</button>' +
      '</div>' +

      '<div class="kpi-grid-4">' +
        '<div class="kpi-card" data-dash-filter="Todos">' +
          '<div class="kpi-icon" style="background:var(--blue-soft);color:var(--blue);"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 17h14v-5l-2-5H7l-2 5v5z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg></div>' +
          '<div class="kpi-num mono">' + counts.activos + '</div>' +
          '<div class="kpi-lbl">Vehículos activos</div>' +
        '</div>' +
        '<div class="kpi-card" data-dash-filter="Esperando aprobación">' +
          '<div class="kpi-icon" style="background:var(--amber-soft);color:var(--amber);"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>' +
          '<div class="kpi-num mono">' + counts.esperando + '</div>' +
          '<div class="kpi-lbl">Esperando aprobación</div>' +
        '</div>' +
        '<div class="kpi-card" data-dash-filter="En reparación">' +
          '<div class="kpi-icon" style="background:#F3E8FF;color:#7C3AED;"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></div>' +
          '<div class="kpi-num mono">' + counts.reparacion + '</div>' +
          '<div class="kpi-lbl">En reparación</div>' +
        '</div>' +
        '<div class="kpi-card" data-dash-filter="Terminado">' +
          '<div class="kpi-icon" style="background:var(--green-soft);color:var(--green-dark);"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div>' +
          '<div class="kpi-num mono">' + counts.terminado + '</div>' +
          '<div class="kpi-lbl">Listos para entregar</div>' +
        '</div>' +
      '</div>' +

      '<div class="mini-states-strip">' +
        '<button type="button" class="mini-state-chip" data-dash-filter="Recibido">Recién ingresados: <strong>' + counts.recibidos + '</strong></button>' +
        '<button type="button" class="mini-state-chip" data-dash-filter="En diagnóstico">En diagnóstico: <strong>' + counts.diagnostico + '</strong></button>' +
        '<button type="button" class="mini-state-chip" data-dash-filter="Entregado">Entregados históricos: <strong>' + counts.entregado + '</strong></button>' +
      '</div>' +

      '<div class="dash-split">' +
        '<div class="card">' +
          '<div class="card-head">' +
            '<h2 class="card-title">Últimos ingresos</h2>' +
            '<button type="button" class="btn-link-sm" data-nav="vehiculos">Ver todos →</button>' +
          '</div>' +
          (exps.length === 0
            ? '<div style="padding:26px 12px;text-align:center;color:var(--ink-muted);">No hay vehículos registrados todavía.<br/><br/><button type="button" id="btn-empty-new" class="btn btn-green">+ Registrar primer vehículo</button></div>'
            : '<div class="table-wrap"><table class="data-table"><thead><tr><th>N° Ingreso</th><th>Fecha</th><th>Cliente</th><th>Vehículo</th><th>Estado</th></tr></thead><tbody>' + recentRows + '</tbody></table></div>') +
        '</div>' +

        '<div style="display:flex;flex-direction:column;gap:16px;">' +
          '<div class="card"><div class="card-head"><h2 class="card-title">Distribución del taller</h2></div>' + barsHtml + '</div>' +
          '<div class="card"><div class="card-head"><h2 class="card-title">Actividad reciente</h2></div>' + activityHtml + '</div>' +
        '</div>' +
      '</div>';

    $('btn-dash-new').onclick = function () { startNewWizard(false); };
    var empNew = $('btn-empty-new');
    if (empNew) empNew.onclick = function () { startNewWizard(false); };
    $('view-dashboard').querySelectorAll('[data-open-exp]').forEach(function (tr) {
      tr.onclick = function () { openExpediente(tr.getAttribute('data-open-exp')); };
    });
    $('view-dashboard').querySelectorAll('[data-dash-filter]').forEach(function (el) {
      el.onclick = function () {
        app.statusFilter = el.getAttribute('data-dash-filter');
        navigateTo('vehiculos');
      };
    });
    $('view-dashboard').querySelectorAll('[data-nav]').forEach(function (el) {
      el.onclick = function () { navigateTo(el.getAttribute('data-nav')); };
    });
  }

  // =========================================================================
  // 2. ASISTENTE DE INGRESO EN 5 PASOS (CON BORRADOR AUTOMÁTICO)
  // =========================================================================
  function defaultWizardState() {
    return {
      step: 1,
      vehicle: { type: 'auto', brand: '', model: '', version: '', year: String(new Date().getFullYear()), plate: '', color: '', vin: '' },
      clientId: '',
      clientData: { name: '', dni: '', phone: '', whatsapp: '', email: '', address: '' },
      reception: { km: '', fuel: 50, generalCondition: 'Bueno', keysCount: 1, docs: ['Cédula verde / azul'], accessories: [], notes: '' },
      damages: [],
      photos: [],
      workOrder: { requestedWork: '', etaDate: '' },
      budgetItems: [],
      intakeSignature: { clientSignature: '', staffSignature: '' },
    };
  }

  function startNewWizard(resumeDraft) {
    var saved = resumeDraft ? Store.loadDraft(app.tenant.slug) : null;
    app.wizard = saved || defaultWizardState();
    navigateTo('wizard');
  }

  function persistWizardDraft() {
    if (app.wizard && app.tenant) {
      Store.saveDraft(app.tenant.slug, app.wizard);
    }
  }

  function renderWizard() {
    if (!app.wizard) app.wizard = Store.loadDraft(app.tenant.slug) || defaultWizardState();
    var w = app.wizard;
    var stepNames = ['1. Vehículo', '2. Cliente', '3. Recepción', '4. Inspección y fotos', '5. Revisión y firma'];

    var stepperHtml = '<div class="wiz-stepper">' + stepNames.map(function (lbl, idx) {
      var n = idx + 1;
      var cls = n === w.step ? ' is-active' : (n < w.step ? ' is-done' : '');
      return '<button type="button" class="wiz-step-pill' + cls + '" data-go-step="' + n + '"><span class="wiz-step-num">' + n + '</span><span class="wiz-step-lbl">' + esc(lbl) + '</span></button>';
    }).join('') + '</div>';

    var bodyHtml = '';
    if (w.step === 1) bodyHtml = renderWizStep1(w);
    else if (w.step === 2) bodyHtml = renderWizStep2(w);
    else if (w.step === 3) bodyHtml = renderWizStep3(w);
    else if (w.step === 4) bodyHtml = renderWizStep4(w);
    else bodyHtml = renderWizStep5(w);

    $('view-wizard').innerHTML =
      '<div class="page-head">' +
        '<div><h1 class="page-title">Nuevo ingreso de vehículo</h1><p class="page-sub">Borrador guardado automáticamente · Paso ' + w.step + ' de 5</p></div>' +
        '<div style="display:flex;gap:8px;"><button type="button" id="btn-wiz-discard" class="btn btn-outline btn-sm">Descartar borrador</button><button type="button" id="btn-wiz-exit" class="btn btn-outline btn-sm">Guardar y salir</button></div>' +
      '</div>' +
      stepperHtml +
      '<div class="card">' + bodyHtml + '</div>';

    $('btn-wiz-exit').onclick = function () {
      persistWizardDraft();
      showToast('Borrador guardado para continuar luego.');
      navigateTo('dashboard');
    };
    $('btn-wiz-discard').onclick = function () {
      Store.clearDraft(app.tenant.slug);
      app.wizard = defaultWizardState();
      renderWizard();
      showToast('Borrador reiniciado.');
    };
    $('view-wizard').querySelectorAll('[data-go-step]').forEach(function (b) {
      b.onclick = function () {
        saveWizInputsCurrentStep();
        w.step = Number(b.getAttribute('data-go-step'));
        persistWizardDraft();
        renderWizard();
      };
    });

    bindWizStepEvents(w);
  }

  function renderWizStep1(w) {
    var v = w.vehicle;
    var meta = AF.getVehicleMeta(v.type);
    var catBtns = AF.VEHICLE_TYPES.map(function (vt) {
      return '<button type="button" class="veh-type-btn' + (vt.id === v.type ? ' is-active' : '') + '" data-pick-vtype="' + vt.id + '"><strong>' + esc(vt.label) + '</strong><span>' + esc(vt.sub) + '</span></button>';
    }).join('');
    var presetChips = (meta.presets || []).map(function (p, i) {
      return '<button type="button" class="chip" data-pick-preset="' + i + '">' + esc(p.brand + ' ' + p.model) + '</button>';
    }).join('');

    return (
      '<h2 class="card-title" style="margin-bottom:14px;">Paso 1 · Datos del vehículo</h2>' +
      '<div class="field"><label class="field-label">Tipo de vehículo</label><div class="veh-type-grid">' + catBtns + '</div><div class="chips-row">' + presetChips + '</div></div>' +
      '<div class="form-grid-3">' +
        '<div class="field"><label class="field-label" for="wz-brand">Marca *</label><input id="wz-brand" class="input" value="' + esc(v.brand) + '" placeholder="Ej: Volkswagen" /></div>' +
        '<div class="field"><label class="field-label" for="wz-model">Modelo *</label><input id="wz-model" class="input" value="' + esc(v.model) + '" placeholder="Ej: Golf" /></div>' +
        '<div class="field"><label class="field-label" for="wz-version">Versión</label><input id="wz-version" class="input" value="' + esc(v.version) + '" placeholder="Ej: Highline 1.4" /></div>' +
      '</div>' +
      '<div class="form-grid-3">' +
        '<div class="field"><label class="field-label" for="wz-plate">Patente / Dominio *</label><input id="wz-plate" class="input input-plate" value="' + esc(v.plate) + '" placeholder="AE 123 BC" /></div>' +
        '<div class="field"><label class="field-label" for="wz-year">Año</label><input id="wz-year" type="number" class="input mono" value="' + esc(v.year) + '" placeholder="2020" /></div>' +
        '<div class="field"><label class="field-label" for="wz-color">Color</label><input id="wz-color" class="input" value="' + esc(v.color) + '" placeholder="Gris Plata" /></div>' +
      '</div>' +
      '<div class="field"><label class="field-label" for="wz-vin">Número de chasis / VIN (opcional)</label><input id="wz-vin" class="input mono" value="' + esc(v.vin) + '" placeholder="Opcional" /></div>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:12px;"><button type="button" id="btn-wz-next" class="btn btn-green btn-lg">Continuar: Cliente →</button></div>'
    );
  }

  function renderWizStep2(w) {
    var c = w.clientData;
    var existingClients = app.data.clients || [];
    var cliOptions = '<option value="">+ Nuevo cliente o completar manualmente</option>' +
      existingClients.map(function (cli) {
        return '<option value="' + esc(cli.id) + '"' + (cli.id === w.clientId ? ' selected' : '') + '>' + esc(cli.name + (cli.phone ? ' · ' + cli.phone : '')) + '</option>';
      }).join('');

    return (
      '<h2 class="card-title" style="margin-bottom:14px;">Paso 2 · Datos del propietario</h2>' +
      '<div class="field"><label class="field-label" for="wz-cli-select">Autocompletar cliente existente</label><select id="wz-cli-select" class="select">' + cliOptions + '</select></div>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label class="field-label" for="wz-cname">Nombre y apellido *</label><input id="wz-cname" class="input" value="' + esc(c.name) + '" placeholder="Ej: Juan Pérez" /></div>' +
        '<div class="field"><label class="field-label" for="wz-cdni">DNI / CUIT (opcional)</label><input id="wz-cdni" class="input mono" value="' + esc(c.dni) + '" placeholder="Opcional" /></div>' +
      '</div>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label class="field-label" for="wz-cphone">Teléfono</label><input id="wz-cphone" type="tel" class="input mono" value="' + esc(c.phone) + '" placeholder="3416123456" /></div>' +
        '<div class="field"><label class="field-label" for="wz-cwa">WhatsApp *</label><input id="wz-cwa" type="tel" class="input mono" value="' + esc(c.whatsapp) + '" placeholder="3416123456" /></div>' +
      '</div>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label class="field-label" for="wz-cemail">Correo electrónico</label><input id="wz-cemail" type="email" class="input" value="' + esc(c.email) + '" placeholder="Opcional" /></div>' +
        '<div class="field"><label class="field-label" for="wz-caddr">Dirección</label><input id="wz-caddr" class="input" value="' + esc(c.address) + '" placeholder="Opcional" /></div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;gap:10px;margin-top:12px;">' +
        '<button type="button" id="btn-wz-prev" class="btn btn-outline btn-lg">← Volver</button>' +
        '<button type="button" id="btn-wz-next" class="btn btn-green btn-lg">Continuar: Recepción →</button>' +
      '</div>'
    );
  }

  function renderWizStep3(w) {
    var rec = w.reception;
    var fuelBtns = AF.FUEL_LEVELS.map(function (f) {
      return '<button type="button" class="chip' + (Number(rec.fuel) === f.val ? ' is-active' : '') + '" data-pick-fuel="' + f.val + '">' + esc(f.label) + '</button>';
    }).join('');
    var accList = AF.getAccessoriesFor(w.vehicle.type);
    var accHtml = accList.map(function (a) {
      var chk = (rec.accessories || []).indexOf(a) !== -1 ? ' checked' : '';
      return '<label class="check-card"><input type="checkbox" data-acc="' + esc(a) + '"' + chk + ' /><span>' + esc(a) + '</span></label>';
    }).join('');
    var docHtml = AF.DOCS_ITEMS.map(function (d) {
      var chk = (rec.docs || []).indexOf(d) !== -1 ? ' checked' : '';
      return '<label class="check-card"><input type="checkbox" data-doc="' + esc(d) + '"' + chk + ' /><span>' + esc(d) + '</span></label>';
    }).join('');

    return (
      '<h2 class="card-title" style="margin-bottom:14px;">Paso 3 · Estado general de recepción</h2>' +
      '<div class="form-grid-3">' +
        '<div class="field"><label class="field-label" for="wz-km">Kilometraje actual</label><input id="wz-km" type="number" min="0" class="input mono" value="' + esc(rec.km) + '" placeholder="Ej: 85400" /></div>' +
        '<div class="field"><label class="field-label" for="wz-cond">Estado general</label><select id="wz-cond" class="select">' + AF.GENERAL_CONDITIONS.map(function (g) { return '<option value="' + esc(g) + '"' + (rec.generalCondition === g ? ' selected' : '') + '>' + esc(g) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label class="field-label" for="wz-keys">Cantidad de llaves</label><input id="wz-keys" type="number" min="0" max="5" class="input mono" value="' + esc(rec.keysCount) + '" /></div>' +
      '</div>' +
      '<div class="field"><label class="field-label">Nivel de combustible</label><div class="chips-row">' + fuelBtns + '</div></div>' +
      '<div class="field"><label class="field-label">Accesorios y elementos recibidos</label><div class="checks-grid">' + accHtml + '</div></div>' +
      '<div class="field"><label class="field-label">Documentación entregada</label><div class="checks-grid">' + docHtml + '</div></div>' +
      '<div class="field"><label class="field-label" for="wz-rnotes">Observaciones generales de ingreso</label><textarea id="wz-rnotes" class="textarea" placeholder="Ej: Ingresa con polvo, testigo ABS encendido, cliente deja autorización...">' + esc(rec.notes) + '</textarea></div>' +
      '<div style="display:flex;justify-content:space-between;gap:10px;margin-top:12px;">' +
        '<button type="button" id="btn-wz-prev" class="btn btn-outline btn-lg">← Volver</button>' +
        '<button type="button" id="btn-wz-next" class="btn btn-green btn-lg">Continuar: Inspección y fotos →</button>' +
      '</div>'
    );
  }

  function renderWizStep4(w) {
    var catOpts = AF.PHOTO_CATEGORIES.map(function (c) { return '<option value="' + c.id + '">' + esc(c.label) + '</option>'; }).join('');
    var photosHtml = !(w.photos && w.photos.length)
      ? '<p style="color:var(--ink-muted);font-size:13px;margin:8px 0 0;">Todavía no hay fotos cargadas en este expediente.</p>'
      : '<div class="photos-grid" style="margin-top:12px;">' + w.photos.map(function (p) {
          return (
            '<div class="photo-card">' +
              '<img src="' + p.dataUrl + '" alt="' + esc(p.caption) + '" />' +
              '<div class="photo-card-body">' +
                '<span class="photo-cat-tag">' + esc(p.category) + '</span>' +
                '<div style="font-weight:600;margin-bottom:4px;">' + esc(p.caption || 'Sin descripción') + '</div>' +
                '<button type="button" class="btn-link-sm" style="color:var(--red);" data-wz-del-photo="' + esc(p.id) + '">Eliminar</button>' +
              '</div>' +
            '</div>'
          );
        }).join('') + '</div>';

    return (
      '<h2 class="card-title" style="margin-bottom:14px;">Paso 4 · Inspección visual y galería fotográfica</h2>' +
      (isMod('modInspection2d') ? '<div id="wz-insp-board"></div>' : '<p style="color:var(--ink-muted);font-size:13px;">Diagrama 2D desactivado en la configuración de este taller.</p>') +
      (isMod('modPhotos') ?
      '<div style="margin-top:18px;padding-top:16px;border-top:1px solid var(--border);">' +
        '<div class="card-head" style="margin-bottom:8px;">' +
          '<strong style="font-size:14.5px;">Galería fotográfica del ingreso (' + (w.photos ? w.photos.length : 0) + ')</strong>' +
          '<button type="button" id="btn-wz-demo-photos" class="btn-link-sm">Cargar 4 fotos de muestra</button>' +
        '</div>' +
        '<div class="form-grid-3" style="align-items:end;">' +
          '<div class="field" style="margin:0;"><label class="field-label" for="wz-ph-cat">Categoría</label><select id="wz-ph-cat" class="select">' + catOpts + '</select></div>' +
          '<div class="field" style="margin:0;"><label class="field-label" for="wz-ph-cap">Descripción</label><input id="wz-ph-cap" class="input" placeholder="Ej: Lateral izq. puerta" /></div>' +
          '<div class="field" style="margin:0;"><label class="field-label" for="wz-ph-file">Tomar / subir foto</label><input id="wz-ph-file" type="file" accept="image/*" capture="environment" class="input input-file" /></div>' +
        '</div>' +
        photosHtml +
      '</div>' : '') +
      '<div style="display:flex;justify-content:space-between;gap:10px;margin-top:18px;">' +
        '<button type="button" id="btn-wz-prev" class="btn btn-outline btn-lg">← Volver</button>' +
        '<button type="button" id="btn-wz-next" class="btn btn-green btn-lg">Continuar: Revisión y firma →</button>' +
      '</div>'
    );
  }

  function renderWizStep5(w) {
    var v = w.vehicle;
    var c = w.clientData;
    var workPresets = getWorkshopServicePresets();
    var presetBtns = workPresets.slice(0, 6).map(function (wp, i) {
      return '<button type="button" class="chip" data-wz-wp="' + i + '">+ ' + esc(wp.desc) + '</button>';
    }).join('');
    var cur = app.tenant.currency || 'ARS';
    var tots = AF.calcBudgetTotals({ items: w.budgetItems || [] });

    return (
      '<h2 class="card-title" style="margin-bottom:14px;">Paso 5 · Revisión, trabajos solicitados y firma</h2>' +
      '<div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:12px 14px;margin-bottom:14px;font-size:13px;">' +
        '<strong>' + esc(v.brand + ' ' + v.model + (v.plate ? ' (' + v.plate + ')' : '')) + '</strong> · Titular: <strong>' + esc(c.name || 'Sin especificar') + '</strong> · Daños marcados: <strong>' + w.damages.length + '</strong> · Fotos: <strong>' + w.photos.length + '</strong>' +
      '</div>' +
      '<div class="form-grid-2">' +
        '<div class="field"><label class="field-label" for="wz-req-work">Trabajos solicitados / motivo de ingreso</label><textarea id="wz-req-work" class="textarea" placeholder="Ej: Reparación o service solicitado...">' + esc(w.workOrder.requestedWork) + '</textarea></div>' +
        '<div class="field"><label class="field-label" for="wz-eta">Fecha / plazo estimado de entrega</label><input id="wz-eta" class="input" value="' + esc(w.workOrder.etaDate) + '" placeholder="Ej: Hoy 18:00 hs / A confirmar" />' +
          (isMod('modBudgets') ? '<div style="margin-top:8px;font-size:12.5px;color:var(--ink-secondary);">Servicios frecuentes (' + w.budgetItems.length + ' ítems · Total: <strong class="mono">' + AF.formatMoney(tots.total, cur) + '</strong>):</div><div class="chips-row">' + presetBtns + '</div>' : '') +
        '</div>' +
      '</div>' +
      (isMod('modSignatures') ?
      '<div class="form-grid-2" style="margin-top:8px;">' +
        '<div class="field"><div class="field-label-row"><label class="field-label">Firma del cliente (conformidad)</label><button type="button" id="btn-clr-sig-cli" class="btn-link-sm">Limpiar</button></div><div class="sig-wrap"><canvas id="wz-sig-client" class="sig-canvas"></canvas><span class="sig-hint">Firmar acá con el dedo o mouse</span></div></div>' +
        '<div class="field"><div class="field-label-row"><label class="field-label">Firma del responsable de taller</label><button type="button" id="btn-clr-sig-stf" class="btn-link-sm">Limpiar</button></div><div class="sig-wrap"><canvas id="wz-sig-staff" class="sig-canvas"></canvas><span class="sig-hint">Firma del taller</span></div></div>' +
      '</div>' : '') +
      '<div style="display:flex;justify-content:space-between;gap:10px;margin-top:14px;">' +
        '<button type="button" id="btn-wz-prev" class="btn btn-outline btn-lg">← Volver</button>' +
        '<button type="button" id="btn-wz-finish" class="btn btn-green btn-lg">Confirmar ingreso y abrir expediente ✓</button>' +
      '</div>'
    );
  }

  function saveWizInputsCurrentStep() {
    var w = app.wizard;
    if (!w) return;
    if (w.step === 1 && $('wz-brand')) {
      w.vehicle.brand = $('wz-brand').value.trim();
      w.vehicle.model = $('wz-model').value.trim();
      w.vehicle.version = $('wz-version').value.trim();
      w.vehicle.plate = $('wz-plate').value.trim().toUpperCase();
      w.vehicle.year = $('wz-year').value.trim();
      w.vehicle.color = $('wz-color').value.trim();
      w.vehicle.vin = $('wz-vin').value.trim().toUpperCase();
    } else if (w.step === 2 && $('wz-cname')) {
      w.clientData.name = $('wz-cname').value.trim();
      w.clientData.dni = $('wz-cdni').value.trim();
      w.clientData.phone = $('wz-cphone').value.trim();
      w.clientData.whatsapp = $('wz-cwa').value.trim();
      w.clientData.email = $('wz-cemail').value.trim();
      w.clientData.address = $('wz-caddr').value.trim();
    } else if (w.step === 3 && $('wz-km')) {
      w.reception.km = $('wz-km').value.trim();
      w.reception.generalCondition = $('wz-cond').value;
      w.reception.keysCount = Number($('wz-keys').value || 1);
      w.reception.notes = $('wz-rnotes').value.trim();
      w.reception.accessories = Array.prototype.map.call($('view-wizard').querySelectorAll('[data-acc]:checked'), function (c) { return c.getAttribute('data-acc'); });
      w.reception.docs = Array.prototype.map.call($('view-wizard').querySelectorAll('[data-doc]:checked'), function (c) { return c.getAttribute('data-doc'); });
    } else if (w.step === 5 && $('wz-req-work')) {
      w.workOrder.requestedWork = $('wz-req-work').value.trim();
      w.workOrder.etaDate = $('wz-eta').value.trim();
    }
  }

  function bindWizStepEvents(w) {
    var prevBtn = $('btn-wz-prev');
    var nextBtn = $('btn-wz-next');
    if (prevBtn) prevBtn.onclick = function () { saveWizInputsCurrentStep(); w.step = Math.max(1, w.step - 1); persistWizardDraft(); renderWizard(); };
    if (nextBtn) nextBtn.onclick = function () {
      saveWizInputsCurrentStep();
      if (w.step === 1 && !w.vehicle.plate && !w.vehicle.model) {
        showToast('Completá al menos el modelo o la patente del vehículo.');
        return;
      }
      if (w.step === 2 && !w.clientData.name) {
        showToast('Ingresá el nombre del propietario.');
        return;
      }
      w.step = Math.min(5, w.step + 1);
      persistWizardDraft();
      renderWizard();
    };

    if (w.step === 1) {
      $('view-wizard').querySelectorAll('[data-pick-vtype]').forEach(function (b) {
        b.onclick = function () { w.vehicle.type = b.getAttribute('data-pick-vtype'); persistWizardDraft(); renderWizard(); };
      });
      $('view-wizard').querySelectorAll('[data-pick-preset]').forEach(function (b) {
        b.onclick = function () {
          var p = AF.getVehicleMeta(w.vehicle.type).presets[Number(b.getAttribute('data-pick-preset'))];
          if (p) {
            $('wz-brand').value = p.brand;
            $('wz-model').value = p.model;
            $('wz-version').value = p.version || '';
            saveWizInputsCurrentStep();
            persistWizardDraft();
          }
        };
      });
    } else if (w.step === 2) {
      $('wz-cli-select').onchange = function () {
        var cid = $('wz-cli-select').value;
        w.clientId = cid;
        var found = (app.data.clients || []).find(function (c) { return c.id === cid; });
        if (found) {
          w.clientData = { name: found.name, dni: found.dni || '', phone: found.phone || '', whatsapp: found.whatsapp || '', email: found.email || '', address: found.address || '' };
        }
        persistWizardDraft();
        renderWizard();
      };
    } else if (w.step === 3) {
      $('view-wizard').querySelectorAll('[data-pick-fuel]').forEach(function (b) {
        b.onclick = function () { saveWizInputsCurrentStep(); w.reception.fuel = Number(b.getAttribute('data-pick-fuel')); persistWizardDraft(); renderWizard(); };
      });
    } else if (w.step === 4) {
      if (isMod('modInspection2d') && $('wz-insp-board')) {
      renderInspectionComponent($('wz-insp-board'), {
        vehType: w.vehicle.type,
        damages: w.damages,
        photos: w.photos,
        onAddDamage: function (vwId, xPct, yPct) {
          openDamageModal({
            vehType: w.vehicle.type,
            damages: w.damages,
            photos: w.photos,
            view: vwId,
            xPct: xPct,
            yPct: yPct,
            onSave: function (dmgObj, newPhoto) {
              w.damages.push(dmgObj);
              if (newPhoto) w.photos.push(newPhoto);
              persistWizardDraft();
              renderWizard();
            },
          });
        },
        onEditDamage: function (dmgId) {
          openDamageModal({
            vehType: w.vehicle.type,
            damages: w.damages,
            photos: w.photos,
            editId: dmgId,
            onSave: function (dmgObj, newPhoto) {
              var i = w.damages.findIndex(function (d) { return d.id === dmgObj.id; });
              if (i !== -1) w.damages[i] = dmgObj;
              if (newPhoto) w.photos.push(newPhoto);
              persistWizardDraft();
              renderWizard();
            },
            onDelete: function (idToDel) {
              w.damages = w.damages.filter(function (d) { return d.id !== idToDel; });
              persistWizardDraft();
              renderWizard();
            },
          });
        },
        onMoveDamage: function (dmgId, nx, ny) {
          var dm = w.damages.find(function (d) { return d.id === dmgId; });
          if (dm) {
            dm.xPct = nx;
            dm.yPct = ny;
            dm.zone = AF.getZoneForView(w.vehicle.type, dm.view, nx, ny);
            persistWizardDraft();
            renderWizard();
          }
        },
      });
      }

      if (isMod('modPhotos') && $('wz-ph-file')) {
      $('wz-ph-file').onchange = function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        readFileAsCompressedImage(file, 880, function (dataUrl) {
          w.photos.push({
            id: Store.uid('ph'),
            category: $('wz-ph-cat').value,
            dataUrl: dataUrl,
            caption: $('wz-ph-cap').value.trim() || AF.PHOTO_CATEGORIES.find(function (c) { return c.id === $('wz-ph-cat').value; }).label,
            capturedAt: new Date().toISOString(),
            damageId: '',
          });
          persistWizardDraft();
          renderWizard();
        });
      };
      $('btn-wz-demo-photos').onclick = function () {
        var done = 0;
        AF.DEMO_PHOTOS.forEach(function (dp) {
          urlToSafeDataUrl(dp.url, function (dUrl) {
            if (dUrl) {
              w.photos.push({ id: Store.uid('ph'), category: dp.category, dataUrl: dUrl, caption: dp.caption, capturedAt: new Date().toISOString(), damageId: '' });
            }
            done++;
            if (done === AF.DEMO_PHOTOS.length) {
              persistWizardDraft();
              renderWizard();
              showToast('Fotos de muestra cargadas.');
            }
          });
        });
      };
      $('view-wizard').querySelectorAll('[data-wz-del-photo]').forEach(function (b) {
        b.onclick = function () {
          var pid = b.getAttribute('data-wz-del-photo');
          w.photos = w.photos.filter(function (p) { return p.id !== pid; });
          persistWizardDraft();
          renderWizard();
        };
      });
      }
    } else if (w.step === 5) {
      var workPresets = getWorkshopServicePresets();
      $('view-wizard').querySelectorAll('[data-wz-wp]').forEach(function (b) {
        b.onclick = function () {
          saveWizInputsCurrentStep();
          var wp = workPresets[Number(b.getAttribute('data-wz-wp'))];
          if (wp) {
            var price = app.tenant.currency === 'CLP' ? wp.priceCLP : wp.priceARS;
            w.budgetItems.push({ id: Store.uid('bi'), category: wp.category, desc: wp.desc, qty: 1, unitPrice: price });
            if (!w.workOrder.requestedWork) w.workOrder.requestedWork = wp.desc;
            persistWizardDraft();
            renderWizard();
          }
        };
      });
      if (isMod('modSignatures') && $('wz-sig-client')) {
        bindSignaturePad($('wz-sig-client'), w.intakeSignature.clientSignature, function (url) { w.intakeSignature.clientSignature = url; persistWizardDraft(); });
        bindSignaturePad($('wz-sig-staff'), w.intakeSignature.staffSignature, function (url) { w.intakeSignature.staffSignature = url; persistWizardDraft(); });
        $('btn-clr-sig-cli').onclick = function () { w.intakeSignature.clientSignature = ''; renderWizard(); };
        $('btn-clr-sig-stf').onclick = function () { w.intakeSignature.staffSignature = ''; renderWizard(); };
      }

      $('btn-wz-finish').onclick = function () {
        saveWizInputsCurrentStep();
        if (!w.clientData.name) { showToast('Falta el nombre del cliente (Paso 2).'); return; }
        var created = Store.createExpediente(app.tenant.slug, {
          vehicle: w.vehicle,
          clientId: w.clientId,
          clientData: w.clientData,
          reception: w.reception,
          damages: w.damages,
          photos: w.photos,
          workOrder: w.workOrder,
          budget: {
            status: w.budgetItems.length ? 'Pendiente de aprobación' : 'Borrador',
            approvedAt: '',
            discountPct: 0,
            taxPct: Number(app.tenant.taxDefault || 0),
            deposit: 0,
            notes: '',
            version: 1,
            items: w.budgetItems,
          },
          intakeSignature: w.intakeSignature,
        }, app.session);
        app.wizard = null;
        showToast('Expediente #' + created.seqNumber + ' guardado correctamente.');
        openExpediente(created.id);
      };
    }
  }

  // =========================================================================
  // 3. EXPEDIENTE DIGITAL COMPLETO (#view-expediente)
  // =========================================================================
  function openExpediente(expId, initialTab) {
    app.activeExpId = expId;
    if (initialTab) app.activeExpTab = initialTab;
    navigateTo('expediente');
  }

  function buildWhatsAppLink(exp) {
    var cur = app.tenant.currency || 'ARS';
    var ph = AF.normalizeWhatsApp(exp.clientSnapshot.whatsapp || exp.clientSnapshot.phone || app.tenant.whatsapp, cur);
    var tots = AF.calcBudgetTotals(exp.budget);
    var msg =
      'Hola ' + (exp.clientSnapshot.name || '') + ', te escribimos de *' + app.tenant.businessName + '* por tu vehículo *' +
      (exp.vehicle.plate || exp.vehicle.model) + '* (Exp. #' + exp.seqNumber + '):\n' +
      '• Estado actual: *' + exp.workOrder.status + '*\n' +
      (tots.total > 0 ? '• Presupuesto total: *' + AF.formatMoney(tots.total, cur) + '*' + (tots.deposit > 0 ? ' (Saldo: ' + AF.formatMoney(tots.balance, cur) + ')' : '') + '\n' : '') +
      (exp.workOrder.etaDate ? '• Entrega estimada: ' + exp.workOrder.etaDate + '\n' : '') +
      'Te adjuntamos el informe PDF del taller. ¡Cualquier consulta nos escribís!';
    return 'https://wa.me/' + ph + '?text=' + encodeURIComponent(msg);
  }

  function renderExpediente() {
    refreshState();
    var exp = (app.data.expedientes || []).find(function (e) { return e.id === app.activeExpId; }) || app.data.expedientes[0];
    if (!exp) { navigateTo('vehiculos'); return; }
    app.activeExpId = exp.id;

    var stMeta = AF.getWorkOrderStatusMeta(exp.workOrder.status);
    var plateHistory = Store.getVehicleHistoryByPlate(app.tenant.slug, exp.vehicle.plate);
    var vehTitle = [exp.vehicle.brand, exp.vehicle.model, exp.vehicle.version, exp.vehicle.year].filter(Boolean).join(' ') || 'Vehículo';

    var statusOpts = AF.WORK_ORDER_STATUSES.map(function (st) {
      return '<option value="' + esc(st.id) + '"' + (st.id === exp.workOrder.status ? ' selected' : '') + '>' + esc(st.id) + '</option>';
    }).join('');

    var tabs = [];
    if (isMod('modWorkOrders')) tabs.push(['orden', 'Orden de trabajo']);
    if (isMod('modInspection2d')) tabs.push(['inspeccion', 'Inspección y daños (' + exp.damages.length + ')']);
    if (isMod('modBudgets')) tabs.push(['presupuesto', 'Presupuesto']);
    if (isMod('modPhotos')) tabs.push(['fotos', 'Galería (' + exp.photos.length + ')']);
    if (isMod('modExitControl')) tabs.push(['salida', 'Inspección de salida']);
    tabs.push(['pdfs', 'PDFs e historial']);
    if (!tabs.some(function (t) { return t[0] === app.activeExpTab; })) {
      app.activeExpTab = tabs[0][0];
    }

    $('view-expediente').innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">' +
            '<button type="button" id="btn-exp-back" class="btn btn-outline btn-sm">← Volver</button>' +
            '<span class="plate-pill">' + esc(exp.vehicle.plate || 'SIN PATENTE') + '</span>' +
            '<span class="mono" style="font-size:13px;font-weight:700;color:var(--ink-muted);">Exp. #' + esc(exp.seqNumber) + '</span>' +
            '<span class="status-badge" style="color:' + stMeta.color + ';background:' + stMeta.bg + ';">' + esc(exp.workOrder.status) + '</span>' +
            (plateHistory.length > 1 ? '<span class="chip is-active" id="btn-plate-hist">Historial patente (' + plateHistory.length + ' visitas)</span>' : '') +
          '</div>' +
          '<h1 class="page-title">' + esc(vehTitle) + '</h1>' +
          '<p class="page-sub">Cliente: <strong>' + esc(exp.clientSnapshot.name) + '</strong>' + (exp.clientSnapshot.phone ? ' · Tel: ' + esc(exp.clientSnapshot.phone) : '') + '</p>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
          '<select id="exp-status-sel" class="select" style="width:auto;min-width:175px;">' + statusOpts + '</select>' +
          '<button type="button" id="btn-exp-quick-pdf" class="btn btn-green">Descargar PDF</button>' +
          '<a href="' + buildWhatsAppLink(exp) + '" target="_blank" rel="noopener" class="btn btn-wa">WhatsApp</a>' +
        '</div>' +
      '</div>' +

      '<div class="subtabs-bar">' +
        tabs.map(function (t) {
          return '<button type="button" class="subtab-btn' + (app.activeExpTab === t[0] ? ' is-active' : '') + '" data-exp-tab="' + t[0] + '">' + esc(t[1]) + '</button>';
        }).join('') +
      '</div>' +
      '<div id="exp-tab-body"></div>';

    $('btn-exp-back').onclick = function () { navigateTo('vehiculos'); };
    $('exp-status-sel').onchange = function () {
      var newSt = $('exp-status-sel').value;
      Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
        e.workOrder.status = newSt;
        return e;
      }, app.session, 'Estado actualizado a "' + newSt + '"');
      showToast('Estado actualizado a ' + newSt);
      renderExpediente();
    };
    $('btn-exp-quick-pdf').onclick = function () {
      var defaultDoc = exp.exitInspection && exp.exitInspection.completed ? 'entrega' : 'recepcion';
      var f = AF.exportPdf(exp, app.tenant, { docType: defaultDoc });
      showToast('PDF descargado: ' + f);
    };
    $('view-expediente').querySelectorAll('[data-exp-tab]').forEach(function (b) {
      b.onclick = function () {
        app.activeExpTab = b.getAttribute('data-exp-tab');
        renderExpediente();
      };
    });
    if ($('btn-plate-hist')) {
      $('btn-plate-hist').onclick = function () {
        app.search = exp.vehicle.plate;
        $('global-search-input').value = exp.vehicle.plate;
        navigateTo('vehiculos');
      };
    }

    var body = $('exp-tab-body');
    if (app.activeExpTab === 'orden') renderExpWorkOrderTab(body, exp);
    else if (app.activeExpTab === 'inspeccion') renderExpInspectionTab(body, exp);
    else if (app.activeExpTab === 'presupuesto') renderExpBudgetTab(body, exp);
    else if (app.activeExpTab === 'fotos') renderExpPhotosTab(body, exp);
    else if (app.activeExpTab === 'salida') renderExpExitTab(body, exp);
    else renderExpPdfsTab(body, exp);
  }

  function renderExpWorkOrderTab(body, exp) {
    var wo = exp.workOrder;
    var showChapa = isMod('modChapa') && app.tenant.workshopType !== 'mecanica' && app.tenant.workshopType !== 'lubricentro';
    var showMec = isMod('modMecanica') && app.tenant.workshopType !== 'chapa';

    var tasksHtml = !(wo.tasks && wo.tasks.length)
      ? '<p style="color:var(--ink-muted);font-size:13px;">Sin tareas cargadas todavía.</p>'
      : wo.tasks.map(function (t, idx) {
          return (
            '<div style="display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border:1px solid var(--border);border-radius:10px;margin-bottom:6px;">' +
              '<label style="display:flex;align-items:center;gap:8px;cursor:pointer;flex:1;"><input type="checkbox" data-toggle-task="' + idx + '"' + (t.done ? ' checked' : '') + ' /><span style="' + (t.done ? 'text-decoration:line-through;color:var(--ink-muted);' : '') + '">' + esc(t.label) + '</span></label>' +
              '<button type="button" class="btn-link-sm" style="color:var(--red);" data-del-task="' + idx + '">Quitar</button>' +
            '</div>'
          );
        }).join('');

    var mecHtml = !showMec ? '' :
      '<div class="field" style="margin-top:12px;"><label class="field-label">Módulo Mecánica · Sistemas intervenidos</label><div class="checks-grid">' +
      AF.MECANICA_SYSTEMS.map(function (sys) {
        var chk = (wo.systemsChecked || []).indexOf(sys.label) !== -1 ? ' checked' : '';
        return '<label class="check-card"><input type="checkbox" data-mec-sys="' + esc(sys.label) + '"' + chk + ' /><span>' + esc(sys.label) + '</span></label>';
      }).join('') + '</div></div>';

    var chapaHtml = !showChapa ? '' :
      '<div class="field" style="margin-top:12px;"><label class="field-label">Módulo Chapa y Pintura · Acceso rápido a paneles</label><div class="chips-row">' +
      AF.CHAPA_PANELS.slice(0, 8).map(function (pn) {
        return '<button type="button" class="chip" data-add-chapa-task="Preparación y pintura: ' + esc(pn) + '">+ ' + esc(pn) + '</button>';
      }).join('') + '</div></div>';

    body.innerHTML =
      '<div class="dash-split">' +
        '<div class="card">' +
          '<h3 class="card-title" style="margin-bottom:12px;">Orden de trabajo ' + esc(wo.orderNumber) + '</h3>' +
          '<div class="form-grid-3">' +
            '<div class="field"><label class="field-label" for="wo-area">Área</label><select id="wo-area" class="select"><option value="Chapa y pintura"' + (wo.workshopArea === 'Chapa y pintura' ? ' selected' : '') + '>Chapa y pintura</option><option value="Mecánica"' + (wo.workshopArea === 'Mecánica' ? ' selected' : '') + '>Mecánica</option><option value="Integral"' + (wo.workshopArea === 'Integral' ? ' selected' : '') + '>Integral</option></select></div>' +
            '<div class="field"><label class="field-label" for="wo-assignee">Responsable</label><input id="wo-assignee" class="input" value="' + esc(wo.assignee) + '" /></div>' +
            '<div class="field"><label class="field-label" for="wo-eta">Entrega estimada</label><input id="wo-eta" class="input" value="' + esc(wo.etaDate) + '" placeholder="Viernes 18 hs" /></div>' +
          '</div>' +
          '<div class="field"><label class="field-label" for="wo-req">Trabajos solicitados</label><textarea id="wo-req" class="textarea">' + esc(wo.requestedWork) + '</textarea></div>' +
          '<div class="field"><label class="field-label" for="wo-notes">Notas técnicas / diagnóstico</label><textarea id="wo-notes" class="textarea" placeholder="Anotaciones del mecánico o chapista...">' + esc(wo.notes) + '</textarea></div>' +
          mecHtml +
          '<div style="display:flex;justify-content:flex-end;margin-top:12px;"><button type="button" id="btn-save-wo" class="btn btn-green">Guardar orden de trabajo</button></div>' +
        '</div>' +
        '<div class="card">' +
          '<h3 class="card-title" style="margin-bottom:10px;">Lista de tareas</h3>' +
          '<div style="display:flex;gap:8px;margin-bottom:12px;"><input id="wo-new-task" class="input" placeholder="Ej: Desarmar paragolpes y pulir" /><button type="button" id="btn-add-task" class="btn btn-outline">Agregar</button></div>' +
          tasksHtml +
          chapaHtml +
        '</div>' +
      '</div>';

    $('btn-save-wo').onclick = function () {
      var sysArr = Array.prototype.map.call(body.querySelectorAll('[data-mec-sys]:checked'), function (c) { return c.getAttribute('data-mec-sys'); });
      Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
        e.workOrder.workshopArea = $('wo-area').value;
        e.workOrder.assignee = $('wo-assignee').value.trim();
        e.workOrder.etaDate = $('wo-eta').value.trim();
        e.workOrder.requestedWork = $('wo-req').value.trim();
        e.workOrder.notes = $('wo-notes').value.trim();
        if (showMec) e.workOrder.systemsChecked = sysArr;
        return e;
      }, app.session, 'Orden de trabajo actualizada');
      showToast('Orden guardada.');
      renderExpediente();
    };
    $('btn-add-task').onclick = function () {
      var txt = $('wo-new-task').value.trim();
      if (!txt) return;
      Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
        e.workOrder.tasks = e.workOrder.tasks || [];
        e.workOrder.tasks.push({ id: Store.uid('t'), label: txt, done: false });
        return e;
      }, app.session, 'Tarea agregada: ' + txt);
      renderExpediente();
    };
    body.querySelectorAll('[data-add-chapa-task]').forEach(function (b) {
      b.onclick = function () {
        var txt = b.getAttribute('data-add-chapa-task');
        Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
          e.workOrder.tasks.push({ id: Store.uid('t'), label: txt, done: false });
          return e;
        }, app.session, 'Tarea agregada: ' + txt);
        renderExpediente();
      };
    });
    body.querySelectorAll('[data-toggle-task]').forEach(function (cb) {
      cb.onchange = function () {
        var i = Number(cb.getAttribute('data-toggle-task'));
        Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
          if (e.workOrder.tasks[i]) e.workOrder.tasks[i].done = !!cb.checked;
          return e;
        }, app.session, 'Tarea marcada como ' + (cb.checked ? 'completada' : 'pendiente'));
        renderExpediente();
      };
    });
    body.querySelectorAll('[data-del-task]').forEach(function (b) {
      b.onclick = function () {
        var i = Number(b.getAttribute('data-del-task'));
        Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
          e.workOrder.tasks.splice(i, 1);
          return e;
        }, app.session, 'Tarea eliminada');
        renderExpediente();
      };
    });
  }

  function renderExpInspectionTab(body, exp) {
    body.innerHTML = '<div id="exp-insp-mount"></div>';
    renderInspectionComponent($('exp-insp-mount'), {
      vehType: exp.vehicle.type,
      damages: exp.damages,
      photos: exp.photos,
      onAddDamage: function (vw, xPct, yPct) {
        openDamageModal({
          vehType: exp.vehicle.type,
          damages: exp.damages,
          photos: exp.photos,
          view: vw,
          xPct: xPct,
          yPct: yPct,
          onSave: function (dmgObj, newPhoto) {
            Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
              e.damages.push(dmgObj);
              if (newPhoto) e.photos.push(newPhoto);
              return e;
            }, app.session, 'Daño registrado: ' + dmgObj.zone);
            renderExpediente();
          },
        });
      },
      onEditDamage: function (dmgId) {
        openDamageModal({
          vehType: exp.vehicle.type,
          damages: exp.damages,
          photos: exp.photos,
          editId: dmgId,
          onSave: function (dmgObj, newPhoto) {
            Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
              var i = e.damages.findIndex(function (d) { return d.id === dmgObj.id; });
              if (i !== -1) e.damages[i] = dmgObj;
              if (newPhoto) e.photos.push(newPhoto);
              return e;
            }, app.session, 'Daño editado: ' + dmgObj.zone);
            renderExpediente();
          },
          onDelete: function (delId) {
            Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
              e.damages = e.damages.filter(function (d) { return d.id !== delId; });
              return e;
            }, app.session, 'Daño eliminado');
            renderExpediente();
          },
        });
      },
      onMoveDamage: function (dmgId, nx, ny) {
        Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
          var dm = e.damages.find(function (d) { return d.id === dmgId; });
          if (dm) {
            dm.xPct = nx;
            dm.yPct = ny;
            dm.zone = AF.getZoneForView(e.vehicle.type, dm.view, nx, ny);
          }
          return e;
        }, app.session, 'Posición de daño actualizada');
        renderExpediente();
      },
    });
  }

  function renderExpBudgetTab(body, exp) {
    var b = exp.budget;
    var cur = app.tenant.currency || 'ARS';
    var tots = AF.calcBudgetTotals(b);
    var canEdit = hasPerm('editBudget');
    var allPresets = getWorkshopServicePresets();
    var otherExps = (app.data.expedientes || []).filter(function (e) { return e.id !== exp.id && e.budget && e.budget.items.length; });

    var itemsRows = !(b.items && b.items.length)
      ? '<tr><td colspan="6" style="text-align:center;color:var(--ink-muted);padding:18px;">Sin conceptos cargados aún. Usá el formulario o los accesos rápidos abajo.</td></tr>'
      : b.items.map(function (it, idx) {
          var sub = Math.round((Number(it.qty) || 0) * (Number(it.unitPrice) || 0));
          return (
            '<tr>' +
              '<td><strong>' + esc(it.desc) + '</strong></td>' +
              '<td>' + esc(it.category) + '</td>' +
              '<td class="mono">' + it.qty + '</td>' +
              '<td class="mono">' + AF.formatMoney(it.unitPrice, cur) + '</td>' +
              '<td class="mono"><strong>' + AF.formatMoney(sub, cur) + '</strong></td>' +
              '<td>' + (canEdit ? '<button type="button" class="btn-link-sm" style="color:var(--red);" data-del-bitem="' + idx + '">Quitar</button>' : '') + '</td>' +
            '</tr>'
          );
        }).join('');

    body.innerHTML =
      '<div class="card">' +
        '<div class="card-head">' +
          '<div><h3 class="card-title">Presupuesto v' + (b.version || 1) + ' (' + esc(cur) + ')</h3><span style="font-size:12px;color:var(--ink-muted);">Documento comercial estimativo · No equivale a factura fiscal</span></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
            '<select id="bud-status" class="select" style="width:auto;"' + (canEdit ? '' : ' disabled') + '>' +
              AF.BUDGET_STATUSES.map(function (st) { return '<option value="' + esc(st) + '"' + (b.status === st ? ' selected' : '') + '>' + esc(st) + '</option>'; }).join('') +
            '</select>' +
            (otherExps.length && canEdit ? '<button type="button" id="btn-dup-budget" class="btn btn-outline btn-sm">Duplicar de otro expediente</button>' : '') +
            '<button type="button" id="btn-pdf-budget" class="btn btn-green btn-sm">Descargar Presupuesto PDF</button>' +
          '</div>' +
        '</div>' +

        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Descripción</th><th>Rubro</th><th>Cant.</th><th>Unitario</th><th>Importe</th><th></th></tr></thead><tbody>' + itemsRows + '</tbody></table></div>' +

        (canEdit ?
          '<div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:12px;margin-top:14px;">' +
            '<div class="form-grid-3">' +
              '<div class="field" style="margin:0;"><label class="field-label">Rubro</label><select id="bi-cat" class="select">' + AF.BUDGET_CATEGORIES.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('') + '</select></div>' +
              '<div class="field" style="margin:0;"><label class="field-label">Descripción</label><input id="bi-desc" class="input" placeholder="Ej: Pintura de guardabarros" /></div>' +
              '<div style="display:grid;grid-template-columns:72px 1fr auto;gap:8px;align-items:end;">' +
                '<div class="field" style="margin:0;"><label class="field-label">Cant.</label><input id="bi-qty" type="number" min="1" value="1" class="input mono" /></div>' +
                '<div class="field" style="margin:0;"><label class="field-label">Precio unit.</label><input id="bi-price" type="number" min="0" placeholder="85000" class="input mono" /></div>' +
                '<button type="button" id="btn-add-bitem" class="btn btn-green">Agregar</button>' +
              '</div>' +
            '</div>' +
            '<div class="chips-row" style="margin-top:10px;">' +
              allPresets.slice(0, 6).map(function (pr, idx) {
                return '<button type="button" class="chip" data-bud-preset="' + idx + '">+ ' + esc(pr.desc) + '</button>';
              }).join('') +
            '</div>' +
          '</div>'
          : '') +

        '<div class="form-grid-3" style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">' +
          '<div class="field"><label class="field-label">Descuento (%)</label><input id="bud-disc" type="number" min="0" max="100" class="input mono" value="' + esc(b.discountPct) + '"' + (canEdit ? '' : ' disabled') + ' /></div>' +
          '<div class="field"><label class="field-label">Impuestos (%)</label><input id="bud-tax" type="number" min="0" max="50" class="input mono" value="' + esc(b.taxPct) + '"' + (canEdit ? '' : ' disabled') + ' /></div>' +
          '<div class="field"><label class="field-label">Seña / Abono recibido</label><input id="bud-dep" type="number" min="0" class="input mono" value="' + esc(b.deposit) + '"' + (canEdit ? '' : ' disabled') + ' /></div>' +
        '</div>' +

        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;background:var(--green-soft);border:1px solid #CFE9A7;border-radius:12px;padding:14px 16px;">' +
          '<div style="font-size:13px;">Subtotal: <strong class="mono">' + AF.formatMoney(tots.subtotal, cur) + '</strong> · Desc: <strong class="mono">' + AF.formatMoney(tots.discountAmt, cur) + '</strong> · Imp: <strong class="mono">' + AF.formatMoney(tots.taxAmt, cur) + '</strong></div>' +
          '<div style="text-align:right;"><span style="font-size:12px;color:var(--green-dark);font-weight:700;display:block;">TOTAL ' + (tots.deposit > 0 ? '(Saldo: ' + AF.formatMoney(tots.balance, cur) + ')' : '') + '</span><strong class="mono" style="font-size:22px;color:var(--ink);">' + AF.formatMoney(tots.total, cur) + '</strong></div>' +
        '</div>' +
      '</div>';

    $('btn-pdf-budget').onclick = function () {
      var f = AF.exportPdf(exp, app.tenant, { docType: 'presupuesto' });
      showToast('Presupuesto descargado: ' + f);
    };
    if ($('bud-status')) {
      $('bud-status').onchange = function () {
        var st = $('bud-status').value;
        Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
          e.budget.status = st;
          if (st === 'Aprobado') e.budget.approvedAt = new Date().toISOString();
          return e;
        }, app.session, 'Presupuesto marcado como "' + st + '"');
        renderExpediente();
      };
    }
    if (canEdit) {
      $('btn-add-bitem').onclick = function () {
        var desc = $('bi-desc').value.trim();
        var price = Number($('bi-price').value) || 0;
        if (!desc) { showToast('Ingresá la descripción del concepto.'); return; }
        Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
          e.budget.items.push({ id: Store.uid('bi'), category: $('bi-cat').value, desc: desc, qty: Math.max(1, Number($('bi-qty').value) || 1), unitPrice: price });
          return e;
        }, app.session, 'Concepto agregado al presupuesto: ' + desc);
        renderExpediente();
      };
      body.querySelectorAll('[data-bud-preset]').forEach(function (btn) {
        btn.onclick = function () {
          var pr = allPresets[Number(btn.getAttribute('data-bud-preset'))];
          if (!pr) return;
          var price = cur === 'CLP' ? pr.priceCLP : pr.priceARS;
          Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
            e.budget.items.push({ id: Store.uid('bi'), category: pr.category, desc: pr.desc, qty: 1, unitPrice: price });
            return e;
          }, app.session, 'Concepto agregado: ' + pr.desc);
          renderExpediente();
        };
      });
      body.querySelectorAll('[data-del-bitem]').forEach(function (btn) {
        btn.onclick = function () {
          var i = Number(btn.getAttribute('data-del-bitem'));
          Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
            e.budget.items.splice(i, 1);
            return e;
          }, app.session, 'Concepto quitado del presupuesto');
          renderExpediente();
        };
      });
      ['bud-disc', 'bud-tax', 'bud-dep'].forEach(function (fid) {
        $(fid).onchange = function () {
          Store.updateExpediente(app.tenant.slug, exp.id, function (e) {
            e.budget.discountPct = Number($('bud-disc').value) || 0;
            e.budget.taxPct = Number($('bud-tax').value) || 0;
            e.budget.deposit = Number($('bud-dep').value) || 0;
            return e;
          }, app.session, 'Ajuste de totales en presupuesto');
          renderExpediente();
        };
      });
      if ($('btn-dup-budget')) {
        $('btn-dup-budget').onclick = function () {
          var box = $('app-modal-content');
          box.innerHTML =
            '<h3 style="margin:0 0 10px;">Duplicar presupuesto</h3>' +
            '<p style="font-size:13px;color:var(--ink-secondary);margin:0 0 10px;">Elegí el expediente origen para copiar sus ítems:</p>' +
            '<select id="dup-src-sel" class="select" style="margin-bottom:14px;">' +
            otherExps.map(function (oe) { return '<option value="' + esc(oe.id) + '">#' + oe.seqNumber + ' · ' + esc(oe.vehicle.plate || oe.vehicle.model) + ' (' + oe.budget.items.length + ' ítems)</option>'; }).join('') +
            '</select>' +
            '<div style="display:flex;justify-content:flex-end;gap:8px;"><button type="button" id="dup-cancel" class="btn btn-outline">Cancelar</button><button type="button" id="dup-ok" class="btn btn-green">Copiar ítems</button></div>';
          $('app-modal').classList.remove('is-hidden');
          $('dup-cancel').onclick = closeAppModal;
          $('dup-ok').onclick = function () {
            var srcId = $('dup-src-sel').value;
            closeAppModal();
            Store.duplicateBudget(app.tenant.slug, srcId, exp.id, app.session);
            showToast('Ítems copiados al presupuesto.');
            renderExpediente();
          };
        };
      }
    }
  }

  function renderExpPhotosTab(body, exp) {
    var catOpts = AF.PHOTO_CATEGORIES.map(function (c) { return '<option value="' + c.id + '">' + esc(c.label) + '</option>'; }).join('');
    var photosHtml = !(exp.photos && exp.photos.length)
      ? '<p style="color:var(--ink-muted);font-size:13px;margin-top:12px;">Sin fotografías cargadas todavía en este expediente.</p>'
      : '<div class="photos-grid" style="margin-top:14px;">' + exp.photos.map(function (p) {
          var linkedDmg = p.damageId ? exp.damages.find(function (d) { return d.id === p.damageId; }) : null;
          return (
            '<div class="photo-card">' +
              '<img src="' + p.dataUrl + '" data-preview-photo="' + esc(p.id) + '" alt="' + esc(p.caption) + '" />' +
              '<div class="photo-card-body">' +
                '<span class="photo-cat-tag">' + esc(p.category) + '</span>' +
                '<div style="font-weight:600;">' + esc(p.caption || 'Sin descripción') + '</div>' +
                (linkedDmg ? '<div style="font-size:11px;color:var(--blue);">Daño: ' + esc(linkedDmg.zone) + '</div>' : '') +
                '<div style="font-size:10.5px;color:var(--ink-muted);margin:4px 0;">' + fmtDate(p.capturedAt) + '</div>' +
                '<button type="button" class="btn-link-sm" style="color:var(--red);" data-exp-del-ph="' + esc(p.id) + '">Eliminar</button>' +
              '</div>' +
            '</div>'
          );
        }).join('') + '</div>';

    body.innerHTML =
      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">Galería fotográfica del expediente</h3><button type="button" id="btn-exp-demo-ph" class="btn-link-sm">Cargar 4 fotos demo</button></div>' +
        '<div class="form-grid-3" style="align-items:end;">' +
          '<div class="field" style="margin:0;"><label class="field-label">Categoría</label><select id="exp-ph-cat" class="select">' + catOpts + '</select></div>' +
          '<div class="field" style="margin:0;"><label class="field-label">Descripción / daño asociado</label><input id="exp-ph-cap" class="input" placeholder="Ej: Proceso de pintura en cabina" /></div>' +
          '<div class="field" style="margin:0;"><label class="field-label">Subir o tomar foto</label><input id="exp-ph-file" type="file" accept="image/*" capture="environment" class="input input-file" /></div>' +
        '</div>' +
        photosHtml +
      '</div>';

    $('exp-ph-file').onchange = function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      readFileAsCompressedImage(file, 880, function (dUrl) {
        Store.updateExpediente(app.tenant.slug, exp.id, function (ex) {
          ex.photos.push({ id: Store.uid('ph'), category: $('exp-ph-cat').value, dataUrl: dUrl, caption: $('exp-ph-cap').value.trim() || $('exp-ph-cat').value, capturedAt: new Date().toISOString(), damageId: '' });
          return ex;
        }, app.session, 'Fotografía agregada (' + $('exp-ph-cat').value + ')');
        renderExpediente();
      });
    };
    $('btn-exp-demo-ph').onclick = function () {
      var done = 0;
      var added = [];
      AF.DEMO_PHOTOS.forEach(function (dp) {
        urlToSafeDataUrl(dp.url, function (dUrl) {
          if (dUrl) added.push({ id: Store.uid('ph'), category: dp.category, dataUrl: dUrl, caption: dp.caption, capturedAt: new Date().toISOString(), damageId: '' });
          done++;
          if (done === AF.DEMO_PHOTOS.length && added.length) {
            Store.updateExpediente(app.tenant.slug, exp.id, function (ex) { ex.photos = ex.photos.concat(added); return ex; }, app.session, '4 fotos demo cargadas');
            renderExpediente();
          }
        });
      });
    };
    body.querySelectorAll('[data-exp-del-ph]').forEach(function (b) {
      b.onclick = function () {
        var pid = b.getAttribute('data-exp-del-ph');
        openConfirmModal('Eliminar fotografía', '¿Confirmás eliminar esta fotografía del expediente?', 'Eliminar', function () {
          Store.updateExpediente(app.tenant.slug, exp.id, function (ex) {
            ex.photos = ex.photos.filter(function (p) { return p.id !== pid; });
            return ex;
          }, app.session, 'Fotografía eliminada');
          renderExpediente();
        });
      };
    });
    body.querySelectorAll('[data-preview-photo]').forEach(function (im) {
      im.onclick = function () {
        var p = exp.photos.find(function (x) { return x.id === im.getAttribute('data-preview-photo'); });
        if (!p) return;
        $('app-modal-content').innerHTML =
          '<img src="' + p.dataUrl + '" style="width:100%;border-radius:10px;max-height:70vh;object-fit:contain;" />' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;"><strong>' + esc(p.caption) + '</strong><button type="button" id="pv-close" class="btn btn-outline btn-sm">Cerrar</button></div>';
        $('app-modal').classList.remove('is-hidden');
        $('pv-close').onclick = closeAppModal;
      };
    });
  }

  function renderExpExitTab(body, exp) {
    var ex = exp.exitInspection || {};
    var intakePhoto = exp.photos.find(function (p) { return p.category === 'exterior' || p.category === 'danos'; });
    var finalPhoto = exp.photos.find(function (p) { return p.category === 'final'; });

    var baHtml = (intakePhoto || finalPhoto)
      ? '<div class="before-after-grid" style="margin-bottom:14px;">' +
          '<div class="ba-box"><strong>Antes (Ingreso)</strong>' + (intakePhoto ? '<img src="' + intakePhoto.dataUrl + '" alt="Antes" />' : '<p style="color:var(--ink-muted);font-size:12px;">Sin foto de ingreso</p>') + '</div>' +
          '<div class="ba-box"><strong>Después (Estado final)</strong>' + (finalPhoto ? '<img src="' + finalPhoto.dataUrl + '" alt="Después" />' : '<p style="color:var(--ink-muted);font-size:12px;">Subí una foto final abajo</p>') + '</div>' +
        '</div>'
      : '';

    body.innerHTML =
      '<div class="card">' +
        '<div class="card-head"><h3 class="card-title">Inspección de salida y entrega del vehículo</h3>' + (ex.completed ? '<span class="status-badge" style="background:var(--green-soft);color:var(--green-dark);">Entrega registrada</span>' : '') + '</div>' +
        baHtml +
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label" for="ex-km">Kilometraje de salida</label><input id="ex-km" type="number" class="input mono" value="' + esc(ex.exitKm !== null && ex.exitKm !== undefined ? ex.exitKm : (exp.reception.km || '')) + '" /></div>' +
          '<div class="field"><label class="field-label" for="ex-photo">Subir fotografía final (Después)</label><input id="ex-photo" type="file" accept="image/*" capture="environment" class="input input-file" /></div>' +
        '</div>' +
        '<div class="checks-grid" style="margin-bottom:12px;">' +
          '<label class="check-card"><input type="checkbox" id="ex-chk-work"' + (ex.workConfirmed ? ' checked' : '') + ' /><span>Trabajos realizados verificados</span></label>' +
          '<label class="check-card"><input type="checkbox" id="ex-chk-acc"' + (ex.accessoriesConfirmed ? ' checked' : '') + ' /><span>Elementos y llaves entregados</span></label>' +
        '</div>' +
        '<div class="field"><label class="field-label" for="ex-notes">Observaciones de entrega</label><textarea id="ex-notes" class="textarea" placeholder="Conformidad final del cliente...">' + esc(ex.notes) + '</textarea></div>' +
        '<div class="form-grid-2">' +
          '<div class="field"><div class="field-label-row"><label class="field-label">Firma de entrega (Cliente)</label><button type="button" id="btn-ex-clr-c" class="btn-link-sm">Limpiar</button></div><div class="sig-wrap"><canvas id="ex-sig-client" class="sig-canvas"></canvas><span class="sig-hint">Firma al retirar</span></div></div>' +
          '<div class="field"><div class="field-label-row"><label class="field-label">Firma responsable</label><button type="button" id="btn-ex-clr-s" class="btn-link-sm">Limpiar</button></div><div class="sig-wrap"><canvas id="ex-sig-staff" class="sig-canvas"></canvas><span class="sig-hint">Firma del taller</span></div></div>' +
        '</div>' +
        '<div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-top:12px;">' +
          '<button type="button" id="btn-save-exit" class="btn btn-green btn-lg">Registrar entrega y generar PDF de salida ✓</button>' +
        '</div>' +
      '</div>';

    var sigC = ex.clientSignature || '';
    var sigS = ex.staffSignature || '';
    bindSignaturePad($('ex-sig-client'), sigC, function (u) { sigC = u; });
    bindSignaturePad($('ex-sig-staff'), sigS, function (u) { sigS = u; });
    $('btn-ex-clr-c').onclick = function () { sigC = ''; bindSignaturePad($('ex-sig-client'), '', function (u) { sigC = u; }); };
    $('btn-ex-clr-s').onclick = function () { sigS = ''; bindSignaturePad($('ex-sig-staff'), '', function (u) { sigS = u; }); };

    $('ex-photo').onchange = function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var typedKm = $('ex-km').value ? Number($('ex-km').value) : null;
      var typedNotes = $('ex-notes').value;
      var typedWork = !!$('ex-chk-work').checked;
      var typedAcc = !!$('ex-chk-acc').checked;
      readFileAsCompressedImage(file, 880, function (dUrl) {
        Store.updateExpediente(app.tenant.slug, exp.id, function (item) {
          item.exitInspection = Object.assign({}, item.exitInspection, {
            exitKm: typedKm,
            notes: typedNotes,
            workConfirmed: typedWork,
            accessoriesConfirmed: typedAcc,
            clientSignature: sigC,
            staffSignature: sigS,
          });
          item.photos.push({ id: Store.uid('ph'), category: 'final', dataUrl: dUrl, caption: 'Estado final a la entrega', capturedAt: new Date().toISOString(), damageId: '' });
          return item;
        }, app.session, 'Foto de estado final adjuntada');
        renderExpediente();
      });
    };

    $('btn-save-exit').onclick = function () {
      var updated = Store.updateExpediente(app.tenant.slug, exp.id, function (item) {
        item.exitInspection = {
          completed: true,
          exitKm: $('ex-km').value ? Number($('ex-km').value) : null,
          deliveredAt: new Date().toISOString(),
          notes: $('ex-notes').value.trim(),
          workConfirmed: !!$('ex-chk-work').checked,
          accessoriesConfirmed: !!$('ex-chk-acc').checked,
          clientSignature: sigC,
          staffSignature: sigS,
        };
        item.workOrder.status = 'Entregado';
        return item;
      }, app.session, 'Entrega final registrada y firmada');
      var fname = AF.exportPdf(updated, app.tenant, { docType: 'entrega' });
      showToast('Entrega registrada · PDF descargado: ' + fname);
      renderExpediente();
    };
  }

  function renderExpPdfsTab(body, exp) {
    var docBtns = [
      ['recepcion', '1. Acta de Recepción'],
      ['inspeccion', '2. Informe de Inspección'],
      ['presupuesto', '3. Presupuesto Formal'],
      ['orden', '4. Orden de Trabajo'],
      ['entrega', '5. Informe de Entrega'],
    ];

    var histHtml = !(exp.history && exp.history.length)
      ? '<p style="color:var(--ink-muted);font-size:13px;">Sin historial registrado.</p>'
      : exp.history.map(function (h) {
          return '<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:12.5px;"><strong>' + esc(h.action) + '</strong><div style="color:var(--ink-muted);font-size:11.5px;">' + esc(h.user) + ' (' + esc(h.role) + ') · ' + fmtDate(h.ts) + '</div></div>';
        }).join('');

    body.innerHTML =
      '<div class="dash-split">' +
        '<div class="card">' +
          '<h3 class="card-title" style="margin-bottom:6px;">Generar documentos PDF profesionales</h3>' +
          '<p style="margin:0 0 12px;font-size:12.5px;color:var(--ink-muted);">Cada plantilla incluye sus secciones óptimas; podés activar "Personalizar secciones" si querés agregar o quitar bloques.</p>' +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:14px;">' +
            docBtns.map(function (b) { return '<button type="button" class="btn btn-outline" data-gen-doc="' + b[0] + '">📄 ' + esc(b[1]) + '</button>'; }).join('') +
          '</div>' +
          '<details style="border-top:1px solid var(--border);padding-top:10px;">' +
            '<summary style="cursor:pointer;font-size:12.5px;font-weight:600;color:var(--ink-secondary);">Personalizar secciones del documento (opcional)</summary>' +
            '<label class="check-card" style="margin-top:8px;"><input type="checkbox" id="pdf-use-custom" /><span>Aplicar selección manual a la descarga</span></label>' +
            '<div class="checks-grid" style="margin-top:8px;">' +
              '<label class="check-card"><input type="checkbox" id="pdf-sec-diag" checked /><span>Diagrama 2D + Daños</span></label>' +
              '<label class="check-card"><input type="checkbox" id="pdf-sec-photos" checked /><span>Fotografías</span></label>' +
              '<label class="check-card"><input type="checkbox" id="pdf-sec-budget" checked /><span>Presupuesto</span></label>' +
              '<label class="check-card"><input type="checkbox" id="pdf-sec-wo" checked /><span>Orden y tareas</span></label>' +
              '<label class="check-card"><input type="checkbox" id="pdf-sec-sig" checked /><span>Firmas y conformidad</span></label>' +
            '</div>' +
          '</details>' +
        '</div>' +
        '<div class="card"><h3 class="card-title" style="margin-bottom:10px;">Auditoría de cambios</h3>' + histHtml + '</div>' +
      '</div>';

    body.querySelectorAll('[data-gen-doc]').forEach(function (btn) {
      btn.onclick = function () {
        var dt = btn.getAttribute('data-gen-doc');
        var opts = { docType: dt };
        if ($('pdf-use-custom') && $('pdf-use-custom').checked) {
          opts.sections = {
            diagram: $('pdf-sec-diag').checked,
            photos: $('pdf-sec-photos').checked,
            budget: $('pdf-sec-budget').checked,
            workOrder: $('pdf-sec-wo').checked,
            exitComparison: dt === 'entrega',
            signatures: $('pdf-sec-sig').checked,
          };
        }
        var f = AF.exportPdf(exp, app.tenant, opts);
        showToast('PDF generado: ' + f);
      };
    });
  }

  // =========================================================================
  // 4. VEHÍCULOS, INSPECCIONES, ÓRDENES, CLIENTES, INFORMES Y CONFIGURACIÓN
  // =========================================================================
  function getFilteredExpedientes() {
    var q = (app.search || '').toLowerCase().trim();
    return (app.data.expedientes || []).filter(function (e) {
      if (app.statusFilter !== 'Todos' && e.workOrder.status !== app.statusFilter) return false;
      if (!q) return true;
      return (
        (e.vehicle.plate || '').toLowerCase().indexOf(q) !== -1 ||
        (e.vehicle.brand || '').toLowerCase().indexOf(q) !== -1 ||
        (e.vehicle.model || '').toLowerCase().indexOf(q) !== -1 ||
        (e.clientSnapshot.name || '').toLowerCase().indexOf(q) !== -1 ||
        (e.clientSnapshot.phone || '').toLowerCase().indexOf(q) !== -1 ||
        (e.seqNumber || '').indexOf(q) !== -1
      );
    });
  }

  function renderVehiculos() {
    refreshState();
    var rows = getFilteredExpedientes();
    var pills = ['Todos'].concat(AF.WORK_ORDER_STATUSES.map(function (s) { return s.id; }));
    $('view-vehiculos').innerHTML =
      '<div class="page-head"><div><h1 class="page-title">Vehículos y expedientes</h1><p class="page-sub">Buscá por patente, cliente, teléfono o N° de ingreso</p></div><button type="button" id="btn-veh-new" class="btn btn-green">+ Nuevo vehículo</button></div>' +
      '<div class="card">' +
        '<div class="chips-row" style="margin:0 0 14px;">' +
          pills.map(function (p) { return '<button type="button" class="chip' + (app.statusFilter === p ? ' is-active' : '') + '" data-vf="' + esc(p) + '">' + esc(p) + '</button>'; }).join('') +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Exp.</th><th>Fecha</th><th>Patente</th><th>Vehículo</th><th>Cliente</th><th>Estado</th><th>Daños</th></tr></thead><tbody>' +
          (rows.length ? rows.map(function (e) {
            var stMeta = AF.getWorkOrderStatusMeta(e.workOrder.status);
            return '<tr class="clickable-row" data-open-exp="' + esc(e.id) + '"><td class="mono">#' + esc(e.seqNumber) + '</td><td>' + fmtDate(e.createdAt) + '</td><td><span class="plate-pill">' + esc(e.vehicle.plate || 'S/P') + '</span></td><td>' + esc(e.vehicle.brand + ' ' + e.vehicle.model) + '</td><td>' + esc(e.clientSnapshot.name) + '</td><td><span class="status-badge" style="color:' + stMeta.color + ';background:' + stMeta.bg + ';">' + esc(e.workOrder.status) + '</span></td><td class="mono">' + e.damages.length + '</td></tr>';
          }).join('') : '<tr><td colspan="7" style="text-align:center;color:var(--ink-muted);padding:24px;">Sin vehículos que coincidan con la búsqueda.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    $('btn-veh-new').onclick = function () { startNewWizard(false); };
    $('view-vehiculos').querySelectorAll('[data-vf]').forEach(function (b) {
      b.onclick = function () { app.statusFilter = b.getAttribute('data-vf'); renderVehiculos(); };
    });
    $('view-vehiculos').querySelectorAll('[data-open-exp]').forEach(function (tr) {
      tr.onclick = function () { openExpediente(tr.getAttribute('data-open-exp')); };
    });
  }

  function renderInspecciones() {
    refreshState();
    var exps = app.data.expedientes || [];
    $('view-inspecciones').innerHTML =
      '<div class="page-head"><div><h1 class="page-title">Inspecciones técnicas 2D</h1><p class="page-sub">Acceso directo a los diagramas de daños y fotografías</p></div></div>' +
      '<div class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Exp.</th><th>Vehículo</th><th>Patente</th><th>Daños</th><th>Gravedad máx.</th><th>Fotos</th><th></th></tr></thead><tbody>' +
      exps.map(function (e) {
        var maxSev = e.damages.some(function (d) { return d.severity === 'grave'; }) ? 'grave' : (e.damages.some(function (d) { return d.severity === 'moderado'; }) ? 'moderado' : (e.damages.length ? 'leve' : ''));
        var sevMeta = maxSev ? AF.getSeverityMeta(maxSev) : null;
        return '<tr><td class="mono">#' + esc(e.seqNumber) + '</td><td>' + esc(e.vehicle.brand + ' ' + e.vehicle.model) + '</td><td><span class="plate-pill">' + esc(e.vehicle.plate || 'S/P') + '</span></td><td class="mono">' + e.damages.length + '</td><td>' + (sevMeta ? '<span class="sev-badge" style="color:' + sevMeta.color + ';background:' + sevMeta.bg + ';">' + esc(sevMeta.label) + '</span>' : 'Sin marcas') + '</td><td class="mono">' + e.photos.length + '</td><td><button type="button" class="btn btn-outline btn-xs" data-open-insp="' + esc(e.id) + '">Abrir diagrama 2D</button></td></tr>';
      }).join('') +
      '</tbody></table></div></div>';

    $('view-inspecciones').querySelectorAll('[data-open-insp]').forEach(function (b) {
      b.onclick = function () { openExpediente(b.getAttribute('data-open-insp'), 'inspeccion'); };
    });
  }

  function renderOrdenes() {
    refreshState();
    var exps = app.data.expedientes || [];
    var cur = app.tenant.currency || 'ARS';
    $('view-ordenes').innerHTML =
      '<div class="page-head"><div><h1 class="page-title">Órdenes de trabajo</h1><p class="page-sub">Seguimiento por estado de reparación en el taller</p></div><div class="chips-row" style="margin:0;"><button type="button" class="chip' + (app.ordenesView === 'list' ? ' is-active' : '') + '" data-ov="list">Vista lista</button><button type="button" class="chip' + (app.ordenesView === 'board' ? ' is-active' : '') + '" data-ov="board">Por columnas</button></div></div>' +
      (app.ordenesView === 'board'
        ? '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px;">' +
            ['Recibido', 'Esperando aprobación', 'En reparación', 'Terminado'].map(function (colSt) {
              var items = exps.filter(function (e) { return e.workOrder.status === colSt; });
              return '<div class="card" style="padding:12px;"><strong style="font-size:13px;display:block;margin-bottom:10px;">' + esc(colSt) + ' (' + items.length + ')</strong>' +
                (items.length ? items.map(function (e) {
                  return '<div style="border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:8px;cursor:pointer;" data-open-ord="' + esc(e.id) + '"><span class="plate-pill">' + esc(e.vehicle.plate || 'S/P') + '</span><div style="font-weight:700;margin-top:6px;font-size:13px;">' + esc(e.vehicle.brand + ' ' + e.vehicle.model) + '</div><div style="font-size:12px;color:var(--ink-muted);">' + esc(e.clientSnapshot.name) + '</div></div>';
                }).join('') : '<span style="font-size:12px;color:var(--ink-muted);">Sin unidades</span>') + '</div>';
            }).join('') +
          '</div>'
        : '<div class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Orden</th><th>Vehículo</th><th>Cliente</th><th>Trabajo solicitado</th><th>Total</th><th>Estado</th></tr></thead><tbody>' +
            exps.map(function (e) {
              var stMeta = AF.getWorkOrderStatusMeta(e.workOrder.status);
              var tot = AF.calcBudgetTotals(e.budget).total;
              return '<tr class="clickable-row" data-open-ord="' + esc(e.id) + '"><td class="mono"><strong>' + esc(e.workOrder.orderNumber) + '</strong></td><td><span class="plate-pill">' + esc(e.vehicle.plate || 'S/P') + '</span> ' + esc(e.vehicle.brand + ' ' + e.vehicle.model) + '</td><td>' + esc(e.clientSnapshot.name) + '</td><td>' + esc(e.workOrder.requestedWork || '-') + '</td><td class="mono">' + (tot ? AF.formatMoney(tot, cur) : '-') + '</td><td><span class="status-badge" style="color:' + stMeta.color + ';background:' + stMeta.bg + ';">' + esc(e.workOrder.status) + '</span></td></tr>';
            }).join('') +
          '</tbody></table></div></div>');

    $('view-ordenes').querySelectorAll('[data-ov]').forEach(function (b) {
      b.onclick = function () { app.ordenesView = b.getAttribute('data-ov'); renderOrdenes(); };
    });
    $('view-ordenes').querySelectorAll('[data-open-ord]').forEach(function (el) {
      el.onclick = function () { openExpediente(el.getAttribute('data-open-ord'), 'orden'); };
    });
  }

  function renderClientes() {
    refreshState();
    var q = (app.search || '').toLowerCase().trim();
    var exps = app.data.expedientes || [];
    var clis = (app.data.clients || []).filter(function (c) {
      if (!q) return true;
      var matchesPlate = exps.some(function (e) { return e.clientId === c.id && (e.vehicle.plate || '').toLowerCase().indexOf(q) !== -1; });
      return matchesPlate || (c.name || '').toLowerCase().indexOf(q) !== -1 || (c.phone || '').toLowerCase().indexOf(q) !== -1;
    });

    $('view-clientes').innerHTML =
      '<div class="page-head"><div><h1 class="page-title">Directorio de clientes</h1><p class="page-sub">Historial de vehículos asociados, ingresos y contacto</p></div><button type="button" id="btn-cli-new" class="btn btn-green">+ Nuevo cliente</button></div>' +
      '<div class="card"><div class="table-wrap"><table class="data-table"><thead><tr><th>Cliente</th><th>Teléfono / WA</th><th>DNI / CUIT</th><th>Vehículos e ingresos</th><th></th></tr></thead><tbody>' +
      (clis.length ? clis.map(function (c) {
        var cExps = exps.filter(function (e) { return e.clientId === c.id; });
        var plates = cExps.map(function (e) { return '<span class="plate-pill" style="margin-right:4px;">' + esc(e.vehicle.plate || 'S/P') + '</span>'; }).join('');
        return '<tr><td><strong>' + esc(c.name) + '</strong><div style="font-size:12px;color:var(--ink-muted);">' + esc(c.email || c.address || '') + '</div></td><td class="mono">' + esc(c.phone || c.whatsapp || '-') + '</td><td class="mono">' + esc(c.dni || '-') + '</td><td>' + (plates || '<span style="color:var(--ink-muted);font-size:12px;">Sin ingresos aún</span>') + '</td><td><button type="button" class="btn btn-outline btn-xs" data-cli-hist="' + esc(c.id) + '">Ver ficha</button></td></tr>';
      }).join('') : '<tr><td colspan="5" style="text-align:center;color:var(--ink-muted);padding:24px;">No hay clientes registrados.</td></tr>') +
      '</tbody></table></div></div>';

    $('btn-cli-new').onclick = function () { openClientFormModal(null); };
    $('view-clientes').querySelectorAll('[data-cli-hist]').forEach(function (b) {
      b.onclick = function () { openClientDetailModal(b.getAttribute('data-cli-hist')); };
    });
  }

  function openClientFormModal(existing) {
    var c = existing || { name: '', dni: '', phone: '', whatsapp: '', email: '', address: '' };
    $('app-modal-content').innerHTML =
      '<h3 style="margin:0 0 12px;">' + (existing ? 'Editar cliente' : 'Registrar nuevo cliente') + '</h3>' +
      '<form id="form-cli-modal">' +
        '<div class="field"><label class="field-label">Nombre y apellido *</label><input id="cm-name" class="input" value="' + esc(c.name) + '" required /></div>' +
        '<div class="form-grid-2"><div class="field"><label class="field-label">Teléfono / WhatsApp</label><input id="cm-phone" class="input mono" value="' + esc(c.phone || c.whatsapp) + '" /></div><div class="field"><label class="field-label">DNI / CUIT</label><input id="cm-dni" class="input mono" value="' + esc(c.dni) + '" /></div></div>' +
        '<div class="form-grid-2"><div class="field"><label class="field-label">Correo</label><input id="cm-email" class="input" value="' + esc(c.email) + '" /></div><div class="field"><label class="field-label">Dirección</label><input id="cm-addr" class="input" value="' + esc(c.address) + '" /></div></div>' +
        '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;"><button type="button" id="cm-close" class="btn btn-outline">Cancelar</button><button type="submit" class="btn btn-green">Guardar cliente</button></div>' +
      '</form>';
    $('app-modal').classList.remove('is-hidden');
    $('cm-close').onclick = closeAppModal;
    $('form-cli-modal').onsubmit = function (e) {
      e.preventDefault();
      Store.saveClient(app.tenant.slug, {
        id: existing ? existing.id : '',
        name: $('cm-name').value.trim(),
        phone: $('cm-phone').value.trim(),
        whatsapp: $('cm-phone').value.trim(),
        dni: $('cm-dni').value.trim(),
        email: $('cm-email').value.trim(),
        address: $('cm-addr').value.trim(),
      }, app.session);
      closeAppModal();
      showToast('Cliente guardado correctamente.');
      renderClientes();
    };
  }

  function openClientDetailModal(clientId) {
    var cli = (app.data.clients || []).find(function (c) { return c.id === clientId; });
    if (!cli) return;
    var cExps = (app.data.expedientes || []).filter(function (e) { return e.clientId === cli.id; });
    $('app-modal-content').innerHTML =
      '<h3 style="margin:0 0 6px;">' + esc(cli.name) + '</h3>' +
      '<p style="margin:0 0 12px;font-size:13px;color:var(--ink-muted);">Tel: ' + esc(cli.phone || '-') + ' · DNI/CUIT: ' + esc(cli.dni || '-') + '</p>' +
      '<strong style="font-size:13px;display:block;margin-bottom:8px;">Historial de ingresos (' + cExps.length + ')</strong>' +
      (cExps.length ? cExps.map(function (e) {
        return '<div style="padding:8px;border:1px solid var(--border);border-radius:10px;margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;"><div><strong>#' + e.seqNumber + ' · ' + esc(e.vehicle.plate) + '</strong><div style="font-size:12px;color:var(--ink-muted);">' + esc(e.vehicle.brand + ' ' + e.vehicle.model) + ' · ' + esc(e.workOrder.status) + '</div></div><button type="button" class="btn btn-outline btn-xs" data-cli-open-exp="' + esc(e.id) + '">Abrir</button></div>';
      }).join('') : '<p style="font-size:13px;color:var(--ink-muted);">Sin ingresos asociados todavía.</p>') +
      '<div style="display:flex;justify-content:space-between;margin-top:14px;"><button type="button" id="cm-edit" class="btn btn-outline btn-sm">Editar datos</button><button type="button" id="cm-close" class="btn btn-green btn-sm">Cerrar</button></div>';
    $('app-modal').classList.remove('is-hidden');
    $('cm-close').onclick = closeAppModal;
    $('cm-edit').onclick = function () { openClientFormModal(cli); };
    $('app-modal-content').querySelectorAll('[data-cli-open-exp]').forEach(function (b) {
      b.onclick = function () { closeAppModal(); openExpediente(b.getAttribute('data-cli-open-exp')); };
    });
  }

  function renderInformes() {
    var exps = app.data.expedientes || [];
    var expOpts = exps.map(function (e) {
      return '<option value="' + esc(e.id) + '">#' + esc(e.seqNumber) + ' · ' + esc(e.vehicle.plate || 'S/P') + ' — ' + esc(e.vehicle.brand + ' ' + e.vehicle.model) + ' (' + esc(e.clientSnapshot.name) + ')</option>';
    }).join('');

    $('view-informes').innerHTML =
      '<div class="page-head"><div><h1 class="page-title">Informes y centro PDF</h1><p class="page-sub">Generá y descargá cualquiera de los 5 documentos editoriales de AutoFlow</p></div></div>' +
      '<div class="card">' +
        (!exps.length ? '<p style="color:var(--ink-muted);">Registrá un vehículo primero para generar informes en PDF.</p>' :
        '<div class="form-grid-2">' +
          '<div class="field"><label class="field-label">Seleccionar vehículo / expediente</label><select id="inf-exp-sel" class="select">' + expOpts + '</select></div>' +
          '<div class="field"><label class="field-label">Tipo de documento PDF</label><select id="inf-doc-sel" class="select"><option value="recepcion">1. Acta de Recepción y Estado</option><option value="inspeccion">2. Informe de Inspección y Daños</option><option value="presupuesto">3. Presupuesto de Reparación</option><option value="orden">4. Orden de Trabajo</option><option value="entrega">5. Informe Final y Entrega</option></select></div>' +
        '</div>' +
        '<div class="checks-grid" style="margin-bottom:14px;">' +
          '<label class="check-card"><input type="checkbox" id="inf-s-diag" checked /><span>Incluir diagrama 2D</span></label>' +
          '<label class="check-card"><input type="checkbox" id="inf-s-photos" checked /><span>Incluir fotografías</span></label>' +
          '<label class="check-card"><input type="checkbox" id="inf-s-bud" checked /><span>Incluir presupuesto</span></label>' +
          '<label class="check-card"><input type="checkbox" id="inf-s-sig" checked /><span>Incluir firmas</span></label>' +
        '</div>' +
        '<button type="button" id="btn-inf-download" class="btn btn-green btn-lg">Generar y descargar PDF ahora</button>') +
      '</div>';

    if ($('btn-inf-download')) {
      $('btn-inf-download').onclick = function () {
        var exp = exps.find(function (e) { return e.id === $('inf-exp-sel').value; });
        if (!exp) return;
        var f = AF.exportPdf(exp, app.tenant, {
          docType: $('inf-doc-sel').value,
          sections: {
            diagram: $('inf-s-diag').checked,
            photos: $('inf-s-photos').checked,
            budget: $('inf-s-bud').checked,
            workOrder: true,
            exitComparison: $('inf-doc-sel').value === 'entrega',
            signatures: $('inf-s-sig').checked,
          },
        });
        showToast('PDF generado: ' + f);
      };
    }
  }

  function renderConfig() {
    refreshState();
    var t = app.tenant;
    var users = app.data.users || [];
    var canSettings = hasPerm('manageSettings');

    $('view-config').innerHTML =
      '<div class="page-head"><div><h1 class="page-title">Configuración del taller</h1><p class="page-sub">Identidad visual, moneda, usuarios, roles y copias de seguridad</p></div></div>' +
      '<div class="dash-split">' +
        '<form id="form-cfg" class="card">' +
          '<h3 class="card-title" style="margin-bottom:12px;">Datos comerciales y PDF</h3>' +
          '<div class="form-grid-2"><div class="field"><label class="field-label">Nombre comercial</label><input id="cf-name" class="input" value="' + esc(t.businessName) + '"' + (canSettings ? '' : ' disabled') + ' /></div><div class="field"><label class="field-label">Razón social</label><input id="cf-legal" class="input" value="' + esc(t.legalName) + '"' + (canSettings ? '' : ' disabled') + ' /></div></div>' +
          '<div class="form-grid-2"><div class="field"><label class="field-label">CUIT / RUT</label><input id="cf-cuit" class="input mono" value="' + esc(t.cuit) + '" /></div><div class="field"><label class="field-label">Teléfono / WhatsApp</label><input id="cf-wa" class="input mono" value="' + esc(t.phone || t.whatsapp) + '" /></div></div>' +
          '<div class="form-grid-2"><div class="field"><label class="field-label">Dirección</label><input id="cf-addr" class="input" value="' + esc(t.address) + '" /></div><div class="field"><label class="field-label">Ciudad</label><input id="cf-city" class="input" value="' + esc(t.city) + '" /></div></div>' +
          '<div class="form-grid-3">' +
            '<div class="field"><label class="field-label">Tipo de taller</label><select id="cf-type" class="select">' + AF.WORKSHOP_TYPES.map(function (wt) { return '<option value="' + wt.id + '"' + (t.workshopType === wt.id ? ' selected' : '') + '>' + esc(wt.label) + '</option>'; }).join('') + '</select></div>' +
            '<div class="field"><label class="field-label">Moneda</label><select id="cf-cur" class="select"><option value="ARS"' + (t.currency === 'ARS' ? ' selected' : '') + '>ARS</option><option value="CLP"' + (t.currency === 'CLP' ? ' selected' : '') + '>CLP</option><option value="USD"' + (t.currency === 'USD' ? ' selected' : '') + '>USD</option></select></div>' +
            '<div class="field"><label class="field-label">Impuesto por defecto (%)</label><input id="cf-tax" type="number" class="input mono" value="' + esc(t.taxDefault) + '" /></div>' +
          '</div>' +
          '<div class="form-grid-2"><div class="field"><label class="field-label">Alias / CBU</label><input id="cf-alias" class="input mono" value="' + esc(t.alias) + '" /></div><div class="field"><label class="field-label">Clave de ingreso (PIN)</label><input id="cf-pin" class="input mono" value="' + esc(t.pin) + '" /></div></div>' +
          '<div class="field"><label class="field-label">Subir logo del taller</label><input id="cf-logo" type="file" accept="image/*" class="input input-file" /></div>' +
          '<div class="field"><label class="field-label">Encabezado extra de PDF</label><input id="cf-headnote" class="input" value="' + esc(t.pdfHeaderNote) + '" placeholder="Ej: Especialistas en Chapa, Pintura y Sacabollos" /></div>' +
          '<button type="submit" class="btn btn-green">Guardar configuración</button>' +
        '</form>' +

        '<div style="display:flex;flex-direction:column;gap:16px;">' +
          '<div class="card">' +
            '<h3 class="card-title" style="margin-bottom:10px;">Usuarios y roles</h3>' +
            users.map(function (u) {
              return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);font-size:13px;"><div><strong>' + esc(u.name) + '</strong><div style="font-size:11.5px;color:var(--ink-muted);">' + esc(u.role) + ' · Clave: ' + esc(u.pin) + '</div></div></div>';
            }).join('') +
            '<div style="display:grid;grid-template-columns:1fr 110px 80px auto;gap:6px;margin-top:10px;">' +
              '<input id="nu-name" class="input" placeholder="Nombre empleado" />' +
              '<select id="nu-role" class="select"><option value="Empleado">Empleado</option><option value="Encargado">Encargado</option><option value="Administrador">Admin</option></select>' +
              '<input id="nu-pin" class="input mono" value="1234" placeholder="PIN" />' +
              '<button type="button" id="btn-add-user" class="btn btn-outline">Sumar</button>' +
            '</div>' +
          '</div>' +

          '<div class="card">' +
            '<h3 class="card-title" style="margin-bottom:8px;">Copias de seguridad (Respaldo)</h3>' +
            '<p style="font-size:12.5px;color:var(--ink-muted);margin:0 0 12px;">Exportá todos los expedientes, clientes y fotos de tu taller en un archivo JSON o restauralo en cualquier equipo.</p>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
              '<button type="button" id="btn-export-json" class="btn btn-outline">Descargar respaldo (.json)</button>' +
              '<label class="btn btn-soft-green" style="cursor:pointer;">Restaurar respaldo<input id="inp-import-json" type="file" accept=".json,application/json" class="is-hidden" /></label>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    $('cf-logo').onchange = function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      readFileAsCompressedImage(file, 360, function (dUrl) {
        Store.updateTenant(app.tenant.slug, { logoDataUrl: dUrl });
        showToast('Logo del taller actualizado.');
        refreshState();
      });
    };
    $('form-cfg').onsubmit = function (e) {
      e.preventDefault();
      Store.updateTenant(app.tenant.slug, {
        businessName: $('cf-name').value.trim(),
        legalName: $('cf-legal').value.trim(),
        cuit: $('cf-cuit').value.trim(),
        phone: $('cf-wa').value.trim(),
        whatsapp: AF.normalizeWhatsApp($('cf-wa').value.trim(), $('cf-cur').value),
        address: $('cf-addr').value.trim(),
        city: $('cf-city').value.trim(),
        workshopType: $('cf-type').value,
        currency: $('cf-cur').value,
        taxDefault: Number($('cf-tax').value) || 0,
        alias: $('cf-alias').value.trim(),
        pin: $('cf-pin').value.trim() || '1234',
        pdfHeaderNote: $('cf-headnote').value.trim(),
      });
      showToast('Configuración guardada.');
      renderConfig();
      refreshState();
    };
    $('btn-add-user').onclick = function () {
      var nm = $('nu-name').value.trim();
      if (!nm) return;
      Store.saveUser(app.tenant.slug, { name: nm, role: $('nu-role').value, pin: $('nu-pin').value.trim() || '1234' });
      showToast('Usuario agregado.');
      renderConfig();
    };
    $('btn-export-json').onclick = function () {
      var txt = Store.exportWorkspaceJson(app.tenant.slug);
      var blob = new Blob([txt], { type: 'application/json' });
      var url = global.URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'AutoFlow_Backup_' + app.tenant.slug + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { document.body.removeChild(a); global.URL.revokeObjectURL(url); }, 1000);
      showToast('Respaldo JSON descargado.');
    };
    $('inp-import-json').onchange = function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var rd = new FileReader();
      rd.onload = function (ev) {
        try {
          Store.importWorkspaceJson(app.tenant.slug, ev.target.result);
          showToast('Respaldo restaurado correctamente.');
          refreshState();
          renderConfig();
        } catch (err) { showToast(err.message || 'Error al importar respaldo.'); }
      };
      rd.readAsText(file);
    };
  }

  // =========================================================================
  // AUTENTICACIÓN E INICIO
  // =========================================================================
  function enterWorkspace(res) {
    app.session = { slug: res.tenant.slug, userId: res.user.id, userName: res.user.name, role: res.user.role };
    $('view-auth').classList.add('is-hidden');
    $('app-shell').classList.remove('is-hidden');
    navigateTo('dashboard');
  }

  function initAuthAndBoot() {
    var urlTenant = Store.ensureUrlWorkspace(qParams);
    $('auth-workshop-preview').textContent = urlTenant.businessName + (urlTenant.city ? ' · ' + urlTenant.city : '');
    $('demo-target-name').textContent = urlTenant.businessName;
    $('login-workshop').value = urlTenant.businessName;

    document.querySelectorAll('[data-auth-tab]').forEach(function (tab) {
      tab.onclick = function () {
        var mode = tab.getAttribute('data-auth-tab');
        document.querySelectorAll('[data-auth-tab]').forEach(function (t) { t.classList.toggle('is-active', t === tab); });
        $('form-login').classList.toggle('is-hidden', mode !== 'login');
        $('form-register').classList.toggle('is-hidden', mode !== 'register');
      };
    });

    $('btn-forgot-pin').onclick = function () { $('recovery-panel').classList.toggle('is-hidden'); };
    $('btn-do-recover').onclick = function () {
      var target = Store.listWorkspaces().find(function (w) { return w.businessName.toLowerCase() === $('login-workshop').value.trim().toLowerCase(); }) || urlTenant;
      var np = $('rec-new-pin').value.trim() || '1234';
      Store.resetPasswordLocal(target.slug, np);
      $('recovery-panel').classList.add('is-hidden');
      $('login-pin').value = np;
      showToast('Clave restablecida a "' + np + '" para ' + target.businessName);
    };

    $('form-login').onsubmit = function (e) {
      e.preventDefault();
      var res = Store.authenticate($('login-workshop').value, $('login-pin').value);
      if (!res) {
        $('login-error').classList.remove('is-hidden');
        return;
      }
      $('login-error').classList.add('is-hidden');
      enterWorkspace(res);
    };

    $('btn-demo-login').onclick = function () {
      var res = Store.quickDemoLogin(urlTenant.slug);
      enterWorkspace(res);
    };

    var regLogoDataUrl = '';
    $('reg-logo').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) readFileAsCompressedImage(f, 360, function (u) { regLogoDataUrl = u; });
    };

    $('form-register').onsubmit = function (e) {
      e.preventDefault();
      try {
        var res = Store.registerWorkspace({
          businessName: $('reg-biz-name').value,
          legalName: $('reg-legal-name').value,
          cuit: $('reg-cuit').value,
          phone: $('reg-phone').value,
          address: $('reg-address').value,
          city: $('reg-city').value,
          email: $('reg-email').value,
          workshopType: $('reg-type').value,
          currency: $('reg-currency').value,
          password: $('reg-pass').value,
          logoDataUrl: regLogoDataUrl,
        });
        showToast('Taller registrado en AutoFlow.');
        enterWorkspace(res);
      } catch (err) { showToast(err.message); }
    };

    // Eventos globales del Shell
    document.querySelectorAll('[data-nav]').forEach(function (el) {
      el.onclick = function () { navigateTo(el.getAttribute('data-nav')); };
    });
    $('mob-btn-new').onclick = function () { startNewWizard(false); };
    $('btn-open-sidebar').onclick = function () {
      $('app-sidebar').classList.add('is-open');
      $('sidebar-backdrop').classList.remove('is-hidden');
    };
    $('btn-close-sidebar').onclick = closeMobileSidebar;
    $('sidebar-backdrop').onclick = closeMobileSidebar;
    $('btn-logout').onclick = function () {
      Store.setSession(null);
      app.session = null;
      $('app-shell').classList.add('is-hidden');
      $('view-auth').classList.remove('is-hidden');
    };
    $('btn-clear-demo').onclick = function () {
      openConfirmModal('Vaciar muestra', '¿Querés borrar los 3 vehículos de ejemplo para empezar con tus propios ingresos?', 'Sí, vaciar muestra', function () {
        Store.clearDemoData(app.tenant.slug);
        showToast('Datos demo eliminados.');
        navigateTo('dashboard');
      });
    };
    $('global-search-input').oninput = function (e) {
      app.search = e.target.value;
      if (app.view === 'vehiculos') renderVehiculos();
      else if (app.view === 'clientes') renderClientes();
      else if (app.search.trim().length >= 2) navigateTo('vehiculos');
    };
    $('btn-notifs').onclick = function () {
      var pop = $('notif-popover');
      pop.classList.toggle('is-hidden');
      if (!pop.classList.contains('is-hidden') && app.data) {
        var pend = (app.data.expedientes || []).filter(function (e) {
          return e.workOrder.status === 'Esperando aprobación' || e.workOrder.status === 'Terminado';
        });
        pop.innerHTML = '<strong style="font-size:13px;display:block;margin-bottom:8px;">Avisos del taller (' + pend.length + ')</strong>' +
          (pend.length ? pend.map(function (e) {
            return '<div class="notif-item" data-nf-exp="' + esc(e.id) + '"><strong>' + esc(e.vehicle.plate) + '</strong> · ' + esc(e.workOrder.status) + '</div>';
          }).join('') : '<p style="font-size:12px;color:var(--ink-muted);margin:0;">Todo al día sin pendientes urgentes.</p>');
        pop.querySelectorAll('[data-nf-exp]').forEach(function (it) {
          it.onclick = function () { pop.classList.add('is-hidden'); openExpediente(it.getAttribute('data-nf-exp')); };
        });
      }
    };

    bindDamageModalEvents();

    // Restaurar sesión si no vino otra URL de taller distinta
    var existingSess = Store.getSession();
    if (existingSess && (!qParams.n || existingSess.slug === urlTenant.slug)) {
      var t = Store.getTenant(existingSess.slug);
      if (t) {
        enterWorkspace({ tenant: t, user: { id: existingSess.userId, name: existingSess.userName, role: existingSess.role } });
      }
    }
  }

  document.addEventListener('DOMContentLoaded', initAuthAndBoot);
})(window);
