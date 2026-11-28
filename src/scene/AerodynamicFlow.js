import * as THREE from 'three';

/**
 * Coordinates two lightweight aerodynamic effects:
 * 1. Faint cyan downwash particles drifting beneath rotors in Hover/Flight.
 * 2. Dynamic helical airflow streamlines & vortex curves across rotor blades
 *    during the Sports Aerodynamics Analysis section [32% - 48%].
 */
export class AerodynamicFlow {
  constructor() {
    this.group = new THREE.Group();

    // Rotor local centers matching QuadcopterRig X-frame layout
    this.rotorOffsets = [
      new THREE.Vector3(-1.18, 0.14, 1.18),
      new THREE.Vector3(1.18, 0.14, 1.18),
      new THREE.Vector3(-1.18, 0.14, -1.18),
      new THREE.Vector3(1.18, 0.14, -1.18)
    ];

    this._initDownwashParticles();
    this._initStreamlines();
  }

  _initDownwashParticles() {
    this.particleCount = 180;
    const positions = new Float32Array(this.particleCount * 3);
    const velocities = new Float32Array(this.particleCount);
    const rotorIndex = new Uint8Array(this.particleCount);
    const radialAngle = new Float32Array(this.particleCount);
    const radialDist = new Float32Array(this.particleCount);

    for (let i = 0; i < this.particleCount; i++) {
      const rIdx = i % 4;
      rotorIndex[i] = rIdx;
      const angle = Math.random() * Math.PI * 2;
      const radius = 0.12 + Math.random() * 0.78;
      radialAngle[i] = angle;
      radialDist[i] = radius;
      velocities[i] = 1.0 + Math.random() * 1.25;

      const base = this.rotorOffsets[rIdx];
      const yOffset = Math.random() * 2.4;
      positions[i * 3] = base.x + Math.cos(angle) * radius;
      positions[i * 3 + 1] = base.y - yOffset;
      positions[i * 3 + 2] = base.z + Math.sin(angle) * radius;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    this.downwashMeta = { velocities, rotorIndex, radialAngle, radialDist };

    // Soft circular dot sprite generated procedurally
    const dotCanvas = document.createElement('canvas');
    dotCanvas.width = 32;
    dotCanvas.height = 32;
    const ctx = dotCanvas.getContext('2d');
    const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(56, 189, 248, 1.0)');
    grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.45)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);

    this.dotTex = new THREE.CanvasTexture(dotCanvas);

    this.downwashMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      map: this.dotTex,
      size: 0.07,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.downwashPoints = new THREE.Points(geom, this.downwashMat);
    this.group.add(this.downwashPoints);
  }

  _initStreamlines() {
    this.streamlineGroup = new THREE.Group();
    this.group.add(this.streamlineGroup);

    this.streamlines = [];
    this.curveSamples = 46;

    // Focus dynamic vortex & laminar inflow streamlines around the starboard
    // and port rotors, heavily concentrated on the front-right & rear-right rotors
    // showcased during [32% - 48%] Sports Aerodynamics Analysis.
    const configs = [
      // Right-front rotor helical tip vortices + inflow curves
      { rotor: 1, radius: 0.92, phaseOffset: 0.0, pitch: 1.4, color: 0x38bdf8 },
      { rotor: 1, radius: 0.88, phaseOffset: Math.PI, pitch: 1.4, color: 0x7dd3fc },
      { rotor: 1, radius: 0.62, phaseOffset: 0.8, pitch: 1.8, color: 0x38bdf8 },
      { rotor: 1, radius: 0.38, phaseOffset: 2.3, pitch: 2.1, color: 0x0ea5e9 },
      // Right-rear rotor streamlines
      { rotor: 3, radius: 0.9, phaseOffset: 0.5, pitch: 1.45, color: 0x38bdf8 },
      { rotor: 3, radius: 0.68, phaseOffset: 3.6, pitch: 1.75, color: 0x7dd3fc },
      // Left rotors subtle symmetry
      { rotor: 0, radius: 0.86, phaseOffset: 1.1, pitch: 1.4, color: 0x38bdf8 },
      { rotor: 2, radius: 0.86, phaseOffset: 2.6, pitch: 1.4, color: 0x38bdf8 }
    ];

    for (const cfg of configs) {
      const pts = new Float32Array(this.curveSamples * 3);
      const colors = new Float32Array(this.curveSamples * 3);
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      const line = new THREE.Line(geom, mat);
      line.frustumCulled = false;
      this.streamlineGroup.add(line);

      this.streamlines.push({
        line,
        geom,
        mat,
        baseColor: new THREE.Color(cfg.color),
        rotor: cfg.rotor,
        radius: cfg.radius,
        phaseOffset: cfg.phaseOffset,
        pitch: cfg.pitch
      });
    }

    // Wake boundary vortex ring lines around front-right rotor
    this.wakeRings = [];
    for (let i = 0; i < 3; i++) {
      const ringGeom = new THREE.RingGeometry(0.84, 0.865, 48);
      ringGeom.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      this.streamlineGroup.add(ring);
      this.wakeRings.push({ ring, mat: ringMat, phase: i / 3 });
    }
  }

  update(dt, elapsed, { downwashIntensity = 0.6, streamlineIntensity = 0.0, explodeFactor = 0.0 } = {}) {
    // 1. Update downwash particles
    const posAttr = this.downwashPoints.geometry.attributes.position;
    const arr = posAttr.array;
    const { velocities, rotorIndex, radialAngle, radialDist } = this.downwashMeta;

    // Account accurately for radial rotor spread (0.62 / 1.668 = 0.372) during exploded mode
    const smoothE = explodeFactor * explodeFactor * (3 - 2 * explodeFactor);
    const radialScale = 1 + smoothE * 0.372;

    for (let i = 0; i < this.particleCount; i++) {
      const idx = i * 3;
      const rIdx = rotorIndex[i];
      const base = this.rotorOffsets[rIdx];
      const baseY = base.y + smoothE * 0.94;

      arr[idx + 1] -= velocities[i] * dt * (1.2 + streamlineIntensity * 0.8);

      // Slight swirl below blades
      radialAngle[i] += (rIdx === 0 || rIdx === 3 ? 1 : -1) * dt * 2.2;
      const spread = Math.max(0, (baseY - arr[idx + 1]) * 0.14);
      const r = radialDist[i] + spread;

      arr[idx] = base.x * radialScale + Math.cos(radialAngle[i]) * r;
      arr[idx + 2] = base.z * radialScale + Math.sin(radialAngle[i]) * r;

      if (arr[idx + 1] < baseY - 2.35) {
        arr[idx + 1] = baseY + 0.12 + Math.random() * 0.18;
      }
    }
    posAttr.needsUpdate = true;
    this.downwashMat.opacity = 0.42 * downwashIntensity * (1 - explodeFactor * 0.75);

    // 2. Update animated helical airflow streamlines
    const showStreams = streamlineIntensity > 0.01;
    this.streamlineGroup.visible = showStreams;
    if (!showStreams) return;

    for (const s of this.streamlines) {
      const base = this.rotorOffsets[s.rotor];
      const bx = base.x * radialScale;
      const by = base.y + smoothE * 0.94;
      const bz = base.z * radialScale;

      const posArr = s.geom.attributes.position.array;
      const colArr = s.geom.attributes.color.array;
      const dir = s.rotor === 0 || s.rotor === 3 ? 1 : -1;

      // Flowing tracer pulse along each streamline
      const pulsePos = (elapsed * 0.85 + s.phaseOffset * 0.25) % 1;

      for (let i = 0; i < this.curveSamples; i++) {
        const t = i / (this.curveSamples - 1); // 0 top inflow -> 1 wake bottom
        const y = by + 0.72 - t * 2.15;

        // Contraction through actuator disc then gentle wake expansion
        const contraction = t < 0.35 ? 1.25 - t * 0.75 : 0.98 + (t - 0.35) * 0.36;
        const r = s.radius * contraction;

        const theta = s.phaseOffset + dir * (t * Math.PI * 2 * s.pitch + elapsed * 3.8);

        const pIdx = i * 3;
        posArr[pIdx] = bx + Math.cos(theta) * r;
        posArr[pIdx + 1] = y;
        posArr[pIdx + 2] = bz + Math.sin(theta) * r;

        // Envelope fade at ends + bright traveling aerodynamic packet
        const edgeFade = Math.sin(t * Math.PI);
        const distToPulse = Math.min(Math.abs(t - pulsePos), 1 - Math.abs(t - pulsePos));
        const packetBoost = Math.exp(-distToPulse * distToPulse * 24) * 0.95;
        const lum = Math.min(1, edgeFade * (0.38 + packetBoost));

        colArr[pIdx] = s.baseColor.r * lum;
        colArr[pIdx + 1] = s.baseColor.g * lum;
        colArr[pIdx + 2] = s.baseColor.b * lum;
      }

      s.geom.attributes.position.needsUpdate = true;
      s.geom.attributes.color.needsUpdate = true;
      s.mat.opacity = 0.88 * streamlineIntensity;
    }

    // 3. Expanding wake vortex rings dropping beneath the right-front rotor
    const frBase = this.rotorOffsets[1];
    for (const w of this.wakeRings) {
      const cycle = (elapsed * 0.65 + w.phase) % 1;
      w.ring.position.set(
        frBase.x * radialScale,
        frBase.y + smoothE * 0.94 - cycle * 1.45,
        frBase.z * radialScale
      );
      const scale = 0.95 + cycle * 0.32;
      w.ring.scale.set(scale, 1, scale);
      w.mat.opacity = Math.sin(cycle * Math.PI) * 0.38 * streamlineIntensity;
    }
  }

  dispose() {
    this.downwashPoints.geometry.dispose();
    this.downwashMat.dispose();
    this.dotTex.dispose();
    for (const s of this.streamlines) {
      s.geom.dispose();
      s.mat.dispose();
    }
    for (const w of this.wakeRings) {
      w.ring.geometry.dispose();
      w.mat.dispose();
    }
  }
}
