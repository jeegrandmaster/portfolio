import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { QuadcopterRig } from './QuadcopterRig.js';
import { AerodynamicFlow } from './AerodynamicFlow.js';
import { evaluateChoreography } from '../scroll/choreography.js';

export class ViewportController {
  constructor(canvas, onFrameCallback) {
    this.canvas = canvas;
    this.onFrame = onFrameCallback;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.compactMode = this.width <= 900;

    // Scroll & interactive state
    this.targetScroll = 0;
    this.smoothScroll = 0;
    this.manualExplode = null; // null = scroll-synced, boolean = manual override
    this.smoothExplode = 0;
    this.activeSubsystemId = null;

    // Mouse parallax & final-section drag-to-orbit
    this.pointerNorm = { x: 0, y: 0 };
    this.smoothPointer = { x: 0, y: 0 };
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.orbitOffset = { yaw: 0, pitch: 0 };
    this.targetOrbitOffset = { yaw: 0, pitch: 0 };
    this.orbitUnlocked = false;

    this.clock = new THREE.Clock();
    this.rafId = null;

    // Pre-allocated temp vectors for zero-GC projection
    this._projVec = new THREE.Vector3();
    this._camTargetVec = new THREE.Vector3();
    this._lookAtVec = new THREE.Vector3();

    this._initRendererAndScene();
    this._bindEvents();
  }

  _initRendererAndScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070a0f);
    this.scene.fog = new THREE.FogExp2(0x070a0f, 0.042);

    this.camera = new THREE.PerspectiveCamera(
      this.compactMode ? 49 : 42,
      this.width / this.height,
      0.1,
      60
    );
    this.camera.position.set(0, 0.72, 6.1);

    // Procedural studio reflections for titanium, copper coils, and optics
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.72;

    // Aerospace Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xcbe6ff, 0x0a0e16, 0.65);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xeef6ff, 2.3);
    keyLight.position.set(4.5, 7.0, 5.5);
    this.scene.add(keyLight);

    // Aviation Signal Orange rim light
    const orangeRim = new THREE.DirectionalLight(0xff5a1f, 1.45);
    orangeRim.position.set(-5.5, 2.2, -3.5);
    this.scene.add(orangeRim);

    // Aerodynamic Cyan under/side rim light
    const cyanFill = new THREE.DirectionalLight(0x38bdf8, 1.15);
    cyanFill.position.set(3.5, -3.2, -4.0);
    this.scene.add(cyanFill);

    // Subtle CAD Ground Coordinate Grid
    const grid = new THREE.GridHelper(32, 48, 0x1e354d, 0x101824);
    grid.position.y = -2.85;
    grid.material.transparent = true;
    grid.material.opacity = 0.45;
    this.scene.add(grid);

    // Rig & Flow Field
    this.rig = new QuadcopterRig();
    this.scene.add(this.rig.root);

    this.flow = new AerodynamicFlow();
    this.rig.dronePivot.add(this.flow.group);
  }

  _bindEvents() {
    this._onResize = () => {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.compactMode = this.width <= 900;

      this.camera.fov = this.compactMode ? 49 : 42;
      this.camera.aspect = this.width / Math.max(1, this.height);
      this.camera.updateProjectionMatrix();

      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(this.width, this.height, false);
    };

    this._onPointerMove = (e) => {
      const nx = (e.clientX / Math.max(1, this.width)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, this.height)) * 2 - 1;
      this.pointerNorm.x = nx;
      this.pointerNorm.y = ny;

      if (this.isDragging && this.orbitUnlocked) {
        const dx = e.clientX - this.dragStart.x;
        const dy = e.clientY - this.dragStart.y;
        this.dragStart.x = e.clientX;
        this.dragStart.y = e.clientY;
        this.targetOrbitOffset.yaw += dx * 0.008;
        this.targetOrbitOffset.pitch = THREE.MathUtils.clamp(
          this.targetOrbitOffset.pitch + dy * 0.006,
          -0.65,
          0.65
        );
      }
    };

    this._onPointerDown = (e) => {
      // Allow dragging on canvas OR anywhere outside interactive HUD panels in Final Hover
      if (!this.orbitUnlocked) return;
      if (e.target.closest('button, a, input, [data-interactive="true"]')) return;
      this.isDragging = true;
      this.dragStart.x = e.clientX;
      this.dragStart.y = e.clientY;
      document.body.classList.add('is-orbiting');
    };

    this._onPointerUp = () => {
      if (this.isDragging) {
        this.isDragging = false;
        document.body.classList.remove('is-orbiting');
      }
    };

    window.addEventListener('resize', this._onResize, { passive: true });
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  setTargetScroll(progress) {
    this.targetScroll = THREE.MathUtils.clamp(progress, 0, 1);
  }

  toggleExplode() {
    const currentlyExploded = this.smoothExplode >= 0.5;
    this.manualExplode = !currentlyExploded;
    return this.manualExplode;
  }

  clearManualExplode() {
    this.manualExplode = null;
  }

  toggleWireframe() {
    const next = !this.rig.wireframeEnabled;
    this.rig.setWireframeMode(next);
    return next;
  }

  setActiveSubsystem(id) {
    this.activeSubsystemId = id;
  }

  resetOrbit() {
    this.targetOrbitOffset.yaw = 0;
    this.targetOrbitOffset.pitch = 0;
  }

  projectWorldToScreen(worldPos) {
    this._projVec.copy(worldPos).project(this.camera);
    const visible = this._projVec.z < 1 && this._projVec.z > -1;
    return {
      x: (this._projVec.x * 0.5 + 0.5) * this.width,
      y: (-this._projVec.y * 0.5 + 0.5) * this.height,
      visible
    };
  }

  getAnchorScreenPos(anchorKey) {
    const world = this.rig.getAnchorWorldPosition(anchorKey, this._projVec);
    return this.projectWorldToScreen(world);
  }

  start() {
    if (this.rafId !== null) return;
    const tick = () => {
      this.rafId = requestAnimationFrame(tick);
      this._step();
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _step() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // Frame-rate independent exponential smoothing
    const scrollLerp = 1 - Math.exp(-8.5 * dt);
    this.smoothScroll = THREE.MathUtils.lerp(this.smoothScroll, this.targetScroll, scrollLerp);

    const pointerLerp = 1 - Math.exp(-6.0 * dt);
    this.smoothPointer.x = THREE.MathUtils.lerp(this.smoothPointer.x, this.pointerNorm.x, pointerLerp);
    this.smoothPointer.y = THREE.MathUtils.lerp(this.smoothPointer.y, this.pointerNorm.y, pointerLerp);

    const state = evaluateChoreography(this.smoothScroll, elapsed, this.compactMode);
    this.orbitUnlocked = state.orbitUnlocked;

    if (!this.orbitUnlocked && (Math.abs(this.targetOrbitOffset.yaw) > 0.001 || Math.abs(this.targetOrbitOffset.pitch) > 0.001)) {
      this.targetOrbitOffset.yaw *= Math.exp(-5 * dt);
      this.targetOrbitOffset.pitch *= Math.exp(-5 * dt);
    }

    const orbitLerp = 1 - Math.exp(-8 * dt);
    this.orbitOffset.yaw = THREE.MathUtils.lerp(this.orbitOffset.yaw, this.targetOrbitOffset.yaw, orbitLerp);
    this.orbitOffset.pitch = THREE.MathUtils.lerp(this.orbitOffset.pitch, this.targetOrbitOffset.pitch, orbitLerp);

    // Explode blending: manual override takes priority if active
    const targetExplode =
      this.manualExplode !== null ? (this.manualExplode ? 1 : 0) : state.scrollExplode;
    const explodeLerp = 1 - Math.exp(-7.5 * dt);
    this.smoothExplode = THREE.MathUtils.lerp(this.smoothExplode, targetExplode, explodeLerp);

    // Subtle organic hover bob + banking micro-motion
    const hoverBobY = Math.sin(elapsed * 2.1) * 0.045;
    const hoverRoll = Math.sin(elapsed * 1.45) * 0.022;
    const hoverPitch = Math.cos(elapsed * 1.7) * 0.018;

    this.rig.root.position.set(
      state.dronePos[0],
      state.dronePos[1] + hoverBobY,
      state.dronePos[2]
    );

    // Apply choreography rotation + subtle mouse-parallax tilt + final-hover user orbit
    const parallaxScale = this.orbitUnlocked ? 0.04 : 0.075;
    this.rig.dronePivot.rotation.set(
      state.droneRot[0] + hoverPitch + this.smoothPointer.y * parallaxScale + this.orbitOffset.pitch,
      state.droneRot[1] + this.smoothPointer.x * parallaxScale * 1.4 + this.orbitOffset.yaw,
      state.droneRot[2] + hoverRoll - this.smoothPointer.x * parallaxScale * 0.55
    );

    // Camera positioning with faint mouse parallax counter-shift
    this._camTargetVec.set(
      state.camPos[0] + this.smoothPointer.x * 0.14,
      state.camPos[1] - this.smoothPointer.y * 0.1,
      state.camPos[2]
    );
    this.camera.position.copy(this._camTargetVec);
    this._lookAtVec.set(state.camLook[0], state.camLook[1], state.camLook[2]);
    this.camera.lookAt(this._lookAtVec);

    // Update Quadcopter assemblies & aerodynamics
    this.rig.update(dt, elapsed, {
      explodeFactor: this.smoothExplode,
      airframeHighlight: state.airframeHighlight,
      activeSubsystemId: this.activeSubsystemId,
      reassemblyPulse: state.reassemblyPulse,
      navBeaconPulse: state.navBeaconPulse
    });

    this.flow.update(dt, elapsed, {
      downwashIntensity: 0.65 - this.smoothExplode * 0.35,
      streamlineIntensity: state.streamlineIntensity,
      explodeFactor: this.smoothExplode
    });

    this.renderer.render(this.scene, this.camera);

    if (this.onFrame) {
      this.onFrame({
        progress: this.smoothScroll,
        rawTarget: this.targetScroll,
        explodeFactor: this.smoothExplode,
        manualExplode: this.manualExplode,
        wireframe: this.rig.wireframeEnabled,
        orbitUnlocked: this.orbitUnlocked,
        droneRot: this.rig.dronePivot.rotation
      });
    }
  }

  dispose() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);

    this.rig.dispose();
    this.flow.dispose();
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
  }
}
