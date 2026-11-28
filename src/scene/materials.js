import * as THREE from 'three';

function createCarbonFiberTextures() {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  // 2x2 twill carbon-fiber weave pattern
  const cell = 16;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const ix = (x / cell) | 0;
      const iy = (y / cell) | 0;
      const diag = (ix + iy) % 4;

      // Alternate warp/weft reflectance
      const isWarp = diag < 2;
      const grad = ctx.createLinearGradient(
        x,
        y,
        isWarp ? x + cell : x,
        isWarp ? y : y + cell
      );
      if (isWarp) {
        grad.addColorStop(0, '#10141c');
        grad.addColorStop(0.5, '#1d2430');
        grad.addColorStop(1, '#0e1218');
      } else {
        grad.addColorStop(0, '#0c1016');
        grad.addColorStop(0.5, '#171c26');
        grad.addColorStop(1, '#0b0e14');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cell, cell);

      // Subtle micro-fiber lines
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (isWarp) {
        ctx.moveTo(x, y + cell * 0.5);
        ctx.lineTo(x + cell, y + cell * 0.5);
      } else {
        ctx.moveTo(x + cell * 0.5, y);
        ctx.lineTo(x + cell * 0.5, y + cell);
      }
      ctx.stroke();

      // Roughness variation for satin clearcoat weave sheen
      rctx.fillStyle = isWarp ? '#5c5c5c' : '#8a8a8a';
      rctx.fillRect(x, y, cell, cell);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 4);

  return { map, roughnessMap };
}

function createBrushedTitaniumTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9aa5b4';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = 138 + Math.sin(y * 0.7) * 10 + (Math.random() - 0.5) * 26;
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    ctx.fillRect(0, y, size, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPcbTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#092226';
  ctx.fillRect(0, 0, size, size);

  // Subtle etched copper trace network
  ctx.strokeStyle = '#114449';
  ctx.lineWidth = 2;
  for (let i = 16; i < size; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 12);
    ctx.lineTo(i, size - 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(12, i);
    ctx.lineTo(size - 12, i);
    ctx.stroke();
  }

  // Diagonal bus traces
  ctx.strokeStyle = '#15585e';
  ctx.lineWidth = 1.5;
  for (let i = 32; i < size - 32; i += 32) {
    ctx.beginPath();
    ctx.moveTo(24, i);
    ctx.lineTo(i, 24);
    ctx.stroke();
  }

  // Gold solder corner pads
  ctx.fillStyle = '#d4a63a';
  const corners = [
    [20, 20],
    [size - 20, 20],
    [20, size - 20],
    [size - 20, size - 20]
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRotorBlurTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Concentric aerodynamic disc gradient
  const radial = ctx.createRadialGradient(c, c, size * 0.08, c, c, size * 0.49);
  radial.addColorStop(0.0, 'rgba(56, 189, 248, 0.0)');
  radial.addColorStop(0.25, 'rgba(148, 163, 184, 0.06)');
  radial.addColorStop(0.78, 'rgba(56, 189, 248, 0.12)');
  radial.addColorStop(0.93, 'rgba(56, 189, 248, 0.24)');
  radial.addColorStop(0.98, 'rgba(255, 90, 31, 0.18)');
  radial.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');

  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.arc(c, c, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  // Subtle swept arc streaks
  ctx.strokeStyle = 'rgba(200, 235, 255, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const start = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.arc(c, c, size * (0.28 + (i % 3) * 0.08), start, start + 0.75);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDroneMaterialSet() {
  const carbonTex = createCarbonFiberTextures();
  const titaniumTex = createBrushedTitaniumTexture();
  const pcbTex = createPcbTexture();
  const rotorBlurTex = createRotorBlurTexture();

  const carbon = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    map: carbonTex.map,
    roughnessMap: carbonTex.roughnessMap,
    roughness: 0.44,
    metalness: 0.22
  });

  const carbonDark = new THREE.MeshStandardMaterial({
    color: 0x131720,
    map: carbonTex.map,
    roughnessMap: carbonTex.roughnessMap,
    roughness: 0.56,
    metalness: 0.16
  });

  const titanium = new THREE.MeshStandardMaterial({
    color: 0x9aa6b8,
    map: titaniumTex,
    metalness: 0.88,
    roughness: 0.26
  });

  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    metalness: 0.82,
    roughness: 0.34
  });

  const copper = new THREE.MeshStandardMaterial({
    color: 0xd97336,
    metalness: 0.94,
    roughness: 0.22
  });

  const signalOrange = new THREE.MeshStandardMaterial({
    color: 0xff5a1f,
    metalness: 0.42,
    roughness: 0.34,
    emissive: 0xff5a1f,
    emissiveIntensity: 0.16
  });

  const aeroCyan = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.25,
    roughness: 0.25,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45
  });

  const pcb = new THREE.MeshStandardMaterial({
    color: 0x164a4f,
    map: pcbTex,
    roughness: 0.45,
    metalness: 0.25
  });

  const gold = new THREE.MeshStandardMaterial({
    color: 0xe6b447,
    metalness: 0.92,
    roughness: 0.22
  });

  const icBlack = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.52,
    metalness: 0.12
  });

  const rubber = new THREE.MeshStandardMaterial({
    color: 0x171a21,
    roughness: 0.88,
    metalness: 0.04
  });

  const batteryWrap = new THREE.MeshStandardMaterial({
    color: 0x1a202c,
    roughness: 0.58,
    metalness: 0.18
  });

  const propBlade = new THREE.MeshPhysicalMaterial({
    color: 0x8bb8d4,
    metalness: 0.12,
    roughness: 0.16,
    transparent: true,
    opacity: 0.56,
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const rotorBlur = new THREE.MeshBasicMaterial({
    map: rotorBlurTex,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const lensGlass = new THREE.MeshPhysicalMaterial({
    color: 0x0e2a47,
    metalness: 0.1,
    roughness: 0.06,
    clearcoat: 1.0,
    reflectivity: 1.0,
    emissive: 0x104468,
    emissiveIntensity: 0.35
  });

  const navOrangeLed = new THREE.MeshStandardMaterial({
    color: 0xff5a1f,
    emissive: 0xff5a1f,
    emissiveIntensity: 1.8,
    roughness: 0.2
  });

  const navCyanLed = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.8,
    roughness: 0.2
  });

  const allMaterials = [
    carbon,
    carbonDark,
    titanium,
    gunmetal,
    copper,
    signalOrange,
    aeroCyan,
    pcb,
    gold,
    icBlack,
    rubber,
    batteryWrap,
    propBlade,
    rotorBlur,
    lensGlass,
    navOrangeLed,
    navCyanLed
  ];

  const textures = [
    carbonTex.map,
    carbonTex.roughnessMap,
    titaniumTex,
    pcbTex,
    rotorBlurTex
  ];

  return {
    carbon,
    carbonDark,
    titanium,
    gunmetal,
    copper,
    signalOrange,
    aeroCyan,
    pcb,
    gold,
    icBlack,
    rubber,
    batteryWrap,
    propBlade,
    rotorBlur,
    lensGlass,
    navOrangeLed,
    navCyanLed,
    allMaterials,
    textures
  };
}
