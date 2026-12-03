/* ==========================================================================
   TallerSeguro Pro — Realistic Lofted 3D Studio Showroom (Auto / Camioneta / Pick-Up / Moto)
   True Curved Multi-Station BufferGeometry · Lathe Tires · Raycast 3D Pins
   ========================================================================== */
(function (global) {
  'use strict';

  var TS = (global.TS = global.TS || {});

  TS.PAINT_SWATCHES = [
    { id: 'silver', label: 'Plata Titanio', hex: '#9DA7B4' },
    { id: 'graphite', label: 'Grafito Metálico', hex: '#464F5E' },
    { id: 'pearl', label: 'Blanco Perla', hex: '#E4E7EC' },
    { id: 'obsidian', label: 'Negro Obsidiana', hex: '#1B2028' },
    { id: 'crimson', label: 'Rojo Carmesí', hex: '#A81C1C' },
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

    var curType = 'auto';
    var curPaint = TS.PAINT_SWATCHES[0].hex;
    var bbox = null;

    var camState = {
      theta: Math.PI - 0.66,
      phi: 1.13,
      radius: 7.4,
      targetTheta: Math.PI - 0.66,
      targetPhi: 1.13,
      targetRadius: 7.4,
      targetY: 0.56,
    };

    var isVisible = true;
    var needsRender = true;
    var pinsSource = [];
    var projectCallback = null;
    var hoverCallback = null;

    function markDirty() {
      needsRender = true;
    }

    function smoothstep(a, b, x) {
      var t = Math.max(0, Math.min(1, (x - a) / (b - a || 1)));
      return t * t * (3 - 2 * t);
    }

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function buildSoftShadowTexture() {
      var c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      var ctx = c.getContext('2d');
      var g = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
      g.addColorStop(0, 'rgba(0,0,0,0.78)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.36)');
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
        envScene.background = new THREE.Color(0x0a0d13);

        var soft1 = new THREE.Mesh(
          new THREE.PlaneGeometry(16, 4.5),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        soft1.position.set(0, 8.5, -2.5);
        soft1.rotation.x = Math.PI / 2;
        envScene.add(soft1);

        var soft2 = new THREE.Mesh(
          new THREE.PlaneGeometry(14, 3.2),
          new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
        );
        soft2.position.set(0, 7.5, 4.5);
        soft2.rotation.x = Math.PI / 2;
        envScene.add(soft2);

        var leftStrip = new THREE.Mesh(
          new THREE.PlaneGeometry(18, 1.6),
          new THREE.MeshBasicMaterial({ color: 0xf1f5f9 })
        );
        leftStrip.position.set(-8.5, 2.4, 0);
        leftStrip.rotation.y = Math.PI / 2;
        envScene.add(leftStrip);

        var rightStrip = new THREE.Mesh(
          new THREE.PlaneGeometry(18, 1.6),
          new THREE.MeshBasicMaterial({ color: 0xfff1e6 })
        );
        rightStrip.position.set(8.5, 2.4, 0);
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
      paintMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(curPaint),
        metalness: 0.74,
        roughness: 0.19,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        reflectivity: 0.95,
        envMapIntensity: 1.6,
      });
      secondaryPaintMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#C82810'),
        metalness: 0.52,
        roughness: 0.22,
        clearcoat: 0.9,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.4,
      });
      return {
        paint: paintMat,
        accent: secondaryPaintMat,
        glass: new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#090D14'),
          metalness: 0.2,
          roughness: 0.05,
          clearcoat: 1.0,
          clearcoatRoughness: 0.03,
          envMapIntensity: 1.8,
        }),
        trim: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#14171E'),
          metalness: 0.25,
          roughness: 0.72,
        }),
        rubber: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#0F1116'),
          metalness: 0.06,
          roughness: 0.86,
        }),
        alloy: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#CED6E2'),
          metalness: 0.9,
          roughness: 0.18,
          envMapIntensity: 1.5,
        }),
        caliper: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#FF4500'),
          metalness: 0.4,
          roughness: 0.3,
        }),
        headLed: new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
        tailLed: new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
        chrome: new THREE.MeshStandardMaterial({
          color: new THREE.Color('#E2E8F0'),
          metalness: 0.94,
          roughness: 0.12,
          envMapIntensity: 1.6,
        }),
      };
    }

    /**
     * Build a sealed curved multi-station BufferGeometry from cross-section rings.
     * Each ring goes clockwise when seen from +Z (Top-Left -> Top-Right -> Bottom-Right -> Bottom-Left).
     * That guarantees strictly outward-pointing vertex normals!
     */
    function buildLoftedGeometry(rings) {
      var nStations = rings.length;
      var nRing = rings[0].length;
      var positions = [];
      var indices = [];

      for (var i = 0; i < nStations; i++) {
        for (var k = 0; k < nRing; k++) {
          var p = rings[i][k];
          positions.push(p[0], p[1], p[2]);
        }
      }

      for (var s = 0; s < nStations - 1; s++) {
        for (var j = 0; j < nRing; j++) {
          var jn = (j + 1) % nRing;
          var a = s * nRing + j;
          var b = (s + 1) * nRing + j;
          var c = s * nRing + jn;
          var d = (s + 1) * nRing + jn;
          indices.push(a, b, c);
          indices.push(b, d, c);
        }
      }

      // Front cap (i = 0, facing -Z) & Rear cap (i = nStations - 1, facing +Z)
      function addCap(stationIdx, facingRear) {
        var cx = 0, cy = 0, cz = 0;
        var base = stationIdx * nRing;
        for (var m = 0; m < nRing; m++) {
          cx += rings[stationIdx][m][0];
          cy += rings[stationIdx][m][1];
          cz += rings[stationIdx][m][2];
        }
        var centerIdx = positions.length / 3;
        positions.push(cx / nRing, cy / nRing, cz / nRing);
        for (var m2 = 0; m2 < nRing; m2++) {
          var mn = (m2 + 1) % nRing;
          if (facingRear) {
            indices.push(centerIdx, base + mn, base + m2);
          } else {
            indices.push(centerIdx, base + m2, base + mn);
          }
        }
      }
      addCap(0, false);
      addCap(nStations - 1, true);

      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    }

    function createLatheWheel(mats, radius, width, isMoto) {
      var wg = new THREE.Group();
      var halfW = width * 0.5;
      var rimR = radius * (isMoto ? 0.68 : 0.65);

      // Rounded tire sidewall profile rotated around X-axis
      var profile = [
        new THREE.Vector2(rimR, -halfW * 0.85),
        new THREE.Vector2(radius * 0.88, -halfW),
        new THREE.Vector2(radius, -halfW * (isMoto ? 0.42 : 0.72)),
        new THREE.Vector2(radius * (isMoto ? 1.03 : 1.0), 0),
        new THREE.Vector2(radius, halfW * (isMoto ? 0.42 : 0.72)),
        new THREE.Vector2(radius * 0.88, halfW),
        new THREE.Vector2(rimR, halfW * 0.85),
      ];
      var tireGeo = new THREE.LatheGeometry(profile, 22);
      tireGeo.rotateZ(Math.PI / 2);
      wg.add(new THREE.Mesh(tireGeo, mats.rubber));

      // Concave alloy rim barrel & brake rotor
      var barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR * 1.02, rimR * 0.94, width * 0.78, 28),
        mats.alloy
      );
      barrel.rotation.z = Math.PI / 2;
      wg.add(barrel);

      var rotor = new THREE.Mesh(
        new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, width * 0.16, 24),
        mats.chrome
      );
      rotor.rotation.z = Math.PI / 2;
      wg.add(rotor);

      // 10 crisp paired Y-spokes
      var spokeCount = isMoto ? 6 : 5;
      for (var i = 0; i < spokeCount; i++) {
        var ang = (i / spokeCount) * Math.PI * 2;
        [-0.14, 0.14].forEach(function (off) {
          var a = ang + off;
          var spoke = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.66, rimR * 0.9, radius * 0.065),
            mats.alloy
          );
          spoke.position.set(width * 0.06, Math.sin(a) * rimR * 0.44, Math.cos(a) * rimR * 0.44);
          spoke.rotation.x = -a;
          wg.add(spoke);
        });
      }

      var cap = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.22, rimR * 0.22, width * 0.84, 16), mats.trim);
      cap.rotation.z = Math.PI / 2;
      wg.add(cap);

      var caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.45, radius * 0.28, radius * 0.18), mats.caliper);
      caliper.position.set(0, 0.05, -rimR * 0.68);
      wg.add(caliper);

      return wg;
    }

    function addShadowPlane(group, w, l) {
      var shGeo = new THREE.PlaneGeometry(w, l);
      var shMat = new THREE.MeshBasicMaterial({
        map: buildSoftShadowTexture(),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      var sh = new THREE.Mesh(shGeo, shMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.015;
      group.add(sh);
    }

    function evalKeyframes(frames, u) {
      if (u <= frames[0][0]) return frames[0][1];
      for (var i = 0; i < frames.length - 1; i++) {
        var f0 = frames[i];
        var f1 = frames[i + 1];
        if (u <= f1[0]) {
          var t = smoothstep(f0[0], f1[0], u);
          return lerp(f0[1], f1[1], t);
        }
      }
      return frames[frames.length - 1][1];
    }

    function wheelArchRaise(z, wbF, wbR, archR) {
      var dF = Math.abs(z - wbF);
      var dR = Math.abs(z - wbR);
      var raise = 0;
      if (dF < archR) raise = Math.max(raise, Math.sqrt(Math.max(0, archR * archR - dF * dF)) * 0.72);
      if (dR < archR) raise = Math.max(raise, Math.sqrt(Math.max(0, archR * archR - dR * dR)) * 0.72);
      return raise;
    }

    function makeCarRing(halfW, sillY, archLift, beltY, z) {
      // 12-point smooth cross-section around perimeter (clockwise seen from +Z)
      var roofW = halfW * 0.86;
      var waistW = halfW * 1.03;
      var sillW = halfW * 0.94;
      var crownY = beltY + 0.045;
      var lowY = sillY;
      var wheelInsetY = sillY + archLift;
      return [
        [-roofW * 0.55, beltY + 0.028, z],
        [0, crownY, z],
        [roofW * 0.55, beltY + 0.028, z],
        [halfW * 0.95, beltY - 0.02, z],
        [waistW, lerp(wheelInsetY, beltY, 0.58), z],
        [sillW, wheelInsetY + 0.02, z],
        [halfW * 0.58, lowY, z],
        [0, lowY, z],
        [-halfW * 0.58, lowY, z],
        [-sillW, wheelInsetY + 0.02, z],
        [-waistW, lerp(wheelInsetY, beltY, 0.58), z],
        [-halfW * 0.95, beltY - 0.02, z],
      ];
    }

    function makeCabinRing(halfW, baseY, roofY, z) {
      var topW = halfW * 0.78;
      var midW = halfW * 0.9;
      return [
        [-topW * 0.65, roofY - 0.02, z],
        [0, roofY, z],
        [topW * 0.65, roofY - 0.02, z],
        [midW, lerp(baseY, roofY, 0.56), z],
        [halfW, baseY, z],
        [0, baseY - 0.04, z],
        [-halfW, baseY, z],
        [-midW, lerp(baseY, roofY, 0.56), z],
      ];
    }

    function buildRealisticFourWheel(type, mats) {
      var g = new THREE.Group();
      var targets = [];

      var specs = {
        auto: {
          L: 4.42, W: 1.80, wheelR: 0.33, wheelW: 0.23, wbF: -1.36, wbR: 1.34, groundY: 0.21,
          beltFrames: [[0.0, 0.56], [0.05, 0.72], [0.16, 0.83], [0.32, 0.89], [0.55, 0.91], [0.85, 0.95], [0.96, 0.88], [1.0, 0.68]],
          cabU0: 0.27, cabU1: 0.87, cabW: 1.42,
          cabFrames: [[0.27, 0.89], [0.42, 1.37], [0.64, 1.38], [0.87, 0.95]],
          mirrorZ: -0.62, mirrorY: 0.96, hasTrunkSpoiler: true,
        },
        camioneta: {
          L: 4.46, W: 1.88, wheelR: 0.38, wheelW: 0.25, wbF: -1.38, wbR: 1.34, groundY: 0.28,
          beltFrames: [[0.0, 0.66], [0.05, 0.88], [0.18, 1.02], [0.34, 1.06], [0.72, 1.09], [0.94, 1.08], [1.0, 0.78]],
          cabU0: 0.26, cabU1: 0.95, cabW: 1.50,
          cabFrames: [[0.26, 1.05], [0.41, 1.62], [0.84, 1.59], [0.95, 1.08]],
          mirrorZ: -0.65, mirrorY: 1.15, hasRoofRails: true,
        },
        pickup: {
          L: 5.05, W: 1.94, wheelR: 0.42, wheelW: 0.27, wbF: -1.58, wbR: 1.54, groundY: 0.34,
          beltFrames: [[0.0, 0.74], [0.05, 1.02], [0.18, 1.16], [0.34, 1.18], [0.96, 1.21], [1.0, 0.90]],
          cabU0: 0.26, cabU1: 0.63, cabW: 1.56,
          cabFrames: [[0.26, 1.18], [0.40, 1.78], [0.58, 1.78], [0.63, 1.18]],
          mirrorZ: -0.82, mirrorY: 1.28, isPickup: true,
        },
      };

      var cfg = specs[type] || specs.auto;
      var nZ = 34;
      var lowerRings = [];

      for (var i = 0; i < nZ; i++) {
        var u = i / (nZ - 1);
        var z = (u - 0.5) * cfg.L;

        // Nose/Tail planform taper + muscular fender haunches at front/rear axles
        var plan = 1.0;
        if (u < 0.11) plan = lerp(0.76, 1.0, smoothstep(0.0, 0.11, u));
        else if (u > 0.89) plan = lerp(1.0, 0.79, smoothstep(0.89, 1.0, u));
        var haunchF = Math.exp(-Math.pow((z - cfg.wbF) / 0.55, 2)) * 0.032;
        var haunchR = Math.exp(-Math.pow((z - cfg.wbR) / 0.58, 2)) * 0.035;
        var halfW = (cfg.W * 0.5) * (plan + haunchF + haunchR);

        var beltY = evalKeyframes(cfg.beltFrames, u);
        var archLift = wheelArchRaise(z, cfg.wbF, cfg.wbR, cfg.wheelR * 1.18);
        lowerRings.push(makeCarRing(halfW, cfg.groundY, archLift, beltY, z));
      }

      var lowerBody = new THREE.Mesh(buildLoftedGeometry(lowerRings), mats.paint);
      lowerBody.userData.isBody = true;
      g.add(lowerBody);
      targets.push(lowerBody);

      // Matte lower sill rocker cladding
      var rocker = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.W * 0.95, 0.1, cfg.L * 0.52),
        mats.trim
      );
      rocker.position.set(0, cfg.groundY + 0.04, 0);
      g.add(rocker);

      // Sculpted Lofted Cabin Greenhouse
      var nCab = 18;
      var cabRings = [];
      var glassRings = [];
      for (var c = 0; c < nCab; c++) {
        var cu = lerp(cfg.cabU0, cfg.cabU1, c / (nCab - 1));
        var cz = (cu - 0.5) * cfg.L;
        var cTaper = 1.0 - Math.abs(c / (nCab - 1) - 0.45) * 0.14;
        var baseY = evalKeyframes(cfg.beltFrames, cu) - 0.02;
        var roofY = evalKeyframes(cfg.cabFrames, cu);
        cabRings.push(makeCabinRing(cfg.cabW * 0.5 * cTaper, baseY, roofY, cz));

        // Tinted glass shell tucked seamlessly along pillars cleanly outside door waist
        var gBase = baseY + 0.03;
        var gTop = Math.max(gBase + 0.04, roofY - 0.045);
        var gW = (cfg.cabW * 0.5 * cTaper) + 0.015;
        var gIdx = c / (nCab - 1);
        if (gIdx > 0.03 && gIdx < 0.97) {
          glassRings.push(makeCabinRing(gW, gBase, gTop, cz));
        }
      }

      var cabinMesh = new THREE.Mesh(buildLoftedGeometry(cabRings), mats.paint);
      cabinMesh.userData.isBody = true;
      g.add(cabinMesh);
      targets.push(cabinMesh);

      if (glassRings.length >= 4) {
        var glassMesh = new THREE.Mesh(buildLoftedGeometry(glassRings), mats.glass);
        glassMesh.userData.isBody = true;
        g.add(glassMesh);
        targets.push(glassMesh);
      }

      // Pickup open recessed bed + roll bar + side running boards
      if (cfg.isPickup) {
        var bedFloor = new THREE.Mesh(new THREE.BoxGeometry(cfg.W * 0.78, 0.04, 1.56), mats.trim);
        bedFloor.position.set(0, 1.245, 1.56);
        bedFloor.userData.isBody = true;
        g.add(bedFloor);
        targets.push(bedFloor);

        [-1, 1].forEach(function (side) {
          var bedSide = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.62), mats.paint);
          bedSide.position.set(side * (cfg.W * 0.5 - 0.1), 1.27, 1.54);
          bedSide.userData.isBody = true;
          g.add(bedSide);
          targets.push(bedSide);

          var stepBoard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 1.95), mats.trim);
          stepBoard.position.set(side * (cfg.W * 0.51), cfg.groundY + 0.02, -0.05);
          g.add(stepBoard);
        });

        // Chrome Sport Roll-Bar
        [-1, 1].forEach(function (side) {
          var post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.55, 12), mats.chrome);
          post.position.set(side * (cfg.cabW * 0.44), 1.52, 0.72);
          g.add(post);
        });
        var barTop = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, cfg.cabW * 0.88, 12), mats.chrome);
        barTop.rotation.z = Math.PI / 2;
        barTop.position.set(0, 1.79, 0.72);
        g.add(barTop);
      }

      if (cfg.hasRoofRails) {
        [-1, 1].forEach(function (side) {
          var rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.72, 10), mats.chrome);
          rail.rotation.x = Math.PI / 2;
          rail.position.set(side * (cfg.cabW * 0.34), 1.63, 0.55);
          g.add(rail);
        });
      }

      if (cfg.hasTrunkSpoiler) {
        var lipU = 0.93;
        var lipZ = (lipU - 0.5) * cfg.L;
        var lipY = evalKeyframes(cfg.beltFrames, lipU) + 0.025;
        var lip = new THREE.Mesh(new THREE.BoxGeometry(cfg.W * 0.60, 0.028, 0.08), mats.paint);
        lip.position.set(0, lipY, lipZ);
        g.add(lip);
      }

      // Roof Shark-Fin Antenna mathematically seated flush on curved roof
      var finZ = cfg.isPickup ? 0.16 : type === 'camioneta' ? 0.96 : 0.42;
      var finU = finZ / cfg.L + 0.5;
      var finY = evalKeyframes(cfg.cabFrames, finU) + 0.028;
      var fin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.065, 0.14), mats.trim);
      fin.position.set(0, finY, finZ);
      fin.rotation.x = 0.25;
      g.add(fin);

      // Front Grille, Chrome Bar, Plate & Dual LED Headlamps seated inside tapered nose (-Z)
      var noseU = 0.025;
      var noseZ = (noseU - 0.5) * cfg.L;
      var noseTopY = evalKeyframes(cfg.beltFrames, noseU);
      var grilleY = lerp(cfg.groundY, noseTopY, 0.52);
      var grille = new THREE.Mesh(new THREE.BoxGeometry(cfg.W * 0.34, 0.14, 0.06), mats.trim);
      grille.position.set(0, grilleY, noseZ + 0.01);
      g.add(grille);

      var chromeSlats = new THREE.Mesh(new THREE.BoxGeometry(cfg.W * 0.30, 0.02, 0.068), mats.chrome);
      chromeSlats.position.set(0, grilleY + 0.025, noseZ + 0.012);
      g.add(chromeSlats);

      var plateF = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.085, 0.03), mats.chrome);
      plateF.position.set(0, lerp(cfg.groundY, noseTopY, 0.24), noseZ - 0.005);
      g.add(plateF);

      var lampU = 0.045;
      var lampZ = (lampU - 0.5) * cfg.L;
      var lampY = lerp(cfg.groundY, evalKeyframes(cfg.beltFrames, lampU), 0.72);
      [-1, 1].forEach(function (side) {
        var lampBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.058, 0.09), mats.trim);
        lampBox.position.set(side * (cfg.W * 0.235), lampY, lampZ + 0.035);
        lampBox.rotation.y = side * -0.34;
        g.add(lampBox);

        var drl = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.02, 0.096), mats.headLed);
        drl.position.set(side * (cfg.W * 0.235), lampY + 0.016, lampZ + 0.038);
        drl.rotation.y = side * -0.34;
        g.add(drl);
      });

      // Rear LED Taillight Bar + Matte Diffuser + Dual Chrome Exhausts seated flush into tail (+Z)
      var tailU = 0.968;
      var tailZ = (tailU - 0.5) * cfg.L;
      var tailY = lerp(cfg.groundY, evalKeyframes(cfg.beltFrames, tailU), 0.74);
      var tailBar = new THREE.Mesh(new THREE.BoxGeometry(cfg.W * 0.56, 0.048, 0.07), mats.tailLed);
      tailBar.position.set(0, tailY, tailZ - 0.035);
      g.add(tailBar);

      var diffuser = new THREE.Mesh(new THREE.BoxGeometry(cfg.W * 0.52, 0.095, 0.07), mats.trim);
      diffuser.position.set(0, cfg.groundY + 0.065, cfg.L * 0.49 - 0.04);
      g.add(diffuser);

      [-1, 1].forEach(function (side) {
        var tip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.1, 12), mats.chrome);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(side * (cfg.W * 0.20), cfg.groundY + 0.055, cfg.L * 0.49 - 0.025);
        g.add(tip);
      });

      // Wing Mirrors with short matte stalk + Flush Metallic Door Handles
      var mirBeltY = evalKeyframes(cfg.beltFrames, cfg.mirrorZ / cfg.L + 0.5);
      [-1, 1].forEach(function (side) {
        var stalk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.032, 0.045), mats.trim);
        stalk.position.set(side * (cfg.W * 0.43), mirBeltY + 0.025, cfg.mirrorZ);
        g.add(stalk);

        var mir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.082, 0.11), mats.paint);
        mir.position.set(side * (cfg.W * 0.475), mirBeltY + 0.045, cfg.mirrorZ + 0.015);
        mir.rotation.y = side * 0.18;
        mir.userData.isBody = true;
        g.add(mir);
        targets.push(mir);

        [cfg.mirrorZ + 0.58, cfg.mirrorZ + 1.38].forEach(function (hz) {
          var handle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.026, 0.15), mats.chrome);
          handle.position.set(side * (cfg.W * 0.502), mirBeltY - 0.11, hz);
          g.add(handle);
        });
      });

      // 4 Lathe-Profiled Wheels + Wheel Well Backing Discs
      var trackX = cfg.W * 0.445;
      [
        [-trackX, cfg.wheelR, cfg.wbF],
        [trackX, cfg.wheelR, cfg.wbF],
        [-trackX, cfg.wheelR, cfg.wbR],
        [trackX, cfg.wheelR, cfg.wbR],
      ].forEach(function (wp) {
        var wh = createLatheWheel(mats, cfg.wheelR, cfg.wheelW, false);
        wh.position.set(wp[0], wp[1], wp[2]);
        if (wp[0] < 0) wh.rotation.y = Math.PI;
        wh.userData.isBody = true;
        g.add(wh);
        targets.push(wh);

        // Matte inner arch drum inside well
        var well = new THREE.Mesh(new THREE.CylinderGeometry(cfg.wheelR * 1.12, cfg.wheelR * 1.12, 0.24, 20), mats.trim);
        well.rotation.z = Math.PI / 2;
        well.position.set(wp[0] * 0.82, wp[1] + 0.03, wp[2]);
        g.add(well);
      });

      addShadowPlane(g, cfg.W * 1.52, cfg.L * 1.24);
      return { group: g, targets: targets };
    }

    function buildRealisticMotorcycle(mats) {
      var g = new THREE.Group();
      var targets = [];

      var wF = createLatheWheel(mats, 0.37, 0.17, true);
      wF.position.set(0, 0.37, -1.04);
      wF.userData.isBody = true;
      g.add(wF);
      targets.push(wF);

      var wR = createLatheWheel(mats, 0.36, 0.21, true);
      wR.position.set(0, 0.36, 1.04);
      wR.userData.isBody = true;
      g.add(wR);
      targets.push(wR);

      // USD Inverted Front Forks + Mudguard
      [-0.1, 0.1].forEach(function (fx) {
        var upper = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 12), mats.chrome);
        upper.position.set(fx, 0.82, -0.76);
        upper.rotation.x = 0.42;
        g.add(upper);
        var lower = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.48, 12), mats.trim);
        lower.position.set(fx, 0.55, -0.94);
        lower.rotation.x = 0.42;
        g.add(lower);
      });

      var fenderF = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.17, 16, 1, false, -0.6, 1.2), mats.paint);
      fenderF.rotation.z = Math.PI / 2;
      fenderF.position.set(0, 0.38, -1.04);
      fenderF.userData.isBody = true;
      g.add(fenderF);
      targets.push(fenderF);

      // Tapered Wide Handlebars + Grips + Mirrors
      var hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.84, 12), mats.trim);
      hBar.rotation.z = Math.PI / 2;
      hBar.position.set(0, 1.03, -0.64);
      g.add(hBar);
      [-1, 1].forEach(function (side) {
        var grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.14, 10), mats.rubber);
        grip.rotation.z = Math.PI / 2;
        grip.position.set(side * 0.36, 1.03, -0.64);
        g.add(grip);

        var mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.05), mats.trim);
        mir.position.set(side * 0.32, 1.15, -0.68);
        g.add(mir);
      });

      // Engine Block, Frame Rails, Rear Swingarm & Sculpted Exhaust
      var eng = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.52), mats.trim);
      eng.position.set(0, 0.49, -0.02);
      eng.userData.isBody = true;
      g.add(eng);
      targets.push(eng);

      var swingarm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.88), mats.alloy);
      swingarm.position.set(0, 0.36, 0.62);
      g.add(swingarm);

      var exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.78, 14), mats.chrome);
      exhaust.rotation.x = Math.PI / 2 - 0.22;
      exhaust.position.set(0.21, 0.48, 0.56);
      g.add(exhaust);

      // Lofted Sculpted Teardrop Fuel Tank
      var tankStations = [
        [-0.58, 0.08, 0.82, 0.94],
        [-0.44, 0.21, 0.80, 1.04],
        [-0.24, 0.22, 0.78, 1.05],
        [-0.02, 0.16, 0.76, 0.95],
        [0.10, 0.13, 0.75, 0.86],
      ].map(function (st) {
        return makeCabinRing(st[1], st[2], st[3], st[0]);
      });
      var tank = new THREE.Mesh(buildLoftedGeometry(tankStations), mats.paint);
      tank.userData.isBody = true;
      g.add(tank);
      targets.push(tank);

      // Stepped Rider & Pillion Seat + Angular Tail Cowl
      var seatStations = [
        [0.08, 0.13, 0.75, 0.85],
        [0.42, 0.14, 0.75, 0.84],
        [0.68, 0.13, 0.78, 0.91],
        [0.98, 0.09, 0.82, 0.93],
      ].map(function (st) {
        return makeCabinRing(st[1], st[2], st[3], st[0]);
      });
      var seat = new THREE.Mesh(buildLoftedGeometry(seatStations), mats.trim);
      seat.userData.isBody = true;
      g.add(seat);
      targets.push(seat);

      // LED Front Headlamp Cowl & Tail Light
      var cowl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.18), mats.trim);
      cowl.position.set(0, 0.88, -0.78);
      cowl.rotation.x = 0.25;
      g.add(cowl);
      var hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.04), mats.headLed);
      hl.position.set(0, 0.88, -0.87);
      g.add(hl);

      var tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.06), mats.tailLed);
      tl.position.set(0, 0.88, 1.04);
      g.add(tl);

      g.scale.setScalar(1.36);
      addShadowPlane(g, 1.4, 3.0);
      return { group: g, targets: targets };
    }

    function buildTurntablePodium() {
      var pg = new THREE.Group();
      var base = new THREE.Mesh(
        new THREE.CylinderGeometry(3.05, 3.16, 0.08, 64),
        new THREE.MeshStandardMaterial({ color: 0x0e1015, metalness: 0.45, roughness: 0.65 })
      );
      base.position.y = -0.04;
      pg.add(base);

      var outerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.94, 2.97, 72),
        new THREE.MeshBasicMaterial({ color: 0xff4500, side: THREE.DoubleSide, transparent: true, opacity: 0.42 })
      );
      outerRing.rotation.x = -Math.PI / 2;
      outerRing.position.y = 0.004;
      pg.add(outerRing);

      var innerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.14, 2.155, 72),
        new THREE.MeshBasicMaterial({ color: 0x64748b, side: THREE.DoubleSide, transparent: true, opacity: 0.25 })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.003;
      pg.add(innerRing);
      return pg;
    }

    function rebuildVehicle(type) {
      if (!ready || !scene) return;
      curType = TS.normalizeVehicleId ? TS.normalizeVehicleId(type) : type || 'auto';
      if (vehicleGroup) {
        scene.remove(vehicleGroup);
        vehicleGroup.traverse(function (obj) {
          if (obj.geometry) obj.geometry.dispose();
        });
      }
      var mats = buildMaterials();
      var built = curType === 'moto' ? buildRealisticMotorcycle(mats) : buildRealisticFourWheel(curType, mats);
      vehicleGroup = built.group;
      pickTargets = built.targets;
      scene.add(vehicleGroup);
      bbox = new THREE.Box3().setFromObject(vehicleGroup);
      camState.targetY = curType === 'moto' ? 0.72 : 0.58;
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
          var px = bbox.min.x + ((pin.xPct || 50) / 100) * spanX;
          var pz = bbox.min.z + ((pin.yPct || 50) / 100) * spanZ;
          var estY = curType === 'moto' ? 0.85 : 1.15;
          v.set(px, estY, pz);
        }
        var ndc = v.clone().project(camera);
        var sx = (ndc.x * 0.5 + 0.5) * w;
        var sy = (-ndc.y * 0.5 + 0.5) * h;
        var visibleInFront = ndc.z < 1 && sx >= 0 && sx <= w && sy >= 0 && sy <= h;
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
      var dPhi = camState.targetPhi - camState.phi;
      var dRad = camState.targetRadius - camState.radius;
      var moving = Math.abs(dTheta) > 0.001 || Math.abs(dPhi) > 0.001 || Math.abs(dRad) > 0.004;

      if (!needsRender && !moving) return;
      needsRender = false;

      if (moving) {
        camState.theta += dTheta * 0.22;
        camState.phi += dPhi * 0.22;
        camState.radius += dRad * 0.22;
      } else {
        camState.theta = camState.targetTheta;
        camState.phi = camState.targetPhi;
        camState.radius = camState.targetRadius;
      }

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
      markDirty();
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

      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.5));
      if (THREE.ACESFilmicToneMapping !== undefined) {
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
      }
      if (THREE.sRGBEncoding !== undefined) {
        renderer.outputEncoding = THREE.sRGBEncoding;
      }

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0c0e13);
      scene.fog = new THREE.Fog(0x0c0e13, 12, 24);

      var envMap = buildStudioEnvMap();
      if (envMap) scene.environment = envMap;

      var hemi = new THREE.HemisphereLight(0xf8fafc, 0x10141c, 0.42);
      scene.add(hemi);
      var key = new THREE.DirectionalLight(0xffffff, 1.0);
      key.position.set(5, 9, -4);
      scene.add(key);
      var rim = new THREE.DirectionalLight(0xbfdbfe, 0.52);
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
        camState.targetRadius = 7.0;
      } else if (id === 'side') {
        camState.targetTheta = Math.PI * 0.5;
        camState.targetPhi = 1.26;
        camState.targetRadius = 7.6;
      } else if (id === 'rear') {
        camState.targetTheta = 0;
        camState.targetPhi = 1.24;
        camState.targetRadius = 7.0;
      } else if (id === 'top') {
        camState.targetTheta = 0;
        camState.targetPhi = 0.06;
        camState.targetRadius = 8.4;
      } else {
        camState.targetTheta = Math.PI - 0.66;
        camState.targetPhi = 1.13;
        camState.targetRadius = 7.4;
      }
      markDirty();
    }

    function orbitBy(dTheta, dPhi) {
      camState.targetTheta += dTheta;
      camState.targetPhi = Math.max(0.06, Math.min(1.42, camState.targetPhi + dPhi));
      markDirty();
    }

    function zoomBy(deltaFactor) {
      camState.targetRadius = Math.max(3.4, Math.min(11.0, camState.targetRadius + deltaFactor));
      markDirty();
    }

    function getZoomScale() {
      return Number((7.4 / Math.max(3.4, camState.targetRadius)).toFixed(1));
    }

    function resetView() {
      setPreset('3/4');
    }

    function setPaint(hex) {
      curPaint = hex || TS.PAINT_SWATCHES[0].hex;
      if (paintMat) paintMat.color.set(curPaint);
      markDirty();
    }

    function setVehicle(type) {
      rebuildVehicle(type);
      markDirty();
    }

    function setPins(pins) {
      pinsSource = Array.isArray(pins) ? pins : [];
      projectPins();
      markDirty();
    }

    function setVisible(flag) {
      isVisible = !!flag;
      if (isVisible) {
        resize();
        markDirty();
      }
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
