// Modular 3D asset adapter: uses procedural Malaysian architectural & defense geometry now,
// and supports drop-in Hi3D .glb models later by populating HI3D_ASSET_MANIFEST URLs.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const HI3D_ASSET_MANIFEST = {
  house: null,          // Future: './models/malaysian-terrace-hi3d.glb'
  campusBlock: null,    // Future: './models/apu-campus-block-hi3d.glb'
  sandbagUnit: null,    // Future: './models/sandbag-hi3d.glb'
  floodgate: null,      // Future: './models/aluminum-floodgate-hi3d.glb'
};

const gltfLoader = new GLTFLoader();
const gltfCache = new Map();

export async function loadOrBuildAsset(key, fallbackBuilder) {
  const url = HI3D_ASSET_MANIFEST[key];
  if (!url) return fallbackBuilder();
  try {
    if (!gltfCache.has(url)) {
      const gltf = await gltfLoader.loadAsync(url);
      gltfCache.set(url, gltf.scene);
    }
    return gltfCache.get(url).clone(true);
  } catch {
    return fallbackBuilder();
  }
}

/**
 * Procedural Malaysian 2-storey terrace house with calibrated porch step, doorway threshold,
 * ground-floor DB/socket hazard band, and a compact car parked in the porch.
 * Scale convention: 1 Three.js world unit = 1 meter horizontally around the pinned lot;
 * vertical flood & building heights use `verticalScale` for crisp spatial legibility.
 */
export function buildMalaysianTerraceHouse(calibration = {}, verticalScale = 2.0) {
  const group = new THREE.Group();
  const porchY = ((calibration.porchCm ?? 15) / 100) * verticalScale;
  const doorY = ((calibration.doorCm ?? 30) / 100) * verticalScale;
  const socketY = ((calibration.socketCm ?? 45) / 100) * verticalScale;

  // Materials
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.78, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x34495a, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xb8523a, roughness: 0.72 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9aa9b4, roughness: 0.88 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x6e4730, roughness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x5ab8e6, roughness: 0.2, metalness: 0.4, opacity: 0.82, transparent: true });
  const carPaintMat = new THREE.MeshStandardMaterial({ color: 0x1ca3de, roughness: 0.35, metalness: 0.45 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x182128, roughness: 0.9 });

  // Car porch apron slab (extends forward toward +Z road)
  const porchSlab = new THREE.Mesh(new THREE.BoxGeometry(5.8, Math.max(0.18, porchY), 4.6), concreteMat);
  porchSlab.position.set(0, Math.max(0.18, porchY) / 2, 2.5);
  group.add(porchSlab);

  // Raised interior plinth up to front doorstep threshold
  const interiorPlinth = new THREE.Mesh(new THREE.BoxGeometry(5.6, Math.max(0.24, doorY), 6.2), trimMat);
  interiorPlinth.position.set(0, Math.max(0.24, doorY) / 2, -2.5);
  group.add(interiorPlinth);

  // Main 2-storey house volume
  const houseH = 5.4 * (verticalScale / 2.0);
  const body = new THREE.Mesh(new THREE.BoxGeometry(5.5, houseH, 6.0), wallMat);
  body.position.set(0, doorY + houseH / 2, -2.5);
  group.add(body);

  // Front doorstep threshold highlight strip (visible calibration marker)
  const thresholdMarker = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.14, 0.45),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.35 })
  );
  thresholdMarker.position.set(-0.9, doorY, 0.55);
  thresholdMarker.name = 'thresholdMarker';
  group.add(thresholdMarker);

  // Front wooden door
  const doorH = 2.0 * (verticalScale / 2.0);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, doorH, 0.12), doorMat);
  door.position.set(-0.9, doorY + doorH / 2, 0.52);
  group.add(door);

  // Ground-floor wall socket / DB cutoff band
  const socketBand = new THREE.Mesh(
    new THREE.BoxGeometry(5.62, 0.12, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.45 })
  );
  socketBand.position.set(0, socketY, 0.54);
  socketBand.name = 'socketMarker';
  group.add(socketBand);

  // Windows (ground + upper floor)
  const win1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 0.1), glassMat);
  win1.position.set(1.25, doorY + 1.4, 0.52);
  group.add(win1);

  const winUpper = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.15, 0.1), glassMat);
  winUpper.position.set(0, doorY + 3.8, 0.52);
  group.add(winUpper);

  // Car porch canopy roof + 2 pillars
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 4.4), trimMat);
  canopy.position.set(0, doorY + 2.55, 2.5);
  group.add(canopy);

  for (const px of [-2.6, 2.6]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.55, 0.24), wallMat);
    pillar.position.set(px, porchY + 1.25, 4.5);
    group.add(pillar);
  }

  // Pitched terracotta roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.65, 2.1, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, doorY + houseH + 1.0, -2.5);
  roof.name = 'pinnedRoof';
  group.add(roof);

  // Compact Malaysian hatchback parked on porch (visual wading / float indicator)
  const car = new THREE.Group();
  car.name = 'parkedCar';
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.62, 3.1), carPaintMat);
  chassis.position.set(0, 0.52, 0);
  car.add(chassis);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 1.55), glassMat);
  cabin.position.set(0, 1.04, -0.18);
  car.add(cabin);
  for (const [wx, wz] of [[-0.78, 0.95], [0.78, 0.95], [-0.78, -0.95], [0.78, -0.95]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 12), wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.26, wz);
    car.add(wheel);
  }
  car.position.set(1.15, porchY, 2.55);
  group.add(car);

  return group;
}

/**
 * Procedural Malaysian University Campus Spine (APU Bukit Jalil Drill Mode).
 */
export function buildCampusSpineBlock(calibration = {}, verticalScale = 2.0) {
  const group = new THREE.Group();
  const doorY = ((calibration.doorCm ?? 30) / 100) * verticalScale;
  const socketY = ((calibration.socketCm ?? 45) / 100) * verticalScale;

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd9e3ea, roughness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.5, transparent: true, opacity: 0.78 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.5 });

  // Ground concourse apron
  const apron = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.25, 7.2), new THREE.MeshStandardMaterial({ color: 0x899aa6, roughness: 0.85 }));
  apron.position.set(0, 0.12, 0.8);
  group.add(apron);

  // Main atrium & twin academic wings
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 7.2, 5.2), concreteMat);
  wingL.position.set(-2.9, doorY + 3.6, -1.6);
  group.add(wingL);

  const wingR = new THREE.Mesh(new THREE.BoxGeometry(3.4, 7.2, 5.2), concreteMat);
  wingR.position.set(2.9, doorY + 3.6, -1.6);
  group.add(wingR);

  // Glass atrium core + elevated safe Level-3 skybridge
  const atrium = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.8, 4.4), glassMat);
  atrium.position.set(0, doorY + 2.9, -1.6);
  group.add(atrium);

  const skybridge = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.55, 1.5), accentMat);
  skybridge.position.set(0, doorY + 4.8, 1.5);
  group.add(skybridge);

  // Ground-floor lab / lift lobby electrical cutoff line
  const cutoffBand = new THREE.Mesh(
    new THREE.BoxGeometry(9.4, 0.15, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.5 })
  );
  cutoffBand.position.set(0, socketY, 1.05);
  cutoffBand.name = 'socketMarker';
  group.add(cutoffBand);

  // Roof cap
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.35, 5.6), accentMat);
  roofCap.position.set(0, doorY + 7.35, -1.6);
  roofCap.name = 'pinnedRoof';
  group.add(roofCap);

  return group;
}

/**
 * Dynamic 3D sandbag pyramid wall or brushed-aluminum modular floodgate placed across the front gate.
 */
export function buildBarrierMesh(spec, gateWidthM = 3.2, verticalScale = 2.0) {
  const group = new THREE.Group();
  if (!spec?.needed || spec.recommendedHeightM <= 0) return group;

  const width = Math.min(5.6, Math.max(1.4, gateWidthM));
  const overtopped = spec.exceedsSafeLimit;

  if (spec.barrierType === 'floodgate') {
    const h = spec.recommendedHeightM * verticalScale;
    const panelMat = new THREE.MeshStandardMaterial({
      color: overtopped ? 0xef4444 : 0xcbd5e1,
      roughness: 0.35,
      metalness: 0.72,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 });

    const panel = new THREE.Mesh(new THREE.BoxGeometry(width, h, 0.16), panelMat);
    panel.position.set(0, h / 2, 0);
    group.add(panel);

    // Side U-channel lock posts
    for (const sx of [-width / 2 - 0.08, width / 2 + 0.08]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, h + 0.22, 0.24), postMat);
      post.position.set(sx, (h + 0.22) / 2, 0);
      group.add(post);
    }
    return group;
  }

  // Staggered sandbag pyramid courses
  const courses = Math.min(9, Math.max(1, spec.courses));
  const bagW = 0.48;
  const bagH = 0.1 * verticalScale;
  const bagD = 0.32;
  const bagGeom = new THREE.BoxGeometry(bagW * 0.94, bagH * 0.88, bagD * 0.92);
  const bagMat = new THREE.MeshStandardMaterial({
    color: overtopped ? 0xc2410c : 0xc4a472,
    roughness: 0.92,
    metalness: 0.02,
  });

  const cols = Math.max(3, Math.floor(width / bagW));
  for (let row = 0; row < courses; row++) {
    const depthLayers = courses >= 4 ? Math.max(1, Math.min(3, Math.ceil((courses - row) / 2))) : 1;
    const staggerX = (row % 2) * (bagW * 0.3);
    for (let d = 0; d < depthLayers; d++) {
      const zOffset = (d - (depthLayers - 1) / 2) * (bagD * 0.92);
      for (let c = 0; c < cols; c++) {
        const bag = new THREE.Mesh(bagGeom, bagMat);
        const x = -((cols - 1) * bagW) / 2 + c * bagW + staggerX * 0.5;
        bag.position.set(x, bagH * 0.5 + row * bagH, zOffset);
        group.add(bag);
      }
    }
  }

  return group;
}
