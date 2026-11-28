import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createDroneMaterialSet } from './materials.js';

// ============================================================================
// SWAP WITH CUSTOM .GLB MODEL HERE
// To replace the procedural quadcopter with your Fusion 360 / Autodesk Inventor
// .glb export:
//   1. Place your exported file at /public/models/drone.glb
//   2. Set CUSTOM_GLB_PATH = '/models/drone.glb' below
//   3. (Optional) Match child object names inside mapCustomGlbParts() to retain
//      exploded-view separation and subsystem callout tracking.
// ============================================================================
const CUSTOM_GLB_PATH = null; // e.g. '/models/drone.glb'

function createOctagonPlateGeometry(rx, rz, chamfer, thickness) {
  const shape = new THREE.Shape();
  shape.moveTo(-rx + chamfer, -rz);
  shape.lineTo(rx - chamfer, -rz);
  shape.lineTo(rx, -rz + chamfer);
  shape.lineTo(rx, rz - chamfer);
  shape.lineTo(rx - chamfer, rz);
  shape.lineTo(-rx + chamfer, rz);
  shape.lineTo(-rx, rz - chamfer);
  shape.lineTo(-rx, -rz + chamfer);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.014,
    bevelThickness: 0.012
  });
  geom.rotateX(Math.PI / 2);
  geom.center();
  return geom;
}

function createPropellerBladeGeometry() {
  // Build one tapered, twisted airfoil blade from hub (r=0.05) to tip (r=0.84)
  const spanSegments = 14;
  const chordSegments = 6;
  const positions = [];
  const indices = [];

  for (let i = 0; i <= spanSegments; i++) {
    const u = i / spanSegments;
    const r = 0.05 + u * 0.79;

    // Chord profile: narrow root -> wide mid-span -> slender swept tip
    const chord =
      0.024 +
      Math.sin(Math.pow(u, 0.72) * Math.PI) * 0.108 * (1 - u * 0.22);
    const thickness = 0.014 * (1 - u * 0.72);
    // Washout pitch twist: steeper at root (28 deg), flatter at tip (9 deg)
    const pitch = THREE.MathUtils.degToRad(28 - u * 19);
    const sweepZ = Math.pow(u, 2.2) * 0.055;

    for (let j = 0; j <= chordSegments; j++) {
      const v = j / chordSegments; // 0..1 around upper/lower surface loop
      const angle = v * Math.PI * 2;
      const localZ = Math.cos(angle) * (chord * 0.5);
      // Cambered airfoil cross-section
      const camber = Math.sin(angle) * thickness * (localZ > 0 ? 1.15 : 0.65);

      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      const rotY = -localZ * sinP + camber * cosP;
      const rotZ = localZ * cosP + camber * sinP + sweepZ;

      positions.push(r, rotY, rotZ);
    }
  }

  const ringStride = chordSegments + 1;
  for (let i = 0; i < spanSegments; i++) {
    for (let j = 0; j < chordSegments; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export class QuadcopterRig {
  constructor() {
    this.root = new THREE.Group();
    this.dronePivot = new THREE.Group();
    this.root.add(this.dronePivot);

    this.mats = createDroneMaterialSet();
    this.wireframeEnabled = false;

    // Track highlight edge groups by category
    this.airframeHighlightLines = [];
    this.subsystemHighlights = {
      airframe: [],
      flightController: [],
      motorsChassis: [],
      telemetry: []
    };

    // Animated component references & base positions for Exploded View
    this.parts = {
      topPlate: null,
      bottomPlate: null,
      escBoard: null,
      fcBoard: null,
      telemetryModule: null,
      battery: null,
      payload: null,
      skids: [],
      arms: [],
      motors: [] // { dirVec, statorGroup, bellGroup, propGroup, nutMesh, spinDir, blurDisc }
    };

    this.statusLeds = [];
    this.navLeds = [];
    this.explosionLines = [];
    this.anchors = {};
    this.customGlbLoaded = false;

    // Reusable temp vectors for projection without GC pressure
    this._tmpVecA = new THREE.Vector3();
    this._tmpVecB = new THREE.Vector3();

    this._buildProceduralQuadcopter();
    this._buildExplosionAxisLines();

    if (CUSTOM_GLB_PATH) {
      this.loadCustomGlbModel(CUSTOM_GLB_PATH);
    }
  }

  /**
   * Optional GLB swap loader (see CUSTOM_GLB_PATH above).
   */
  loadCustomGlbModel(url) {
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 3.2 / maxDim;
        model.scale.setScalar(scale);

        box.setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        model.position.sub(center);

        // Hide procedural mesh groups while preserving rig root transforms
        this.proceduralGroup.visible = false;
        this.explosionLinesGroup.visible = false;
        this.customGlbGroup = model;
        this.dronePivot.add(model);
        this.customGlbLoaded = true;
      },
      undefined,
      (err) => {
        console.warn('[QuadcopterRig] Custom GLB failed to load, retaining procedural model:', err);
      }
    );
  }

  _addCadEdgeHighlight(mesh, targetBuckets, color = 0xff5a1f) {
    const edgesGeom = new THREE.EdgesGeometry(mesh.geometry, 26);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: 0,
      depthTest: true
    });
    const lineSeg = new THREE.LineSegments(edgesGeom, mat);
    lineSeg.scale.setScalar(1.004);
    mesh.add(lineSeg);

    for (const bucket of targetBuckets) {
      bucket.push(mat);
    }
    return mat;
  }

  _buildProceduralQuadcopter() {
    this.proceduralGroup = new THREE.Group();
    this.dronePivot.add(this.proceduralGroup);

    // 1. BOTTOM CHASSIS PLATE
    const bottomGroup = new THREE.Group();
    const bottomPlateGeom = createOctagonPlateGeometry(0.68, 0.86, 0.22, 0.048);
    const bottomPlateMesh = new THREE.Mesh(bottomPlateGeom, this.mats.carbon);
    bottomGroup.add(bottomPlateMesh);
    this._addCadEdgeHighlight(bottomPlateMesh, [
      this.airframeHighlightLines,
      this.subsystemHighlights.airframe,
      this.subsystemHighlights.motorsChassis
    ]);

    // Machined center reinforcement ring
    const hubRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.06, 24),
      this.mats.gunmetal
    );
    bottomGroup.add(hubRing);

    bottomGroup.userData.basePos = new THREE.Vector3(0, -0.1, 0);
    bottomGroup.position.copy(bottomGroup.userData.basePos);
    this.parts.bottomPlate = bottomGroup;
    this.proceduralGroup.add(bottomGroup);

    // 2. TOP CHASSIS PLATE
    const topGroup = new THREE.Group();
    const topPlateGeom = createOctagonPlateGeometry(0.56, 0.78, 0.18, 0.042);
    const topPlateMesh = new THREE.Mesh(topPlateGeom, this.mats.carbon);
    topGroup.add(topPlateMesh);
    this._addCadEdgeHighlight(topPlateMesh, [
      this.airframeHighlightLines,
      this.subsystemHighlights.airframe
    ]);

    // Aero spine cowl & fastener bolts on top plate
    const spineCowl = new THREE.Mesh(
      createOctagonPlateGeometry(0.28, 0.52, 0.12, 0.04),
      this.mats.carbonDark
    );
    spineCowl.position.y = 0.036;
    topGroup.add(spineCowl);

    // 4 orange anodized aluminum deck screws
    const boltGeom = new THREE.CylinderGeometry(0.025, 0.025, 0.03, 12);
    const boltCoords = [
      [-0.36, 0.03, -0.45],
      [0.36, 0.03, -0.45],
      [-0.36, 0.03, 0.45],
      [0.36, 0.03, 0.45]
    ];
    for (const [bx, by, bz] of boltCoords) {
      const bolt = new THREE.Mesh(boltGeom, this.mats.signalOrange);
      bolt.position.set(bx, by, bz);
      topGroup.add(bolt);
    }

    // 4 Titanium hex standoffs attached underneath top plate
    const standoffGeom = new THREE.CylinderGeometry(0.026, 0.026, 0.28, 6);
    for (const [bx, , bz] of boltCoords) {
      const standoff = new THREE.Mesh(standoffGeom, this.mats.signalOrange);
      standoff.position.set(bx * 0.72, -0.15, bz * 0.72);
      topGroup.add(standoff);
    }

    topGroup.userData.basePos = new THREE.Vector3(0, 0.22, 0);
    topGroup.position.copy(topGroup.userData.basePos);
    this.parts.topPlate = topGroup;
    this.proceduralGroup.add(topGroup);

    // 3. STACKED AVIONICS: 4-IN-1 ESC BOARD & FLIGHT CONTROLLER PCB
    this.parts.escBoard = this._buildEscBoard();
    this.parts.escBoard.userData.basePos = new THREE.Vector3(0, 0.01, 0);
    this.parts.escBoard.position.copy(this.parts.escBoard.userData.basePos);
    this.proceduralGroup.add(this.parts.escBoard);

    this.parts.fcBoard = this._buildFlightControllerPcb();
    this.parts.fcBoard.userData.basePos = new THREE.Vector3(0, 0.1, 0);
    this.parts.fcBoard.position.copy(this.parts.fcBoard.userData.basePos);
    this.proceduralGroup.add(this.parts.fcBoard);

    // 4. TELEMETRY & GPS/COMPASS MAST MODULE
    this.parts.telemetryModule = this._buildTelemetryModule();
    this.parts.telemetryModule.userData.basePos = new THREE.Vector3(0, 0.28, -0.26);
    this.parts.telemetryModule.position.copy(this.parts.telemetryModule.userData.basePos);
    this.proceduralGroup.add(this.parts.telemetryModule);

    // 5. FOUR CARBON-FIBER X-FRAME ARMS, BRUSHLESS MOTORS & ROTORS
    const armAngles = [
      { angle: Math.PI * 0.75, spinDir: 1, isFront: true },  // Front-Left (x-, z+)
      { angle: Math.PI * 0.25, spinDir: -1, isFront: true }, // Front-Right (x+, z+)
      { angle: -Math.PI * 0.75, spinDir: -1, isFront: false }, // Rear-Left (x-, z-)
      { angle: -Math.PI * 0.25, spinDir: 1, isFront: false }   // Rear-Right (x+, z-)
    ];

    const propBladeGeom = createPropellerBladeGeometry();

    for (let i = 0; i < armAngles.length; i++) {
      const { angle, spinDir, isFront } = armAngles[i];
      const dirVec = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));

      // Arm group starts at root (0, -0.02, 0) oriented along dirVec
      const armGroup = new THREE.Group();
      armGroup.rotation.y = -angle; // align local +X with dirVec (cos, 0, sin)

      // Carbon-fiber arm spar
      const sparGeom = new THREE.BoxGeometry(1.38, 0.068, 0.13);
      const sparMesh = new THREE.Mesh(sparGeom, this.mats.carbon);
      sparMesh.position.set(0.95, 0, 0);
      armGroup.add(sparMesh);
      this._addCadEdgeHighlight(sparMesh, [
        this.airframeHighlightLines,
        this.subsystemHighlights.airframe
      ]);

      // Chamfered aluminum arm clamp block near center
      const clampMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.085, 0.165),
        this.mats.gunmetal
      );
      clampMesh.position.set(0.45, 0, 0);
      armGroup.add(clampMesh);

      // Circular motor mount seat at arm tip (x = 1.668 => radius ~ 1.67 -> x,z ~ ±1.18)
      const motorPod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.19, 0.17, 0.06, 20),
        this.mats.carbonDark
      );
      motorPod.position.set(1.668, 0, 0);
      armGroup.add(motorPod);
      this._addCadEdgeHighlight(motorPod, [
        this.airframeHighlightLines,
        this.subsystemHighlights.motorsChassis
      ]);

      // Orange/Cyan under-arm navigation LED bar
      const navMat = isFront ? this.mats.navOrangeLed : this.mats.navCyanLed;
      const navStrip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.04), navMat);
      navStrip.position.set(1.22, -0.042, 0);
      armGroup.add(navStrip);
      this.navLeds.push({ mat: navMat, isFront });

      armGroup.userData.basePos = new THREE.Vector3(0, -0.02, 0);
      armGroup.userData.dirVec = dirVec.clone();
      armGroup.position.copy(armGroup.userData.basePos);
      this.proceduralGroup.add(armGroup);
      this.parts.arms.push(armGroup);

      if (i === 0) {
        const airframeAnchor = new THREE.Object3D();
        airframeAnchor.position.set(1.05, 0.04, 0);
        armGroup.add(airframeAnchor);
        this.anchors.airframe = airframeAnchor;
      }

      // MOTOR & ROTOR SUB-ASSEMBLIES (World root coords at arm tip: radius = 1.668 -> ±1.18)
      const tipX = dirVec.x * 1.668;
      const tipZ = dirVec.z * 1.668;

      // 5a. Stator + Visible Metallic Copper Coils
      const statorGroup = new THREE.Group();
      const statorBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.165, 0.04, 20),
        this.mats.gunmetal
      );
      statorGroup.add(statorBase);

      // Central steel stator shaft core
      const statorShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, 0.18, 12),
        this.mats.titanium
      );
      statorShaft.position.y = 0.08;
      statorGroup.add(statorShaft);

      // 12 individual copper-wound stator coil teeth
      const coilGeom = new THREE.CylinderGeometry(0.024, 0.024, 0.075, 8);
      for (let c = 0; c < 12; c++) {
        const theta = (c / 12) * Math.PI * 2;
        const coil = new THREE.Mesh(coilGeom, this.mats.copper);
        coil.position.set(Math.cos(theta) * 0.105, 0.055, Math.sin(theta) * 0.105);
        statorGroup.add(coil);
      }

      statorGroup.userData.basePos = new THREE.Vector3(tipX, 0.03, tipZ);
      statorGroup.position.copy(statorGroup.userData.basePos);
      this.proceduralGroup.add(statorGroup);

      // 5b. Machined Titanium Rotor Bell
      const bellGroup = new THREE.Group();
      const bellShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.168, 0.172, 0.085, 24, 1, true),
        this.mats.titanium
      );
      bellGroup.add(bellShell);
      this._addCadEdgeHighlight(bellShell, [this.subsystemHighlights.motorsChassis]);

      // Slotted CNC top bell cap
      const bellCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.165, 0.168, 0.024, 24),
        this.mats.gunmetal
      );
      bellCap.position.y = 0.048;
      bellGroup.add(bellCap);

      // Anodized orange prop adapter flange
      const propCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.075, 0.035, 16),
        this.mats.signalOrange
      );
      propCollar.position.y = 0.068;
      bellGroup.add(propCollar);

      bellGroup.userData.basePos = new THREE.Vector3(tipX, 0.1, tipZ);
      bellGroup.position.copy(bellGroup.userData.basePos);
      this.proceduralGroup.add(bellGroup);

      // 5c. Spinning Semi-Transparent Propeller
      const propGroup = new THREE.Group();
      const hubMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.058, 0.04, 16),
        this.mats.carbonDark
      );
      propGroup.add(hubMesh);

      const bladeA = new THREE.Mesh(propBladeGeom, this.mats.propBlade);
      const bladeB = new THREE.Mesh(propBladeGeom, this.mats.propBlade);
      bladeB.rotation.y = Math.PI;
      if (spinDir < 0) {
        bladeA.scale.z = -1;
        bladeB.scale.z = -1;
      }
      propGroup.add(bladeA, bladeB);

      // Motion-blur translucent rotor disc
      const blurDisc = new THREE.Mesh(
        new THREE.CircleGeometry(0.86, 42),
        this.mats.rotorBlur
      );
      blurDisc.rotation.x = -Math.PI / 2;
      blurDisc.position.y = 0.004;
      propGroup.add(blurDisc);

      propGroup.userData.basePos = new THREE.Vector3(tipX, 0.18, tipZ);
      propGroup.position.copy(propGroup.userData.basePos);
      propGroup.rotation.y = i * 0.9;
      this.proceduralGroup.add(propGroup);

      // 5d. Prop Spinner Nut
      const nutMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.038, 0.065, 12),
        this.mats.signalOrange
      );
      nutMesh.userData.basePos = new THREE.Vector3(tipX, 0.225, tipZ);
      nutMesh.position.copy(nutMesh.userData.basePos);
      this.proceduralGroup.add(nutMesh);

      this.parts.motors.push({
        dirVec: dirVec.clone(),
        statorGroup,
        bellGroup,
        propGroup,
        nutMesh,
        blurDisc,
        spinDir
      });
    }

    // 6. LIPO BATTERY BAY
    this.parts.battery = this._buildLiPoBattery();
    this.parts.battery.userData.basePos = new THREE.Vector3(0, -0.27, -0.06);
    this.parts.battery.position.copy(this.parts.battery.userData.basePos);
    this.proceduralGroup.add(this.parts.battery);

    // 7. UNDER-SLUNG PAYLOAD / CAMERA GIMBAL
    this.parts.payload = this._buildPayloadGimbal();
    this.parts.payload.userData.basePos = new THREE.Vector3(0, -0.34, 0.56);
    this.parts.payload.position.copy(this.parts.payload.userData.basePos);
    this.proceduralGroup.add(this.parts.payload);

    // 8. LANDING SKIDS (Left & Right)
    for (const side of [-1, 1]) {
      const skid = this._buildLandingSkid(side);
      skid.userData.basePos = new THREE.Vector3(side * 0.52, -0.35, 0);
      skid.userData.side = side;
      skid.position.copy(skid.userData.basePos);
      this.parts.skids.push(skid);
      this.proceduralGroup.add(skid);
    }
  }

  _buildEscBoard() {
    const group = new THREE.Group();
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.028, 0.56),
      this.mats.pcb
    );
    group.add(board);
    this._addCadEdgeHighlight(board, [this.subsystemHighlights.flightController]);

    // 4 cylindrical filter capacitors on aft edge
    const capGeom = new THREE.CylinderGeometry(0.036, 0.036, 0.1, 14);
    for (let i = 0; i < 4; i++) {
      const cap = new THREE.Mesh(capGeom, this.mats.gunmetal);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(-0.18 + i * 0.12, 0.02, -0.31);
      group.add(cap);
    }

    // Gold power pads at corners
    const padGeom = new THREE.BoxGeometry(0.08, 0.034, 0.08);
    for (const sx of [-0.23, 0.23]) {
      for (const sz of [-0.23, 0.23]) {
        const pad = new THREE.Mesh(padGeom, this.mats.gold);
        pad.position.set(sx, 0, sz);
        group.add(pad);
      }
    }
    return group;
  }

  _buildFlightControllerPcb() {
    const group = new THREE.Group();
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.024, 0.52),
      this.mats.pcb
    );
    group.add(board);
    this._addCadEdgeHighlight(board, [this.subsystemHighlights.flightController], 0x38bdf8);

    // Central STM32/H7 flight processor IC
    const mcu = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.022, 0.14),
      this.mats.icBlack
    );
    mcu.position.set(0, 0.02, 0);
    group.add(mcu);

    // Metallic shielded IMU/Baro sensor housing
    const imu = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.028, 0.09),
      this.mats.titanium
    );
    imu.position.set(0.14, 0.02, 0.08);
    group.add(imu);

    // USB-C port on starboard edge
    const usb = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.032, 0.12),
      this.mats.titanium
    );
    usb.position.set(0.24, 0.022, 0);
    group.add(usb);

    // Glowing telemetry status LEDs
    const ledPositions = [
      { pos: [-0.18, 0.022, 0.18], color: 0x38bdf8, phase: 0.0 },
      { pos: [-0.13, 0.022, 0.18], color: 0x38bdf8, phase: 1.5 },
      { pos: [-0.08, 0.022, 0.18], color: 0xff5a1f, phase: 3.1 },
      { pos: [-0.18, 0.022, -0.18], color: 0x38bdf8, phase: 4.5 }
    ];

    for (const cfg of ledPositions) {
      const mat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        emissive: cfg.color,
        emissiveIntensity: 2.2,
        roughness: 0.2
      });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.028), mat);
      led.position.set(...cfg.pos);
      group.add(led);
      this.statusLeds.push({ mat, phase: cfg.phase });
    }

    return group;
  }

  _buildTelemetryModule() {
    const group = new THREE.Group();

    // Folding carbon-fiber GPS mast stem
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.026, 0.24, 12),
      this.mats.carbonDark
    );
    stem.position.y = 0.08;
    group.add(stem);

    // GPS / Telemetry disc puck
    const puck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.17, 0.065, 24),
      this.mats.carbon
    );
    puck.position.y = 0.22;
    group.add(puck);
    this._addCadEdgeHighlight(puck, [this.subsystemHighlights.telemetry], 0x38bdf8);

    // Cyan telemetry beacon ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.165, 0.01, 8, 32),
      this.mats.aeroCyan
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.22;
    group.add(ring);

    // Directional telemetry stub antenna
    const ant = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.018, 0.16, 10),
      this.mats.titanium
    );
    ant.position.set(0.09, 0.29, -0.04);
    ant.rotation.z = -0.18;
    group.add(ant);

    return group;
  }

  _buildLiPoBattery() {
    const group = new THREE.Group();

    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.22, 0.84),
      this.mats.batteryWrap
    );
    group.add(pack);
    this._addCadEdgeHighlight(pack, [this.airframeHighlightLines]);

    // Aviation Signal Orange LiPo voltage & spec collar band
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.472, 0.228, 0.14),
      this.mats.signalOrange
    );
    band.position.z = -0.14;
    group.add(band);

    // Secondary retention strap
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.476, 0.232, 0.06),
      this.mats.gunmetal
    );
    strap.position.z = 0.18;
    group.add(strap);

    // XT60 yellow power connector plug
    const xt60 = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.055, 0.11),
      this.mats.gold
    );
    xt60.position.set(0.12, 0.04, -0.45);
    group.add(xt60);

    return group;
  }

  _buildPayloadGimbal() {
    const group = new THREE.Group();

    // Upper anti-vibration mounting plate
    const mountPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.025, 0.36),
      this.mats.carbonDark
    );
    mountPlate.position.y = 0.14;
    group.add(mountPlate);
    this._addCadEdgeHighlight(mountPlate, [this.airframeHighlightLines]);

    // 4 silicone vibration damper spheres
    const damperGeom = new THREE.SphereGeometry(0.032, 10, 10);
    for (const dx of [-0.13, 0.13]) {
      for (const dz of [-0.13, 0.13]) {
        const damper = new THREE.Mesh(damperGeom, this.mats.rubber);
        damper.position.set(dx, 0.105, dz);
        group.add(damper);
      }
    }

    // CNC brushed titanium yaw & pitch gimbal yoke
    const yawHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.06, 18),
      this.mats.titanium
    );
    yawHousing.position.y = 0.06;
    group.add(yawHousing);

    const yokeArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.22, 0.06),
      this.mats.titanium
    );
    yokeArm.position.set(-0.15, -0.05, 0);
    group.add(yokeArm);

    const topArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.035, 0.055),
      this.mats.titanium
    );
    topArm.position.set(-0.02, 0.04, 0);
    group.add(topArm);

    // Dual optical + thermal disaster-response payload pod
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.18, 0.24),
      this.mats.gunmetal
    );
    pod.position.set(0, -0.09, 0.02);
    group.add(pod);
    this._addCadEdgeHighlight(pod, [this.airframeHighlightLines]);

    // Primary optical lens barrel + glass
    const lensBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.078, 0.08, 24),
      this.mats.titanium
    );
    lensBarrel.rotation.x = Math.PI / 2;
    lensBarrel.position.set(-0.035, -0.09, 0.15);
    group.add(lensBarrel);

    const lensGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.02, 24),
      this.mats.lensGlass
    );
    lensGlass.rotation.x = Math.PI / 2;
    lensGlass.position.set(-0.035, -0.09, 0.186);
    group.add(lensGlass);

    // Orange optical accent ring
    const lensRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.072, 0.008, 8, 28),
      this.mats.signalOrange
    );
    lensRing.position.set(-0.035, -0.09, 0.188);
    group.add(lensRing);

    // Secondary FLIR thermal micro-aperture
    const thermalAperture = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.04, 16),
      this.mats.aeroCyan
    );
    thermalAperture.rotation.x = Math.PI / 2;
    thermalAperture.position.set(0.07, -0.06, 0.14);
    group.add(thermalAperture);

    return group;
  }

  _buildLandingSkid(side) {
    const group = new THREE.Group();

    // Lower horizontal carbon skid runner
    const runner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 1.48, 12),
      this.mats.carbonDark
    );
    runner.rotation.x = Math.PI / 2;
    runner.position.set(side * 0.14, -0.42, 0);
    group.add(runner);
    this._addCadEdgeHighlight(runner, [this.airframeHighlightLines]);

    // Rubberized anti-slip end caps
    const capGeom = new THREE.CylinderGeometry(0.032, 0.032, 0.08, 12);
    capGeom.rotateX(Math.PI / 2);
    for (const endZ of [-0.72, 0.72]) {
      const cap = new THREE.Mesh(capGeom, this.mats.rubber);
      cap.position.set(side * 0.14, -0.42, endZ);
      group.add(cap);
    }

    // Twin splayed vertical struts
    const strutGeom = new THREE.CylinderGeometry(0.022, 0.02, 0.56, 10);
    for (const legZ of [-0.36, 0.36]) {
      const strut = new THREE.Mesh(strutGeom, this.mats.carbon);
      strut.position.set(side * 0.07, -0.16, legZ);
      strut.rotation.z = side * 0.25;
      group.add(strut);
    }

    return group;
  }

  _buildExplosionAxisLines() {
    this.explosionLinesGroup = new THREE.Group();
    this.dronePivot.add(this.explosionLinesGroup);

    const makeLine = (pairGetter) => {
      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const mat = new THREE.LineDashedMaterial({
        color: 0x38bdf8,
        dashSize: 0.09,
        gapSize: 0.06,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const line = new THREE.Line(geom, mat);
      line.frustumCulled = false;
      this.explosionLinesGroup.add(line);
      this.explosionLines.push({ line, geom, mat, pairGetter });
    };

    // Vertical centerline stack lines (Telemetry -> TopPlate -> FC -> ESC -> Bottom -> Battery)
    makeLine((a, b) => {
      a.copy(this.parts.telemetryModule.position);
      a.y += 0.05;
      b.copy(this.parts.topPlate.position);
      b.y += 0.02;
      b.z -= 0.26;
    });
    makeLine((a, b) => {
      a.copy(this.parts.topPlate.position);
      b.copy(this.parts.bottomPlate.position);
    });
    makeLine((a, b) => {
      a.copy(this.parts.bottomPlate.position);
      b.copy(this.parts.battery.position);
    });
    makeLine((a, b) => {
      a.copy(this.parts.bottomPlate.position);
      a.z += 0.35;
      b.copy(this.parts.payload.position);
      b.y += 0.14;
    });

    // 4 motor/rotor vertical explosion axes + 4 radial arm-to-hub axes
    for (let i = 0; i < 4; i++) {
      const m = this.parts.motors[i];
      const arm = this.parts.arms[i];
      makeLine((a, b) => {
        a.copy(m.statorGroup.position);
        a.y -= 0.05;
        b.copy(m.nutMesh.position);
      });
      makeLine((a, b) => {
        a.copy(this.parts.bottomPlate.position);
        b.copy(arm.position).addScaledVector(m.dirVec, 0.55);
      });
    }

    // 2 landing skid drop lines
    for (const skid of this.parts.skids) {
      makeLine((a, b) => {
        a.copy(this.parts.bottomPlate.position);
        a.x += skid.userData.side * 0.48;
        b.copy(skid.position);
      });
    }
  }

  setWireframeMode(enabled) {
    if (this.wireframeEnabled === enabled) return;
    this.wireframeEnabled = enabled;

    for (const mat of this.mats.allMaterials) {
      if (mat === this.mats.rotorBlur) {
        mat.visible = !enabled;
      } else if ('wireframe' in mat) {
        mat.wireframe = enabled;
      }
    }

    if (this.customGlbGroup) {
      this.customGlbGroup.traverse((child) => {
        if (child.isMesh && child.material && 'wireframe' in child.material) {
          child.material.wireframe = enabled;
        }
      });
    }
  }

  /**
   * Updates animated rotor RPM, LED pulses, CAD exploded separation,
   * dashed alignment lines, and orange CAD wireframe highlights.
   */
  update(dt, elapsed, {
    explodeFactor = 0,
    airframeHighlight = 0,
    activeSubsystemId = null,
    reassemblyPulse = 0,
    navBeaconPulse = 0
  } = {}) {
    // 1. Spin propellers (counter-rotating pairs) + fade motion blur disc when exploded
    const spinSpeed = 24 - explodeFactor * 16; // slow down slightly in exploded CAD mode
    for (const m of this.parts.motors) {
      m.propGroup.rotation.y += m.spinDir * spinSpeed * dt;
      m.blurDisc.material.opacity = THREE.MathUtils.lerp(0.46, 0.08, explodeFactor);
    }

    // 2. Glowing Flight Controller status LEDs
    for (const led of this.statusLeds) {
      const wave = 0.55 + 0.45 * Math.sin(elapsed * 4.5 + led.phase);
      led.mat.emissiveIntensity = 1.1 + wave * 1.9;
    }

    // 3. Nav LEDs & Reassembly orange pulse
    const pulseBoost = reassemblyPulse * 2.2 + navBeaconPulse * (0.65 + 0.55 * Math.sin(elapsed * 3.0));
    this.mats.navOrangeLed.emissiveIntensity = 1.4 + pulseBoost;
    this.mats.navCyanLed.emissiveIntensity = 1.4 + navBeaconPulse * (0.5 + 0.5 * Math.cos(elapsed * 3.0));
    this.mats.signalOrange.emissiveIntensity = 0.16 + reassemblyPulse * 0.9;

    // 4. CAD Exploded View Separation
    const e = THREE.MathUtils.clamp(explodeFactor, 0, 1);
    const smoothE = e * e * (3 - 2 * e); // smoothstep

    this.parts.topPlate.position.set(
      this.parts.topPlate.userData.basePos.x,
      this.parts.topPlate.userData.basePos.y + smoothE * 1.05,
      this.parts.topPlate.userData.basePos.z
    );
    this.parts.telemetryModule.position.set(
      this.parts.telemetryModule.userData.basePos.x,
      this.parts.telemetryModule.userData.basePos.y + smoothE * 1.68,
      this.parts.telemetryModule.userData.basePos.z
    );
    this.parts.fcBoard.position.set(
      this.parts.fcBoard.userData.basePos.x,
      this.parts.fcBoard.userData.basePos.y + smoothE * 0.56,
      this.parts.fcBoard.userData.basePos.z
    );
    this.parts.escBoard.position.set(
      this.parts.escBoard.userData.basePos.x,
      this.parts.escBoard.userData.basePos.y + smoothE * 0.24,
      this.parts.escBoard.userData.basePos.z
    );
    this.parts.bottomPlate.position.set(
      this.parts.bottomPlate.userData.basePos.x,
      this.parts.bottomPlate.userData.basePos.y - smoothE * 0.34,
      this.parts.bottomPlate.userData.basePos.z
    );
    this.parts.battery.position.set(
      this.parts.battery.userData.basePos.x,
      this.parts.battery.userData.basePos.y - smoothE * 0.85,
      this.parts.battery.userData.basePos.z
    );
    this.parts.payload.position.set(
      this.parts.payload.userData.basePos.x,
      this.parts.payload.userData.basePos.y - smoothE * 1.25,
      this.parts.payload.userData.basePos.z + smoothE * 0.42
    );

    for (const skid of this.parts.skids) {
      const side = skid.userData.side;
      skid.position.set(
        skid.userData.basePos.x + side * smoothE * 0.48,
        skid.userData.basePos.y - smoothE * 1.38,
        skid.userData.basePos.z
      );
    }

    for (const arm of this.parts.arms) {
      const dir = arm.userData.dirVec;
      arm.position.set(
        arm.userData.basePos.x + dir.x * smoothE * 0.42,
        arm.userData.basePos.y,
        arm.userData.basePos.z + dir.z * smoothE * 0.42
      );
    }

    for (const m of this.parts.motors) {
      const radialOut = smoothE * 0.62;
      m.statorGroup.position.set(
        m.statorGroup.userData.basePos.x + m.dirVec.x * radialOut,
        m.statorGroup.userData.basePos.y + smoothE * 0.1,
        m.statorGroup.userData.basePos.z + m.dirVec.z * radialOut
      );
      m.bellGroup.position.set(
        m.bellGroup.userData.basePos.x + m.dirVec.x * radialOut,
        m.bellGroup.userData.basePos.y + smoothE * 0.48,
        m.bellGroup.userData.basePos.z + m.dirVec.z * radialOut
      );
      m.propGroup.position.set(
        m.propGroup.userData.basePos.x + m.dirVec.x * radialOut,
        m.propGroup.userData.basePos.y + smoothE * 0.94,
        m.propGroup.userData.basePos.z + m.dirVec.z * radialOut
      );
      m.nutMesh.position.set(
        m.nutMesh.userData.basePos.x + m.dirVec.x * radialOut,
        m.nutMesh.userData.basePos.y + smoothE * 1.24,
        m.nutMesh.userData.basePos.z + m.dirVec.z * radialOut
      );
    }

    // 5. Update Dashed Cyan Exploded Assembly Alignment Lines
    this.explosionLinesGroup.visible = smoothE > 0.015 && !this.customGlbLoaded;
    if (this.explosionLinesGroup.visible) {
      for (const item of this.explosionLines) {
        item.pairGetter(this._tmpVecA, this._tmpVecB);
        const pos = item.geom.attributes.position;
        pos.setXYZ(0, this._tmpVecA.x, this._tmpVecA.y, this._tmpVecA.z);
        pos.setXYZ(1, this._tmpVecB.x, this._tmpVecB.y, this._tmpVecB.z);
        pos.needsUpdate = true;
        item.line.computeLineDistances();
        item.mat.opacity = Math.min(0.75, smoothE * 0.85);
      }
    }

    // 6. Update Orange CAD Wireframe Highlights (Section 01 Airframe + Section 04 Subsystems + Section 05 Pulse)
    const airframeOpacity = Math.max(airframeHighlight, reassemblyPulse * 0.6);
    for (const mat of this.airframeHighlightLines) {
      mat.opacity = airframeOpacity;
    }

    for (const [subKey, mats] of Object.entries(this.subsystemHighlights)) {
      const isSelected = activeSubsystemId === subKey;
      for (const mat of mats) {
        if (subKey === 'airframe' && airframeOpacity > 0.02) {
          mat.opacity = Math.max(airframeOpacity, isSelected ? 0.95 : 0);
        } else {
          mat.opacity = isSelected ? 0.95 : 0;
        }
      }
    }
  }

  /**
   * Returns live world position of specific subsystems for 2D HUD SVG leaders & pins.
   */
  getAnchorWorldPosition(anchorKey, target = new THREE.Vector3()) {
    this.dronePivot.updateMatrixWorld(true);
    switch (anchorKey) {
      case 'airframeFocus':
        this.parts.payload.getWorldPosition(target);
        return target;
      case 'rotorFocus':
        this.parts.motors[1].propGroup.getWorldPosition(target);
        return target;
      case 'airframe':
        if (this.anchors.airframe) {
          this.anchors.airframe.getWorldPosition(target);
        } else {
          this.parts.arms[0].getWorldPosition(target);
        }
        return target;
      case 'flightController':
        this.parts.fcBoard.getWorldPosition(target);
        return target;
      case 'motorsChassis':
        this.parts.motors[1].statorGroup.getWorldPosition(target);
        return target;
      case 'telemetry':
        this.parts.telemetryModule.getWorldPosition(target);
        target.y += 0.22;
        return target;
      default:
        this.dronePivot.getWorldPosition(target);
        return target;
    }
  }

  dispose() {
    for (const mat of this.mats.allMaterials) mat.dispose();
    for (const tex of this.mats.textures) tex.dispose();
  }
}
