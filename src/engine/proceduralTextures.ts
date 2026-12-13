import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  cobbleMap: THREE.CanvasTexture;
  facadeMap: THREE.CanvasTexture;
  glassFacadeMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  awningMap: THREE.CanvasTexture;
  tireTreadBumpMap: THREE.CanvasTexture;
  fabricWeaveMap: THREE.CanvasTexture;
  leatherGrainMap: THREE.CanvasTexture;
  skinDetailMap: THREE.CanvasTexture;
  brakeRotorMap: THREE.CanvasTexture;
  metallicFlakeMap: THREE.CanvasTexture;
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

  // 8. Realistic Tire Tread & Sidewall Bump Map (linear data map)
  const [tc, tctx] = makeCanvas(256, 256);
  tctx.fillStyle = '#909090';
  tctx.fillRect(0, 0, 256, 256);
  tctx.fillStyle = '#282828';
  // Longitudinal water channels
  tctx.fillRect(92, 0, 10, 256);
  tctx.fillRect(154, 0, 10, 256);
  // Diagonal shoulder & center tread blocks
  for (let y = 0; y < 256; y += 16) {
    tctx.beginPath();
    tctx.moveTo(46, y);
    tctx.lineTo(90, y + 8);
    tctx.lineTo(90, y + 13);
    tctx.lineTo(46, y + 5);
    tctx.fill();

    tctx.beginPath();
    tctx.moveTo(210, y);
    tctx.lineTo(166, y + 8);
    tctx.lineTo(166, y + 13);
    tctx.lineTo(210, y + 5);
    tctx.fill();

    tctx.fillRect(108, y + 2, 18, 9);
    tctx.fillRect(130, y + 8, 18, 9);
  }
  const tireTreadBumpMap = new THREE.CanvasTexture(tc);
  tireTreadBumpMap.wrapS = tireTreadBumpMap.wrapT = THREE.RepeatWrapping;
  tireTreadBumpMap.repeat.set(1, 6);
  tireTreadBumpMap.anisotropy = maxAnisotropy;

  // 9. Woven Cotton / Denim Fabric Micro-Texture (linear roughness/bump map)
  const [fbc, fbctx] = makeCanvas(128, 128);
  fbctx.fillStyle = '#b4b4b4';
  fbctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const diag = ((x + y) / 4) % 2 === 0;
      const v = diag ? 164 + Math.floor(Math.random() * 18) : 118 + Math.floor(Math.random() * 18);
      fbctx.fillStyle = `rgb(${v},${v},${v})`;
      fbctx.fillRect(x, y, 3, 3);
    }
  }
  const fabricWeaveMap = new THREE.CanvasTexture(fbc);
  fabricWeaveMap.wrapS = fabricWeaveMap.wrapT = THREE.RepeatWrapping;
  fabricWeaveMap.repeat.set(5, 5);
  fabricWeaveMap.anisotropy = maxAnisotropy;

  // 10. Natural Leather Pebble Grain Map (linear bump/roughness)
  const [lc, lctx] = makeCanvas(128, 128);
  lctx.fillStyle = '#9a9a9a';
  lctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 950; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    const r = 1 + Math.random() * 2.2;
    const v = 110 + Math.floor(Math.random() * 75);
    lctx.fillStyle = `rgb(${v},${v},${v})`;
    lctx.beginPath();
    lctx.arc(x, y, r, 0, Math.PI * 2);
    lctx.fill();
  }
  const leatherGrainMap = new THREE.CanvasTexture(lc);
  leatherGrainMap.wrapS = leatherGrainMap.wrapT = THREE.RepeatWrapping;
  leatherGrainMap.repeat.set(3, 3);
  leatherGrainMap.anisotropy = maxAnisotropy;

  // 11. Subtle Human Skin Pore / Micro-Variation Bump Map (linear)
  const [skc, skctx] = makeCanvas(128, 128);
  skctx.fillStyle = '#c8c8c8';
  skctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    const v = 175 + Math.floor(Math.random() * 38);
    skctx.fillStyle = `rgb(${v},${v},${v})`;
    skctx.fillRect(x, y, 1.5, 1.5);
  }
  const skinDetailMap = new THREE.CanvasTexture(skc);
  skinDetailMap.wrapS = skinDetailMap.wrapT = THREE.RepeatWrapping;
  skinDetailMap.repeat.set(4, 4);
  skinDetailMap.anisotropy = maxAnisotropy;

  // 12. Cross-Drilled Ventilated Brake Rotor Map (linear)
  const [brc, brctx] = makeCanvas(128, 128);
  brctx.fillStyle = '#949494';
  brctx.fillRect(0, 0, 128, 128);
  for (let rad = 28; rad < 58; rad += 3) {
    brctx.strokeStyle = rad % 6 === 0 ? '#bdbdbd' : '#7a7a7a';
    brctx.lineWidth = 1.2;
    brctx.beginPath();
    brctx.arc(64, 64, rad, 0, Math.PI * 2);
    brctx.stroke();
  }
  brctx.fillStyle = '#1f1f1f';
  for (let a = 0; a < 12; a++) {
    const base = (a / 12) * Math.PI * 2;
    for (let j = 0; j < 3; j++) {
      const r = 34 + j * 9;
      const ang = base + j * 0.14;
      brctx.beginPath();
      brctx.arc(64 + Math.cos(ang) * r, 64 + Math.sin(ang) * r, 2.1, 0, Math.PI * 2);
      brctx.fill();
    }
  }
  const brakeRotorMap = new THREE.CanvasTexture(brc);
  brakeRotorMap.anisotropy = maxAnisotropy;

  // 13. Fine Automotive Metallic Flake Roughness Micro-Map (linear)
  const [mfc, mfctx] = makeCanvas(128, 128);
  mfctx.fillStyle = '#383838';
  mfctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    const v = 36 + Math.floor(Math.random() * 44);
    mfctx.fillStyle = `rgb(${v},${v},${v})`;
    mfctx.fillRect(x, y, 1, 1);
  }
  const metallicFlakeMap = new THREE.CanvasTexture(mfc);
  metallicFlakeMap.wrapS = metallicFlakeMap.wrapT = THREE.RepeatWrapping;
  metallicFlakeMap.repeat.set(6, 6);
  metallicFlakeMap.anisotropy = maxAnisotropy;

  return {
    asphaltMap,
    cobbleMap,
    facadeMap,
    glassFacadeMap,
    grassMap,
    contactShadowMap,
    awningMap,
    tireTreadBumpMap,
    fabricWeaveMap,
    leatherGrainMap,
    skinDetailMap,
    brakeRotorMap,
    metallicFlakeMap,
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
