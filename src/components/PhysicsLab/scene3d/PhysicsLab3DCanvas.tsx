import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CameraPreset, PhysicsParams, SimulationState, SystemType } from '../types';
import {
  createTextSprite,
  createVectorArrow,
  updateHelixSpringMesh,
  updateVectorArrow,
  type VectorArrow3D,
} from './springGeometry';

interface PhysicsLab3DCanvasProps {
  systemType: SystemType;
  params: PhysicsParams;
  simRef: React.MutableRefObject<SimulationState>;
  deltaL0: number;
  vMax: number;
  showVelocityVector: boolean;
  showForceVector: boolean;
  showElasticForce: boolean;
  showEquilibrium: boolean;
  cameraPreset: CameraPreset;
  onDragStart: () => void;
  onDragTo: (x: number) => void;
  onDragEnd: () => void;
}

const getSpringScale = (A: number) => Math.min(11.5, 2.05 / Math.max(0.14, A));

export const PhysicsLab3DCanvas: React.FC<PhysicsLab3DCanvasProps> = ({
  systemType,
  params,
  simRef,
  deltaL0,
  vMax,
  showVelocityVector,
  showForceVector,
  showElasticForce,
  showEquilibrium,
  cameraPreset,
  onDragStart,
  onDragTo,
  onDragEnd,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Giữ props mới nhất cho vòng lặp render 60fps
  const latestPropsRef = useRef({
    systemType,
    params,
    deltaL0,
    vMax,
    showVelocityVector,
    showForceVector,
    showElasticForce,
    showEquilibrium,
  });
  latestPropsRef.current = {
    systemType,
    params,
    deltaL0,
    vMax,
    showVelocityVector,
    showForceVector,
    showElasticForce,
    showEquilibrium,
  };

  const dragCallbacksRef = useRef({ onDragStart, onDragTo, onDragEnd });
  dragCallbacksRef.current = { onDragStart, onDragTo, onDragEnd };

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const applyCameraPreset = (preset: CameraPreset, cam: THREE.PerspectiveCamera, ctrl: OrbitControls) => {
    const aspect = cam.aspect || 1;
    const zoomFactor = aspect < 1.15 ? 1.25 : 1.0;

    if (preset === 'front') {
      cam.position.set(-0.1, 0.25, 7.6 * zoomFactor);
      ctrl.target.set(-0.1, 0.2, 0);
    } else if (preset === 'top') {
      cam.position.set(-0.1, 7.6 * zoomFactor, 0.85);
      ctrl.target.set(-0.1, 0.1, 0);
    } else {
      cam.position.set(1.9 * zoomFactor, 1.8 * zoomFactor, 7.2 * zoomFactor);
      ctrl.target.set(-0.1, 0.1, 0);
    }
    ctrl.update();
  };

  // Chuyển góc nhìn Camera khi user bấm preset
  useEffect(() => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    applyCameraPreset(cameraPreset, cam, ctrl);
  }, [cameraPreset]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 480;

    // 1. Scene & Camera & Renderer (Light Lab Studio)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f1f5f9');
    scene.fog = new THREE.FogExp2('#f1f5f9', 0.015);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.8;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.85;
    controlsRef.current = controls;
    applyCameraPreset(cameraPreset, camera, controls);

    // 2. Studio Lighting (Tối ưu cho nền sáng)
    const ambientLight = new THREE.AmbientLight('#ffffff', 0.95);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight('#ffffff', '#cbd5e1', 0.65);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight('#ffffff', 1.35);
    dirLight.position.set(3.5, 6, 4.5);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 16;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight('#60a5fa', 0.35);
    rimLight.position.set(-4, 2.5, -3);
    scene.add(rimLight);

    // Sàn lưới phòng thí nghiệm nền sáng
    const grid = new THREE.GridHelper(12, 24, '#cbd5e1', '#e2e8f0');
    grid.position.y = -1.65;
    scene.add(grid);

    // Vật liệu tương phản cao trên nền sáng
    const metalMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.65, roughness: 0.28 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.55, roughness: 0.38 });
    const springMat = new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.72, roughness: 0.22 });
    const massMat = new THREE.MeshStandardMaterial({
      color: '#2563eb',
      metalness: 0.2,
      roughness: 0.32,
    });

    // =========================================================================
    // HỆ 1: CON LẮC LÒ XO NẰM NGANG 3D
    // =========================================================================
    const hGroup = new THREE.Group();
    scene.add(hGroup);

    // Mặt bàn thí nghiệm sáng sạch
    const tableGeo = new THREE.BoxGeometry(5.4, 0.14, 1.8);
    const tableMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55, metalness: 0.08 });
    const tableMesh = new THREE.Mesh(tableGeo, tableMat);
    tableMesh.position.set(0, -0.35, 0);
    tableMesh.receiveShadow = true;
    hGroup.add(tableMesh);

    // Dải ma sát trực quan trên mặt bàn (hiện khi bật ma sát)
    const frictionTrack = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.015, 0.62),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.95, transparent: true, opacity: 0.35 })
    );
    frictionTrack.position.set(0.25, -0.275, 0);
    frictionTrack.visible = false;
    hGroup.add(frictionTrack);

    // Tường đỡ bên trái
    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 1.4), darkMetalMat);
    wallMesh.position.set(-2.45, 0.28, 0);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    hGroup.add(wallMesh);

    // Thanh trục dẫn hướng mảnh
    const rodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 4.4, 10), metalMat);
    rodMesh.rotation.z = Math.PI / 2;
    rodMesh.position.set(-0.2, 0.18, 0);
    hGroup.add(rodMesh);

    // Lò xo ngang 3D
    const hSpringMesh = new THREE.Mesh(new THREE.BufferGeometry(), springMat);
    hSpringMesh.castShadow = true;
    hGroup.add(hSpringMesh);

    // Vật nặng lập phương 3D (Kéo thả được)
    const hMassMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), massMat.clone());
    hMassMesh.position.set(0.35, 0.0, 0);
    hMassMesh.castShadow = true;
    hMassMesh.receiveShadow = true;
    hMassMesh.userData = { draggable: true };
    hGroup.add(hMassMesh);

    // Mốc VTCB O & Biên -A, +A cho lò xo ngang
    const hMarkersGroup = new THREE.Group();
    const hEqLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.02, 1.5),
      new THREE.MeshBasicMaterial({ color: '#10b981' })
    );
    hEqLine.position.set(0.35, -0.27, 0);
    const hEqLabel = createTextSprite('O', '#34d399', 'rgba(6, 78, 59, 0.85)', 0.35);
    hEqLabel.position.set(0.35, -0.27, 0.92);

    const hAmpPosLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.02, 1.2),
      new THREE.MeshBasicMaterial({ color: '#f43f5e' })
    );
    const hAmpPosLabel = createTextSprite('+A', '#fda4af', 'rgba(136, 19, 55, 0.85)', 0.32);

    const hAmpNegLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.02, 1.2),
      new THREE.MeshBasicMaterial({ color: '#f43f5e' })
    );
    const hAmpNegLabel = createTextSprite('-A', '#fda4af', 'rgba(136, 19, 55, 0.85)', 0.32);

    hMarkersGroup.add(hEqLine, hEqLabel, hAmpPosLine, hAmpPosLabel, hAmpNegLine, hAmpNegLabel);
    hGroup.add(hMarkersGroup);

    // Vector 3D ngang
    const hVecV: VectorArrow3D = createVectorArrow(0x22c55e);
    const hVecF: VectorArrow3D = createVectorArrow(0xef4444);
    hGroup.add(hVecV.group, hVecF.group);

    // =========================================================================
    // HỆ 2: CON LẮC LÒ XO THẲNG ĐỨNG 3D
    // =========================================================================
    const vGroup = new THREE.Group();
    scene.add(vGroup);

    // Đế & Giá đỡ đứng
    const vBase = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.4), darkMetalMat);
    vBase.position.set(-0.45, -1.58, 0);
    vBase.receiveShadow = true;
    const vPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.4, 14), metalMat);
    vPillar.position.set(-1.15, 0.1, 0);
    vPillar.castShadow = true;
    const vArm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.07, 0.1), metalMat);
    vArm.position.set(-0.5, 1.75, 0);
    vArm.castShadow = true;
    vGroup.add(vBase, vPillar, vArm);

    const vSpringMesh = new THREE.Mesh(new THREE.BufferGeometry(), springMat);
    vSpringMesh.castShadow = true;
    vGroup.add(vSpringMesh);

    const vMassMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.44, 24), massMat.clone());
    vMassMesh.castShadow = true;
    vMassMesh.userData = { draggable: true };
    vGroup.add(vMassMesh);

    // Mốc l0 (không biến dạng) và VTCB O (cách l0 đoạn delta_l0)
    const vMarkersGroup = new THREE.Group();
    const vL0Line = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.015, 0.015),
      new THREE.MeshBasicMaterial({ color: '#94a3b8' })
    );
    const vL0Label = createTextSprite('l₀', '#cbd5e1', 'rgba(30, 41, 59, 0.85)', 0.32);
    const vEqLine = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.02, 0.02),
      new THREE.MeshBasicMaterial({ color: '#10b981' })
    );
    const vEqLabel = createTextSprite('O (VTCB)', '#34d399', 'rgba(6, 78, 59, 0.85)', 0.34);
    vMarkersGroup.add(vL0Line, vL0Label, vEqLine, vEqLabel);
    vGroup.add(vMarkersGroup);

    const vVecV = createVectorArrow(0x22c55e);
    const vVecFkv = createVectorArrow(0xef4444);
    const vVecFdh = createVectorArrow(0xa855f7); // Tím cho Lực đàn hồi
    vGroup.add(vVecV.group, vVecFkv.group, vVecFdh.group);

    // =========================================================================
    // HỆ 3: CON LẮC ĐƠN 3D
    // =========================================================================
    const pGroup = new THREE.Group();
    scene.add(pGroup);

    const pBase = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 1.4), darkMetalMat);
    pBase.position.set(0, -1.58, 0);
    pBase.receiveShadow = true;
    const pPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.4, 14), metalMat);
    pPillar.position.set(0, 0.1, -0.45);
    const pArm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.65), metalMat);
    pArm.position.set(0, 1.75, -0.18);
    pGroup.add(pBase, pPillar, pArm);

    // Trục xoay con lắc đặt tại (0, 1.72, 0)
    const pPivot = new THREE.Vector3(0, 1.72, 0);
    const pPivotSphere = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 16), metalMat);
    pPivotSphere.position.copy(pPivot);
    pGroup.add(pPivotSphere);

    // Thước đo góc ảo (Protractor arc) tại điểm treo (hỗ trợ góc lớn tới 179°)
    const pArcGeo = new THREE.RingGeometry(0.55, 0.58, 64, 1, 0, Math.PI * 2);
    const pArcMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
    });
    const pArc = new THREE.Mesh(pArcGeo, pArcMat);
    pArc.position.copy(pPivot);
    pGroup.add(pArc);

    // Dây treo con lắc
    const pStringGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 8);
    pStringGeo.translate(0, -0.5, 0);
    const pStringMesh = new THREE.Mesh(
      pStringGeo,
      new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.4 })
    );
    pStringMesh.position.copy(pPivot);
    pGroup.add(pStringMesh);

    // Quả cầu kim loại con lắc
    const pBobMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 32, 32),
      new THREE.MeshStandardMaterial({ color: '#3b82f6', metalness: 0.55, roughness: 0.22 })
    );
    pBobMesh.castShadow = true;
    pBobMesh.userData = { draggable: true };
    pGroup.add(pBobMesh);

    // Đường VTCB thẳng đứng nét liền mảnh
    const pEqLine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 3.0, 6),
      new THREE.MeshBasicMaterial({ color: '#10b981', transparent: true, opacity: 0.45 })
    );
    pEqLine.position.set(0, 0.22, 0);
    pGroup.add(pEqLine);

    const pVecV = createVectorArrow(0x22c55e);
    const pVecF = createVectorArrow(0xef4444);
    pGroup.add(pVecV.group, pVecF.group);

    // =========================================================================
    // RAYCASTING KÉO THẢ 3D TRỰC TIẾP
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const intersectPt = new THREE.Vector3();
    let activeDragging = false;

    const getDraggableMeshes = () => {
      const sys = latestPropsRef.current.systemType;
      if (sys === 'spring-horizontal') return [hMassMesh];
      if (sys === 'spring-vertical') return [vMassMesh];
      return [pBobMesh];
    };

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(getDraggableMeshes(), false);
      if (hits.length > 0) {
        activeDragging = true;
        controls.enabled = false;
        renderer.domElement.style.cursor = 'grabbing';
        renderer.domElement.setPointerCapture(e.pointerId);
        dragCallbacksRef.current.onDragStart();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);

      if (!activeDragging) {
        const hits = raycaster.intersectObjects(getDraggableMeshes(), false);
        renderer.domElement.style.cursor = hits.length > 0 ? 'grab' : 'default';
        return;
      }

      if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
        const { systemType: sys, deltaL0: dL0, params: prms } = latestPropsRef.current;
        const springScale = getSpringScale(prms.A);
        if (sys === 'spring-horizontal') {
          const newX = (intersectPt.x - 0.35) / springScale;
          dragCallbacksRef.current.onDragTo(newX);
        } else if (sys === 'spring-vertical') {
          const eqY = 0.25 - Math.min(0.65, dL0 * 1.5);
          const newX = (eqY - intersectPt.y) / springScale;
          dragCallbacksRef.current.onDragTo(newX);
        } else {
          const dx = intersectPt.x - pPivot.x;
          const dy = pPivot.y - intersectPt.y;
          const theta = Math.atan2(dx, Math.max(0.2, dy));
          dragCallbacksRef.current.onDragTo(theta);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!activeDragging) return;
      activeDragging = false;
      controls.enabled = true;
      renderer.domElement.style.cursor = 'grab';
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch (_) {}
      dragCallbacksRef.current.onDragEnd();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // =========================================================================
    // VÒNG LẶP RENDER 3D ĐỒNG BỘ 60FPS
    // =========================================================================
    let rafId = 0;
    let lastSpringX = NaN;
    let lastSystem: SystemType | null = null;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const {
        systemType: sys,
        params: prms,
        deltaL0: dL0,
        vMax: vm,
        showVelocityVector: showV,
        showForceVector: showF,
        showElasticForce: showFdh,
        showEquilibrium: showEq,
      } = latestPropsRef.current;

      const sim = simRef.current;

      hGroup.visible = sys === 'spring-horizontal';
      vGroup.visible = sys === 'spring-vertical';
      pGroup.visible = sys === 'simple-pendulum';

      const massScale = Math.min(1.5, 0.76 + Math.log10(1 + prms.m) * 0.28);
      const springScale = getSpringScale(prms.A);

      if (sys === 'spring-horizontal') {
        const eqX = 0.35;
        const blockX = eqX + sim.x * springScale;
        hMassMesh.position.set(blockX, 0.0, 0);
        hMassMesh.scale.setScalar(massScale);

        frictionTrack.visible = prms.hasFriction;
        hMarkersGroup.visible = showEq;

        const ampOffset = prms.A * springScale;
        hAmpPosLine.position.set(eqX + ampOffset, -0.27, 0);
        hAmpPosLabel.position.set(eqX + ampOffset, -0.27, 0.78);
        hAmpNegLine.position.set(eqX - ampOffset, -0.27, 0);
        hAmpNegLabel.position.set(eqX - ampOffset, -0.27, 0.78);

        if (Math.abs(blockX - lastSpringX) > 0.001 || lastSystem !== sys) {
          updateHelixSpringMesh(
            hSpringMesh,
            new THREE.Vector3(-2.36, 0.0, 0),
            new THREE.Vector3(blockX - 0.28 * massScale, 0.0, 0),
            11,
            0.16,
            0.022
          );
          lastSpringX = blockX;
        }

        // Vector V & F
        const vLen = showV && vm > 0 ? Math.abs(sim.v / vm) * 0.95 : 0;
        updateVectorArrow(
          hVecV,
          new THREE.Vector3(blockX, 0.42 * massScale, 0),
          new THREE.Vector3(sim.v >= 0 ? 1 : -1, 0, 0),
          vLen
        );

        const fLen = showF && prms.A > 0 ? Math.abs(sim.x / prms.A) * 0.95 : 0;
        updateVectorArrow(
          hVecF,
          new THREE.Vector3(blockX, 0.0, 0.35 * massScale),
          new THREE.Vector3(-sim.x >= 0 ? 1 : -1, 0, 0),
          fLen
        );
      } else if (sys === 'spring-vertical') {
        const topY = 1.7;
        const l0Y = 0.65;
        const visualDL0 = Math.min(0.65, dL0 * 1.5);
        const eqY = l0Y - visualDL0;
        const vSpringScale = Math.min(9.5, 1.05 / Math.max(0.12, prms.A));
        const blockY = eqY - sim.x * vSpringScale;

        vMassMesh.position.set(0, blockY, 0);
        vMassMesh.scale.setScalar(massScale);

        vMarkersGroup.visible = showEq;
        vL0Line.position.set(0, l0Y, 0);
        vL0Label.position.set(0.72, l0Y, 0);
        vEqLine.position.set(0, eqY, 0);
        vEqLabel.position.set(0.85, eqY, 0);

        if (Math.abs(blockY - lastSpringX) > 0.001 || lastSystem !== sys) {
          updateHelixSpringMesh(
            vSpringMesh,
            new THREE.Vector3(0, topY, 0),
            new THREE.Vector3(0, blockY + 0.22 * massScale, 0),
            12,
            0.15,
            0.02
          );
          lastSpringX = blockY;
        }

        const vLen = showV && vm > 0 ? Math.abs(sim.v / vm) * 0.85 : 0;
        updateVectorArrow(
          vVecV,
          new THREE.Vector3(0.38 * massScale, blockY, 0),
          new THREE.Vector3(0, sim.v >= 0 ? -1 : 1, 0),
          vLen
        );

        const fLen = showF && prms.A > 0 ? Math.abs(sim.x / prms.A) * 0.85 : 0;
        updateVectorArrow(
          vVecFkv,
          new THREE.Vector3(-0.38 * massScale, blockY, 0),
          new THREE.Vector3(0, -sim.x >= 0 ? -1 : 1, 0),
          fLen
        );

        // Lực đàn hồi luôn hướng lên khi lò xo đang dãn (deltaL0 + x > 0)
        const totalExt = dL0 + sim.x;
        const fdhLen = showFdh ? Math.min(1.2, Math.abs(totalExt / Math.max(0.05, dL0 + prms.A)) * 0.95) : 0;
        updateVectorArrow(
          vVecFdh,
          new THREE.Vector3(0, blockY, 0.35 * massScale),
          new THREE.Vector3(0, totalExt >= 0 ? 1 : -1, 0),
          fdhLen
        );
      } else {
        // Simple pendulum
        const visualLen = 1.35 + Math.min(1.65, Math.log10(1 + prms.l) * 1.15);
        const theta = sim.x;
        const bobX = pPivot.x + visualLen * Math.sin(theta);
        const bobY = pPivot.y - visualLen * Math.cos(theta);

        pStringMesh.scale.set(1, visualLen, 1);
        pStringMesh.rotation.z = theta;

        pBobMesh.position.set(bobX, bobY, 0);
        pBobMesh.scale.setScalar(massScale);
        pEqLine.visible = showEq;

        const vLen = showV && vm > 0 ? Math.abs(sim.v / vm) * 0.95 : 0;
        const vDir = new THREE.Vector3(Math.cos(theta), Math.sin(theta), 0).multiplyScalar(
          sim.v >= 0 ? 1 : -1
        );
        updateVectorArrow(pVecV, new THREE.Vector3(bobX, bobY, 0.25), vDir, vLen);

        const fLen = showF && prms.A > 0 ? Math.abs(theta / prms.A) * 0.9 : 0;
        const fDir = new THREE.Vector3(Math.cos(theta), Math.sin(theta), 0).multiplyScalar(
          -theta >= 0 ? 1 : -1
        );
        updateVectorArrow(pVecF, new THREE.Vector3(bobX, bobY, -0.25), fDir, fLen);
      }

      lastSystem = sys;
      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    // ResizeObserver giúp WebGL luôn sắc nét khi đổi kích thước khung
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
    };
  }, [simRef]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[380px] lg:min-h-[480px] select-none touch-none"
      aria-label="Không gian mô phỏng dao động cơ học 3D"
    />
  );
};
