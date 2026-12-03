// 2D OpenFreeMap + MapLibre GL JS street map for Selangor & Kuala Lumpur (lazy-loaded like klflow.app).
// Renders the 6 river corridors, dynamic flood surge radius halos, and clickable PBT hotspot pins.

import { KV_BOUNDS, RIVER_CORRIDORS, PRESETS } from '../data/presets.js';

const MAPLIBRE_CDN = 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl';
const STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};

let mlPromise = null;
function loadMapLibre() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  mlPromise ??= new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = `${MAPLIBRE_CDN}.css`;
    document.head.appendChild(css);

    const script = document.createElement('script');
    script.src = `${MAPLIBRE_CDN}.js`;
    script.onload = () => resolve(window.maplibregl);
    script.onerror = () => {
      mlPromise = null;
      reject(new Error('Failed to load MapLibre GL'));
    };
    document.head.appendChild(script);
  });
  return mlPromise;
}

export class KlangValleyMap2D {
  constructor(container, { onSelectHotspot } = {}) {
    this.container = container;
    this.onSelectHotspot = onSelectHotspot;
    this.map = null;
    this.ready = false;
    this.theme = 'light';
    this.waterDepthM = 1.2;
    this.hiddenBasins = new Set();
    this.selectedId = PRESETS[0].id;
  }

  async ensureMounted(theme = 'light') {
    this.theme = theme;
    if (this.map) {
      this.map.resize();
      return;
    }
    const maplibregl = await loadMapLibre();
    const styleUrl = theme === 'light' ? STYLES.light : STYLES.dark;

    this.map = new maplibregl.Map({
      container: this.container,
      style: styleUrl,
      center: [KV_BOUNDS.centerLon, KV_BOUNDS.centerLat],
      zoom: 10.6,
      maxBounds: [
        [100.9, 2.55],
        [102.2, 3.75],
      ],
      attributionControl: true,
    });

    this.map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'bottom-right');
    this.map.on('style.load', () => {
      this.ready = true;
      this._syncLayers();
    });
  }

  setTheme(theme) {
    if (this.theme === theme) return;
    this.theme = theme;
    if (!this.map) return;
    this.ready = false;
    this.map.setStyle(theme === 'light' ? STYLES.light : STYLES.dark);
  }

  updateState({ waterDepthM, hiddenBasins, selectedId }) {
    this.waterDepthM = waterDepthM;
    this.hiddenBasins = hiddenBasins;
    this.selectedId = selectedId;
    if (this.ready) this._syncLayers();
  }

  flyTo(lat, lon, zoom = 13.5) {
    if (!this.map) return;
    this.map.flyTo({ center: [lon, lat], zoom, speed: 1.4 });
  }

  _buildRiversGeoJson() {
    return {
      type: 'FeatureCollection',
      features: RIVER_CORRIDORS.filter((r) => !this.hiddenBasins.has(r.id)).map((r) => ({
        type: 'Feature',
        properties: {
          id: r.id,
          name: r.name,
          color: this.theme === 'hacker' ? '#3dff7f' : this.theme === 'tac' ? r.tacColor : r.color,
        },
        geometry: {
          type: 'LineString',
          coordinates: r.points.map(([lat, lon]) => [lon, lat]),
        },
      })),
    };
  }

  _buildHotspotsGeoJson() {
    return {
      type: 'FeatureCollection',
      features: PRESETS.map((h) => {
        const basinFactor = h.baseElevM <= 15 ? 1.0 : h.baseElevM <= 32 ? 0.85 : 0.72;
        const localDepth = this.waterDepthM * basinFactor;
        const color = localDepth >= 0.9 ? '#ef4444' : localDepth >= 0.3 ? '#f97316' : localDepth >= 0.15 ? '#f59e0b' : '#22c55e';
        return {
          type: 'Feature',
          properties: {
            id: h.id,
            name: h.shortName,
            council: h.council,
            color,
            selected: h.id === this.selectedId ? 1 : 0,
            radius: Math.max(10, Math.round(12 + localDepth * 22)),
          },
          geometry: {
            type: 'Point',
            coordinates: [h.lon, h.lat],
          },
        };
      }),
    };
  }

  _syncLayers() {
    if (!this.map || !this.ready) return;

    const riversData = this._buildRiversGeoJson();
    const hotspotsData = this._buildHotspotsGeoJson();

    if (!this.map.getSource('kv-rivers')) {
      this.map.addSource('kv-rivers', { type: 'geojson', data: riversData });
      this.map.addLayer({
        id: 'kv-rivers-line',
        type: 'line',
        source: 'kv-rivers',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 4,
          'line-opacity': 0.88,
        },
      });
    } else {
      this.map.getSource('kv-rivers').setData(riversData);
    }

    if (!this.map.getSource('kv-hotspots')) {
      this.map.addSource('kv-hotspots', { type: 'geojson', data: hotspotsData });
      this.map.addLayer({
        id: 'kv-hotspots-halo',
        type: 'circle',
        source: 'kv-hotspots',
        paint: {
          'circle-radius': ['get', 'radius'],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0.24,
        },
      });
      this.map.addLayer({
        id: 'kv-hotspots-dot',
        type: 'circle',
        source: 'kv-hotspots',
        paint: {
          'circle-radius': ['case', ['==', ['get', 'selected'], 1], 9, 6],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
        },
      });
      this.map.addLayer({
        id: 'kv-hotspots-label',
        type: 'symbol',
        source: 'kv-hotspots',
        layout: {
          'text-field': ['concat', ['get', 'name'], ' (', ['get', 'council'], ')'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 11,
          'text-offset': [0, 1.3],
          'text-anchor': 'top',
        },
        paint: {
          'text-color': this.theme === 'light' ? '#0f172a' : '#e2f6ff',
          'text-halo-color': this.theme === 'light' ? '#ffffff' : '#050a11',
          'text-halo-width': 1.5,
        },
      });

      this.map.on('click', 'kv-hotspots-dot', (e) => {
        const id = e.features?.[0]?.properties?.id;
        if (id && this.onSelectHotspot) this.onSelectHotspot(id);
      });
      this.map.on('mouseenter', 'kv-hotspots-dot', () => {
        this.map.getCanvas().style.cursor = 'pointer';
      });
      this.map.on('mouseleave', 'kv-hotspots-dot', () => {
        this.map.getCanvas().style.cursor = '';
      });
    } else {
      this.map.getSource('kv-hotspots').setData(hotspotsData);
    }
  }
}
