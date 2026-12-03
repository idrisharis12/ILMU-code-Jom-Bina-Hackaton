// Interactive Three.js 3D DEM Terrain, Malaysian Neighborhood/Campus, Dynamic Barrier,
// Animated Cross-Section Water Volume, and High-Ground PPS Evacuation Beacon.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DEM_GRID_SIZE } from '../data/presets.js';
import {
  buildMalaysianTerraceHouse,
  buildCampusSpineBlock,
  buildBarrierMesh,
  loadOrBuildAsset,
} from './assetAdapter.js';

const WORLD_SIZE = 72;         // 3D diorama span representing ~360m x 360m basin
const DEM_VERTICAL_EXAG = 1.8; // Subtle terrain vertical exaggeration for readable slopes
const WATER_SCALE = 2.0;       // 1m floodwater = 2.0 vertical scene units

const CAMERA_PRESETS = {
  doorstep: { pos: [11.5, 8.2, 16.5], target: [0, 2.0, 1.5] },
  neighborhood: { pos: [34, 27, 38], target: [0, 1.5, 0] },
  topographic: { pos: [0.5, 58, 28], target: [0, 0, 0] },
};

export class FloodSceneController {
  constructor(container) {
    this.container = container;
    this.demGrid = new Array(DEM_GRID_SIZE * DEM_GRID_SIZE).fill(10);
    this.pinElevM = 10;
    this.mode = 'doorstep';
    this.calibration = { porchCm: 15, doorCm: 30, socketCm: 45, gateWidthM: 3.2 };
    this.waterDepthM = 1.2;
    this.barrierSpec = null;
    this.highGroundVec = null;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1b24);
    this.scene.fog = new THREE.FogExp2(0x0d1b24, 0.0075);

    const w = container.clientWidth || 800;
    const h = container.clientHeight || 520;
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 320);
    this.camera.position.set(...CAMERA_PRESETS.neighborhood.pos);

    // preserveDrawingBuffer: true enables PNG Preparedness Card export & headless verification
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 110;
    this.controls.target.set(...CAMERA_PRESETS.neighborhood.target);

    this._setupLights();
    this.worldRoot = new THREE.Group();
    this.scene.add(this.worldRoot);

    this.terrainGroup = new THREE.Group();
    this.pinnedGroup = new THREE.Group();
    this.barrierGroup = new THREE.Group();
    this.neighborsGroup = new THREE.Group();
    this.evacGroup = new THREE.Group();
    this.waterGroup = new THREE.Group();

    this.worldRoot.add(
      this.terrainGroup,
      this.neighborsGroup,
      this.pinnedGroup,
      this.barrierGroup,
      this.evacGroup,
      this.waterGroup
    );

    this.neighborMeta = [];
    this.waterTopMesh = null;
    this.waterWalls = [];
    this.beaconRing = null;
    this.cameraLerp = null;
    this.clock = new THREE.Clock();

    this._buildWaterVolume();

    this.resizeObserver = new ResizeObserver(() => this._onResize());
    this.resizeObserver.observe(container);

    this._raf = requestAnimationFrame(() => this._animate());
  }

  _setupLights() {
    const hemi = new THREE.HemisphereLight(0xd9f0ff, 0x1a2c38, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff5e4, 1.35);
    sun.position.set(32, 48, 26);
    this.scene.add(sun);

    const fill = new THREE.DirectionalLight(0x38bdf8, 0.45);
    fill.position.set(-28, 18, -22);
    this.scene.add(fill);
  }

  _sampleElevationAt(x, z) {
    // Map world x, z in [-WORLD_SIZE/2, WORLD_SIZE/2] to [0, DEM_GRID_SIZE - 1]
    const u = ((x + WORLD_SIZE / 2) / WORLD_SIZE) * (DEM_GRID_SIZE - 1);
    const v = ((z + WORLD_SIZE / 2) / WORLD_SIZE) * (DEM_GRID_SIZE - 1);

    const c0 = Math.max(0, Math.min(DEM_GRID_SIZE - 1, Math.floor(u)));
    const r0 = Math.max(0, Math.min(DEM_GRID_SIZE - 1, Math.floor(v)));
    const c1 = Math.min(DEM_GRID_SIZE - 1, c0 + 1);
    const r1 = Math.min(DEM_GRID_SIZE - 1, r0 + 1);

    const tx = Math.max(0, Math.min(1, u - c0));
    const tz = Math.max(0, Math.min(1, v - r0));

    const e00 = Number(this.demGrid[r0 * DEM_GRID_SIZE + c0] ?? this.pinElevM);
    const e10 = Number(this.demGrid[r0 * DEM_GRID_SIZE + c1] ?? this.pinElevM);
    const e01 = Number(this.demGrid[r1 * DEM_GRID_SIZE + c0] ?? this.pinElevM);
    const e11 = Number(this.demGrid[r1 * DEM_GRID_SIZE + c1] ?? this.pinElevM);

    const top = e00 * (1 - tx) + e10 * tx;
    const bot = e01 * (1 - tx) + e11 * tx;
    return top * (1 - tz) + bot * tz;
  }

  _elevToY(elevM) {
    return (elevM - this.pinElevM) * DEM_VERTICAL_EXAG;
  }

  _clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children.pop();
      child.traverse?.((obj) => {
        obj.geometry?.dispose?.();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose?.());
        else obj.material?.dispose?.();
      });
    }
  }

  async updateLocation({ demGrid, mode, calibration, highGroundVec }) {
    this.demGrid = demGrid;
    const centerIdx = Math.floor(DEM_GRID_SIZE / 2) * DEM_GRID_SIZE + Math.floor(DEM_GRID_SIZE / 2);
    this.pinElevM = Number(demGrid[centerIdx] ?? 10);
    this.mode = mode;
    this.calibration = calibration;
    this.highGroundVec = highGroundVec;

    this._buildTerrainMesh();
    await this._buildPinnedProperty();
    this._buildSurroundingBlocks();
    this._buildEvacuationBeacon();
    this.updateWaterAndBarrier(this.waterDepthM, this.barrierSpec);
  }

  _buildTerrainMesh() {
    this._clearGroup(this.terrainGroup);

    const segs = 44;
    const geom = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const lowCol = new THREE.Color(0x283a44);
    const midCol = new THREE.Color(0x375257);
    const highCol = new THREE.Color(0x3f6e5c);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const elev = this._sampleElevationAt(x, z);
      let y = this._elevToY(elev);

      // Carve a recessed roadside monsoon drain ("longkang") at z in [6.3, 7.6]
      if (z >= 6.3 && z <= 7.6 && Math.abs(x) < WORLD_SIZE * 0.47) {
        y -= 0.72;
      }

      pos.setY(i, y);

      const rel = Math.max(-2.5, Math.min(4.5, elev - this.pinElevM));
      if (rel < 0) tmp.copy(lowCol).lerp(midCol, (rel + 2.5) / 2.5);
      else tmp.copy(midCol).lerp(highCol, Math.min(1, rel / 4.0));

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.05,
    });
    const mesh = new THREE.Mesh(geom, terrainMat);
    this.terrainGroup.add(mesh);

    // Subtle topographic wire overlay for hydrological map legibility
    const wire = new THREE.Mesh(
      geom,
      new THREE.MeshBasicMaterial({ color: 0x628599, wireframe: true, transparent: true, opacity: 0.14 })
    );
    wire.position.y = 0.03;
    this.terrainGroup.add(wire);

    // Geological cross-section plinth under the terrain block
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_SIZE, 6.0, WORLD_SIZE),
      new THREE.MeshStandardMaterial({ color: 0x13222b, roughness: 0.95 })
    );
    skirt.position.y = -4.2;
    this.terrainGroup.add(skirt);

    // Asphalt road passing in front of the pinned property (z = 9.8)
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(WORLD_SIZE * 0.96, 0.14, 4.2),
      new THREE.MeshStandardMaterial({ color: 0x26323a, roughness: 0.88 })
    );
    road.position.set(0, 0.04, 9.8);
    this.terrainGroup.add(road);

    // Road center dashed markings
    for (let rx = -28; rx <= 28; rx += 6) {
      const dash = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.03, 0.18),
        new THREE.MeshBasicMaterial({ color: 0xdbe6ec })
      );
      dash.position.set(rx, 0.12, 9.8);
      this.terrainGroup.add(dash);
    }

    // Longkang concrete drain walls
    const drainWallMat = new THREE.MeshStandardMaterial({ color: 0x5c6f7a, roughness: 0.9 });
    const drainBed = new THREE.Mesh(new THREE.BoxGeometry(WORLD_SIZE * 0.94, 0.12, 1.3), drainWallMat);
    drainBed.position.set(0, -0.74, 6.95);
    this.terrainGroup.add(drainBed);
  }

  async _buildPinnedProperty() {
    this._clearGroup(this.pinnedGroup);
    const key = this.mode === 'campus' ? 'campusBlock' : 'house';
    const builder = () =>
      this.mode === 'campus'
        ? buildCampusSpineBlock(this.calibration, WATER_SCALE)
        : buildMalaysianTerraceHouse(this.calibration, WATER_SCALE);

    const asset = await loadOrBuildAsset(key, builder);
    asset.position.set(0, 0, 0);
    this.pinnedGroup.add(asset);
  }

  _buildSurroundingBlocks() {
    this._clearGroup(this.neighborsGroup);
    this.neighborMeta = [];

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x2a404f, roughness: 0.82 });
    const spacing = WORLD_SIZE / (DEM_GRID_SIZE - 1);

    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        // Leave center clear for pinned property and immediate road
        if (Math.abs(r - 3) <= 1 && Math.abs(c - 3) <= 1) continue;
        if ((r + c) % 2 !== 0) continue;

        const x = (c - 3) * spacing;
        const z = (r - 3) * spacing;
        const elev = this._sampleElevationAt(x, z);
        const y = this._elevToY(elev);

        const isCampus = this.mode === 'campus';
        const w = isCampus ? 7.4 : 5.4;
        const d = isCampus ? 5.2 : 5.0;
        const h = isCampus ? 5.8 : 3.6 + ((r * 3 + c) % 2) * 1.1;

        const blockGroup = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
        body.position.y = h / 2;
        blockGroup.add(body);

        const roofMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 });
        const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.38, d + 0.35), roofMat);
        roof.position.y = h + 0.19;
        blockGroup.add(roof);

        blockGroup.position.set(x, y, z);
        this.neighborsGroup.add(blockGroup);
        this.neighborMeta.push({ elevM: elev, roofMat });
      }
    }
  }

  _buildEvacuationBeacon() {
    this._clearGroup(this.evacGroup);
    if (!this.highGroundVec || this.highGroundVec.distanceM === 0) return;

    const spacing = WORLD_SIZE / (DEM_GRID_SIZE - 1);
    const tx = (this.highGroundVec.gridCol - 3) * spacing;
    const tz = (this.highGroundVec.gridRow - 3) * spacing;
    const ty = this._elevToY(this.highGroundVec.bestElevationM);

    // High-ground PPS glowing pillar
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 7.5, 16),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.65 })
    );
    pillar.position.set(tx, ty + 3.75, tz);
    this.evacGroup.add(pillar);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2.0, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(tx, ty + 0.25, tz);
    this.beaconRing = ring;
    this.evacGroup.add(ring);

    // Elevated evacuation route arc from pinned front gate to high ground
    const start = new THREE.Vector3(0, 1.4, 5.2);
    const mid = new THREE.Vector3(tx * 0.5, Math.max(ty, 2.5) + 4.2, tz * 0.5 + 2.0);
    const end = new THREE.Vector3(tx, ty + 1.2, tz);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 28, 0.16, 8, false),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 })
    );
    this.evacGroup.add(tube);
  }

  _buildWaterVolume() {
    this._clearGroup(this.waterGroup);
    const size = WORLD_SIZE - 0.15;

    const topGeom = new THREE.PlaneGeometry(size, size, 28, 28);
    topGeom.rotateX(-Math.PI / 2);
    const topMat = new THREE.MeshPhysicalMaterial({
      color: 0x1ca3de,
      roughness: 0.18,
      metalness: 0.08,
      transmission: 0.35,
      transparent: true,
      opacity: 0.68,
    });

    this.waterTopMesh = new THREE.Mesh(topGeom, topMat);
    this.waterBaseYPositions = Float32Array.from(topGeom.attributes.position.array);
    this.waterGroup.add(this.waterTopMesh);

    // 4 translucent cross-section aquarium side walls
    const sideMat = new THREE.MeshBasicMaterial({
      color: 0x0e6b94,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
    });
    const wallSpecs = [
      { pos: [0, 0, size / 2], rotY: 0 },
      { pos: [0, 0, -size / 2], rotY: 0 },
      { pos: [size / 2, 0, 0], rotY: Math.PI / 2 },
      { pos: [-size / 2, 0, 0], rotY: Math.PI / 2 },
    ];
    this.waterWalls = wallSpecs.map(({ pos, rotY }) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, 1), sideMat);
      m.position.set(...pos);
      m.rotation.y = rotY;
      this.waterGroup.add(m);
      return m;
    });
  }

  updateWaterAndBarrier(waterDepthM, barrierSpec) {
    this.waterDepthM = Math.max(0, Number(waterDepthM) || 0);
    this.barrierSpec = barrierSpec;

    // Water starts inside the recessed longkang (-0.70) at 0.00m and rises linearly with WATER_SCALE
    const waterY = this.waterDepthM <= 0.01 ? -0.68 : this.waterDepthM * WATER_SCALE;
    const visible = this.waterDepthM > 0.005;
    this.waterGroup.visible = visible;

    if (visible && this.waterTopMesh) {
      this.waterTopMesh.position.y = waterY;
      const baseFloorY = -1.6;
      const wallH = Math.max(0.2, waterY - baseFloorY);
      for (const wall of this.waterWalls) {
        wall.scale.y = wallH;
        wall.position.y = baseFloorY + wallH / 2;
      }

      // Tint water murkier/deeper amber-teal during severe surge
      const mat = this.waterTopMesh.material;
      if (this.waterDepthM >= 1.2) mat.color.setHex(0x16789c);
      else mat.color.setHex(0x1ca3de);
    }

    // Rebuild 3D barrier across the front gate/entry (z = 4.95)
    this._clearGroup(this.barrierGroup);
    if (barrierSpec?.needed) {
      const mesh = buildBarrierMesh(barrierSpec, this.calibration.gateWidthM, WATER_SCALE);
      const porchY = ((this.calibration.porchCm ?? 15) / 100) * WATER_SCALE;
      mesh.position.set(0, porchY, 4.95);
      this.barrierGroup.add(mesh);
    }

    // Color surrounding neighborhood roofs dynamically by breach status
    const doorM = (this.calibration.doorCm ?? 30) / 100;
    const porchM = (this.calibration.porchCm ?? 15) / 100;
    const waterASL = this.pinElevM + this.waterDepthM;

    for (const item of this.neighborMeta) {
      const localDepth = waterASL - item.elevM;
      if (localDepth >= doorM) item.roofMat.color.setHex(0xef4444);
      else if (localDepth >= porchM) item.roofMat.color.setHex(0xf59e0b);
      else item.roofMat.color.setHex(0x22c55e);
    }
  }

  setCameraPreset(name) {
    const preset = CAMERA_PRESETS[name];
    if (!preset) return;
    this.cameraLerp = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...preset.pos),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...preset.target),
      t: 0,
    };
  }

  captureSnapshotDataUrl() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  _onResize() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 520;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    this._raf = requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Gentle animated ripple on water top surface
    if (this.waterGroup.visible && this.waterTopMesh) {
      const pos = this.waterTopMesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const wave = Math.sin(x * 0.22 + elapsed * 1.9) * 0.055 + Math.cos(z * 0.25 + elapsed * 1.4) * 0.045;
        pos.setY(i, wave);
      }
      pos.needsUpdate = true;
    }

    // Subtle pulse on high-ground evacuation ring
    if (this.beaconRing) {
      const s = 1 + Math.sin(elapsed * 3.0) * 0.14;
      this.beaconRing.scale.set(s, s, 1);
    }

    // Smooth camera preset transition
    if (this.cameraLerp) {
      this.cameraLerp.t = Math.min(1, this.cameraLerp.t + dt * 2.4);
      const ease = 1 - (1 - this.cameraLerp.t) ** 3;
      this.camera.position.lerpVectors(this.cameraLerp.startPos, this.cameraLerp.endPos, ease);
      this.controls.target.lerpVectors(this.cameraLerp.startTarget, this.cameraLerp.endTarget, ease);
      if (this.cameraLerp.t >= 1) this.cameraLerp = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
