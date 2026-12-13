import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Eye, RotateCw, User } from 'lucide-react';
import { CharacterAppearance } from '../types/game';
import { ArticulatedCharacter, buildCharacterMesh } from '../engine/models';
import { ProceduralTextureSet, createProceduralTextures } from '../engine/proceduralTextures';

interface CharacterPreview3DProps {
  appearance: CharacterAppearance;
}

function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });
}

export const CharacterPreview3D: React.FC<CharacterPreview3DProps> = ({ appearance }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cameraMode, setCameraMode] = useState<'full' | 'face'>('full');
  const [autoRotate, setAutoRotate] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  const cameraModeRef = useRef<'full' | 'face'>('full');
  const autoRotateRef = useRef(true);
  cameraModeRef.current = cameraMode;
  autoRotateRef.current = autoRotate;

  const sceneRef = useRef<THREE.Scene | null>(null);
  const texturesRef = useRef<ProceduralTextureSet | null>(null);
  const charRigRef = useRef<ArticulatedCharacter | null>(null);
  const yawRef = useRef(0.28);
  const draggingRef = useRef(false);
  const lastPointerXRef = useRef(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      setContextLost(true);
      return;
    }

    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 360, container.clientHeight || 420);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.72;

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 360) / (container.clientHeight || 420),
      0.1,
      40,
    );
    camera.position.set(0, 1.15, 3.05);
    camera.lookAt(0, 0.92, 0);

    // Three-point studio lighting (warm key, cool fill, amber rim)
    const hemi = new THREE.HemisphereLight('#f8fafc', '#1c1917', 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff7ed', 2.0);
    keyLight.position.set(2.4, 3.8, 3.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#bae6fd', 0.9);
    fillLight.position.set(-2.8, 2.0, 2.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#fbbf24', 1.35);
    rimLight.position.set(-1.6, 2.6, -2.8);
    scene.add(rimLight);

    // Subtle grounded turntable pedestal
    const pedestalGroup = new THREE.Group();
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.76, 0.08, 36),
      new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.42, metalness: 0.55 }),
    );
    baseDisc.position.y = -0.04;
    baseDisc.receiveShadow = true;
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.012, 8, 48),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#d97706', emissiveIntensity: 0.45, metalness: 0.85, roughness: 0.25 }),
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.002;
    pedestalGroup.add(baseDisc, rimRing);
    scene.add(pedestalGroup);

    const textures = createProceduralTextures(maxAniso);
    texturesRef.current = textures;

    const initialChar = buildCharacterMesh(appearance, textures.contactShadowMap, 'yumruk', textures);
    charRigRef.current = initialChar;
    scene.add(initialChar.group);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    const lookTarget = new THREE.Vector3(0, 0.92, 0);
    const camGoal = new THREE.Vector3(0, 1.15, 3.05);
    const targetGoal = new THREE.Vector3(0, 0.92, 0);

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      if (autoRotateRef.current && !draggingRef.current) {
        yawRef.current += dt * 0.48;
      }

      const rig = charRigRef.current;
      if (rig) {
        rig.group.rotation.y = THREE.MathUtils.damp(rig.group.rotation.y, yawRef.current, 10, dt);
        rig.bodyGroup.position.y = Math.sin(elapsed * 2.1) * 0.008;
        rig.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.055;
        rig.leftArm.rotation.set(0.03, 0, -0.07);
        rig.rightArm.rotation.set(0.03, 0, 0.07);
        if (rig.leftElbow) rig.leftElbow.rotation.set(-0.18, 0, 0);
        if (rig.rightElbow) rig.rightElbow.rotation.set(-0.18, 0, 0);
        if (rig.leftKnee) rig.leftKnee.rotation.set(0.05, 0, 0);
        if (rig.rightKnee) rig.rightKnee.rotation.set(0.05, 0, 0);
      }

      if (cameraModeRef.current === 'face') {
        camGoal.set(0, 1.66, 1.08);
        targetGoal.set(0, 1.62, 0.02);
      } else {
        camGoal.set(0, 1.12, 2.95);
        targetGoal.set(0, 0.9, 0);
      }
      camera.position.lerp(camGoal, 1 - Math.exp(-8 * dt));
      lookTarget.lerp(targetGoal, 1 - Math.exp(-8 * dt));
      camera.lookAt(lookTarget);

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (charRigRef.current) {
        scene.remove(charRigRef.current.group);
        disposeObjectTree(charRigRef.current.group);
        charRigRef.current = null;
      }
      disposeObjectTree(pedestalGroup);
      Object.values(textures).forEach((tex) => tex.dispose());
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      texturesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rebuild character mesh smoothly whenever appearance options change
  useEffect(() => {
    const scene = sceneRef.current;
    const textures = texturesRef.current;
    if (!scene || !textures) return;

    const prevYaw = charRigRef.current ? charRigRef.current.group.rotation.y : yawRef.current;
    if (charRigRef.current) {
      scene.remove(charRigRef.current.group);
      disposeObjectTree(charRigRef.current.group);
    }
    const nextChar = buildCharacterMesh(appearance, textures.contactShadowMap, 'yumruk', textures);
    nextChar.group.rotation.y = prevYaw;
    scene.add(nextChar.group);
    charRigRef.current = nextChar;
  }, [appearance]);

  return (
    <div className="relative w-full h-full flex flex-col justify-between select-none">
      {/* Interactive 3D Canvas Stage */}
      <div
        ref={containerRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          lastPointerXRef.current = e.clientX;
          (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          const dx = e.clientX - lastPointerXRef.current;
          lastPointerXRef.current = e.clientX;
          yawRef.current += dx * 0.012;
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
        title="Karakteri 360° döndürmek için sürükle"
      />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-950/85 text-xs text-stone-300 rounded-2xl border border-stone-800 p-4 text-center">
          3D ön izleme başlatılamadı; seçimler oyuna girildiğinde uygulanacaktır.
        </div>
      )}

      {/* Floating Camera & Turntable Controls */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center gap-1.5 px-3">
        <div className="pointer-events-auto flex items-center gap-1.5 bg-stone-950/85 border border-stone-700/80 rounded-xl p-1 shadow-xl">
          <button
            type="button"
            onClick={() => setCameraMode('full')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              cameraMode === 'full' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Tam Boy
          </button>
          <button
            type="button"
            onClick={() => setCameraMode('face')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              cameraMode === 'face' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Yakın Yüz
          </button>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              autoRotate ? 'bg-stone-800 text-amber-400' : 'text-stone-400 hover:text-white'
            }`}
            title="Otomatik Dönüş"
          >
            <RotateCw className="w-3.5 h-3.5" />
            360°
          </button>
        </div>
        <div className="text-[11px] text-stone-300/90 drop-shadow">
          Çevirmek için sürükle
        </div>
      </div>
    </div>
  );
};
