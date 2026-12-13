import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  facadeMap: THREE.CanvasTexture;
  glassFacadeMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  awningMap: THREE.CanvasTexture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Asphalt Road Texture
  const [ac, actx] = makeCanvas(512, 512);
  actx.fillStyle = '#2b2d31';
  actx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 32 + Math.floor(Math.random() * 28);
    actx.fillStyle = `rgb(${v},${v},${v + 2})`;
    actx.fillRect(x, y, 2, 2);
  }
  // Yellow/white road lane markings
  actx.fillStyle = '#e5e7eb';
  actx.fillRect(14, 0, 10, 512);
  actx.fillRect(488, 0, 10, 512);
  actx.fillStyle = '#facc15';
  for (let y = 16; y < 512; y += 64) {
    actx.fillRect(252, y, 8, 36);
  }
  const asphaltMap = new THREE.CanvasTexture(ac);
  asphaltMap.wrapS = asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.anisotropy = maxAnisotropy;

  // 2. Arnavut Kaldırımı (Turkish Mahalle Cobblestone)
  const [cc, cctx] = makeCanvas(256, 256);
  cctx.fillStyle = '#78716c';
  cctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const offset = (row % 2) * 16;
    for (let col = -1; col < 9; col++) {
      const shade = 118 + Math.floor(Math.random() * 44);
      cctx.fillStyle = `rgb(${shade},${shade - 4},${shade - 9})`;
      cctx.fillRect(col * 32 + offset + 2, row * 16 + 2, 28, 12);
    }
  }
  const cobbleMap = new THREE.CanvasTexture(cc);
  cobbleMap.wrapS = cobbleMap.wrapT = THREE.RepeatWrapping;
  cobbleMap.colorSpace = THREE.SRGBColorSpace;
  cobbleMap.anisotropy = maxAnisotropy;

  // 3. Apartment Window Facade
  const [fc, fctx] = makeCanvas(256, 256);
  fctx.fillStyle = '#e7e5e4';
  fctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const wx = 18 + c * 60;
      const wy = 16 + r * 62;
      fctx.fillStyle = '#334155';
      fctx.fillRect(wx, wy, 36, 40);
      fctx.fillStyle = Math.random() > 0.35 ? '#bae6fd' : '#fef08a';
      fctx.fillRect(wx + 3, wy + 3, 14, 34);
      fctx.fillRect(wx + 19, wy + 3, 14, 34);
      fctx.fillStyle = '#78716c';
      fctx.fillRect(wx - 2, wy + 38, 40, 4);
    }
  }
  const facadeMap = new THREE.CanvasTexture(fc);
  facadeMap.wrapS = facadeMap.wrapT = THREE.RepeatWrapping;
  facadeMap.colorSpace = THREE.SRGBColorSpace;
  facadeMap.anisotropy = maxAnisotropy;

  // 4. Modern Skyscraper / AVM Glass Facade
  const [gc, gctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#0f172a';
  gctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const lit = Math.random() > 0.45;
      gctx.fillStyle = lit ? '#38bdf8' : '#1e293b';
      gctx.fillRect(c * 32 + 3, r * 32 + 3, 26, 26);
    }
  }
  const glassFacadeMap = new THREE.CanvasTexture(gc);
  glassFacadeMap.wrapS = glassFacadeMap.wrapT = THREE.RepeatWrapping;
  glassFacadeMap.colorSpace = THREE.SRGBColorSpace;
  glassFacadeMap.anisotropy = maxAnisotropy;

  // 5. Grass / Nature Terrain Detail
  const [grc, grctx] = makeCanvas(256, 256);
  grctx.fillStyle = '#4d7c0f';
  grctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    grctx.fillStyle = Math.random() > 0.5 ? '#3f6212' : '#65a30d';
    grctx.fillRect(x, y, 3, 3);
  }
  const grassMap = new THREE.CanvasTexture(grc);
  grassMap.wrapS = grassMap.wrapT = THREE.RepeatWrapping;
  grassMap.repeat.set(36, 36);
  grassMap.colorSpace = THREE.SRGBColorSpace;
  grassMap.anisotropy = maxAnisotropy;

  // 6. Soft Radial Contact Shadow
  const [sc, sctx] = makeCanvas(128, 128);
  const grad = sctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(sc);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 7. Turkish Bakkal / Cafe Striped Awning
  const [awc, awctx] = makeCanvas(128, 64);
  for (let i = 0; i < 8; i++) {
    awctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fef3c7';
    awctx.fillRect(i * 16, 0, 16, 64);
  }
  const awningMap = new THREE.CanvasTexture(awc);
  awningMap.colorSpace = THREE.SRGBColorSpace;
  awningMap.anisotropy = maxAnisotropy;

  return {
    asphaltMap,
    cobbleMap,
    facadeMap,
    glassFacadeMap,
    grassMap,
    contactShadowMap,
    awningMap,
  };
}

export function createSignCanvasTexture(title: string, bg: string, fg: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fg;
  ctx.font = 'bold 34px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 26), 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
