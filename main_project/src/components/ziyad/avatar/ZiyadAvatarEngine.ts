/**
 * Renders Ziyad's 3D avatar (a GLB from Avaturn or a similar photo-to-avatar tool) as a
 * head-and-shoulders portrait that breathes, blinks, glances around, reacts with facial
 * expressions and moves its mouth with the voice.
 *
 * It needs only face shapes (ARKit and/or Oculus visemes) and a Mixamo-style skeleton; names
 * are matched loosely (see rigMap.ts). Arms exported in a T- or A-pose are lowered at load.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { BONE_NAMES, FACE_SHAPE_NAMES, lipSyncMode, matchNames, type BoneKey, type FaceShape } from './rigMap';
import { closedMouth, type Visemes } from './lipsync';

export type AvatarMood = 'neutral' | 'happy' | 'concerned' | 'thinking' | 'listening';
export type AvatarFraming = 'face' | 'bust';

export interface AvatarReport {
  meshes: number;
  faceShapes: string[];
  bones: string[];
  lipSync: ReturnType<typeof lipSyncMode>;
  armsLowered: boolean;
  height: number;
}

interface ShapeBinding { mesh: THREE.Mesh; index: number }

const MOOD_FACES: Record<AvatarMood, Partial<Record<FaceShape, number>>> = {
  neutral: { smileL: 0.08, smileR: 0.08 },
  happy: { smileL: 0.55, smileR: 0.55, cheekSquintL: 0.3, cheekSquintR: 0.3, eyeSquintL: 0.18, eyeSquintR: 0.18, browOuterUpL: 0.1, browOuterUpR: 0.1 },
  concerned: { browInnerUp: 0.55, frownL: 0.18, frownR: 0.18, mouthPressL: 0.15, mouthPressR: 0.15 },
  thinking: { browDownL: 0.25, browInnerUp: 0.15, mouthPressL: 0.25, mouthPressR: 0.25, lookUpL: 0.25, lookUpR: 0.25, lookOutL: 0.15, lookInR: 0.15 },
  listening: { browInnerUp: 0.18, browOuterUpL: 0.12, browOuterUpR: 0.12, smileL: 0.12, smileR: 0.12, eyeWideL: 0.08, eyeWideR: 0.08 },
};

/** Head tilt (radians, x = nod, y = turn, z = tilt) per mood. */
const MOOD_HEAD: Record<AvatarMood, [number, number, number]> = {
  neutral: [0, 0, 0],
  happy: [-0.03, 0, 0.03],
  concerned: [0.05, 0, -0.04],
  thinking: [-0.06, 0.12, 0.08],
  listening: [0.03, 0, 0.07],
};

const tmpV1 = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpQ1 = new THREE.Quaternion();
const tmpQ2 = new THREE.Quaternion();
const tmpE = new THREE.Euler();

function damp(current: number, target: number, rate: number, dt: number) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

/** Smooth wandering value in about [-1, 1]: a sum of incommensurate sines. */
function wander(t: number, seed: number) {
  return (Math.sin(t * 0.31 + seed) * 0.5 + Math.sin(t * 0.73 + seed * 2.1) * 0.3 + Math.sin(t * 1.37 + seed * 3.7) * 0.2);
}

export class ZiyadAvatarEngine {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(22, 1, 0.05, 20);
  private timer = new THREE.Timer();
  private root: THREE.Object3D | null = null;
  private shapes = new Map<FaceShape, ShapeBinding[]>();
  private shapeWeights = new Map<FaceShape, number>();
  private bones: Partial<Record<BoneKey, THREE.Bone>> = {};
  private rest = new Map<THREE.Bone, THREE.Quaternion>();
  private lipMode: AvatarReport['lipSync'] = 'none';
  private frame = 0;
  private running = false;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private visibilityHandler = () => this.syncRunning();

  private mood: AvatarMood = 'neutral';
  private framing: AvatarFraming = 'bust';
  private framingT = 1;
  private headTarget = new THREE.Vector3(0, 1.6, 0);
  private pointer = new THREE.Vector2();
  private pointerActive = 0;
  private blinkTimer = 2;
  private blinkPhase = -1;
  private saccade = new THREE.Vector2();
  private saccadeTimer = 1;
  private headCurrent = new THREE.Vector3();
  private speakingAmount = 0;
  private t = Math.random() * 100;

  /** Returns the current mouth shapes; set by the voice controller. */
  visemeSource: (dt: number) => Visemes = () => closedMouth();
  /** True while Ziyad is talking (adds talking head motion). */
  speaking = false;

  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setClearColor(0x000000, 0);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    this.scene.environmentIntensity = 1.0;

    // Soft, front-facing "portrait" lighting: a gentle key from just above the camera,
    // a wide fill from the opposite side to open the eye sockets, and a warm rim for separation.
    const key = new THREE.DirectionalLight(0xfff1e2, 1.25);
    key.position.set(0.5, 1.7, 2.6);
    const fill = new THREE.DirectionalLight(0xe6efff, 0.85);
    fill.position.set(-1.6, 1.3, 2.2);
    const rim = new THREE.DirectionalLight(0xffd9b8, 0.7);
    rim.position.set(-0.6, 2.0, -1.8);
    this.scene.add(key, fill, rim, new THREE.HemisphereLight(0xffffff, 0xc9b8a6, 0.7));

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    document.addEventListener('visibilitychange', this.visibilityHandler);
    this.resize();
  }

  async load(url: string): Promise<AvatarReport> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(url);
    if (this.disposed) throw new Error('disposed');
    const root = gltf.scene;
    this.root = root;

    const shapeNames = new Set<string>();
    const meshes: THREE.Mesh[] = [];
    const boneList: THREE.Bone[] = [];
    root.traverse(obj => {
      if ((obj as THREE.Bone).isBone) boneList.push(obj as THREE.Bone);
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      meshes.push(mesh);
      mesh.frustumCulled = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        if (std.isMeshStandardMaterial && std.envMapIntensity !== undefined) std.envMapIntensity = 0.8;
      }
      if (mesh.morphTargetDictionary) for (const name of Object.keys(mesh.morphTargetDictionary)) shapeNames.add(name);
    });

    const shapeMatch = matchNames([...shapeNames], FACE_SHAPE_NAMES);
    for (const [key, name] of Object.entries(shapeMatch) as [FaceShape, string][]) {
      const bindings: ShapeBinding[] = [];
      for (const mesh of meshes) {
        const index = mesh.morphTargetDictionary?.[name];
        if (index !== undefined && mesh.morphTargetInfluences) bindings.push({ mesh, index });
      }
      if (bindings.length) this.shapes.set(key, bindings);
    }
    this.lipMode = lipSyncMode(shapeMatch);

    const boneMatch = matchNames(boneList.map(b => b.name), BONE_NAMES);
    for (const [key, name] of Object.entries(boneMatch) as [BoneKey, string][]) {
      const bone = boneList.find(b => b.name === name);
      if (bone) this.bones[key] = bone;
    }

    this.scene.add(root);
    root.updateMatrixWorld(true);
    this.faceAvatarToCamera(root);
    const armsLowered = this.lowerArms();
    for (const bone of boneList) this.rest.set(bone, bone.quaternion.clone());

    const box = new THREE.Box3().setFromObject(root);
    const height = box.max.y - box.min.y;
    if (this.bones.head) {
      this.bones.head.getWorldPosition(this.headTarget);
    } else {
      this.headTarget.set(0, box.max.y - height * 0.08, 0);
    }
    this.headCurrent.copy(this.headTarget);
    this.framingT = 1;
    this.applyCamera(1);
    this.syncRunning();

    return {
      meshes: meshes.length,
      faceShapes: [...shapeNames],
      bones: boneList.map(b => b.name),
      lipSync: this.lipMode,
      armsLowered,
      height,
    };
  }

  /** Exported avatars face +Z; if this one faces away (eyes behind the head), turn it round. */
  private faceAvatarToCamera(root: THREE.Object3D) {
    const head = this.bones.head;
    const eye = this.bones.eyeL ?? this.bones.eyeR;
    if (!head || !eye) return;
    head.getWorldPosition(tmpV1);
    eye.getWorldPosition(tmpV2);
    if (tmpV2.z < tmpV1.z - 0.005) {
      root.rotation.y += Math.PI;
      root.updateMatrixWorld(true);
    }
  }

  /** Rotates `bone` (in world space) so that the direction to `child` becomes `dir`. */
  private aim(bone: THREE.Bone, child: THREE.Object3D, dir: THREE.Vector3) {
    if (!bone.parent) return;
    bone.updateWorldMatrix(true, false);
    child.updateWorldMatrix(true, false);
    const from = bone.getWorldPosition(tmpV1);
    const to = child.getWorldPosition(tmpV2);
    const current = to.sub(from).normalize();
    const delta = tmpQ1.setFromUnitVectors(current, dir.clone().normalize());
    const world = bone.getWorldQuaternion(tmpQ2).premultiply(delta);
    const parentWorld = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    bone.quaternion.copy(parentWorld.multiply(world));
    bone.updateWorldMatrix(false, true);
  }

  /** Lowers arms exported in a T- or A-pose so the portrait shows relaxed shoulders. */
  private lowerArms(): boolean {
    let changed = false;
    const hips = this.bones.hips ?? this.bones.spine;
    const centerX = hips ? hips.getWorldPosition(new THREE.Vector3()).x : 0;
    for (const side of ['L', 'R'] as const) {
      const arm = this.bones[`arm${side}`];
      const fore = this.bones[`foreArm${side}`];
      const hand = this.bones[`hand${side}`];
      if (!arm || !fore) continue;
      const a = arm.getWorldPosition(new THREE.Vector3());
      const f = fore.getWorldPosition(new THREE.Vector3());
      const dir = f.clone().sub(a).normalize();
      // Already hanging down: leave it.
      if (dir.y < -0.97) continue;
      const out = Math.sign(a.x - centerX) || (side === 'L' ? 1 : -1);
      this.aim(arm, fore, new THREE.Vector3(out * 0.14, -1, 0.03));
      if (hand) this.aim(fore, hand, new THREE.Vector3(out * 0.1, -1, 0.32));
      changed = true;
    }
    return changed;
  }

  setMood(mood: AvatarMood) { this.mood = mood; }

  setFraming(framing: AvatarFraming) {
    if (framing === this.framing) return;
    this.framing = framing;
    this.framingT = 0;
  }

  /** Pointer position in the page, so Ziyad glances towards the user's cursor. */
  setPointer(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - (rect.left + rect.width / 2)) / Math.max(window.innerWidth, 1)) * 2;
    const y = ((clientY - (rect.top + rect.height * 0.3)) / Math.max(window.innerHeight, 1)) * 2;
    this.pointer.set(THREE.MathUtils.clamp(x, -1, 1), THREE.MathUtils.clamp(y, -1, 1));
    this.pointerActive = 1;
  }

  private applyCamera(blend: number) {
    // The head bone sits at the base of the skull; the face centre is a little above it.
    // Collapsed (orb): the face fills the circle. Open (panel): head and shoulders, with the
    // face a little below centre so the header over the stage does not cover it.
    const faceY = this.headTarget.y + 0.075;
    const face = { span: 0.3, lift: 0 };
    const bust = { span: 0.5, lift: -0.035 };
    const from = this.framing === 'face' ? bust : face;
    const to = this.framing === 'face' ? face : bust;
    const k = blend * blend * (3 - 2 * blend);
    const span = from.span + (to.span - from.span) * k;
    const lift = from.lift + (to.lift - from.lift) * k;
    const aspect = Math.max(this.camera.aspect, 0.01);
    // Fit the span to the shorter side of the canvas.
    const vSpan = aspect >= 1 ? span : span / aspect;
    const lookY = faceY + lift;
    const dist = (vSpan / 2) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    this.camera.position.set(this.headTarget.x, lookY + 0.015, this.headTarget.z + dist);
    this.camera.lookAt(this.headTarget.x, lookY, this.headTarget.z);
  }

  private resize() {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.root) this.applyCamera(this.framingT);
    if (!this.running) this.renderOnce();
  }

  private syncRunning() {
    const shouldRun = !this.disposed && !!this.root && document.visibilityState !== 'hidden';
    if (shouldRun && !this.running) {
      this.running = true;
      this.timer.update();
      this.frame = requestAnimationFrame(this.tick);
    } else if (!shouldRun && this.running) {
      this.running = false;
      cancelAnimationFrame(this.frame);
    }
  }

  private renderOnce() {
    this.renderer.render(this.scene, this.camera);
  }

  private setShape(key: FaceShape, value: number) {
    this.shapeWeights.set(key, value);
  }

  private lastRender = 0;

  private tick = (now = performance.now()) => {
    if (!this.running) return;
    // Resting avatar: 30 fps is plenty and saves battery/CPU on phones and slow PCs.
    const calm = !this.speaking && this.framingT >= 1;
    if (calm && now - this.lastRender < 32) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    this.lastRender = now;
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.1);
    this.t += dt;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.tick);
  };

  private update(dt: number) {
    const t = this.t;
    if (this.framingT < 1) {
      this.framingT = Math.min(1, this.framingT + dt / 0.6);
      this.applyCamera(this.framingT);
    }
    this.pointerActive = Math.max(0, this.pointerActive - dt * 0.25);
    this.speakingAmount = damp(this.speakingAmount, this.speaking ? 1 : 0, 4, dt);

    // Targets start from the mood, then blink, gaze and mouth are layered on top.
    const targets = new Map<FaceShape, number>();
    for (const [k, v] of Object.entries(MOOD_FACES[this.mood]) as [FaceShape, number][]) targets.set(k, v);

    // Blinks every 2–6 s, sometimes a double blink.
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0 && this.blinkPhase < 0) {
      this.blinkPhase = 0;
      this.blinkTimer = 2 + Math.random() * 4;
      if (Math.random() < 0.15) this.blinkTimer = 0.35;
    }
    let blink = 0;
    if (this.blinkPhase >= 0) {
      this.blinkPhase += dt / 0.16;
      blink = Math.sin(Math.min(1, this.blinkPhase) * Math.PI);
      if (this.blinkPhase >= 1) this.blinkPhase = -1;
    }
    const squint = (targets.get('eyeSquintL') ?? 0);
    targets.set('blinkL', Math.max(blink, squint * 0.3));
    targets.set('blinkR', Math.max(blink, squint * 0.3));

    // Small eye darts; while listening he keeps looking at the user.
    this.saccadeTimer -= dt;
    if (this.saccadeTimer <= 0) {
      this.saccadeTimer = this.mood === 'listening' ? 2.5 + Math.random() * 2 : 0.8 + Math.random() * 2.2;
      const range = this.mood === 'thinking' ? 0.6 : 0.25;
      this.saccade.set((Math.random() * 2 - 1) * range, (Math.random() * 2 - 1) * range * 0.6);
    }
    const gazeX = this.saccade.x * (1 - this.pointerActive) + this.pointer.x * 0.6 * this.pointerActive;
    const gazeY = this.saccade.y * (1 - this.pointerActive) - this.pointer.y * 0.4 * this.pointerActive;
    const add = (k: FaceShape, v: number) => targets.set(k, (targets.get(k) ?? 0) + v);
    // Avatar's left is the viewer's right: looking towards +x means left eye out, right eye in.
    add('lookOutL', Math.max(0, gazeX) * 0.5); add('lookInR', Math.max(0, gazeX) * 0.5);
    add('lookInL', Math.max(0, -gazeX) * 0.5); add('lookOutR', Math.max(0, -gazeX) * 0.5);
    add('lookUpL', Math.max(0, gazeY) * 0.4); add('lookUpR', Math.max(0, gazeY) * 0.4);
    add('lookDownL', Math.max(0, -gazeY) * 0.4); add('lookDownR', Math.max(0, -gazeY) * 0.4);
    if (this.bones.eyeL && !this.shapes.has('lookOutL')) this.rotateEyes(gazeX, gazeY);

    // Mouth.
    const v = this.visemeSource(dt);
    const talk = Math.max(v.aa, v.oh, v.ou, v.ee, v.ih);
    if (import.meta.env.DEV) (window as any).__zyMouth = talk;
    if (this.lipMode === 'visemes') {
      add('visAA', v.aa * 0.8); add('visO', v.oh * 0.8); add('visU', v.ou * 0.8); add('visE', v.ee * 0.7); add('visI', v.ih * 0.7);
      add('jawOpen', (v.aa * 0.08 + v.oh * 0.05));
    } else if (this.lipMode === 'arkit' || this.lipMode === 'jaw') {
      add('jawOpen', v.aa * 0.55 + v.oh * 0.4 + v.ee * 0.2 + v.ih * 0.2 + v.ou * 0.2);
      add('mouthFunnel', v.oh * 0.5 + v.ou * 0.3);
      add('mouthPucker', v.ou * 0.5);
      add('mouthStretchL', v.ee * 0.3 + v.ih * 0.2); add('mouthStretchR', v.ee * 0.3 + v.ih * 0.2);
    }
    if (talk > 0.05) {
      // An open mouth and a broad smile fight each other; ease the smile while talking.
      for (const k of ['smileL', 'smileR'] as FaceShape[]) targets.set(k, (targets.get(k) ?? 0) * (1 - talk * 0.5));
    }

    // Ease every known shape towards its target (shapes with no target relax to 0).
    const keys = new Set<FaceShape>([...this.shapes.keys()]);
    for (const k of keys) {
      const target = Math.min(1, Math.max(0, targets.get(k) ?? 0));
      const isMouth = k.startsWith('vis') || k === 'jawOpen' || k === 'mouthFunnel' || k === 'mouthPucker' || k.startsWith('mouthStretch');
      const isBlink = k === 'blinkL' || k === 'blinkR';
      const rate = isMouth || isBlink ? 40 : 6;
      const value = isBlink || isMouth ? target : damp(this.shapeWeights.get(k) ?? 0, target, rate, dt);
      this.setShape(k, value);
      for (const b of this.shapes.get(k) ?? []) b.mesh.morphTargetInfluences![b.index] = value;
    }

    this.animateBody(dt, t, talk);
  }

  private rotateEyes(gx: number, gy: number) {
    for (const eye of [this.bones.eyeL, this.bones.eyeR]) {
      if (!eye) continue;
      const rest = this.rest.get(eye);
      if (!rest) continue;
      tmpE.set(-gy * 0.25, gx * 0.35, 0);
      eye.quaternion.copy(rest).multiply(tmpQ1.setFromEuler(tmpE));
    }
  }

  private animateBody(dt: number, t: number, talk: number) {
    const [nod, turn, tilt] = MOOD_HEAD[this.mood];
    const speak = this.speakingAmount;
    // Idle wander, livelier while talking, plus a tiny nod on loud syllables.
    const hx = nod + wander(t, 1.3) * 0.025 + speak * (wander(t * 2.4, 7.1) * 0.03 + talk * 0.02);
    const hy = turn + wander(t, 4.2) * 0.05 + speak * wander(t * 1.9, 2.2) * 0.04 + this.pointer.x * 0.12 * this.pointerActive;
    const hz = tilt + wander(t, 9.4) * 0.02;
    this.headCurrent.x = damp(this.headCurrent.x, hx, 5, dt);
    this.headCurrent.y = damp(this.headCurrent.y, hy, 5, dt);
    this.headCurrent.z = damp(this.headCurrent.z, hz, 5, dt);

    const head = this.bones.head;
    const neck = this.bones.neck;
    if (head) this.applyOffset(head, this.headCurrent.x * 0.6, this.headCurrent.y * 0.6, this.headCurrent.z * 0.6);
    if (neck) this.applyOffset(neck, this.headCurrent.x * 0.4, this.headCurrent.y * 0.4, this.headCurrent.z * 0.4);

    // Breathing: a slow lift of the upper chest and shoulders.
    const breath = Math.sin(t * 1.25) * 0.5 + 0.5;
    if (this.bones.spine2) this.applyOffset(this.bones.spine2, -breath * 0.012, 0, 0);
    if (this.bones.spine1) this.applyOffset(this.bones.spine1, -breath * 0.006, wander(t, 3.3) * 0.01, 0);
    for (const side of ['L', 'R'] as const) {
      const shoulder = this.bones[`shoulder${side}`];
      if (shoulder) this.applyOffset(shoulder, 0, 0, (side === 'L' ? 1 : -1) * breath * 0.012);
    }
  }

  /** Sets a bone to its rest rotation plus a small local offset. */
  private applyOffset(bone: THREE.Bone, x: number, y: number, z: number) {
    const rest = this.rest.get(bone);
    if (!rest) return;
    tmpE.set(x, y, z, 'XYZ');
    bone.quaternion.copy(rest).multiply(tmpQ1.setFromEuler(tmpE));
  }

  dispose() {
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    document.removeEventListener('visibilitychange', this.visibilityHandler);
    this.scene.traverse(obj => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        for (const value of Object.values(m)) if (value && (value as THREE.Texture).isTexture) (value as THREE.Texture).dispose();
        m.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}
