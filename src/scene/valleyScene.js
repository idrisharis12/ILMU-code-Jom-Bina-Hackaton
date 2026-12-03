// Dual-Scale 3D Klang Valley (Selangor & KL) Relief + 1:1 Doorstep Engineering Scene.
// Supports 3 looks ('light' Apple Maps clean, 'tac' Night Ops cyan, 'hacker' green terminal),
// 6 real river corridors with animated downstream pulses, 12 clickable PBT hotspots,
// floating screen-space HTML labels, cursor reticle telemetry, and seamless Dive Doorstep mode.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { KLANG_VALLEY_DEM, KV_DEM_BOUNDS } from '../data/klangValleyDem.js';
import { RIVER_CORRIDORS, PRESETS, DEM_GRID_SIZE } from '../data/presets.js';
import {
  buildMalaysianTerraceHouse,
  buildCampusSpineBlock,
  buildBarrierMesh,
  loadOrBuildAsset,
} from './assetAdapter.js';

const VALLEY_SPAN = 140; // World units for Selangor & KL (~65 km x 65 km)
const DOOR_WORLD = 68;
const WATER_SCALE = 2.0;

export function latLonToValleyXZ(lat, lon) {
  const nx = (lon - KV_DEM_BOUNDS.lonMin) / (KV_DEM_BOUNDS.lonMax - KV_DEM_BOUNDS.lonMin);
  const nz = (KV_DEM_BOUNDS.latMax - lat) / (KV_DEM_BOUNDS.latMax - KV_DEM_BOUNDS.latMin);
  return {
    x: (nx - 0.5) * VALLEY_SPAN,
    z: (nz - 0.5) * VALLEY_SPAN,
  };
}

export function valleyXZToLatLon(x, z) {
  const nx = x / VALLEY_SPAN + 0.5;
  const nz = z / VALLEY_SPAN + 0.5;
  return {
    lat: KV_DEM_BOUNDS.latMax - nz * (KV_DEM_BOUNDS.latMax - KV_DEM_BOUNDS.latMin),
    lon: KV_DEM_BOUNDS.lonMin + nx * (KV_DEM_BOUNDS.lonMax - KV_DEM_BOUNDS.lonMin),
  };
}

export function sampleValleyElevation(lat, lon) {
  const g = KV_DEM_BOUNDS.grid;
  const u = Math.max(0, Math.min(g - 1, ((lon - KV_DEM_BOUNDS.lonMin) / (KV_DEM_BOUNDS.lonMax - KV_DEM_BOUNDS.lonMin)) * (g - 1)));
  const v = Math.max(0, Math.min(g - 1, ((KV_DEM_BOUNDS.latMax - lat) / (KV_DEM_BOUNDS.latMax - KV_DEM_BOUNDS.latMin)) * (g - 1)));
  const c0 = Math.floor(u), r0 = Math.floor(v);
  const c1 = Math.min(g - 1, c0 + 1), r1 = Math.min(g - 1, r0 + 1);
  const tx = u - c0, tz = v - r0;
  const e00 = KLANG_VALLEY_DEM[r0 * g + c0];
  const e10 = KLANG_VALLEY_DEM[r0 * g + c1];
  const e01 = KLANG_VALLEY_DEM[r1 * g + c0];
  const e11 = KLANG_VALLEY_DEM[r1 * g + c1];
  return (e00 * (1 - tx) + e10 * tx) * (1 - tz) + (e01 * (1 - tx) + e11 * tx) * tz;
}

function elevToValleyY(elevM) {
  // Non-linear cartographic compression: preserves coastal/urban subtle slopes while keeping 1,500m Titiwangsa dramatic
  if (elevM <= 0) return -0.3;
  return Math.pow(elevM, 0.58) * 0.34;
}

export class KlangValleyScene {
  constructor(container, { onSelectHotspot, onHoverTerrain } = {}) {
    this.container = container;
    this.onSelectHotspot = onSelectHotspot;
    this.onHoverTerrain = onHoverTerrain;

    this.theme = 'light'; // 'light' | 'tac' | 'hacker'
    this.shot = 'valley'; // 'valley' | 'core' | 'follow' | 'dive'
    this.waterDepthM = 1.2;
    this.hiddenBasins = new Set();
    this.selectedId = PRESETS[0].id;
    this.calibration = { porchCm: 15, doorCm: 30, socketCm: 45, gateWidthM: 3.2 };
    this.barrierSpec = null;
    this.microDem = [...PRESETS[0].fallbackDem];
    this.highGroundVec = null;
    this.isCampus = false;

    this.scene = new THREE.Scene();
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.3, 600);
    this.camera.position.set(-22, 68, 92);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 210;
    this.controls.target.set(0, 2, 4);

    this.hemi = new THREE.HemisphereLight(0xf0f7ff, 0x7b8691, 1.2);
    this.sun = new THREE.DirectionalLight(0xfff5e6, 1.6);
    this.sun.position.set(60, 95, 50);
    this.scene.add(this.hemi, this.sun);

    // Macro Selangor & KL Valley root
    this.valleyGroup = new THREE.Group();
    this.scene.add(this.valleyGroup);

    // Micro 1:1 Doorstep & Sandbag Diorama root (visible in 'dive' shot)
    this.doorstepGroup = new THREE.Group();
    this.doorstepGroup.visible = false;
    this.scene.add(this.doorstepGroup);

    this.valleyTerrainMesh = null;
    this.valleyWireMesh = null;
    this.valleyFloodPlane = null;
    this.riverMeshes = new Map();
    this.flowParticles = [];
    this.hotspotMeshes = new Map();
    this.hotspotPositions = new Map();

    // Doorstep sub-groups
    this.doorTerrainGroup = new THREE.Group();
    this.doorHouseGroup = new THREE.Group();
    this.doorBarrierGroup = new THREE.Group();
    this.doorNeighborsGroup = new THREE.Group();
    this.doorEvacGroup = new THREE.Group();
    this.doorWaterGroup = new THREE.Group();
    this.doorstepGroup.add(
      this.doorTerrainGroup,
      this.doorNeighborsGroup,
      this.doorHouseGroup,
      this.doorBarrierGroup,
      this.doorEvacGroup,
      this.doorWaterGroup
    );
    this.doorNeighborMeta = [];
    this.doorWaterTop = null;
    this.doorWaterWalls = [];
    this.doorBeaconRing = null;

    this.cameraLerp = null;
    this.followT = 0;
    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this._buildValleyTerrain();
    this._buildRiverCorridors();
    this._buildHotspotPins();
    this._buildDoorWaterVolume();
    this.applyTheme('light');

    // Pointer picking & cursor reticle telemetry
    this.renderer.domElement.addEventListener('pointermove', (e) => this._onPointerMove(e));
    this.renderer.domElement.addEventListener('click', (e) => this._onClick(e));

    this.resizeObserver = new ResizeObserver(() => this._onResize());
    this.resizeObserver.observe(container);
    this._raf = requestAnimationFrame(() => this._animate());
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

  _buildValleyTerrain() {
    const segs = 96;
    const geom = new THREE.PlaneGeometry(VALLEY_SPAN, VALLEY_SPAN, segs, segs);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position;
    this.valleyElevs = new Float32Array(pos.count);
    const colors = new Float32Array(pos.count * 3);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const { lat, lon } = valleyXZToLatLon(x, z);
      const elev = sampleValleyElevation(lat, lon);
      this.valleyElevs[i] = elev;
      pos.setY(i, elevToValleyY(elev));
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();

    this.valleyTerrainMesh = new THREE.Mesh(
      geom,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.04 })
    );
    this.valleyGroup.add(this.valleyTerrainMesh);

    this.valleyWireMesh = new THREE.Mesh(
      geom,
      new THREE.MeshBasicMaterial({ color: 0x2ee6ff, wireframe: true, transparent: true, opacity: 0.08 })
    );
    this.valleyWireMesh.position.y = 0.06;
    this.valleyGroup.add(this.valleyWireMesh);

    // Rising valley floodplain water sheet (inundates coastal & low-lying Klang/Shah Alam/Dengkil basins)
    const floodGeom = new THREE.PlaneGeometry(VALLEY_SPAN, VALLEY_SPAN, 24, 24);
    floodGeom.rotateX(-Math.PI / 2);
    this.valleyFloodPlane = new THREE.Mesh(
      floodGeom,
      new THREE.MeshPhysicalMaterial({
        color: 0x1d8cf8,
        roughness: 0.2,
        metalness: 0.06,
        transparent: true,
        opacity: 0.56,
      })
    );
    this.valleyFloodPlane.position.y = elevToValleyY(4);
    this.valleyGroup.add(this.valleyFloodPlane);
  }

  _recolorValleyTerrain() {
    if (!this.valleyTerrainMesh) return;
    const colAttr = this.valleyTerrainMesh.geometry.attributes.color;
    const tmp = new THREE.Color();

    const palettes = {
      light: {
        sea: new THREE.Color(0x9bcdf5),
        coast: new THREE.Color(0xebe6db),
        urban: new THREE.Color(0xe2dfd7),
        foothill: new THREE.Color(0xa6cfa0),
        mountain: new THREE.Color(0x4b8f64),
      },
      tac: {
        sea: new THREE.Color(0x03111c),
        coast: new THREE.Color(0x071a26),
        urban: new THREE.Color(0x0b2533),
        foothill: new THREE.Color(0x113646),
        mountain: new THREE.Color(0x1b4e63),
      },
      hacker: {
        sea: new THREE.Color(0x010903),
        coast: new THREE.Color(0x031708),
        urban: new THREE.Color(0x06240e),
        foothill: new THREE.Color(0x0c3b19),
        mountain: new THREE.Color(0x165e2a),
      },
    };
    const p = palettes[this.theme] || palettes.light;

    for (let i = 0; i < colAttr.count; i++) {
      const e = this.valleyElevs[i];
      if (e <= 1.5) tmp.copy(p.sea);
      else if (e < 18) tmp.copy(p.coast).lerp(p.urban, e / 18);
      else if (e < 90) tmp.copy(p.urban).lerp(p.foothill, (e - 18) / 72);
      else tmp.copy(p.foothill).lerp(p.mountain, Math.min(1, (e - 90) / 420));
      colAttr.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    colAttr.needsUpdate = true;
  }

  _buildRiverCorridors() {
    this.flowParticles = [];
    for (const corridor of RIVER_CORRIDORS) {
      const pts3 = corridor.points.map(([lat, lon]) => {
        const { x, z } = latLonToValleyXZ(lat, lon);
        const y = elevToValleyY(sampleValleyElevation(lat, lon)) + 0.35;
        return new THREE.Vector3(x, y, z);
      });
      const curve = new THREE.CatmullRomCurve3(pts3);
      const tubeGeom = new THREE.TubeGeometry(curve, 64, corridor.id === 'sg-klang' ? 0.52 : 0.36, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(corridor.color),
        emissive: new THREE.Color(corridor.color),
        emissiveIntensity: 0.25,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(tubeGeom, tubeMat);
      this.valleyGroup.add(mesh);
      this.riverMeshes.set(corridor.id, { mesh, curve, corridor });

      // Animated downstream surge pulse spheres along each river
      for (let k = 0; k < 5; k++) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(corridor.id === 'sg-klang' ? 0.62 : 0.48, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        this.valleyGroup.add(dot);
        this.flowParticles.push({ dot, curve, basinId: corridor.id, offset: k / 5 });
      }
    }
  }

  _buildHotspotPins() {
    for (const h of PRESETS) {
      const { x, z } = latLonToValleyXZ(h.lat, h.lon);
      const y = elevToValleyY(sampleValleyElevation(h.lat, h.lon)) + 0.5;
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.userData.hotspotId = h.id;

      const mat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.45 });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 3.2, 8), mat);
      stem.position.y = 1.6;
      stem.userData.hotspotId = h.id;
      group.add(stem);

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 14), mat);
      head.position.y = 3.4;
      head.userData.hotspotId = h.id;
      group.add(head);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.6, 20),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      ring.userData.hotspotId = h.id;
      group.add(ring);

      this.valleyGroup.add(group);
      this.hotspotMeshes.set(h.id, { group, mat, ring, hotspot: h });
      this.hotspotPositions.set(h.id, new THREE.Vector3(x, y + 4.4, z));
    }
  }

  _buildDoorWaterVolume() {
    const size = DOOR_WORLD - 0.15;
    const topGeom = new THREE.PlaneGeometry(size, size, 24, 24);
    topGeom.rotateX(-Math.PI / 2);
    this.doorWaterTop = new THREE.Mesh(
      topGeom,
      new THREE.MeshPhysicalMaterial({
        color: 0x1d8cf8,
        roughness: 0.18,
        metalness: 0.08,
        transparent: true,
        opacity: 0.68,
      })
    );
    this.doorWaterGroup.add(this.doorWaterTop);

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
    this.doorWaterWalls = wallSpecs.map(({ pos, rotY }) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, 1), sideMat);
      m.position.set(...pos);
      m.rotation.y = rotY;
      this.doorWaterGroup.add(m);
      return m;
    });
  }

  async updateDoorstepLocation({ demGrid, isCampus, calibration, highGroundVec }) {
    this.microDem = demGrid;
    this.isCampus = isCampus;
    this.calibration = calibration;
    this.highGroundVec = highGroundVec;

    const pinElev = Number(demGrid[24] ?? 10);
    const sampleMicro = (x, z) => {
      const u = ((x + DOOR_WORLD / 2) / DOOR_WORLD) * (DEM_GRID_SIZE - 1);
      const v = ((z + DOOR_WORLD / 2) / DOOR_WORLD) * (DEM_GRID_SIZE - 1);
      const c0 = Math.max(0, Math.min(6, Math.floor(u))), r0 = Math.max(0, Math.min(6, Math.floor(v)));
      const c1 = Math.min(6, c0 + 1), r1 = Math.min(6, r0 + 1);
      const tx = Math.max(0, Math.min(1, u - c0)), tz = Math.max(0, Math.min(1, v - r0));
      const e00 = demGrid[r0 * 7 + c0], e10 = demGrid[r0 * 7 + c1];
      const e01 = demGrid[r1 * 7 + c0], e11 = demGrid[r1 * 7 + c1];
      return (e00 * (1 - tx) + e10 * tx) * (1 - tz) + (e01 * (1 - tx) + e11 * tx) * tz;
    };

    // Build doorstep micro terrain
    this._clearGroup(this.doorTerrainGroup);
    const geom = new THREE.PlaneGeometry(DOOR_WORLD, DOOR_WORLD, 40, 40);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      let y = (sampleMicro(x, z) - pinElev) * 1.7;
      if (z >= 6.3 && z <= 7.6 && Math.abs(x) < DOOR_WORLD * 0.46) y -= 0.72;
      pos.setY(i, y);
    }
    geom.computeVertexNormals();
    this.doorTerrainGroup.add(
      new THREE.Mesh(geom, new THREE.MeshStandardMaterial({ color: this.theme === 'light' ? 0xcfdcc8 : 0x263f48, roughness: 0.9 }))
    );

    const road = new THREE.Mesh(
      new THREE.BoxGeometry(DOOR_WORLD * 0.96, 0.14, 4.2),
      new THREE.MeshStandardMaterial({ color: 0x33414c, roughness: 0.88 })
    );
    road.position.set(0, 0.04, 9.8);
    this.doorTerrainGroup.add(road);

    // Pinned house or campus spine
    this._clearGroup(this.doorHouseGroup);
    const key = isCampus ? 'campusBlock' : 'house';
    const asset = await loadOrBuildAsset(key, () =>
      isCampus
        ? buildCampusSpineBlock(this.calibration, WATER_SCALE)
        : buildMalaysianTerraceHouse(this.calibration, WATER_SCALE)
    );
    this.doorHouseGroup.add(asset);

    // Surrounding blocks
    this._clearGroup(this.doorNeighborsGroup);
    this.doorNeighborMeta = [];
    const spacing = DOOR_WORLD / 6;
    const wallMat = new THREE.MeshStandardMaterial({ color: this.theme === 'light' ? 0xd9e1e8 : 0x283e4d, roughness: 0.8 });
    for (let r = 1; r <= 5; r++) {
      for (let c = 1; c <= 5; c++) {
        if (Math.abs(r - 3) <= 1 && Math.abs(c - 3) <= 1) continue;
        if ((r + c) % 2 !== 0) continue;
        const x = (c - 3) * spacing, z = (r - 3) * spacing;
        const elev = sampleMicro(x, z);
        const y = (elev - pinElev) * 1.7;
        const g = new THREE.Group();
        const h = isCampus ? 5.6 : 3.8;
        const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, h, 4.8), wallMat);
        body.position.y = h / 2;
        g.add(body);
        const roofMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.6 });
        const roof = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.36, 5.1), roofMat);
        roof.position.y = h + 0.18;
        g.add(roof);
        g.position.set(x, y, z);
        this.doorNeighborsGroup.add(g);
        this.doorNeighborMeta.push({ elevM: elev, roofMat });
      }
    }

    // High-ground PPS beacon
    this._clearGroup(this.doorEvacGroup);
    if (highGroundVec && highGroundVec.distanceM > 0) {
      const tx = (highGroundVec.gridCol - 3) * spacing;
      const tz = (highGroundVec.gridRow - 3) * spacing;
      const ty = (highGroundVec.bestElevationM - pinElev) * 1.7;
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 7.2, 16),
        new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.7 })
      );
      pillar.position.set(tx, ty + 3.6, tz);
      this.doorEvacGroup.add(pillar);

      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 1.4, 5.2),
        new THREE.Vector3(tx * 0.5, Math.max(ty, 2.5) + 4.0, tz * 0.5 + 2.0),
        new THREE.Vector3(tx, ty + 1.2, tz)
      );
      this.doorEvacGroup.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(curve, 24, 0.16, 8, false),
          new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 })
        )
      );
    }

    this.updateFloodState(this.waterDepthM, this.barrierSpec, this.selectedId);
  }

  applyTheme(theme) {
    this.theme = theme;
    const bgHex = theme === 'light' ? 0xeef3f8 : theme === 'hacker' ? 0x010803 : 0x050a11;
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.FogExp2(bgHex, theme === 'light' ? 0.0022 : 0.0038);

    this.hemi.intensity = theme === 'light' ? 1.3 : 0.7;
    this.sun.intensity = theme === 'light' ? 1.55 : 0.85;

    if (this.valleyWireMesh) {
      this.valleyWireMesh.material.color.setHex(theme === 'hacker' ? 0x3dff7f : theme === 'tac' ? 0x2ee6ff : 0x64748b);
      this.valleyWireMesh.material.opacity = theme === 'light' ? 0.05 : 0.14;
    }
    this._recolorValleyTerrain();

    for (const { mesh, corridor } of this.riverMeshes.values()) {
      const col = theme === 'hacker' ? '#3dff7f' : theme === 'tac' ? corridor.tacColor : corridor.color;
      mesh.material.color.set(col);
      mesh.material.emissive.set(col);
      mesh.material.emissiveIntensity = theme === 'light' ? 0.12 : 0.55;
    }
  }

  setHiddenBasins(hiddenSet) {
    this.hiddenBasins = hiddenSet;
    for (const [id, { mesh }] of this.riverMeshes.entries()) {
      mesh.visible = !hiddenSet.has(id);
    }
    for (const fp of this.flowParticles) {
      fp.dot.visible = !hiddenSet.has(fp.basinId);
    }
  }

  updateFloodState(waterDepthM, barrierSpec, selectedId) {
    this.waterDepthM = Math.max(0, Number(waterDepthM) || 0);
    this.barrierSpec = barrierSpec;
    this.selectedId = selectedId;

    // Macro valley flood plane rises dynamically across low-lying Selangor & KL basins
    if (this.valleyFloodPlane) {
      const floodElevM = 3 + this.waterDepthM * 10.5;
      this.valleyFloodPlane.position.y = elevToValleyY(floodElevM);
      this.valleyFloodPlane.visible = this.waterDepthM > 0.02;
    }

    // Color hotspot pins by breach severity
    const doorM = (this.calibration.doorCm ?? 30) / 100;
    const porchM = (this.calibration.porchCm ?? 15) / 100;
    for (const [id, { mat, ring, hotspot }] of this.hotspotMeshes.entries()) {
      // Lower elevation hotspots experience deeper relative ponding
      const basinFactor = hotspot.baseElevM <= 15 ? 1.0 : hotspot.baseElevM <= 32 ? 0.85 : 0.72;
      const localDepth = this.waterDepthM * basinFactor;
      const hex = localDepth >= 0.9 ? 0xef4444 : localDepth >= doorM ? 0xf97316 : localDepth >= porchM ? 0xf59e0b : 0x22c55e;
      mat.color.setHex(hex);
      mat.emissive.setHex(hex);
      mat.emissiveIntensity = id === selectedId ? 0.85 : 0.35;
      ring.material.color.setHex(hex);
      ring.scale.setScalar(id === selectedId ? 1.65 : 1.0);
    }

    // Micro Doorstep water & 3D sandbag/floodgate barrier
    const waterY = this.waterDepthM <= 0.01 ? -0.68 : this.waterDepthM * WATER_SCALE;
    const vis = this.waterDepthM > 0.005;
    this.doorWaterGroup.visible = vis;
    if (vis && this.doorWaterTop) {
      this.doorWaterTop.position.y = waterY;
      const wallH = Math.max(0.2, waterY + 1.6);
      for (const w of this.doorWaterWalls) {
        w.scale.y = wallH;
        w.position.y = -1.6 + wallH / 2;
      }
    }

    this._clearGroup(this.doorBarrierGroup);
    if (barrierSpec?.needed) {
      const mesh = buildBarrierMesh(barrierSpec, this.calibration.gateWidthM, WATER_SCALE);
      mesh.position.set(0, ((this.calibration.porchCm ?? 15) / 100) * WATER_SCALE, 4.95);
      this.doorBarrierGroup.add(mesh);
    }

    const pinElev = Number(this.microDem[24] ?? 10);
    const waterASL = pinElev + this.waterDepthM;
    for (const item of this.doorNeighborMeta) {
      const localDepth = waterASL - item.elevM;
      item.roofMat.color.setHex(localDepth >= doorM ? 0xef4444 : localDepth >= porchM ? 0xf59e0b : 0x22c55e);
    }
  }

  setShot(shotName, focusLatLon = null) {
    this.shot = shotName;
    const isDive = shotName === 'dive';
    this.valleyGroup.visible = !isDive;
    this.doorstepGroup.visible = isDive;

    if (isDive) {
      this._lerpCamera([12.5, 8.8, 17.5], [0, 2.0, 1.5]);
      return;
    }
    if (shotName === 'core') {
      const { x, z } = latLonToValleyXZ(3.149, 101.6955);
      this._lerpCamera([x - 16, 26, z + 26], [x, 2, z]);
      return;
    }
    if (shotName === 'follow') {
      this.followT = 0;
      return;
    }
    if (focusLatLon) {
      const { x, z } = latLonToValleyXZ(focusLatLon.lat, focusLatLon.lon);
      this._lerpCamera([x - 14, 28, z + 28], [x, 2, z]);
      return;
    }
    // Default: Whole Selangor & KL Valley
    this._lerpCamera([-22, 68, 92], [0, 2, 4]);
  }

  _lerpCamera(posArr, targetArr) {
    this.cameraLerp = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...posArr),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...targetArr),
      t: 0,
    };
  }

  getProjectedLabels() {
    if (!this.valleyGroup.visible) return [];
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const out = [];
    for (const [id, vec] of this.hotspotPositions.entries()) {
      const p = vec.clone().project(this.camera);
      if (p.z > 1) continue;
      out.push({
        id,
        x: (p.x * 0.5 + 0.5) * w,
        y: (-p.y * 0.5 + 0.5) * h,
      });
    }
    return out;
  }

  captureSnapshotDataUrl() {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  _onPointerMove(ev) {
    if (!this.valleyGroup.visible || !this.onHoverTerrain) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.valleyTerrainMesh);
    if (hits.length) {
      const pt = hits[0].point;
      const { lat, lon } = valleyXZToLatLon(pt.x, pt.z);
      const elevM = Math.round(sampleValleyElevation(lat, lon));
      this.onHoverTerrain({ x: ev.clientX, y: ev.clientY, lat, lon, elevM });
    } else {
      this.onHoverTerrain(null);
    }
  }

  _onClick(ev) {
    if (!this.valleyGroup.visible || !this.onSelectHotspot) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = Array.from(this.hotspotMeshes.values()).map((h) => h.group);
    const hits = this.raycaster.intersectObjects(targets, true);
    if (hits.length && hits[0].object.userData.hotspotId) {
      this.onSelectHotspot(hits[0].object.userData.hotspotId);
    }
  }

  _onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    this._raf = requestAnimationFrame(() => this._animate());
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Downstream surge pulses along the 6 Klang Valley river corridors
    const flowSpeed = 0.045 + this.waterDepthM * 0.035;
    for (const fp of this.flowParticles) {
      if (!fp.dot.visible) continue;
      const t = (elapsed * flowSpeed + fp.offset) % 1;
      fp.dot.position.copy(fp.curve.getPointAt(t));
    }

    // Animated Sg. Klang river chase camera when 'follow' shot is active
    if (this.shot === 'follow' && this.valleyGroup.visible) {
      const klang = this.riverMeshes.get('sg-klang');
      if (klang) {
        this.followT = (this.followT + dt * 0.045) % 1;
        const p = klang.curve.getPointAt(this.followT);
        const ahead = klang.curve.getPointAt(Math.min(0.99, this.followT + 0.05));
        this.camera.position.lerp(new THREE.Vector3(p.x - 10, p.y + 18, p.z + 18), 0.06);
        this.controls.target.lerp(ahead, 0.08);
      }
    }

    // Gentle wave ripple in Dive Doorstep mode
    if (this.doorstepGroup.visible && this.doorWaterGroup.visible && this.doorWaterTop) {
      const pos = this.doorWaterTop.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i);
        pos.setY(i, Math.sin(x * 0.22 + elapsed * 1.9) * 0.055 + Math.cos(z * 0.25 + elapsed * 1.4) * 0.045);
      }
      pos.needsUpdate = true;
    }

    if (this.cameraLerp) {
      this.cameraLerp.t = Math.min(1, this.cameraLerp.t + dt * 2.2);
      const ease = 1 - (1 - this.cameraLerp.t) ** 3;
      this.camera.position.lerpVectors(this.cameraLerp.startPos, this.cameraLerp.endPos, ease);
      this.controls.target.lerpVectors(this.cameraLerp.startTarget, this.cameraLerp.endTarget, ease);
      if (this.cameraLerp.t >= 1) this.cameraLerp = null;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
