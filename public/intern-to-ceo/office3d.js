/* 3D Office Scene Module (Three.js + 2D Lite Fallback) — Phase 2 */
(function (global) {
  function createOffice3D(container) {
    if (!container) return null;

    var hasWebGL = typeof global.THREE !== 'undefined';
    var liteMode = !hasWebGL;
    var rafId = 0;
    var running = false;

    // 2D fallback canvas (always available for Lite mode or no-WebGL devices)
    var canvas2d = document.createElement('canvas');
    canvas2d.style.cssText = 'width:100%;height:100%;display:none;border-radius:inherit;';
    container.appendChild(canvas2d);
    var ctx2d = canvas2d.getContext('2d');

    var scene, camera, renderer;
    var playerGroup, bossGroup;
    var playerPos = { x: 0, z: 2.2 };
    var bossPos = { x: -3.2, z: -2.0 };
    var stations = [
      { id: 'kaj', label: 'KAJ', x: 0, z: -2.4, color: '#3b82f6' },
      { id: 'cha', label: 'CHA', x: -4.8, z: 1.6, color: '#2FA84F' },
      { id: 'tel', label: 'TEL / HR', x: 4.8, z: 1.4, color: '#E93A7D' },
      { id: 'md', label: 'MD LIFT', x: 4.5, z: -4.2, color: '#FF9F1C' },
    ];

    function initWebGL() {
      if (!hasWebGL) return false;
      try {
        scene = new global.THREE.Scene();
        scene.background = new global.THREE.Color('#FFF3DC');

        var w = Math.max(container.clientWidth || 640, 300);
        var h = Math.max(container.clientHeight || 360, 220);
        var aspect = w / h;
        // Widen FOV slightly on narrow portrait screens so the full office floor stays visible
        var fov = aspect < 1 ? 56 : 44;

        camera = new global.THREE.PerspectiveCamera(fov, aspect, 0.5, 60);
        camera.position.set(0, 9.2, 11.2);
        camera.lookAt(0, 0.3, -0.6);

        renderer = new global.THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
        renderer.setSize(w, h);
        renderer.domElement.style.cssText = 'width:100%;height:100%;display:block;border-radius:inherit;';
        container.appendChild(renderer.domElement);

        // Lighting
        var hemi = new global.THREE.HemisphereLight('#FFFBF2', '#D8C7A8', 0.95);
        scene.add(hemi);
        var dir = new global.THREE.DirectionalLight('#FFFFFF', 0.75);
        dir.position.set(6, 12, 8);
        scene.add(dir);

        // Pooled geometries & materials (no foreground partition wall -> zero lower-screen black band)
        var floorGeo = new global.THREE.PlaneGeometry(16, 12);
        var floorMat = new global.THREE.MeshLambertMaterial({ color: '#F3E5C8' });
        var floor = new global.THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        scene.add(floor);

        var grid = new global.THREE.GridHelper(14, 14, '#241E33', '#D6C4A3');
        grid.position.y = 0.01;
        scene.add(grid);

        var wallMat = new global.THREE.MeshLambertMaterial({ color: '#FFFBF2' });
        var backWall = new global.THREE.Mesh(new global.THREE.BoxGeometry(16, 2.8, 0.3), wallMat);
        backWall.position.set(0, 1.4, -6);
        scene.add(backWall);

        var leftWall = new global.THREE.Mesh(new global.THREE.BoxGeometry(0.3, 2.8, 12), wallMat);
        leftWall.position.set(-8, 1.4, 0);
        scene.add(leftWall);

        var rightWall = new global.THREE.Mesh(new global.THREE.BoxGeometry(0.3, 2.8, 12), wallMat);
        rightWall.position.set(8, 1.4, 0);
        scene.add(rightWall);

        // Station props
        var boxGeo = new global.THREE.BoxGeometry(1.6, 0.85, 1.1);
        stations.forEach(function (st) {
          var mat = new global.THREE.MeshLambertMaterial({ color: st.color });
          var mesh = new global.THREE.Mesh(boxGeo, mat);
          mesh.position.set(st.x, 0.425, st.z);
          scene.add(mesh);
        });

        // Player & Boss avatars
        playerGroup = buildAvatar('#E93A7D', '#241E33');
        playerGroup.position.set(playerPos.x, 0, playerPos.z);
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
      var g = new global.THREE.Group();
      var body = new global.THREE.Mesh(
        new global.THREE.BoxGeometry(0.65, 0.85, 0.4),
        new global.THREE.MeshLambertMaterial({ color: shirtHex }),
      );
      body.position.y = 0.9;
      g.add(body);

      var head = new global.THREE.Mesh(
        new global.THREE.BoxGeometry(0.46, 0.46, 0.46),
        new global.THREE.MeshLambertMaterial({ color: '#F4C7A1' }),
      );
      head.position.y = 1.62;
      g.add(head);

      var legs = new global.THREE.Mesh(
        new global.THREE.BoxGeometry(0.55, 0.48, 0.36),
        new global.THREE.MeshLambertMaterial({ color: pantsHex }),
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

      // Subtle floor grid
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
        ctx2d.fillRect(sx - 28, sy - 16, 56, 32);
        ctx2d.strokeRect(sx - 28, sy - 16, 56, 32);
        ctx2d.fillStyle = '#FFFFFF';
        ctx2d.font = 'bold 11px sans-serif';
        ctx2d.textAlign = 'center';
        ctx2d.fillText(st.label, sx, sy + 4);
      });

      // Boss & Player dots
      var bx = toX(bossPos.x + Math.sin(t * 0.9) * 1.4);
      var by = toY(bossPos.z);
      ctx2d.fillStyle = '#241E33';
      ctx2d.beginPath();
      ctx2d.arc(bx, by, 12, 0, Math.PI * 2);
      ctx2d.fill();

      var px = toX(playerPos.x);
      var py = toY(playerPos.z);
      ctx2d.fillStyle = '#E93A7D';
      ctx2d.beginPath();
      ctx2d.arc(px, py, 12, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.strokeStyle = '#241E33';
      ctx2d.stroke();
    }

    function tick(now) {
      if (!running) return;
      rafId = global.requestAnimationFrame(tick);
      var t = (now || 0) * 0.001;

      if (!liteMode && renderer && scene && camera) {
        if (bossGroup) {
          bossGroup.position.x = bossPos.x + Math.sin(t * 0.9) * 1.4;
        }
        if (playerGroup) {
          playerGroup.position.y = Math.abs(Math.sin(t * 2.2)) * 0.05;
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

    return {
      setLiteMode: setLiteMode,
      isLiteMode: function () { return liteMode; },
      resize: resize,
      destroy: function () {
        running = false;
        if (rafId) global.cancelAnimationFrame(rafId);
        global.removeEventListener('resize', resize);
      },
    };
  }

  global.CorporateOffice3D = {
    version: 2,
    ready: typeof global.THREE !== 'undefined',
    create: createOffice3D,
  };
})(window);
