import * as THREE from 'three';

class HelixCurve extends THREE.Curve<THREE.Vector3> {
  private start: THREE.Vector3;
  private end: THREE.Vector3;
  private coils: number;
  private radius: number;

  constructor(start: THREE.Vector3, end: THREE.Vector3, coils = 10, radius = 0.16) {
    super();
    this.start = start;
    this.end = end;
    this.coils = coils;
    this.radius = radius;
  }

  getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const dir = new THREE.Vector3().subVectors(this.end, this.start);
    const len = dir.length();
    if (len < 0.001) return optionalTarget.copy(this.start);

    const axis = dir.clone().normalize();
    // Tìm hai vector vuông góc với trục lò xo
    const up = Math.abs(axis.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const ortho1 = new THREE.Vector3().crossVectors(axis, up).normalize();
    const ortho2 = new THREE.Vector3().crossVectors(axis, ortho1).normalize();

    // Đoạn thẳng ngắn ở 2 đầu móc
    const hookRatio = 0.06;
    let r = this.radius;
    let angle = 0;

    if (t < hookRatio) {
      r = this.radius * (t / hookRatio);
    } else if (t > 1 - hookRatio) {
      r = this.radius * ((1 - t) / hookRatio);
    } else {
      const innerT = (t - hookRatio) / (1 - 2 * hookRatio);
      angle = innerT * this.coils * Math.PI * 2;
    }

    const pos = this.start
      .clone()
      .addScaledVector(dir, t)
      .addScaledVector(ortho1, Math.cos(angle) * r)
      .addScaledVector(ortho2, Math.sin(angle) * r);

    return optionalTarget.copy(pos);
  }
}

/**
 * Cập nhật geometry của lò xo xoắn 3D giữa 2 điểm
 */
export function updateHelixSpringMesh(
  mesh: THREE.Mesh,
  start: THREE.Vector3,
  end: THREE.Vector3,
  coils = 10,
  radius = 0.16,
  tubeRadius = 0.022
) {
  const curve = new HelixCurve(start, end, coils, radius);
  const newGeo = new THREE.TubeGeometry(curve, coils * 12, tubeRadius, 8, false);
  mesh.geometry.dispose();
  mesh.geometry = newGeo;
}

export interface VectorArrow3D {
  group: THREE.Group;
  shaft: THREE.Mesh;
  head: THREE.Mesh;
}

/**
 * Tạo mũi tên vector 3D nổi bật (thân trụ + đầu nón)
 */
export function createVectorArrow(colorHex: number): VectorArrow3D {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.15,
  });

  const shaftGeo = new THREE.CylinderGeometry(0.024, 0.024, 1, 12);
  shaftGeo.translate(0, 0.5, 0);
  const shaft = new THREE.Mesh(shaftGeo, mat);

  const headGeo = new THREE.ConeGeometry(0.065, 0.18, 14);
  headGeo.translate(0, 0.09, 0);
  const head = new THREE.Mesh(headGeo, mat);

  group.add(shaft);
  group.add(head);
  return { group, shaft, head };
}

/**
 * Cập nhật vị trí, hướng và độ dài mũi tên vector 3D
 */
export function updateVectorArrow(
  arrow: VectorArrow3D,
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  length: number
) {
  if (length < 0.05) {
    arrow.group.visible = false;
    return;
  }
  arrow.group.visible = true;
  arrow.group.position.copy(origin);

  const dir = direction.clone().normalize();
  const up = new THREE.Vector3(0, 1, 0);
  arrow.group.quaternion.setFromUnitVectors(up, dir);

  const headLen = Math.min(0.18, length * 0.45);
  const shaftLen = Math.max(0.01, length - headLen);

  arrow.shaft.scale.set(1, shaftLen, 1);
  arrow.head.position.set(0, shaftLen, 0);
  arrow.head.scale.set(1, headLen / 0.18, 1);
}

/**
 * Tạo nhãn văn bản 3D sắc nét bằng CanvasTexture
 */
export function createTextSprite(
  text: string,
  color = '#f8fafc',
  bgColor = 'rgba(15, 23, 42, 0.78)',
  scale = 0.42
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (bgColor !== 'transparent') {
      ctx.fillStyle = bgColor;
      roundRect(ctx, 16, 16, 224, 64, 20);
      ctx.fill();
    }
    ctx.font = 'bold 36px Nunito, system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 49);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale * 2.2, scale * 0.85, 1);
  return sprite;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
