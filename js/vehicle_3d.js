/* ==========================================================================
   TallerSeguro Pro — Interactive 360° Three.js Studio Vehicle Inspection
   7 Sculpted Fleet Models · 5 Metallic Finishes · Raycast 3D Pin Projection
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});

  TS.PAINT_SWATCHES = [
    { id: 'silver', label: 'Plata Titanio', hex: '#A8B1BE' },
    { id: 'graphite', label: 'Grafito Mate', hex: '#4B5565' },
    { id: 'pearl', label: 'Blanco Perla', hex: '#E6E8ED' },
    { id: 'obsidian', label: 'Negro Obsidiana', hex: '#1B1F27' },
    { id: 'crimson', label: 'Rojo Carmesí', hex: '#B91C1C' },
  ];

  TS.CAMERA_PRESETS = [
    { id: '3/4', label: '3/4' },
    { id: 'front', label: 'Frente' },
    { id: 'side', label: 'Lateral' },
    { id: 'rear', label: 'Atrás' },
    { id: 'top', label: 'Aérea' },
  ];

  TS.Vehicle3D = (function () {
    var canvasEl = null;
    var renderer = null;
    var scene = null;
    var camera = null;
    var vehicleGroup = null;
    var podiumGroup = null;
    var raycaster = null;
    var paintMat = null;
    var secondaryPaintMat = null;
    var pickTargets = [];
    var ready = false;
    var rafId = 0;

    var curType = 'sedan';
    var curPaint = TS.PAINT_SWATCHES[0].hex;
    var bbox = null;

    // Orbit spherical camera state (theta=PI faces front -Z, theta=0 & phi=0.08 is top-down Front-UP)
    var camState = {
      theta: Math.PI - 0.68,
      phi: 1.12,
      radius: 7.8,
      targetTheta: Math.PI - 0.68,
      targetPhi: 1.12,
      targetRadius: 7.8,
      targetY: 0.48,
    };

    var isVisible = true;
    var pinsSource = [];
    var projectCallback = null;
    var hoverCallback = null;

    function buildSoftShadowTexture() {
      var c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      var ctx = c.getContext('2d');
      var g = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
      g.addColorStop(0, 'rgba(0,0,0,0.72)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      return new THREE.CanvasTexture(c);
    }

    function buildStudioEnvMap() {
      try {
        if (!THREE.PMREMGenerator) return null;
        var pmrem = new THREE.PMREMGenerator(renderer);
        var envScene = new THREE.Scene();
        envScene.background = new THREE.Color(0x0b0e14);

        // Dual overhead photography softboxes + warm & cool horizon strips
        var overheadMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        var soft1 = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.5), overheadMat);
        soft1.position.set(0, 8, -3);
        soft1.rotation.x = Math.PI / 2;
        envScene.add(soft1);

        var soft2 = new THREE.Mesh(new THREE.PlaneGeometry(12, 3.2), new THREE.MeshBasicMaterial({ color: 0xdbeafe }));
        soft2.position.set(0, 7, 4.5);
        soft2.rotation.x = Math.PI / 2;
        envScene.add(soft2);

        var leftStrip = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.8), new THREE.MeshBasicMaterial({ color: 0xf1f5f9 }));
        leftStrip.position.set(-8, 2.8, 0);
        leftStrip.rotation.y = Math.PI / 2;
        envScene.add(leftStrip);

        var rightStrip = new THREE.Mesh(new THREE.PlaneGeometry(16, 1.8), new THREE.MeshBasicMaterial({ color: 0xffedd5 }));
        rightStrip.position.set(8, 2.8, 0);
        rightStrip.rotation.y = -Math.PI / 2;
        envScene.add(rightStrip);

        var rt = pmrem.fromScene(envScene, 0.04);
        pmrem.dispose();
        return rt.texture;
      } catch (e) {
        return null;
      }
    }

    function buildMaterials() {
      var pCol = new THREE.Color(curPaint);
      var aCol = new THREE.Color('#D9380E');
      paintMat = new THREE.MeshPhysicalMaterial({
        color: pCol,
        metalness: 0.72,
        roughness: 0.2,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        reflectivity: 0.95,
        envMapIntensity: 1.55,
      });
      secondaryPaintMat = new THREE.MeshPhysicalMaterial({
        color: aCol,
        metalness: 0.48,
        roughness: 0.24,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.35,
      });
      return {
        paint: paintMat,
        accent: secondaryPaintMat,
        glass: new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#0B1018'),
          metalness: 0.25,
          roughness: 0.06,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          transparent: true,
          opacity: 0.92,
        }),
        trim: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#161920'),
          metalness: 0.2,
          roughness: 0.72,
        }),
        rubber: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#101216'),
          metalness: 0.08,
          roughness: 0.88,
        }),
        alloy: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#C8D0DC'),
          metalness: 0.88,
          roughness: 0.2,
        }),
        caliper: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#FF4500'),
          metalness: 0.4,
          roughness: 0.35,
        }),
        headLed: new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
        tailLed: new THREE.MeshBasicMaterial({ color: 0xef233c }),
        chrome: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#DCE2EC'),
          metalness: 0.92,
          roughness: 0.14,
        }),
      };
    }

    function createSideExtrude(points, width, bevel) {
      var shape = new THREE.Shape();
      shape.moveTo(points[0][0], points[0][1]);
      for (var i = 1; i < points.length; i++) {
        var pt = points[i];
        if (pt.length === 4) {
          shape.quadraticCurveTo(pt[0], pt[1], pt[2], pt[3]);
        } else {
          shape.lineTo(pt[0], pt[1]);
        }
      }
      shape.closePath();

      var bSize = bevel && bevel.size !== undefined ? bevel.size : 0.09;
      var bThick = bevel && bevel.thickness !== undefined ? bevel.thickness : 0.14;
      var innerW = Math.max(0.12, width - bThick * 2);
      var geo = new THREE.ExtrudeGeometry(shape, {
        depth: innerW,
        bevelEnabled: true,
        bevelThickness: bThick,
        bevelSize: bSize,
        bevelSegments: 5,
        curveSegments: 14,
      });
      geo.translate(0, 0, -innerW / 2);
      // Maps shape X -> World Z (negative X = Front -Z), shape Y -> World Y, depth -> World X
      geo.rotateY(-Math.PI / 2);
      geo.computeVertexNormals();
      return geo;
    }

    function createWheel(mats, radius, width) {
      var wg = new THREE.Group();
      var tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 28), mats.rubber);
      tire.rotation.z = Math.PI / 2;
      wg.add(tire);

      var rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.02, 22), mats.alloy);
      rim.rotation.z = Math.PI / 2;
      wg.add(rim);

      var hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.04, 14), mats.trim);
      hub.rotation.z = Math.PI / 2;
      wg.add(hub);

      // 5 machined spokes + caliper accent
      for (var i = 0; i < 5; i++) {
        var ang = (i / 5) * Math.PI * 2;
        var spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, radius * 0.54, radius * 0.11), mats.alloy);
        spoke.position.set(0, Math.sin(ang) * radius * 0.3, Math.cos(ang) * radius * 0.3);
        spoke.rotation.x = -ang;
        wg.add(spoke);
      }

      var caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.55, radius * 0.32, radius * 0.22), mats.caliper);
      caliper.position.set(0, 0.04, -radius * 0.34);
      wg.add(caliper);
      return wg;
    }

    function addShadowPlane(group, w, l) {
      var shGeo = new THREE.PlaneGeometry(w, l);
      var shMat = new THREE.MeshBasicMaterial({
        map: buildSoftShadowTexture(),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      var sh = new THREE.Mesh(shGeo, shMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.015;
      group.add(sh);
    }

    function buildFourWheelVehicle(type, mats) {
      var g = new THREE.Group();
      var targets = [];

      var cfg = {
        hatchback: {
          L: 3.92, W: 1.72, bodyY: 0.3, wheelR: 0.32, wheelW: 0.22, wbF: -1.24, wbR: 1.24,
          lowerPts: [[-1.95, 0.22], [-1.96, 0.52, -1.78, 0.72], [-1.25, 0.86], [-0.88, 0.92], [1.65, 0.96], [1.94, 0.88, 1.94, 0.52], [1.92, 0.22]],
          cabinW: 1.38,
          cabinPts: [[-0.95, 0.88], [-0.36, 1.4, -0.18, 1.4], [1.18, 1.38], [1.74, 0.92]],
          glassPts: [[-0.91, 0.92], [-0.34, 1.35, -0.18, 1.35], [1.14, 1.33], [1.69, 0.94]],
        },
        sedan: {
          L: 4.46, W: 1.78, bodyY: 0.28, wheelR: 0.33, wheelW: 0.23, wbF: -1.42, wbR: 1.4,
          lowerPts: [[-2.22, 0.22], [-2.24, 0.52, -2.02, 0.72], [-1.28, 0.84], [-0.95, 0.89], [1.95, 0.93], [2.23, 0.84, 2.22, 0.48], [2.18, 0.22]],
          cabinW: 1.4,
          cabinPts: [[-0.98, 0.85], [-0.32, 1.36, 0.08, 1.36], [0.92, 1.34], [1.68, 0.92]],
          glassPts: [[-0.94, 0.89], [-0.3, 1.31, 0.08, 1.31], [0.89, 1.3], [1.62, 0.93]],
        },
        suv: {
          L: 4.38, W: 1.88, bodyY: 0.36, wheelR: 0.39, wheelW: 0.26, wbF: -1.38, wbR: 1.36,
          lowerPts: [[-2.18, 0.32], [-2.2, 0.68, -2.0, 0.92], [-1.26, 1.04], [-0.92, 1.08], [1.96, 1.12], [2.18, 1.02, 2.18, 0.58], [2.14, 0.32]],
          cabinW: 1.48,
          cabinPts: [[-0.96, 1.04], [-0.38, 1.62, -0.1, 1.62], [1.46, 1.59], [1.98, 1.1]],
          glassPts: [[-0.91, 1.08], [-0.35, 1.56, -0.1, 1.56], [1.42, 1.54], [1.92, 1.12]],
        },
        pickup: {
          L: 4.92, W: 1.92, bodyY: 0.4, wheelR: 0.42, wheelW: 0.28, wbF: -1.56, wbR: 1.56,
          lowerPts: [[-2.44, 0.38], [-2.46, 0.78, -2.24, 1.06], [-1.32, 1.14], [2.42, 1.16], [2.46, 0.96, 2.45, 0.52], [2.4, 0.38]],
          cabinW: 1.56,
          cabinPts: [[-1.24, 1.12], [-0.66, 1.76, -0.4, 1.76], [0.56, 1.76], [0.68, 1.12]],
          glassPts: [[-1.18, 1.16], [-0.62, 1.7, -0.4, 1.7], [0.52, 1.7], [0.64, 1.16]],
          isPickup: true,
        },
        furgon: {
          L: 4.35, W: 1.82, bodyY: 0.3, wheelR: 0.34, wheelW: 0.24, wbF: -1.4, wbR: 1.42,
          lowerPts: [[-2.16, 0.24], [-2.18, 0.62, -1.96, 0.88], [-1.34, 0.98], [-0.95, 1.02], [2.14, 1.04], [2.17, 0.65], [2.14, 0.24]],
          cabinW: 1.66,
          cabinPts: [[-1.26, 0.98], [-0.72, 1.82, -0.48, 1.84], [1.96, 1.82], [2.13, 1.02]],
          glassPts: [[-1.21, 1.02], [-0.7, 1.72, -0.48, 1.72], [-0.15, 1.7], [-0.15, 1.04]],
          isVan: true,
        },
      }[type] || {};

      // Lower chassis sill / bumper skirt (trim)
      var skirt = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.W * 0.92, 0.14, cfg.L * 0.94),
        mats.trim
      );
      skirt.position.set(0, cfg.wheelR * 0.72, 0);
      g.add(skirt);

      // Sculpted lower car body
      var lowerGeo = createSideExtrude(cfg.lowerPts, cfg.W, { size: 0.08, thickness: 0.13 });
      var lowerMesh = new THREE.Mesh(lowerGeo, mats.paint);
      lowerMesh.userData.isBody = true;
      g.add(lowerMesh);
      targets.push(lowerMesh);

      // Sculpted upper cabin shell
      var cabinGeo = createSideExtrude(cfg.cabinPts, cfg.cabinW, { size: 0.07, thickness: 0.12 });
      var cabinMesh = new THREE.Mesh(cabinGeo, mats.paint);
      cabinMesh.userData.isBody = true;
      g.add(cabinMesh);
      targets.push(cabinMesh);

      // Slightly wider tinted windshield/window belt inset smoothly inside cabin
      var glassGeo = createSideExtrude(cfg.glassPts, cfg.cabinW + 0.04, { size: 0.03, thickness: 0.06 });
      var glassMesh = new THREE.Mesh(glassGeo, mats.glass);
      glassMesh.userData.isBody = true;
      g.add(glassMesh);
      targets.push(glassMesh);

      // Pickup open cargo bed liner + raised side rails + chrome sport roll bar
      if (cfg.isPickup) {
        var bedLiner = new THREE.Mesh(new THREE.BoxGeometry(cfg.W - 0.34, 0.04, 1.56), mats.trim);
        bedLiner.position.set(0, 1.175, 1.56);
        bedLiner.userData.isBody = true;
        g.add(bedLiner);
        targets.push(bedLiner);

        [-1, 1].forEach(function (side) {
          var bedRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.56), mats.paint);
          bedRail.position.set(side * (cfg.W * 0.5 - 0.11), 1.19, 1.56);
          bedRail.userData.isBody = true;
          g.add(bedRail);
          targets.push(bedRail);
        });

        var barLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.56, 12), mats.chrome);
        barLeft.position.set(-cfg.cabinW * 0.44, 1.44, 0.76);
        g.add(barLeft);
        var barRight = barLeft.clone();
        barRight.position.x = cfg.cabinW * 0.44;
        g.add(barRight);
        var barTop = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, cfg.cabinW * 0.88, 12), mats.chrome);
        barTop.rotation.z = Math.PI / 2;
        barTop.position.set(0, 1.72, 0.76);
        g.add(barTop);
      }

      // Utility Van roof ribs + rear double-door vertical split
      if (cfg.isVan) {
        for (var r = -2; r <= 2; r++) {
          var rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 2.1), mats.paint);
          rib.position.set(r * 0.24, 1.86, 0.72);
          g.add(rib);
        }
        var seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.28, 0.04), mats.trim);
        seam.position.set(0, 1.14, cfg.L * 0.495);
        g.add(seam);
      }

      // Front Grille, License Plate & Dual LED Headlamps (-Z)
      var zFront = -cfg.L * 0.5;
      var yLight = cfg.isPickup ? 0.88 : cfg.isVan ? 0.72 : 0.6;
      var grille = new THREE.Mesh(new THREE.BoxGeometry(cfg.W * 0.54, 0.2, 0.08), mats.trim);
      grille.position.set(0, yLight - 0.1, zFront + 0.02);
      g.add(grille);

      var frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.04), mats.chrome);
      frontPlate.position.set(0, yLight - 0.22, zFront + 0.03);
      g.add(frontPlate);

      [-1, 1].forEach(function (side) {
        var hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.1), mats.headLed);
        hl.position.set(side * (cfg.W * 0.34), yLight + 0.02, zFront + 0.05);
        hl.rotation.y = side * -0.18;
        g.add(hl);
      });

      // Rear LED Taillight Bar + Chrome Dual Exhausts (+Z)
      var zRear = cfg.L * 0.5;
      var yTail = cfg.isPickup ? 0.98 : cfg.isVan ? 0.86 : 0.72;
      var tailBar = new THREE.Mesh(new THREE.BoxGeometry(cfg.W * 0.82, 0.065, 0.08), mats.tailLed);
      tailBar.position.set(0, yTail, zRear - 0.04);
      g.add(tailBar);

      [-1, 1].forEach(function (side) {
        var tip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.12, 12), mats.chrome);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(side * (cfg.W * 0.28), cfg.wheelR * 0.65, zRear - 0.02);
        g.add(tip);
      });

      // Wing Mirrors on both doors
      var mirrorY = cfg.isPickup ? 1.24 : cfg.isVan ? 1.15 : 0.96;
      var mirrorZ = cfg.isPickup ? -0.92 : cfg.isVan ? -0.95 : -0.66;
      [-1, 1].forEach(function (side) {
        var mir = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.13), mats.paint);
        mir.position.set(side * (cfg.W * 0.51), mirrorY, mirrorZ);
        mir.userData.isBody = true;
        g.add(mir);
        targets.push(mir);
      });

      // 4 Wheels in wheel wells
      var trackX = cfg.W * 0.455;
      [
        [-trackX, cfg.wheelR, cfg.wbF],
        [trackX, cfg.wheelR, cfg.wbF],
        [-trackX, cfg.wheelR, cfg.wbR],
        [trackX, cfg.wheelR, cfg.wbR],
      ].forEach(function (wp) {
        var wh = createWheel(mats, cfg.wheelR, cfg.wheelW);
        wh.position.set(wp[0], wp[1], wp[2]);
        if (wp[0] < 0) wh.rotation.y = Math.PI;
        wh.userData.isBody = true;
        g.add(wh);
        targets.push(wh);
      });

      addShadowPlane(g, cfg.W * 1.45, cfg.L * 1.22);
      return { group: g, targets: targets };
    }

    function buildMotorcycle(isEnduro, mats) {
      var g = new THREE.Group();
      var targets = [];

      var wheelR = isEnduro ? 0.42 : 0.36;
      var tireW = isEnduro ? 0.14 : 0.19;
      var bodyMat = isEnduro ? mats.accent : mats.paint;

      // Front & Rear Wheels
      var wF = createWheel(mats, wheelR, tireW);
      wF.position.set(0, wheelR, -1.06);
      wF.userData.isBody = true;
      g.add(wF);
      targets.push(wF);

      var wR = createWheel(mats, wheelR * 0.96, tireW + 0.03);
      wR.position.set(0, wheelR * 0.96, 1.06);
      wR.userData.isBody = true;
      g.add(wR);
      targets.push(wR);

      // Front Dual Forks
      [-0.1, 0.1].forEach(function (fx) {
        var fork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.86, 12), mats.chrome);
        fork.position.set(fx, 0.72, -0.82);
        fork.rotation.x = 0.42;
        g.add(fork);
      });

      // Wide Handlebars + Grips (+ Handguards on Enduro)
      var hY = isEnduro ? 1.14 : 0.98;
      var hZ = -0.64;
      var barW = isEnduro ? 0.92 : 0.78;
      var hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, barW, 12), mats.trim);
      hBar.rotation.z = Math.PI / 2;
      hBar.position.set(0, hY, hZ);
      g.add(hBar);

      if (isEnduro) {
        [-1, 1].forEach(function (side) {
          var guard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.09), mats.paint);
          guard.position.set(side * 0.4, hY, hZ - 0.05);
          guard.rotation.y = side * -0.25;
          g.add(guard);
        });
      }

      // Engine Block & Crankcase
      var eng = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.56), mats.trim);
      eng.position.set(0, 0.48, -0.02);
      eng.userData.isBody = true;
      g.add(eng);
      targets.push(eng);

      // Brushed Exhaust Silencer
      var pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.82, 14), mats.chrome);
      pipe.rotation.x = Math.PI / 2 - 0.25;
      pipe.position.set(0.2, 0.48, 0.56);
      g.add(pipe);

      // Sculpted Tank
      var tankPts = isEnduro
        ? [[-0.58, 0.78], [-0.46, 1.06], [-0.02, 1.02], [0.06, 0.8]]
        : [[-0.56, 0.72], [-0.42, 1.0], [0.05, 0.96], [0.1, 0.74]];
      var tankGeo = createSideExtrude(tankPts, isEnduro ? 0.34 : 0.42, { size: 0.05, thickness: 0.07 });
      var tank = new THREE.Mesh(tankGeo, bodyMat);
      tank.userData.isBody = true;
      g.add(tank);
      targets.push(tank);

      // Seat & Tail Cowl
      var seatPts = isEnduro
        ? [[0.02, 0.9], [0.76, 0.92], [1.06, 0.96], [0.96, 0.78], [0.02, 0.76]]
        : [[0.06, 0.82], [0.5, 0.82], [0.92, 0.92], [0.94, 0.76], [0.06, 0.72]];
      var seat = new THREE.Mesh(createSideExtrude(seatPts, 0.26, { size: 0.03, thickness: 0.04 }), mats.trim);
      seat.userData.isBody = true;
      g.add(seat);
      targets.push(seat);

      // High Enduro Front Beak / Fender + Headlight + Rear LED
      if (isEnduro) {
        var beak = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.44), mats.paint);
        beak.position.set(0, 0.84, -0.96);
        beak.rotation.x = 0.22;
        beak.userData.isBody = true;
        g.add(beak);
        targets.push(beak);
      }
      var hl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.1), mats.headLed);
      hl.position.set(0, hY - 0.16, -0.78);
      g.add(hl);

      var tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.08), mats.tailLed);
      tl.position.set(0, 0.86, 1.12);
      g.add(tl);

      addShadowPlane(g, 1.4, 3.1);
      return { group: g, targets: targets };
    }

    function buildTurntablePodium() {
      var pg = new THREE.Group();
      var base = new THREE.Mesh(
        new THREE.CylinderGeometry(2.95, 3.05, 0.08, 64),
        new THREE.MeshStandardMaterial({ color: 0x0e1117, metalness: 0.45, roughness: 0.65 })
      );
      base.position.y = -0.04;
      pg.add(base);

      var outerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.86, 2.89, 72),
        new THREE.MeshBasicMaterial({ color: 0xff4500, side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
      );
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = 0.004;
      pg.add(outerRing);

      var innerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.1, 2.115, 72),
        new THREE.MeshBasicMaterial({ color: 0x64748b, side: THREE.DoubleSide, transparent: true, opacity: 0.26 })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.003;
      pg.add(innerRing);
      return pg;
    }

    function rebuildVehicle(type) {
      if (!ready || !scene) return;
      curType = type || 'sedan';
      if (vehicleGroup) {
        scene.remove(vehicleGroup);
        vehicleGroup.traverse(function (obj) {
          if (obj.geometry) obj.geometry.dispose();
        });
      }
      var mats = buildMaterials();
      var built =
        curType === 'moto' || curType === 'enduro'
          ? buildMotorcycle(curType === 'enduro', mats)
          : buildFourWheelVehicle(curType, mats);
      vehicleGroup = built.group;
      if (curType === 'moto' || curType === 'enduro') {
        vehicleGroup.scale.setScalar(1.36);
      }
      pickTargets = built.targets;
      scene.add(vehicleGroup);
      bbox = new THREE.Box3().setFromObject(vehicleGroup);
      camState.targetY = curType === 'moto' || curType === 'enduro' ? 0.72 : 0.56;
      updateCameraImmediate();
    }

    function updateCameraImmediate() {
      if (!camera) return;
      var sPhi = Math.sin(camState.phi);
      camera.position.set(
        camState.radius * sPhi * Math.sin(camState.theta),
        camState.targetY + camState.radius * Math.cos(camState.phi),
        camState.radius * sPhi * Math.cos(camState.theta)
      );
      camera.lookAt(0, camState.targetY, 0);
    }

    function projectPins() {
      if (typeof projectCallback !== 'function' || !camera || !canvasEl || !bbox) return;
      var w = canvasEl.clientWidth || 1;
      var h = canvasEl.clientHeight || 1;
      var spanX = bbox.max.x - bbox.min.x || 1;
      var spanZ = bbox.max.z - bbox.min.z || 1;
      var projected = [];
      var camPos = camera.position;
      var v = new THREE.Vector3();

      for (var i = 0; i < pinsSource.length; i++) {
        var pin = pinsSource[i];
        if (pin.local3d) {
          v.set(pin.local3d.x, pin.local3d.y, pin.local3d.z);
        } else {
          // Project 2D cenital (xPct, yPct) smoothly onto vehicle upper body height
          var px = bbox.min.x + ((pin.xPct || 50) / 100) * spanX;
          var pz = bbox.min.z + ((pin.yPct || 50) / 100) * spanZ;
          var estY = curType === 'moto' || curType === 'enduro' ? 0.85 : 1.15;
          v.set(px, estY, pz);
        }
        var ndc = v.clone().project(camera);
        var sx = (ndc.x * 0.5 + 0.5) * w;
        var sy = (-ndc.y * 0.5 + 0.5) * h;
        var visibleInFront = ndc.z < 1 && sx >= 0 && sx <= w && sy >= 0 && sy <= h;
        // Slightly fade markers on far side of car center relative to camera
        var toPin = v.clone().sub(new THREE.Vector3(0, camState.targetY, 0));
        var toCam = camPos.clone().sub(new THREE.Vector3(0, camState.targetY, 0));
        var backSide = toPin.dot(toCam) < -0.35;
        projected.push({
          idx: i,
          x: sx,
          y: sy,
          visible: visibleInFront,
          dimmed: backSide,
          pin: pin,
        });
      }
      projectCallback(projected);
    }

    function animate() {
      rafId = global.requestAnimationFrame(animate);
      if (!ready || !isVisible) return;

      var dTheta = camState.targetTheta - camState.theta;
      while (dTheta > Math.PI) dTheta -= Math.PI * 2;
      while (dTheta < -Math.PI) dTheta += Math.PI * 2;

      camState.theta += dTheta * 0.16;
      camState.phi += (camState.targetPhi - camState.phi) * 0.16;
      camState.radius += (camState.targetRadius - camState.radius) * 0.16;

      updateCameraImmediate();
      renderer.render(scene, camera);
      projectPins();
    }

    function resize() {
      if (!ready || !canvasEl || !renderer || !camera) return;
      var w = canvasEl.clientWidth || 360;
      var h = canvasEl.clientHeight || 390;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }

    function getHitAtClient(clientX, clientY) {
      if (!ready || !canvasEl || !camera || !bbox) return null;
      var rect = canvasEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      var ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      var hits = raycaster.intersectObjects(pickTargets, true);
      if (!hits.length) return null;
      var pt = hits[0].point;
      var spanX = bbox.max.x - bbox.min.x || 1;
      var spanZ = bbox.max.z - bbox.min.z || 1;
      var xPct = Math.max(6, Math.min(94, ((pt.x - bbox.min.x) / spanX) * 100));
      var yPct = Math.max(5, Math.min(95, ((pt.z - bbox.min.z) / spanZ) * 100));
      var zone = TS.getDetailedZone ? TS.getDetailedZone(xPct, yPct, curType) : 'Carrocería';
      return {
        hit: true,
        xPct: xPct,
        yPct: yPct,
        local3d: { x: Number(pt.x.toFixed(3)), y: Number(pt.y.toFixed(3)), z: Number(pt.z.toFixed(3)) },
        zone: zone,
      };
    }

    function init(opts) {
      if (!global.THREE) return false;
      canvasEl = opts && opts.canvas;
      if (!canvasEl) return false;
      projectCallback = opts.onProjectPins || null;
      hoverCallback = opts.onHoverZone || null;

      try {
        renderer = new THREE.WebGLRenderer({
          canvas: canvasEl,
          antialias: true,
          alpha: false,
          preserveDrawingBuffer: true,
        });
      } catch (e) {
        return false;
      }

      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
      if (THREE.ACESFilmicToneMapping !== undefined) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;
      }
      if (THREE.sRGBEncoding !== undefined) {
        renderer.outputEncoding = THREE.sRGBEncoding;
      }

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0e1015);
      scene.fog = new THREE.Fog(0x0e1015, 11, 22);

      var envMap = buildStudioEnvMap();
      if (envMap) scene.environment = envMap;

      var hemi = new THREE.HemisphereLight(0xf8fafc, 0x11151d, 0.45);
      scene.add(hemi);
      var key = new THREE.DirectionalLight(0xffffff, 1.05);
      key.position.set(5, 9, -4);
      scene.add(key);
      var rim = new THREE.DirectionalLight(0xbfdbfe, 0.55);
      rim.position.set(-6, 5, 6);
      scene.add(rim);

      camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
      raycaster = new THREE.Raycaster();
      podiumGroup = buildTurntablePodium();
      scene.add(podiumGroup);

      ready = true;
      resize();
      rebuildVehicle(curType);
      animate();
      global.addEventListener('resize', resize);
      return true;
    }

    function setPreset(id) {
      if (id === 'front') {
        camState.targetTheta = Math.PI;
        camState.targetPhi = 1.24;
        camState.targetRadius = 7.2;
      } else if (id === 'side') {
        camState.targetTheta = Math.PI * 0.5;
        camState.targetPhi = 1.26;
        camState.targetRadius = 7.8;
      } else if (id === 'rear') {
        camState.targetTheta = 0;
        camState.targetPhi = 1.24;
        camState.targetRadius = 7.2;
      } else if (id === 'top') {
        camState.targetTheta = 0;
        camState.targetPhi = 0.06;
        camState.targetRadius = 8.4;
      } else {
        camState.targetTheta = Math.PI - 0.68;
        camState.targetPhi = 1.12;
        camState.targetRadius = 7.8;
      }
    }

    function orbitBy(dTheta, dPhi) {
      camState.targetTheta += dTheta;
      camState.targetPhi = Math.max(0.06, Math.min(1.42, camState.targetPhi + dPhi));
    }

    function zoomBy(deltaFactor) {
      camState.targetRadius = Math.max(3.4, Math.min(11.0, camState.targetRadius + deltaFactor));
    }

    function getZoomScale() {
      return Number((7.8 / Math.max(3.4, camState.targetRadius)).toFixed(1));
    }

    function resetView() {
      setPreset('3/4');
    }

    function setPaint(hex) {
      curPaint = hex || TS.PAINT_SWATCHES[0].hex;
      if (paintMat) paintMat.color.set(curPaint);
    }

    function setVehicle(type) {
      rebuildVehicle(type);
    }

    function setPins(pins) {
      pinsSource = Array.isArray(pins) ? pins : [];
      projectPins();
    }

    function setVisible(flag) {
      isVisible = !!flag;
      if (isVisible) resize();
    }

    function captureSnapshotDataUrl() {
      if (!ready || !renderer || !scene || !camera) return '';
      try {
        renderer.render(scene, camera);
        return canvasEl.toDataURL('image/jpeg', 0.88);
      } catch (e) {
        return '';
      }
    }

    return {
      init: init,
      isReady: function () { return ready; },
      resize: resize,
      setVehicle: setVehicle,
      setPaint: setPaint,
      setPreset: setPreset,
      orbitBy: orbitBy,
      zoomBy: zoomBy,
      getZoomScale: getZoomScale,
      resetView: resetView,
      setPins: setPins,
      setVisible: setVisible,
      pickAtClient: getHitAtClient,
      hoverAtClient: function (cx, cy) {
        var h = getHitAtClient(cx, cy);
        if (typeof hoverCallback === 'function') hoverCallback(h ? h.zone : '');
      },
      captureSnapshotDataUrl: captureSnapshotDataUrl,
    };
  })();
})(window);
