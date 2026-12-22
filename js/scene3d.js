/* ==========================================================
   SIGNALVERSE 3D — Three.js Scene Engine
   Renders Landing, Tower Missions (01-03), Satellite (04),
   and Interactive Node Network (05).
   ========================================================== */

window.Scene3D = (function () {
  let scene, camera, renderer, container;
  let currentMode = 'landing';
  let paused = false;
  let elapsed = 0;
  let lastTime = 0;

  // Groups
  let starField, gridFloor;
  let towerGroup, waveLine, waveLine2, waveGlowLine;
  let satGroup, earthMesh, satelliteMesh, satBeam;
  let networkGroup, networkNodes = [], networkLinks = [];

  // Shared sim params driven by app.js
  const params = {
    amplitude: 1.6,
    frequency: 3.0,
    noise: 0.0,
    attenuation: 0.12,
    damping: 0.0,
    satellitePower: 1.0
  };

  // Callbacks
  let onNodeRestored = null;

  // Raycaster for Mission 05
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function init() {
    container = document.getElementById('canvas-container');
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x030612, 0.018);

    camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 200);
    camera.position.set(0, 5.5, 18);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);

    // Lights
    scene.add(new THREE.AmbientLight(0x4060aa, 0.8));
    const p1 = new THREE.PointLight(0x00f0ff, 2.5, 60);
    p1.position.set(-10, 10, 10);
    scene.add(p1);
    const p2 = new THREE.PointLight(0xff2ebd, 2.2, 60);
    p2.position.set(10, 8, -6);
    scene.add(p2);

    buildEnvironment();
    buildTowerScene();
    buildSatelliteScene();
    buildNetworkScene();

    setMode('landing');

    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    lastTime = performance.now();
    animate();
  }

  function buildEnvironment() {
    // Starfield particles
    const starCount = 1200;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0x00f0ff),
      new THREE.Color(0xa855f7),
      new THREE.Color(0xff2ebd),
      new THREE.Color(0x93c5fd)
    ];

    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 120;
      positions[i * 3 + 1] = (Math.random() - 0.2) * 70;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 110;
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.85
    });
    starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // Cyberpunk grid floor
    gridFloor = new THREE.GridHelper(90, 45, 0x00f0ff, 0x1a2858);
    gridFloor.position.y = -3.8;
    gridFloor.material.transparent = true;
    gridFloor.material.opacity = 0.32;
    scene.add(gridFloor);
  }

  function createTower(x, colorHex) {
    const group = new THREE.Group();
    group.position.set(x, -3.8, 0);

    // Base platform
    const baseGeo = new THREE.CylinderGeometry(1.4, 2.0, 0.7, 6);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f1a3c,
      emissive: colorHex,
      emissiveIntensity: 0.25,
      metalness: 0.8,
      roughness: 0.25
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.35;
    group.add(base);

    // Spire
    const spireGeo = new THREE.CylinderGeometry(0.18, 0.85, 8.2, 6);
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0x152554,
      emissive: colorHex,
      emissiveIntensity: 0.4,
      wireframe: false,
      metalness: 0.7,
      roughness: 0.2
    });
    const spire = new THREE.Mesh(spireGeo, spireMat);
    spire.position.y = 4.6;
    group.add(spire);

    // Glow rings
    for (let i = 0; i < 3; i++) {
      const ringGeo = new THREE.TorusGeometry(0.95 - i * 0.18, 0.06, 12, 32);
      const ringMat = new THREE.MeshBasicMaterial({ color: colorHex });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 3.2 + i * 1.9;
      group.add(ring);
    }

    // Emitter orb
    const orbGeo = new THREE.SphereGeometry(0.42, 24, 24);
    const orbMat = new THREE.MeshBasicMaterial({ color: colorHex });
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.y = 8.9;
    group.add(orb);

    return group;
  }

  function buildTowerScene() {
    towerGroup = new THREE.Group();
    const leftTower = createTower(-8.5, 0x00f0ff);
    const rightTower = createTower(8.5, 0xff2ebd);
    towerGroup.add(leftTower, rightTower);

    // Primary wave line
    const segs = 120;
    const waveGeo = new THREE.BufferGeometry();
    waveGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segs + 1) * 3), 3));
    const waveMat = new THREE.LineBasicMaterial({ color: 0x00f0ff, linewidth: 2 });
    waveLine = new THREE.Line(waveGeo, waveMat);
    towerGroup.add(waveLine);

    // Secondary harmonic wave line
    const waveGeo2 = new THREE.BufferGeometry();
    waveGeo2.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segs + 1) * 3), 3));
    const waveMat2 = new THREE.LineBasicMaterial({ color: 0xff2ebd, transparent: true, opacity: 0.78 });
    waveLine2 = new THREE.Line(waveGeo2, waveMat2);
    towerGroup.add(waveLine2);

    // Envelope / energy guide beam
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segs + 1) * 3), 3));
    const glowMat = new THREE.LineBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.45 });
    waveGlowLine = new THREE.Line(glowGeo, glowMat);
    towerGroup.add(waveGlowLine);

    scene.add(towerGroup);
  }

  function buildSatelliteScene() {
    satGroup = new THREE.Group();

    // Earth
    const earthGeo = new THREE.SphereGeometry(3.4, 40, 40);
    const earthMat = new THREE.MeshStandardMaterial({
      color: 0x0d2b6b,
      emissive: 0x003366,
      emissiveIntensity: 0.55,
      wireframe: false,
      roughness: 0.5,
      metalness: 0.3
    });
    earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthMesh.position.set(0, -0.5, 0);
    satGroup.add(earthMesh);

    // Wireframe lat/lon overlay for futuristic holo look
    const wireGeo = new THREE.SphereGeometry(3.46, 20, 14);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      wireframe: true,
      transparent: true,
      opacity: 0.22
    });
    earthMesh.add(new THREE.Mesh(wireGeo, wireMat));

    // Atmosphere halo
    const atmoGeo = new THREE.SphereGeometry(3.85, 32, 32);
    const atmoMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.1,
      side: THREE.BackSide
    });
    earthMesh.add(new THREE.Mesh(atmoGeo, atmoMat));

    // Satellite
    satelliteMesh = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.7, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x00f0ff, emissiveIntensity: 0.4 })
    );
    const wingL = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.08, 0.6),
      new THREE.MeshBasicMaterial({ color: 0x3b82f6 })
    );
    wingL.position.x = -1.35;
    const wingR = wingL.clone();
    wingR.position.x = 1.35;
    satelliteMesh.add(body, wingL, wingR);
    satGroup.add(satelliteMesh);

    // Uplink beam
    const beamGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 2.9, 0),
      new THREE.Vector3(6, 4.5, 0)
    ]);
    satBeam = new THREE.Line(
      beamGeo,
      new THREE.LineBasicMaterial({ color: 0x22f59e, transparent: true, opacity: 0.9 })
    );
    satGroup.add(satBeam);

    scene.add(satGroup);
  }

  function buildNetworkScene() {
    networkGroup = new THREE.Group();
    const coords = [
      [-6.5, 2.8, 0],
      [-2.2, 4.2, -1.5],
      [2.6, 3.6, 0.8],
      [6.5, 1.8, -0.5],
      [-3.5, -0.4, 1.5],
      [3.2, -0.8, 1.2]
    ];

    networkNodes = coords.map((pos, idx) => {
      const online = idx < 2; // Start with only 2 online nodes
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.75, 0),
        new THREE.MeshStandardMaterial({
          color: online ? 0x00f0ff : 0xff2ebd,
          emissive: online ? 0x00f0ff : 0xff2ebd,
          emissiveIntensity: 0.65,
          metalness: 0.4,
          roughness: 0.2
        })
      );
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.userData = { index: idx, online };
      networkGroup.add(mesh);

      // Ring indicator
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.1, 0.04, 10, 28),
        new THREE.MeshBasicMaterial({ color: online ? 0x00f0ff : 0xff2ebd, transparent: true, opacity: 0.55 })
      );
      ring.rotation.x = Math.PI / 2;
      mesh.add(ring);
      mesh.userData.ring = ring;

      return mesh;
    });

    // Links between sequential nodes + cross links
    const pairs = [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 3], [1, 4], [2, 5]];
    networkLinks = pairs.map(([a, b]) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        networkNodes[a].position,
        networkNodes[b].position
      ]);
      const mat = new THREE.LineBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.15
      });
      const line = new THREE.Line(geo, mat);
      networkGroup.add(line);
      return { line, a, b };
    });

    updateNetworkLinks();
    scene.add(networkGroup);
  }

  function updateNetworkLinks() {
    networkLinks.forEach(({ line, a, b }) => {
      const bothOnline = networkNodes[a].userData.online && networkNodes[b].userData.online;
      line.material.color.setHex(bothOnline ? 0x00f0ff : 0xff2ebd);
      line.material.opacity = bothOnline ? 0.85 : 0.16;
    });
  }

  function resetNetwork() {
    networkNodes.forEach((node, idx) => {
      const online = idx < 2;
      node.userData.online = online;
      node.material.color.setHex(online ? 0x00f0ff : 0xff2ebd);
      node.material.emissive.setHex(online ? 0x00f0ff : 0xff2ebd);
      node.userData.ring.material.color.setHex(online ? 0x00f0ff : 0xff2ebd);
    });
    updateNetworkLinks();
  }

  function getNetworkOnlineCount() {
    return networkNodes.filter((n) => n.userData.online).length;
  }

  function setMode(mode) {
    currentMode = mode;
    towerGroup.visible = mode === 'landing' || mode === 'mission1' || mode === 'mission2' || mode === 'mission3';
    gridFloor.visible = towerGroup.visible || mode === 'network';
    satGroup.visible = mode === 'satellite';
    networkGroup.visible = mode === 'network';
  }

  function setParams(next) {
    Object.assign(params, next);
  }

  function setPaused(state) {
    paused = state;
  }

  function setOnNodeRestored(cb) {
    onNodeRestored = cb;
  }

  function onPointerDown(event) {
    if (currentMode !== 'network' || paused) return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);

    const hits = raycaster.intersectObjects(networkNodes, false);
    if (hits.length > 0) {
      const node = hits[0].object;
      if (!node.userData.online) {
        node.userData.online = true;
        node.material.color.setHex(0x00f0ff);
        node.material.emissive.setHex(0x00f0ff);
        node.userData.ring.material.color.setHex(0x00f0ff);
        updateNetworkLinks();
        if (onNodeRestored) onNodeRestored(getNetworkOnlineCount(), networkNodes.length);
      }
    }
  }

  function updateWaves(t) {
    const startX = -8.5;
    const endX = 8.5;
    const baseY = 5.1;
    const pos1 = waveLine.geometry.attributes.position.array;
    const pos2 = waveLine2.geometry.attributes.position.array;
    const posG = waveGlowLine.geometry.attributes.position.array;
    const segs = 120;

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const x = startX + (endX - startX) * u;
      const decay = Math.exp(-params.attenuation * u * 5);
      const noiseVal = params.noise > 0 ? Math.sin(u * 65 + t * 18) * params.noise * 1.4 : 0;
      const y1 = baseY + Math.sin(u * params.frequency * 4.5 - t * 5.2) * params.amplitude * decay + noiseVal;
      const y2 = baseY + Math.cos(u * params.frequency * 4.5 - t * 5.2) * params.amplitude * 0.72 * decay - noiseVal * 0.6;
      const z2 = Math.sin(u * params.frequency * 4.5 - t * 5.2) * 0.55 * decay;

      pos1[i * 3] = x;
      pos1[i * 3 + 1] = y1;
      pos1[i * 3 + 2] = 0;

      pos2[i * 3] = x;
      pos2[i * 3 + 1] = y2;
      pos2[i * 3 + 2] = z2;

      posG[i * 3] = x;
      posG[i * 3 + 1] = baseY + params.amplitude * decay;
      posG[i * 3 + 2] = 0;
    }

    waveLine.geometry.attributes.position.needsUpdate = true;
    waveLine2.geometry.attributes.position.needsUpdate = true;
    waveGlowLine.geometry.attributes.position.needsUpdate = true;
  }

  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (!paused) {
      elapsed += dt;
      starField.rotation.y += dt * 0.015;

      if (towerGroup.visible) {
        updateWaves(elapsed);
      }

      if (satGroup.visible) {
        earthMesh.rotation.y += dt * 0.22;
        const angle = elapsed * 0.55;
        satelliteMesh.position.set(Math.cos(angle) * 6.8, Math.sin(angle * 0.6) * 1.4 + 2.8, Math.sin(angle) * 5.2);
        satelliteMesh.lookAt(earthMesh.position);
        const pts = satBeam.geometry.attributes.position.array;
        pts[0] = 0;
        pts[1] = 2.7;
        pts[2] = 0;
        pts[3] = satelliteMesh.position.x;
        pts[4] = satelliteMesh.position.y;
        pts[5] = satelliteMesh.position.z;
        satBeam.geometry.attributes.position.needsUpdate = true;
        satBeam.material.color.setHex(params.satellitePower > 0.72 ? 0x22f59e : 0xff2ebd);
      }

      if (networkGroup.visible) {
        networkNodes.forEach((n, i) => {
          n.rotation.y += dt * (n.userData.online ? 1.4 : 0.6);
          n.position.y += Math.sin(elapsed * 2 + i) * 0.004;
        });
      }

      // Gentle camera sway
      const camX = Math.sin(elapsed * 0.22) * (currentMode === 'landing' ? 3.2 : 1.4);
      camera.position.x += (camX - camera.position.x) * 0.04;
      camera.lookAt(0, currentMode === 'satellite' ? 0.8 : 1.4, 0);
    }

    renderer.render(scene, camera);
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  return {
    init,
    setMode,
    setParams,
    setPaused,
    setOnNodeRestored,
    resetNetwork,
    getNetworkOnlineCount
  };
})();
