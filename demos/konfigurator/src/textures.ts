import * as THREE from 'three';
import type { Finish } from './model';

export const FINISH_COLOR: Record<Finish, string> = {
  oak: '#c9a273', walnut: '#75503a', white: '#f1f0ec', graphite: '#3a3f42', sage: '#8b9a84', clay: '#b5654a',
};

// Повторяемый «случай»: один и тот же рисунок дерева при каждой загрузке
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Шпон: длинные волнистые волокна вдоль оси X. Картинка покрывает 120 × 60 см. */
function wood(base: string, dark: string, light: string, seed: number) {
  const w = 1024;
  const h = 512;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d')!;
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const line = (y: number, amp: number, phase: number) => {
    g.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const a = (x / w) * Math.PI * 2; // целые периоды — стык незаметен
      const yy = y + Math.sin(a + phase) * amp + Math.sin(a * 3 + phase * 2) * amp * 0.25;
      if (x) g.lineTo(x, yy); else g.moveTo(x, yy);
    }
    g.stroke();
  };
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.05 + r() * 0.08;
    g.strokeStyle = r() > 0.5 ? dark : light;
    g.lineWidth = 8 + r() * 34;
    line(r() * h, 5 + r() * 9, r() * 6);
  }
  for (let i = 0; i < 190; i++) {
    g.globalAlpha = 0.05 + r() * 0.17;
    g.strokeStyle = r() > 0.25 ? dark : light;
    g.lineWidth = 0.6 + r() * 1.3;
    line(r() * h, 3 + r() * 8, r() * 6);
  }
  g.fillStyle = dark;
  for (let i = 0; i < 1500; i++) {
    g.globalAlpha = 0.08 + r() * 0.16;
    g.fillRect(r() * w, r() * h, 6 + r() * 26, 1);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export function finishMaterials(): Record<Finish, THREE.MeshStandardMaterial> {
  const paint = (f: Finish) => new THREE.MeshStandardMaterial({ color: FINISH_COLOR[f], roughness: 0.62 });
  return {
    oak: new THREE.MeshStandardMaterial({ map: wood('#cba577', '#8a6238', '#e5c99f', 7), roughness: 0.58 }),
    walnut: new THREE.MeshStandardMaterial({ map: wood('#77523b', '#36211a', '#a77c59', 21), roughness: 0.5 }),
    white: paint('white'), graphite: paint('graphite'), sage: paint('sage'), clay: paint('clay'),
  };
}
