/* 3D Office Scene Module (Three.js + 2D Lite Fallback) — Phase 3 Dhaka Office Props */
(function (global) {
  function createOffice3D(container) {
    if (!container) return null;

    var hasWebGL = typeof global.THREE !== 'undefined';
    var liteMode = !hasWebGL;
    var rafId = 0;
    var running = false;

    var canvas2d = document.createElement('canvas');
    canvas2d.style.cssText = 'width:100%;height:100%;display:none;border-radius:inherit;';
    container.appendChild(canvas2d);
    var ctx2d = canvas2d.getContext('2d');

    var scene, camera, renderer;
    var playerGroup, bossGroup, ceilingFanGroup, sweatGroup;
    var mdDoorMeshes = [];
    var currentDhoirjo = 70;
    var bossSpeed = 0.9;
    var bossAmp = 1.4;
    var mdAlertActive = false;
    var bossCooldownUntil = 0;
    var onBossHitCb = null;
    var onStationTriggerCb = null;
    var joyVec = { x: 0, z: 0 };
    var keyState = { up: false, down: false, left: false, right: false };
    var floorMesh = null;
    var playerPos = { x: 0, z: 2.2 };
    var targetPos = { x: 0, z: 2.2 };
    var bossPos = { x: -2.8, z: -1.8 };
    var stations = [
      { id: 'kaj', label: 'KAJ', x: 0, z: -2.4, color: '#0E7C7B' },
      { id: 'cha', label: 'CHA', x: -4.8, z: 1.6, color: '#2FA84F' },
      { id: 'tel', label: 'TEL / HR', x: 4.8, z: 1.4, color: '#E93A7D' },
      { id: 'md', label: 'MD LIFT', x: 4.5, z: -4.6, color: '#FF9F1C' },
    ];

    function initWebGL() {
      if (!hasWebGL) return false;
      try {
        var THREE = global.THREE;
        scene = new THREE.Scene();
        scene.background = new THREE.Color('#FFF3DC');

        var w = Math.max(container.clientWidth || 640, 300);
        var h = Math.max(container.clientHeight || 360, 220);
        var aspect = w / h;
        var fov = aspect < 1 ? 56 : 44;

        camera = new THREE.PerspectiveCamera(fov, aspect, 0.5, 60);
        camera.position.set(0, 9.2, 11.2);
        camera.lookAt(0, 0.3, -0.6);

        renderer = new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
        renderer.setSize(w, h);
        renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;border-radius:inherit;';
        container.appendChild(renderer.domElement);

        var hemi = new THREE.HemisphereLight('#FFFBF2', '#D8C7A8', 0.95);
        scene.add(hemi);
        var dir = new THREE.DirectionalLight('#FFFFFF', 0.78);
        dir.position.set(6, 12, 8);
        scene.add(dir);

        // Floor + subtle grid (no foreground wall)
        floorMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(16, 12),
          new THREE.MeshLambertMaterial({ color: '#F3E5C8' }),
        );
        floorMesh.rotation.x = -Math.PI / 2;
        scene.add(floorMesh);

        // Woven Dhaka geometric center rug (echoes hero.webp)
        var rugColors = ['#E93A7D', '#0E7C7B', '#FF9F1C', '#2FA84F'];
        rugColors.forEach(function (col, idx) {
          var strip = new THREE.Mesh(
            new THREE.PlaneGeometry(5.6, 0.85),
            new THREE.MeshLambertMaterial({ color: col }),
          );
          strip.rotation.x = -Math.PI / 2;
          strip.position.set(0, 0.015, -0.5 + (idx - 1.5) * 0.85);
          scene.add(strip);
        });

        var grid = new THREE.GridHelper(14, 14, '#241E33', '#D6C4A3');
        grid.position.y = 0.02;
        scene.add(grid);

        var wallMat = new THREE.MeshLambertMaterial({ color: '#FFFBF2' });
        var trimMat = new THREE.MeshLambertMaterial({ color: '#241E33' });

        var backWall = new THREE.Mesh(new THREE.BoxGeometry(16, 3.0, 0.3), wallMat);
        backWall.position.set(0, 1.5, -6);
        scene.add(backWall);

        var leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.0, 12), wallMat);
        leftWall.position.set(-8, 1.5, 0);
        scene.add(leftWall);

        var rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.0, 12), wallMat);
        rightWall.position.set(8, 1.5, 0);
        scene.add(rightWall);

        // Rickshaw-inspired wall art on back wall
        var artFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 0.08), trimMat);
        artFrame.position.set(-4.3, 1.8, -5.82);
        scene.add(artFrame);
        var artInner = new THREE.Mesh(
          new THREE.BoxGeometry(2.3, 0.95, 0.1),
          new THREE.MeshLambertMaterial({ color: '#E93A7D' }),
        );
        artInner.position.set(-4.3, 1.8, -5.8);
        scene.add(artInner);
        var artGold = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.55, 0.12),
          new THREE.MeshLambertMaterial({ color: '#F5B301' }),
        );
        artGold.position.set(-4.3, 1.8, -5.79);
        scene.add(artGold);

        // Sunlit Dhaka Skyline Window overlooking teal rooftops & afternoon sky
        var winFrame = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.85, 0.08), trimMat);
        winFrame.position.set(0, 1.72, -5.82);
        scene.add(winFrame);
        var winSky = new THREE.Mesh(
          new THREE.BoxGeometry(3.9, 1.55, 0.1),
          new THREE.MeshBasicMaterial({ color: '#7DD3FC' }),
        );
        winSky.position.set(0, 1.72, -5.80);
        scene.add(winSky);
        var bldgSpec = [
          [-1.4, 0.65, 0.45, '#0E7C7B'],
          [-0.8, 0.95, 0.52, '#2FA84F'],
          [-0.15, 0.72, 0.48, '#D97757'],
          [0.5, 1.05, 0.55, '#0E7490'],
          [1.2, 0.68, 0.5, '#F59E0B'],
        ];
        bldgSpec.forEach(function (b) {
          var mesh = new THREE.Mesh(
            new THREE.BoxGeometry(b[2], b[1], 0.12),
            new THREE.MeshBasicMaterial({ color: b[3] }),
          );
          mesh.position.set(b[0], 0.95 + b[1] * 0.5, -5.78);
          scene.add(mesh);
        });
        var winMullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.65, 0.13), trimMat);
        winMullion.position.set(0, 1.72, -5.76);
        scene.add(winMullion);

        // 1. KAJ Workstation (desk + monitor + file stack)
        var kajGroup = new THREE.Group();
        kajGroup.position.set(0, 0, -2.4);
        var deskTop = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.14, 1.15),
          new THREE.MeshLambertMaterial({ color: '#0E7C7B' }),
        );
        deskTop.position.y = 0.78;
        kajGroup.add(deskTop);
        var deskBase = new THREE.Mesh(
          new THREE.BoxGeometry(1.9, 0.74, 0.95),
          new THREE.MeshLambertMaterial({ color: '#241E33' }),
        );
        deskBase.position.y = 0.37;
        kajGroup.add(deskBase);
        var monitor = new THREE.Mesh(
          new THREE.BoxGeometry(0.85, 0.52, 0.08),
          new THREE.MeshLambertMaterial({ color: '#111827' }),
        );
        monitor.position.set(0, 1.18, -0.2);
        kajGroup.add(monitor);
        var screen = new THREE.Mesh(
          new THREE.BoxGeometry(0.75, 0.42, 0.09),
          new THREE.MeshLambertMaterial({ color: '#60A5FA' }),
        );
        screen.position.set(0, 1.18, -0.19);
        kajGroup.add(screen);
        // Stack of files
        var fileColors = ['#FF9F1C', '#E93A7D', '#FFFBF2'];
        fileColors.forEach(function (col, idx) {
          var f = new THREE.Mesh(
            new THREE.BoxGeometry(0.36, 0.08, 0.28),
            new THREE.MeshLambertMaterial({ color: col }),
          );
          f.position.set(0.65, 0.89 + idx * 0.085, 0.1);
          kajGroup.add(f);
        });
        scene.add(kajGroup);

        // 2. CHA Corner (counter + kettle + 2 cups)
        var chaGroup = new THREE.Group();
        chaGroup.position.set(-4.8, 0, 1.6);
        var counter = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, 0.85, 1.0),
          new THREE.MeshLambertMaterial({ color: '#2FA84F' }),
        );
        counter.position.y = 0.425;
        chaGroup.add(counter);
        var kettle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.22, 0.36, 12),
          new THREE.MeshLambertMaterial({ color: '#E2E8F0' }),
        );
        kettle.position.set(-0.35, 1.03, 0);
        chaGroup.add(kettle);
        [-0.05, 0.35].forEach(function (cx) {
          var cup = new THREE.Mesh(
            new THREE.CylinderGeometry(0.09, 0.07, 0.16, 10),
            new THREE.MeshLambertMaterial({ color: '#FFFBF2' }),
          );
          cup.position.set(cx, 0.93, 0.15);
          chaGroup.add(cup);
        });
        scene.add(chaGroup);

        // 3. TEL / HR Desk (desk + marigold nameplate)
        var telGroup = new THREE.Group();
        telGroup.position.set(4.8, 0, 1.4);
        var hrDesk = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 0.82, 1.0),
          new THREE.MeshLambertMaterial({ color: '#E93A7D' }),
        );
        hrDesk.position.y = 0.41;
        telGroup.add(hrDesk);
        var nameplate = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.2, 0.14),
          new THREE.MeshLambertMaterial({ color: '#FF9F1C' }),
        );
        nameplate.position.set(0, 0.92, 0.32);
        telGroup.add(nameplate);
        scene.add(telGroup);

        // 4. MD Sir's Glass Cabin & Elevator Doors
        var mdGroup = new THREE.Group();
        mdGroup.position.set(4.5, 0, -5.4);
        var liftFrame = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 2.5, 0.35),
          new THREE.MeshLambertMaterial({ color: '#241E33' }),
        );
        liftFrame.position.y = 1.25;
        mdGroup.add(liftFrame);
        [-0.52, 0.52].forEach(function (dx) {
          var door = new THREE.Mesh(
            new THREE.BoxGeometry(0.96, 2.2, 0.38),
            new THREE.MeshLambertMaterial({ color: '#F5B301' }),
          );
          door.position.set(dx, 1.15, 0.04);
          mdDoorMeshes.push(door);
          mdGroup.add(door);
        });
        scene.add(mdGroup);

        // Potted Monstera Plants in back corners
        [-6.6, 6.6].forEach(function (px) {
          var pot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.2, 0.45, 10),
            new THREE.MeshLambertMaterial({ color: '#C2410C' }),
          );
          pot.position.set(px, 0.225, -4.9);
          scene.add(pot);
          var foliage = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.48, 0),
            new THREE.MeshLambertMaterial({ color: '#2FA84F' }),
          );
          foliage.position.set(px, 0.72, -4.9);
          scene.add(foliage);
        });

        // Overhead Ceiling Fan
        ceilingFanGroup = new THREE.Group();
        ceilingFanGroup.position.set(0, 4.3, -0.5);
        var hub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12),
          trimMat,
        );
        ceilingFanGroup.add(hub);
        for (var b = 0; b < 3; b++) {
          var blade = new THREE.Mesh(
            new THREE.BoxGeometry(1.5, 0.04, 0.22),
            new THREE.MeshLambertMaterial({ color: '#FFFBF2' }),
          );
          blade.rotation.y = (b * Math.PI * 2) / 3;
          blade.position.set(Math.cos(blade.rotation.y) * 0.75, 0, -Math.sin(blade.rotation.y) * 0.75);
          ceilingFanGroup.add(blade);
        }
        scene.add(ceilingFanGroup);

        // Player & Boss Avatars
        playerGroup = buildAvatar('#E93A7D', '#241E33');
        playerGroup.position.set(playerPos.x, 0, playerPos.z);
        sweatGroup = new THREE.Group();
        [-0.32, 0.32].forEach(function (sx) {
          var drop = new THREE.Mesh(
            new THREE.SphereGeometry(0.08, 8, 8),
            new THREE.MeshLambertMaterial({ color: '#38BDF8' }),
          );
          drop.position.set(sx, 1.72, 0.12);
          sweatGroup.add(drop);
        });
        sweatGroup.visible = currentDhoirjo < 30;
        playerGroup.add(sweatGroup);
        scene.add(playerGroup);

        bossGroup = buildAvatar('#241E33', '#0E7C7B');
        bossGroup.position.set(bossPos.x, 0, bossPos.z);
        scene.add(bossGroup);

        return true;
      } catch {
        liteMode = true;
        return false;
      }
    }

    function buildAvatar(shirtHex, pantsHex) {
      var THREE = global.THREE;
      var g = new THREE.Group();
      var body = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.85, 0.4),
        new THREE.MeshLambertMaterial({ color: shirtHex }),
      );
      body.position.y = 0.9;
      g.add(body);

      var head = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.46, 0.46),
        new THREE.MeshLambertMaterial({ color: '#F4C7A1' }),
      );
      head.position.y = 1.62;
      g.add(head);

      var legs = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.48, 0.36),
        new THREE.MeshLambertMaterial({ color: pantsHex }),
      );
      legs.position.y = 0.24;
      g.add(legs);
      return g;
    }

    function resize() {
      var w = Math.max(container.clientWidth || 640, 300);
      var h = Math.max(container.clientHeight || 360, 220);
      if (renderer && camera) {
        var aspect = w / h;
        camera.fov = aspect < 1 ? 56 : 44;
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
      if (canvas2d) {
        var dpr = Math.min(global.devicePixelRatio || 1, 2);
        canvas2d.width = Math.round(w * dpr);
        canvas2d.height = Math.round(h * dpr);
      }
    }

    function render2DLite(t) {
      if (!ctx2d) return;
      var w = canvas2d.width;
      var h = canvas2d.height;
      ctx2d.clearRect(0, 0, w, h);
      ctx2d.fillStyle = '#F3E5C8';
      ctx2d.fillRect(0, 0, w, h);

      var toX = function (x) { return ((x + 8) / 16) * w; };
      var toY = function (z) { return ((z + 6) / 12) * h; };

      ctx2d.strokeStyle = 'rgba(36, 30, 51, 0.1)';
      ctx2d.lineWidth = 1;
      for (var gx = -6; gx <= 6; gx += 2) {
        ctx2d.beginPath();
        ctx2d.moveTo(toX(gx), 0);
        ctx2d.lineTo(toX(gx), h);
        ctx2d.stroke();
      }
      for (var gz = -4; gz <= 4; gz += 2) {
        ctx2d.beginPath();
        ctx2d.moveTo(0, toY(gz));
        ctx2d.lineTo(w, toY(gz));
        ctx2d.stroke();
      }

      stations.forEach(function (st) {
        var sx = toX(st.x);
        var sy = toY(st.z);
        ctx2d.fillStyle = st.color;
        ctx2d.strokeStyle = '#241E33';
        ctx2d.lineWidth = 2;
        ctx2d.fillRect(sx - 34, sy - 16, 68, 32);
        ctx2d.strokeRect(sx - 34, sy - 16, 68, 32);
        ctx2d.fillStyle = st.id === 'md' ? '#241E33' : '#FFFFFF';
        ctx2d.font = 'bold 11px sans-serif';
        ctx2d.textAlign = 'center';
        ctx2d.fillText(st.label, sx, sy + 4);
      });

      var bx = toX(bossPos.x + Math.sin(t * 0.9) * 1.4);
      var by = toY(bossPos.z);
      ctx2d.fillStyle = '#241E33';
      ctx2d.beginPath();
      ctx2d.arc(bx, by, 13, 0, Math.PI * 2);
      ctx2d.fill();

      var px = toX(playerPos.x);
      var py = toY(playerPos.z);
      ctx2d.fillStyle = '#E93A7D';
      ctx2d.beginPath();
      ctx2d.arc(px, py, 13, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.strokeStyle = '#241E33';
      ctx2d.stroke();
      if (currentDhoirjo < 30) {
        ctx2d.fillStyle = '#38BDF8';
        ctx2d.beginPath();
        ctx2d.arc(px + 14, py - 10, 4, 0, Math.PI * 2);
        ctx2d.fill();
      }
    }

    function tick(now) {
      if (!running) return;
      rafId = global.requestAnimationFrame(tick);
      var t = (now || 0) * 0.001;

      var mvX = joyVec.x + (keyState.right ? 1 : 0) - (keyState.left ? 1 : 0);
      var mvZ = joyVec.z + (keyState.down ? 1 : 0) - (keyState.up ? 1 : 0);
      if (mvX !== 0 || mvZ !== 0) {
        var len = Math.hypot(mvX, mvZ) || 1;
        targetPos.x = Math.max(-6.6, Math.min(6.6, targetPos.x + (mvX / len) * 0.14));
        targetPos.z = Math.max(-4.2, Math.min(4.5, targetPos.z + (mvZ / len) * 0.14));
      }

      playerPos.x += (targetPos.x - playerPos.x) * 0.16;
      playerPos.z += (targetPos.z - playerPos.z) * 0.16;

      var bxNow = bossPos.x + Math.sin(t * bossSpeed) * bossAmp;
      var distBoss = Math.hypot(playerPos.x - bxNow, playerPos.z - bossPos.z);
      if (onBossHitCb && distBoss < 1.15 && (now || 0) > bossCooldownUntil) {
        bossCooldownUntil = (now || 0) + 2000;
        targetPos.z = Math.min(4.2, playerPos.z + 1.5);
        onBossHitCb();
      }

      if (!liteMode && renderer && scene && camera) {
        if (ceilingFanGroup) {
          ceilingFanGroup.rotation.y = t * 2.4;
        }
        if (bossGroup) {
          bossGroup.position.x = bxNow;
        }
        if (mdDoorMeshes.length) {
          var doorHex = mdAlertActive && Math.floor(t * 6) % 2 === 0 ? '#E93A7D' : '#F5B301';
          mdDoorMeshes.forEach(function (m) { m.material.color.set(doorHex); });
        }
        if (playerGroup) {
          playerGroup.position.x = playerPos.x;
          playerGroup.position.z = playerPos.z;
          playerGroup.position.y = Math.abs(Math.sin(t * 2.2)) * 0.05;
        }
        if (sweatGroup) {
          sweatGroup.visible = currentDhoirjo < 30;
          if (sweatGroup.visible) {
            sweatGroup.position.y = Math.sin(t * 8) * 0.06;
          }
        }
        renderer.render(scene, camera);
      } else {
        render2DLite(t);
      }
    }

    function setLiteMode(next) {
      liteMode = Boolean(next) || !renderer;
      if (renderer && renderer.domElement) {
        renderer.domElement.style.display = liteMode ? 'none' : 'block';
      }
      if (canvas2d) {
        canvas2d.style.display = liteMode ? 'block' : 'none';
      }
      resize();
      return liteMode;
    }

    var webglOk = initWebGL();
    setLiteMode(!webglOk);
    resize();
    global.addEventListener('resize', resize);

    running = true;
    rafId = global.requestAnimationFrame(tick);

    function setDhoirjo(val) {
      currentDhoirjo = Number(val) || 0;
      if (sweatGroup) sweatGroup.visible = currentDhoirjo < 30;
    }

    function focusStation(stationId) {
      var st = stations.find(function (s) { return s.id === stationId; });
      if (st) {
        targetPos.x = st.x;
        targetPos.z = st.z + 1.35;
      }
    }

    function setDifficulty(rank) {
      var r = Math.max(0, Number(rank) || 0);
      bossSpeed = 0.9 + r * 0.14;
      bossAmp = 1.4 + Math.min(1.2, r * 0.12);
    }

    function setMdAlert(active) {
      mdAlertActive = Boolean(active);
    }

    function setOnBossHit(fn) {
      onBossHitCb = typeof fn === 'function' ? fn : null;
    }

    function setOnStationTrigger(fn) {
      onStationTriggerCb = typeof fn === 'function' ? fn : null;
    }

    function setJoystickVector(vx, vz) {
      joyVec.x = Number(vx) || 0;
      joyVec.z = Number(vz) || 0;
    }

    function getNearestStation() {
      var best = stations[0];
      var bestD = Infinity;
      stations.forEach(function (st) {
        if (st.id === 'md') return;
        var d = Math.hypot(playerPos.x - st.x, playerPos.z - st.z);
        if (d < bestD) { bestD = d; best = st; }
      });
      return best;
    }

    function triggerNearest() {
      var st = getNearestStation();
      if (onStationTriggerCb && st) onStationTriggerCb(st.id);
    }

    function handlePointerTap(clientX, clientY) {
      var rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      if (!liteMode && camera && floorMesh && typeof global.THREE !== 'undefined') {
        var ndc = new global.THREE.Vector2(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          -((clientY - rect.top) / rect.height) * 2 + 1,
        );
        var raycaster = new global.THREE.Raycaster();
        raycaster.setFromCamera(ndc, camera);
        var hits = raycaster.intersectObject(floorMesh);
        if (hits && hits.length > 0) {
          targetPos.x = Math.max(-6.6, Math.min(6.6, hits[0].point.x));
          targetPos.z = Math.max(-4.2, Math.min(4.5, hits[0].point.z));
        }
      } else {
        var nx = ((clientX - rect.left) / rect.width) * 16 - 8;
        var nz = ((clientY - rect.top) / rect.height) * 12 - 6;
        targetPos.x = Math.max(-6.6, Math.min(6.6, nx));
        targetPos.z = Math.max(-4.2, Math.min(4.5, nz));
      }
    }

    function onKeyDown(e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      var k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keyState.up = true;
      if (k === 's' || e.key === 'ArrowDown') keyState.down = true;
      if (k === 'a' || e.key === 'ArrowLeft') keyState.left = true;
      if (k === 'd' || e.key === 'ArrowRight') keyState.right = true;
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        triggerNearest();
      }
    }

    function onKeyUp(e) {
      var k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keyState.up = false;
      if (k === 's' || e.key === 'ArrowDown') keyState.down = false;
      if (k === 'a' || e.key === 'ArrowLeft') keyState.left = false;
      if (k === 'd' || e.key === 'ArrowRight') keyState.right = false;
    }

    function onContainerPointer(e) {
      handlePointerTap(e.clientX, e.clientY);
    }

    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);
    container.addEventListener('pointerdown', onContainerPointer);

    return {
      setLiteMode: setLiteMode,
      isLiteMode: function () { return liteMode; },
      setDhoirjo: setDhoirjo,
      focusStation: focusStation,
      setMdAlert: setMdAlert,
      setOnBossHit: setOnBossHit,
      setOnStationTrigger: setOnStationTrigger,
      setJoystickVector: setJoystickVector,
      triggerNearest: triggerNearest,
      setDifficulty: setDifficulty,
      resize: resize,
      destroy: function () {
        running = false;
        if (rafId) global.cancelAnimationFrame(rafId);
        global.removeEventListener('resize', resize);
        global.removeEventListener('keydown', onKeyDown);
        global.removeEventListener('keyup', onKeyUp);
        container.removeEventListener('pointerdown', onContainerPointer);
      },
    };
  }

  global.CorporateOffice3D = {
    version: 3,
    ready: typeof global.THREE !== 'undefined',
    create: createOffice3D,
  };
})(window);
