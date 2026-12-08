/* ==========================================================================
   AutoFlow — Persistencia Multi-Taller (Multi-Tenancy), Roles, Clientes,
   Expedientes Digitales, Borradores y Copias de Seguridad JSON
   ========================================================================== */
(function (global) {
  'use strict';

  var AF = (global.AF = global.AF || {});
  var INDEX_KEY = 'af_workspaces_v1';
  var SESSION_KEY = 'af_session_v1';

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function fmtDateShort(iso) {
    try {
      return new Date(iso || Date.now()).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch (e) {
      return 'Hoy';
    }
  }

  function safeJsonParse(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function readLS(key, fallback) {
    try {
      return safeJsonParse(global.localStorage.getItem(key), fallback);
    } catch (e) {
      return fallback;
    }
  }

  function writeLS(key, val) {
    try {
      global.localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      return false;
    }
  }

  function getWorkspaces() {
    var list = readLS(INDEX_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  function saveWorkspaces(list) {
    return writeLS(INDEX_KEY, list || []);
  }

  function makeDefaultTenant(overrides) {
    var o = overrides || {};
    var cur = AF.CURRENCY_CFG[o.currency] ? o.currency : 'ARS';
    var name = (o.businessName || 'Taller San Martín').trim();
    var slug = AF.slugify(o.slug || name);
    return {
      slug: slug,
      businessName: name,
      legalName: (o.legalName || '').trim(),
      cuit: (o.cuit || '').trim(),
      address: (o.address || '').trim(),
      city: (o.city || 'Rosario').trim(),
      phone: (o.phone || o.whatsapp || '').trim(),
      whatsapp: AF.normalizeWhatsApp(o.whatsapp || o.phone || '', cur),
      email: (o.email || '').trim().toLowerCase(),
      workshopType: o.workshopType || 'ambos',
      modules: Object.assign({}, AF.DEFAULT_MODULES, o.modules || {}),
      customServices: Array.isArray(o.customServices) ? o.customServices : [],
      depositLabel: (o.depositLabel || 'Seña').trim(),
      currency: cur,
      taxDefault: o.taxDefault !== undefined ? Number(o.taxDefault) : (AF.CURRENCY_CFG[cur].taxDefault || 0),
      alias: (o.alias || '').trim(),
      pin: String(o.pin || o.password || '1234').trim(),
      recoveryHint: (o.recoveryHint || 'Clave de muestra inicial: 1234').trim(),
      logoDataUrl: o.logoDataUrl || '',
      pdfHeaderNote: (o.pdfHeaderNote || '').trim(),
      pdfLegalClause: (o.pdfLegalClause || 'El presente documento deja constancia del estado observado y los trabajos declarados al momento de la revisión.').trim(),
      permissions: JSON.parse(JSON.stringify(AF.DEFAULT_PERMISSIONS)),
      createdAt: o.createdAt || nowIso(),
    };
  }

  function buildDemoData(tenant) {
    var cur = tenant.currency || 'ARS';
    var basePrice = cur === 'CLP' ? 290000 : (cur === 'USD' ? 380 : 425000);
    var c1 = {
      id: 'cli_demo_1',
      name: 'Juan Pérez',
      dni: '33.482.190',
      phone: cur === 'CLP' ? '9 8765 4321' : '11 9876-5432',
      whatsapp: cur === 'CLP' ? '56987654321' : '5491198765432',
      email: 'juan.perez@ejemplo.local',
      address: 'Av. Pellegrini 1420',
      createdAt: nowIso(),
      isDemo: true,
    };
    var c2 = {
      id: 'cli_demo_2',
      name: 'María González',
      dni: '36.120.442',
      phone: cur === 'CLP' ? '9 6543 2109' : '341 612-3456',
      whatsapp: cur === 'CLP' ? '56965432109' : '5493416123456',
      email: 'maria.g@ejemplo.local',
      address: 'Bv. Oroño 890',
      createdAt: nowIso(),
      isDemo: true,
    };
    var c3 = {
      id: 'cli_demo_3',
      name: 'Carlos López',
      dni: '29.884.115',
      phone: cur === 'CLP' ? '9 5511 2233' : '341 555-8821',
      whatsapp: cur === 'CLP' ? '56955112233' : '5493415558821',
      email: '',
      address: '',
      createdAt: nowIso(),
      isDemo: true,
    };

    var dNow = nowIso();
    var exp1 = {
      id: 'exp_demo_45',
      seqNumber: '000045',
      isDemo: true,
      createdAt: dNow,
      updatedAt: dNow,
      vehicle: {
        type: 'auto',
        brand: 'Volkswagen',
        model: 'Golf',
        version: 'Highline 1.4',
        year: '2020',
        plate: 'AE 123 BC',
        color: 'Gris Plata',
        vin: '',
      },
      clientId: c1.id,
      clientSnapshot: { name: c1.name, phone: c1.phone, whatsapp: c1.whatsapp, dni: c1.dni, email: c1.email, address: c1.address },
      reception: {
        km: 85400,
        fuel: 50,
        generalCondition: 'Bueno',
        keysCount: 1,
        docs: ['Cédula verde / azul', 'Póliza de seguro'],
        accessories: ['Rueda de auxilio', 'Crique y llave cruz', 'Matafuego'],
        notes: 'Ingresa limpio para chapa y pintura en lateral izquierdo y paragolpes.',
        receivedAt: dNow,
      },
      damages: [
        {
          id: 'dmg_d1',
          view: 'left',
          xPct: 48,
          yPct: 58,
          zone: 'Puerta delantera izquierda',
          type: 'abolladura',
          severity: 'leve',
          description: 'Abolladura leve en panel inferior sin quiebre de chapa.',
          suggestedRepair: 'Desabollado y pintura de paño',
          observations: 'Cliente solicita conservar moldura original.',
          status: 'En reparación',
          photoIds: [],
        },
        {
          id: 'dmg_d2',
          view: 'rear',
          xPct: 52,
          yPct: 74,
          zone: 'Paragolpes trasero',
          type: 'rayon',
          severity: 'moderado',
          description: 'Rayón profundo de estacionamiento en esquina central.',
          suggestedRepair: 'Lijado, masilla plástica y repintado parcial',
          observations: '',
          status: 'Registrado',
          photoIds: [],
        },
        {
          id: 'dmg_d3',
          view: 'top',
          xPct: 30,
          yPct: 20,
          zone: 'Guardabarros del. izq.',
          type: 'pintura',
          severity: 'grave',
          description: 'Pintura saltada con marca en borde de guardabarros.',
          suggestedRepair: 'Preparación anticorrosiva + pintura bicapa',
          observations: '',
          status: 'En reparación',
          photoIds: [],
        },
      ],
      photos: [],
      budget: {
        status: 'Aprobado',
        approvedAt: dNow,
        discountPct: 0,
        taxPct: 0,
        deposit: Math.round(basePrice * 0.35),
        notes: 'Plazo estimado sujeto a secado en cabina.',
        version: 1,
        items: [
          { id: 'bi_1', category: 'Reparación de piezas', desc: 'Desabollado puerta delantera izquierda', qty: 1, unitPrice: Math.round(basePrice * 0.32) },
          { id: 'bi_2', category: 'Pintura', desc: 'Pintura bicapa puerta, guardabarros y paragolpes tras.', qty: 1, unitPrice: Math.round(basePrice * 0.50) },
          { id: 'bi_3', category: 'Materiales', desc: 'Lacas, primer e insumos de preparación', qty: 1, unitPrice: Math.round(basePrice * 0.18) },
        ],
      },
      workOrder: {
        orderNumber: 'OT-000045',
        status: 'En reparación',
        assignee: 'Taller Principal',
        workshopArea: 'Chapa y pintura',
        requestedWork: 'Reparación de puerta delantera izquierda, guardabarros y paragolpes trasero.',
        tasks: [
          { id: 't1', label: 'Desarmado de molduras y faro trasero', done: true },
          { id: 't2', label: 'Desabollado y preparación de paños', done: true },
          { id: 't3', label: 'Pintura en cabina y lustrado final', done: false },
        ],
        systemsChecked: [],
        startDate: dNow.slice(0, 10),
        etaDate: 'Viernes 18:00 hs',
        notes: 'Ejemplo de demostración precargado.',
      },
      intakeSignature: { clientSignature: '', staffSignature: '', signedAt: dNow, signerName: tenant.businessName },
      exitInspection: { completed: false, exitKm: null, deliveredAt: '', notes: '', workConfirmed: false, accessoriesConfirmed: false, clientSignature: '', staffSignature: '' },
      history: [{ ts: dNow, user: 'Sistema Demo', role: 'Administrador', action: 'Expediente demo creado al iniciar AutoFlow' }],
    };

    var exp2 = {
      id: 'exp_demo_44',
      seqNumber: '000044',
      isDemo: true,
      createdAt: dNow,
      updatedAt: dNow,
      vehicle: { type: 'auto', brand: 'Toyota', model: 'Corolla', version: '2.0 XEI', year: '2019', plate: 'AD 742 MP', color: 'Blanco Perlado', vin: '' },
      clientId: c2.id,
      clientSnapshot: { name: c2.name, phone: c2.phone, whatsapp: c2.whatsapp, dni: c2.dni, email: c2.email, address: c2.address },
      reception: { km: 64200, fuel: 75, generalCondition: 'Bueno', keysCount: 1, docs: ['Cédula verde / azul'], accessories: ['Rueda de auxilio', 'Matafuego'], notes: 'Consulta por ruido en tren delantero y service 60.000 km.', receivedAt: dNow },
      damages: [{ id: 'dmg_d4', view: 'front', xPct: 50, yPct: 76, zone: 'Paragolpes delantero / Parrilla', type: 'desgaste', severity: 'leve', description: 'Marcas leves de ruta en paragolpes delantero.', suggestedRepair: 'Pulido local', observations: '', status: 'Registrado', photoIds: [] }],
      photos: [],
      budget: {
        status: 'Pendiente de aprobación',
        approvedAt: '',
        discountPct: 0,
        taxPct: 0,
        deposit: 0,
        notes: 'Presupuesto enviado por WhatsApp al titular.',
        version: 1,
        items: [
          { id: 'bi_4', category: 'Repuestos', desc: 'Kit aceite sintético + filtros (aire, aceite, habitáculo)', qty: 1, unitPrice: Math.round(basePrice * 0.28) },
          { id: 'bi_5', category: 'Mano de obra', desc: 'Revisión tren delantero, bujes y alineación', qty: 1, unitPrice: Math.round(basePrice * 0.16) },
        ],
      },
      workOrder: {
        orderNumber: 'OT-000044',
        status: 'Esperando aprobación',
        assignee: 'Taller Principal',
        workshopArea: 'Mecánica',
        requestedWork: 'Service completo y revisión de tren delantero.',
        tasks: [{ id: 't4', label: 'Diagnóstico de suspensión y fluidos', done: true }],
        systemsChecked: ['Aceite, filtros y fluidos', 'Suspensión y tren delantero'],
        startDate: dNow.slice(0, 10),
        etaDate: 'A confirmar tras aprobación',
        notes: '',
      },
      intakeSignature: { clientSignature: '', staffSignature: '', signedAt: dNow, signerName: tenant.businessName },
      exitInspection: { completed: false, exitKm: null, deliveredAt: '', notes: '', workConfirmed: false, accessoriesConfirmed: false, clientSignature: '', staffSignature: '' },
      history: [{ ts: dNow, user: 'Sistema Demo', role: 'Administrador', action: 'Presupuesto emitido pendiente de aprobación' }],
    };

    var exp3 = {
      id: 'exp_demo_43',
      seqNumber: '000043',
      isDemo: true,
      createdAt: dNow,
      updatedAt: dNow,
      vehicle: { type: 'auto', brand: 'Ford', model: 'Focus', version: 'SE Plus', year: '2018', plate: 'AC 390 KT', color: 'Azul', vin: '' },
      clientId: c3.id,
      clientSnapshot: { name: c3.name, phone: c3.phone, whatsapp: c3.whatsapp, dni: c3.dni, email: '', address: '' },
      reception: { km: 92100, fuel: 25, generalCondition: 'Bueno', keysCount: 2, docs: ['Cédula verde / azul'], accessories: ['Rueda de auxilio', 'Crique y llave cruz'], notes: 'Listo para entregar al propietario.', receivedAt: dNow },
      damages: [],
      photos: [],
      budget: {
        status: 'Aprobado',
        approvedAt: dNow,
        discountPct: 0,
        taxPct: 0,
        deposit: Math.round(basePrice * 0.30),
        notes: '',
        version: 1,
        items: [{ id: 'bi_6', category: 'Repuestos', desc: 'Pastillas delanteras + cambio líquido frenos', qty: 1, unitPrice: Math.round(basePrice * 0.34) }],
      },
      workOrder: {
        orderNumber: 'OT-000043',
        status: 'Terminado',
        assignee: 'Taller Principal',
        workshopArea: 'Mecánica',
        requestedWork: 'Cambio de pastillas y control de frenos.',
        tasks: [{ id: 't5', label: 'Cambio de pastillas y purga', done: true }, { id: 't6', label: 'Prueba en ruta OK', done: true }],
        systemsChecked: ['Sistema de frenos'],
        startDate: dNow.slice(0, 10),
        etaDate: 'Hoy',
        notes: '',
      },
      intakeSignature: { clientSignature: '', staffSignature: '', signedAt: dNow, signerName: tenant.businessName },
      exitInspection: { completed: false, exitKm: null, deliveredAt: '', notes: '', workConfirmed: false, accessoriesConfirmed: false, clientSignature: '', staffSignature: '' },
      history: [{ ts: dNow, user: 'Sistema Demo', role: 'Administrador', action: 'Control de calidad aprobado · Listo para retirar' }],
    };

    return {
      users: [
        { id: 'usr_admin', name: tenant.businessName + ' (Admin)', email: tenant.email || 'admin@taller.local', role: 'Administrador', pin: tenant.pin || '1234', active: true },
        { id: 'usr_enc', name: 'Encargado de Patio', email: 'encargado@taller.local', role: 'Encargado', pin: '2345', active: true },
      ],
      clients: [c1, c2, c3],
      expedientes: [exp1, exp2, exp3],
      activity: [
        { id: uid('act'), ts: dNow, user: 'Sistema Demo', text: 'Se cargaron 3 expedientes de muestra para recorrer AutoFlow.' },
      ],
      draft: null,
      nextSeq: 46,
    };
  }

  function dataKey(slug) {
    return 'af_data_' + slug;
  }

  function ensureWorkspaceData(tenant) {
    var d = readLS(dataKey(tenant.slug), null);
    if (!d || !Array.isArray(d.expedientes)) {
      d = buildDemoData(tenant);
      writeLS(dataKey(tenant.slug), d);
    }
    return d;
  }

  // =========================================================================
  // API PÚBLICA AF.Store
  // =========================================================================
  var Store = {
    getSession: function () {
      return readLS(SESSION_KEY, null);
    },

    setSession: function (sess) {
      if (!sess) {
        try { global.localStorage.removeItem(SESSION_KEY); } catch (e) {}
        return;
      }
      writeLS(SESSION_KEY, sess);
    },

    listWorkspaces: function () {
      return getWorkspaces();
    },

    ensureUrlWorkspace: function (q) {
      var list = getWorkspaces();
      var cfg = (q && q.cfg) || {};
      var hasExplicitQuery = !!(q && (q.n || q.cfg));
      var slug = hasExplicitQuery ? AF.slugify((q && q.n) || 'autoflow-custom') : (list[0] ? list[0].slug : 'autoflow-demo');
      var idx = list.findIndex(function (w) { return w.slug === slug; });
      if (idx === -1) {
        var t = makeDefaultTenant({
          slug: slug,
          businessName: (q && q.n) || 'Taller San Martín',
          city: (q && q.ciudad) || 'Rosario',
          whatsapp: (q && q.wa) || '',
          currency: (q && q.cur) || 'ARS',
          alias: (q && q.alias) || '',
          workshopType: cfg.workshopType || 'ambos',
          modules: cfg.modules || null,
          customServices: Array.isArray(cfg.customServices) ? cfg.customServices : [],
          depositLabel: cfg.depositLabel || 'Seña',
          legalName: cfg.legalName || '',
          pdfLegalClause: cfg.legalClause || '',
          pin: cfg.pin || '1234',
        });
        list.unshift(t);
        saveWorkspaces(list);
        ensureWorkspaceData(t);
        return t;
      }
      var existing = list[idx];
      if (hasExplicitQuery) {
        if (q.n) existing.businessName = q.n;
        if (q.ciudad) existing.city = q.ciudad;
        if (q.wa) existing.whatsapp = AF.normalizeWhatsApp(q.wa, q.cur || existing.currency);
        if (q.cur) existing.currency = q.cur;
        if (q.alias) existing.alias = q.alias;
        if (cfg.workshopType) existing.workshopType = cfg.workshopType;
        if (cfg.modules && typeof cfg.modules === 'object') {
          existing.modules = Object.assign({}, AF.DEFAULT_MODULES, cfg.modules);
        }
        if (Array.isArray(cfg.customServices)) existing.customServices = cfg.customServices;
        if (cfg.legalClause) existing.pdfLegalClause = cfg.legalClause;
        if (cfg.depositLabel) existing.depositLabel = cfg.depositLabel;
        if (cfg.pin) existing.pin = String(cfg.pin);
        list[idx] = existing;
        saveWorkspaces(list);
      }
      ensureWorkspaceData(existing);
      return existing;
    },

    registerWorkspace: function (payload) {
      var list = getWorkspaces();
      var baseName = (payload.businessName || '').trim();
      if (!baseName) throw new Error('Ingresá el nombre comercial del taller.');
      var slug = AF.slugify(baseName);
      if (list.some(function (w) { return w.slug === slug; })) {
        slug = slug + '-' + Math.random().toString(36).slice(2, 5);
      }
      var t = makeDefaultTenant({
        slug: slug,
        businessName: baseName,
        legalName: payload.legalName,
        cuit: payload.cuit,
        address: payload.address,
        city: payload.city,
        phone: payload.phone,
        whatsapp: payload.phone,
        email: payload.email,
        workshopType: payload.workshopType || 'ambos',
        currency: payload.currency || 'ARS',
        pin: payload.password || payload.pin || '1234',
        logoDataUrl: payload.logoDataUrl || '',
      });
      list.unshift(t);
      saveWorkspaces(list);

      // Taller recién registrado empieza limpio (sin datos demo obligatorios)
      var emptyData = {
        users: [{ id: 'usr_admin', name: (payload.ownerName || t.businessName), email: t.email || 'admin@taller.local', role: 'Administrador', pin: t.pin, active: true }],
        clients: [],
        expedientes: [],
        activity: [{ id: uid('act'), ts: nowIso(), user: payload.ownerName || t.businessName, text: 'Taller registrado en AutoFlow.' }],
        draft: null,
        nextSeq: 1,
      };
      writeLS(dataKey(t.slug), emptyData);
      var user = emptyData.users[0];
      Store.setSession({ slug: t.slug, userId: user.id, userName: user.name, role: user.role, loggedAt: nowIso() });
      return { tenant: t, user: user };
    },

    authenticate: function (slugOrEmail, secret) {
      var list = getWorkspaces();
      var qStr = String(slugOrEmail || '').trim().toLowerCase();
      var pass = String(secret || '').trim();
      for (var i = 0; i < list.length; i++) {
        var w = list[i];
        var d = ensureWorkspaceData(w);
        var matchWorkspace = !qStr || w.slug === qStr || w.businessName.toLowerCase() === qStr || (w.email && w.email.toLowerCase() === qStr);
        var matchedUser = (d.users || []).find(function (u) {
          if (!u.active) return false;
          var uMatch = matchWorkspace || (u.email && u.email.toLowerCase() === qStr);
          return uMatch && String(u.pin) === pass;
        });
        if (matchedUser) {
          Store.setSession({ slug: w.slug, userId: matchedUser.id, userName: matchedUser.name, role: matchedUser.role, loggedAt: nowIso() });
          return { tenant: w, user: matchedUser };
        }
        if (matchWorkspace && String(w.pin) === pass) {
          var fallbackUser = (d.users && d.users[0]) || { id: 'usr_admin', name: w.businessName, role: 'Administrador' };
          Store.setSession({ slug: w.slug, userId: fallbackUser.id, userName: fallbackUser.name, role: fallbackUser.role, loggedAt: nowIso() });
          return { tenant: w, user: fallbackUser };
        }
      }
      return null;
    },

    quickDemoLogin: function (preferredSlug) {
      var list = getWorkspaces();
      var w = list.find(function (x) { return x.slug === preferredSlug; }) || list[0];
      if (!w) {
        w = Store.ensureUrlWorkspace({});
      }
      var d = ensureWorkspaceData(w);
      var user = (d.users && d.users[0]) || { id: 'usr_admin', name: w.businessName, role: 'Administrador' };
      Store.setSession({ slug: w.slug, userId: user.id, userName: user.name, role: user.role, loggedAt: nowIso() });
      return { tenant: w, user: user };
    },

    resetPasswordLocal: function (slug, newPin) {
      var list = getWorkspaces();
      var idx = list.findIndex(function (w) { return w.slug === slug; });
      if (idx === -1) return false;
      var pinStr = String(newPin || '1234').trim() || '1234';
      list[idx].pin = pinStr;
      saveWorkspaces(list);
      var d = ensureWorkspaceData(list[idx]);
      if (d.users && d.users[0]) d.users[0].pin = pinStr;
      writeLS(dataKey(slug), d);
      return true;
    },

    getTenant: function (slug) {
      var list = getWorkspaces();
      return list.find(function (w) { return w.slug === slug; }) || null;
    },

    updateTenant: function (slug, patch) {
      var list = getWorkspaces();
      var idx = list.findIndex(function (w) { return w.slug === slug; });
      if (idx === -1) return null;
      var updated = Object.assign({}, list[idx], patch || {});
      list[idx] = updated;
      saveWorkspaces(list);
      return updated;
    },

    getData: function (slug) {
      var t = Store.getTenant(slug) || makeDefaultTenant({ slug: slug });
      return ensureWorkspaceData(t);
    },

    saveData: function (slug, data) {
      var ok = writeLS(dataKey(slug), data);
      if (!ok) {
        throw new Error('Almacenamiento lleno: eliminá fotos antiguas o exportá un respaldo JSON.');
      }
      return data;
    },

    logActivity: function (slug, actor, text) {
      var d = Store.getData(slug);
      d.activity = d.activity || [];
      d.activity.unshift({ id: uid('act'), ts: nowIso(), user: (actor && actor.userName) || 'Taller', text: text });
      if (d.activity.length > 60) d.activity = d.activity.slice(0, 60);
      Store.saveData(slug, d);
    },

    clearDemoData: function (slug) {
      var d = Store.getData(slug);
      d.expedientes = (d.expedientes || []).filter(function (e) { return !e.isDemo; });
      d.clients = (d.clients || []).filter(function (c) { return !c.isDemo; });
      d.activity.unshift({ id: uid('act'), ts: nowIso(), user: 'Sistema', text: 'Se vaciaron los datos de demostración.' });
      Store.saveData(slug, d);
      return d;
    },

    loadDemoData: function (slug) {
      var t = Store.getTenant(slug) || makeDefaultTenant({ slug: slug });
      var demo = buildDemoData(t);
      var d = Store.getData(slug);
      demo.clients.forEach(function (dc) {
        if (!d.clients.some(function (c) { return c.id === dc.id; })) d.clients.push(dc);
      });
      demo.expedientes.forEach(function (de) {
        if (!d.expedientes.some(function (e) { return e.id === de.id; })) d.expedientes.push(de);
      });
      if ((d.nextSeq || 1) < 46) d.nextSeq = 46;
      Store.saveData(slug, d);
      return d;
    },

    // --- USUARIOS / ROLES ---
    saveUser: function (slug, userPayload) {
      var d = Store.getData(slug);
      d.users = d.users || [];
      if (userPayload.id) {
        var idx = d.users.findIndex(function (u) { return u.id === userPayload.id; });
        if (idx !== -1) d.users[idx] = Object.assign({}, d.users[idx], userPayload);
      } else {
        d.users.push({
          id: uid('usr'),
          name: (userPayload.name || '').trim(),
          email: (userPayload.email || '').trim().toLowerCase(),
          role: userPayload.role || 'Empleado',
          pin: String(userPayload.pin || '1234').trim(),
          active: true,
        });
      }
      Store.saveData(slug, d);
      return d.users;
    },

    // --- CLIENTES ---
    saveClient: function (slug, clientPayload, actor) {
      var d = Store.getData(slug);
      var t = Store.getTenant(slug) || {};
      var cur = t.currency || 'ARS';
      var name = String(clientPayload.name || '').trim();
      if (!name) throw new Error('Ingresá el nombre del cliente.');

      var wa = AF.normalizeWhatsApp(clientPayload.whatsapp || clientPayload.phone || '', cur);
      if (clientPayload.id) {
        var idx = d.clients.findIndex(function (c) { return c.id === clientPayload.id; });
        if (idx !== -1) {
          d.clients[idx] = Object.assign({}, d.clients[idx], clientPayload, { name: name, whatsapp: wa, isDemo: false });
          Store.saveData(slug, d);
          return d.clients[idx];
        }
      }
      var created = {
        id: uid('cli'),
        name: name,
        dni: String(clientPayload.dni || '').trim(),
        phone: String(clientPayload.phone || '').trim(),
        whatsapp: wa,
        email: String(clientPayload.email || '').trim(),
        address: String(clientPayload.address || '').trim(),
        createdAt: nowIso(),
        isDemo: false,
      };
      d.clients.unshift(created);
      d.activity.unshift({ id: uid('act'), ts: nowIso(), user: (actor && actor.userName) || 'Taller', text: 'Cliente registrado: ' + created.name });
      Store.saveData(slug, d);
      return created;
    },

    deleteClient: function (slug, clientId) {
      var d = Store.getData(slug);
      d.clients = (d.clients || []).filter(function (c) { return c.id !== clientId; });
      Store.saveData(slug, d);
    },

    // --- EXPEDIENTES ---
    createExpediente: function (slug, payload, actor) {
      var d = Store.getData(slug);
      var t = Store.getTenant(slug) || {};
      var seqNum = Number(d.nextSeq || (d.expedientes.length + 1));
      var seqStr = String(seqNum).padStart(6, '0');
      d.nextSeq = seqNum + 1;

      // Resolver o crear cliente
      var cliObj = null;
      if (payload.clientId) {
        cliObj = d.clients.find(function (c) { return c.id === payload.clientId; });
      }
      if (!cliObj && payload.clientData && payload.clientData.name) {
        cliObj = {
          id: uid('cli'),
          name: String(payload.clientData.name).trim(),
          dni: String(payload.clientData.dni || '').trim(),
          phone: String(payload.clientData.phone || '').trim(),
          whatsapp: AF.normalizeWhatsApp(payload.clientData.whatsapp || payload.clientData.phone || '', t.currency || 'ARS'),
          email: String(payload.clientData.email || '').trim(),
          address: String(payload.clientData.address || '').trim(),
          createdAt: nowIso(),
          isDemo: false,
        };
        d.clients.unshift(cliObj);
      }

      var ts = nowIso();
      var userName = (actor && actor.userName) || t.businessName || 'Taller';
      var userRole = (actor && actor.role) || 'Administrador';
      var rec = payload.reception || {};
      var veh = payload.vehicle || {};
      var exp = {
        id: uid('exp'),
        seqNumber: seqStr,
        isDemo: false,
        createdAt: ts,
        updatedAt: ts,
        vehicle: {
          type: AF.normalizeVehicleId(veh.type || 'auto'),
          brand: String(veh.brand || '').trim(),
          model: String(veh.model || '').trim(),
          version: String(veh.version || '').trim(),
          year: String(veh.year || '').trim(),
          plate: String(veh.plate || '').trim().toUpperCase(),
          color: String(veh.color || '').trim(),
          vin: String(veh.vin || '').trim().toUpperCase(),
        },
        clientId: cliObj ? cliObj.id : '',
        clientSnapshot: cliObj
          ? { name: cliObj.name, phone: cliObj.phone, whatsapp: cliObj.whatsapp, dni: cliObj.dni, email: cliObj.email, address: cliObj.address }
          : { name: 'Cliente sin especificar', phone: '', whatsapp: '', dni: '', email: '', address: '' },
        reception: {
          km: rec.km !== '' && rec.km !== null && rec.km !== undefined ? Number(rec.km) : null,
          fuel: Number(rec.fuel !== undefined ? rec.fuel : 50),
          generalCondition: rec.generalCondition || 'Bueno',
          keysCount: Number(rec.keysCount !== undefined ? rec.keysCount : 1),
          docs: Array.isArray(rec.docs) ? rec.docs : [],
          accessories: Array.isArray(rec.accessories) ? rec.accessories : [],
          notes: String(rec.notes || '').trim(),
          receivedAt: ts,
        },
        damages: Array.isArray(payload.damages) ? payload.damages : [],
        photos: Array.isArray(payload.photos) ? payload.photos : [],
        budget: payload.budget || {
          status: 'Borrador',
          approvedAt: '',
          discountPct: 0,
          taxPct: Number(t.taxDefault || 0),
          deposit: 0,
          notes: '',
          version: 1,
          items: [],
        },
        workOrder: Object.assign({
          orderNumber: 'OT-' + seqStr,
          status: 'Recibido',
          assignee: userName,
          workshopArea: t.workshopType === 'mecanica' ? 'Mecánica' : 'Chapa y pintura',
          requestedWork: '',
          tasks: [],
          systemsChecked: [],
          startDate: ts.slice(0, 10),
          etaDate: '',
          notes: '',
        }, payload.workOrder || {}),
        intakeSignature: Object.assign({
          clientSignature: '',
          staffSignature: '',
          signedAt: payload.intakeSignature && (payload.intakeSignature.clientSignature || payload.intakeSignature.staffSignature) ? ts : '',
          signerName: cliObj ? cliObj.name : '',
        }, payload.intakeSignature || {}),
        exitInspection: {
          completed: false,
          exitKm: null,
          deliveredAt: '',
          notes: '',
          workConfirmed: false,
          accessoriesConfirmed: false,
          clientSignature: '',
          staffSignature: '',
        },
        history: [{ ts: ts, user: userName, role: userRole, action: 'Ingreso registrado (' + (veh.plate || 'Sin patente') + ')' }],
      };

      d.expedientes.unshift(exp);
      d.draft = null;
      d.activity.unshift({ id: uid('act'), ts: ts, user: userName, text: 'Nuevo ingreso #' + seqStr + ' · ' + (exp.vehicle.plate || exp.vehicle.model) });
      Store.saveData(slug, d);
      return exp;
    },

    updateExpediente: function (slug, expId, updaterFn, actor, historyNote) {
      var d = Store.getData(slug);
      var idx = d.expedientes.findIndex(function (e) { return e.id === expId; });
      if (idx === -1) throw new Error('Expediente no encontrado.');
      var exp = JSON.parse(JSON.stringify(d.expedientes[idx]));
      if (typeof updaterFn === 'function') {
        exp = updaterFn(exp) || exp;
      }
      exp.updatedAt = nowIso();
      if (historyNote) {
        exp.history = exp.history || [];
        exp.history.unshift({
          ts: exp.updatedAt,
          user: (actor && actor.userName) || 'Taller',
          role: (actor && actor.role) || 'Operador',
          action: historyNote,
        });
        d.activity = d.activity || [];
        d.activity.unshift({ id: uid('act'), ts: exp.updatedAt, user: (actor && actor.userName) || 'Taller', text: '#' + exp.seqNumber + ' · ' + historyNote });
      }
      d.expedientes[idx] = exp;
      Store.saveData(slug, d);
      return exp;
    },

    deleteExpediente: function (slug, expId, actor) {
      var d = Store.getData(slug);
      var target = d.expedientes.find(function (e) { return e.id === expId; });
      d.expedientes = d.expedientes.filter(function (e) { return e.id !== expId; });
      if (target) {
        d.activity.unshift({ id: uid('act'), ts: nowIso(), user: (actor && actor.userName) || 'Taller', text: 'Se eliminó expediente #' + target.seqNumber });
      }
      Store.saveData(slug, d);
    },

    duplicateBudget: function (slug, sourceExpId, targetExpId, actor) {
      var d = Store.getData(slug);
      var src = d.expedientes.find(function (e) { return e.id === sourceExpId; });
      if (!src || !src.budget) throw new Error('Presupuesto origen no encontrado.');
      var clonedItems = (src.budget.items || []).map(function (it) {
        return { id: uid('bi'), category: it.category, desc: it.desc, qty: it.qty, unitPrice: it.unitPrice };
      });
      return Store.updateExpediente(
        slug,
        targetExpId,
        function (exp) {
          exp.budget.items = (exp.budget.items || []).concat(clonedItems);
          exp.budget.status = 'Borrador';
          exp.budget.version = (Number(exp.budget.version) || 1) + 1;
          return exp;
        },
        actor,
        'Presupuesto duplicado desde #' + src.seqNumber
      );
    },

    getVehicleHistoryByPlate: function (slug, plate) {
      var norm = String(plate || '').replace(/\s+/g, '').toUpperCase();
      if (!norm) return [];
      var d = Store.getData(slug);
      return (d.expedientes || []).filter(function (e) {
        return String((e.vehicle && e.vehicle.plate) || '').replace(/\s+/g, '').toUpperCase() === norm;
      });
    },

    // --- BORRADOR DEL ASISTENTE ---
    saveDraft: function (slug, draftObj) {
      var d = Store.getData(slug);
      d.draft = draftObj;
      writeLS(dataKey(slug), d);
    },

    loadDraft: function (slug) {
      var d = Store.getData(slug);
      return d.draft || null;
    },

    clearDraft: function (slug) {
      var d = Store.getData(slug);
      d.draft = null;
      writeLS(dataKey(slug), d);
    },

    // --- COPIA DE SEGURIDAD ---
    exportWorkspaceJson: function (slug) {
      var tenant = Store.getTenant(slug);
      var data = Store.getData(slug);
      return JSON.stringify({ app: 'AutoFlow', version: 1, exportedAt: nowIso(), tenant: tenant, data: data }, null, 2);
    },

    importWorkspaceJson: function (slug, rawJson) {
      var parsed = safeJsonParse(rawJson, null);
      if (!parsed || !parsed.data || !Array.isArray(parsed.data.expedientes)) {
        throw new Error('Archivo de respaldo inválido. Debe contener un JSON exportado por AutoFlow.');
      }
      if (parsed.tenant) {
        Store.updateTenant(slug, Object.assign({}, parsed.tenant, { slug: slug }));
      }
      Store.saveData(slug, parsed.data);
      return parsed.data;
    },

    fmtDateShort: fmtDateShort,
    uid: uid,
  };

  AF.Store = Store;
})(window);
