/**
 * Finds the face shapes and bones Ziyad needs in a GLB avatar, whatever naming the exporter
 * used: Avaturn and similar tools export ARKit face shapes (eyeBlinkLeft, jawOpen, …) and
 * Oculus visemes (viseme_aa, viseme_O, …) on Mixamo-style skeletons (Head, Neck, LeftArm, …),
 * sometimes with a "mixamorig" prefix or different capitalisation.
 */

export type FaceShape =
  | 'blinkL' | 'blinkR' | 'jawOpen' | 'smileL' | 'smileR' | 'frownL' | 'frownR'
  | 'browInnerUp' | 'browDownL' | 'browDownR' | 'browOuterUpL' | 'browOuterUpR'
  | 'cheekSquintL' | 'cheekSquintR' | 'eyeSquintL' | 'eyeSquintR' | 'eyeWideL' | 'eyeWideR'
  | 'mouthFunnel' | 'mouthPucker' | 'mouthClose' | 'mouthPressL' | 'mouthPressR' | 'mouthStretchL' | 'mouthStretchR'
  | 'lookUpL' | 'lookUpR' | 'lookDownL' | 'lookDownR' | 'lookInL' | 'lookInR' | 'lookOutL' | 'lookOutR'
  | 'visAA' | 'visE' | 'visI' | 'visO' | 'visU' | 'visPP' | 'visFF' | 'visSS' | 'visSil';

export const FACE_SHAPE_NAMES: Record<FaceShape, string[]> = {
  blinkL: ['eyeBlinkLeft', 'eyeBlink_L', 'Blink_L', 'blinkLeft'],
  blinkR: ['eyeBlinkRight', 'eyeBlink_R', 'Blink_R', 'blinkRight'],
  jawOpen: ['jawOpen', 'mouthOpen', 'Jaw_Open'],
  smileL: ['mouthSmileLeft', 'mouthSmile_L', 'Smile_L'],
  smileR: ['mouthSmileRight', 'mouthSmile_R', 'Smile_R'],
  frownL: ['mouthFrownLeft', 'mouthFrown_L'],
  frownR: ['mouthFrownRight', 'mouthFrown_R'],
  browInnerUp: ['browInnerUp', 'browInnerUp_L'],
  browDownL: ['browDownLeft', 'browDown_L'],
  browDownR: ['browDownRight', 'browDown_R'],
  browOuterUpL: ['browOuterUpLeft', 'browOuterUp_L'],
  browOuterUpR: ['browOuterUpRight', 'browOuterUp_R'],
  cheekSquintL: ['cheekSquintLeft', 'cheekSquint_L'],
  cheekSquintR: ['cheekSquintRight', 'cheekSquint_R'],
  eyeSquintL: ['eyeSquintLeft', 'eyeSquint_L'],
  eyeSquintR: ['eyeSquintRight', 'eyeSquint_R'],
  eyeWideL: ['eyeWideLeft', 'eyeWide_L'],
  eyeWideR: ['eyeWideRight', 'eyeWide_R'],
  mouthFunnel: ['mouthFunnel'],
  mouthPucker: ['mouthPucker'],
  mouthClose: ['mouthClose'],
  mouthPressL: ['mouthPressLeft', 'mouthPress_L'],
  mouthPressR: ['mouthPressRight', 'mouthPress_R'],
  mouthStretchL: ['mouthStretchLeft', 'mouthStretch_L'],
  mouthStretchR: ['mouthStretchRight', 'mouthStretch_R'],
  lookUpL: ['eyeLookUpLeft', 'eyeLookUp_L'],
  lookUpR: ['eyeLookUpRight', 'eyeLookUp_R'],
  lookDownL: ['eyeLookDownLeft', 'eyeLookDown_L'],
  lookDownR: ['eyeLookDownRight', 'eyeLookDown_R'],
  lookInL: ['eyeLookInLeft', 'eyeLookIn_L'],
  lookInR: ['eyeLookInRight', 'eyeLookIn_R'],
  lookOutL: ['eyeLookOutLeft', 'eyeLookOut_L'],
  lookOutR: ['eyeLookOutRight', 'eyeLookOut_R'],
  visAA: ['viseme_aa', 'visemeAA', 'V_Open', 'aa'],
  visE: ['viseme_E', 'visemeE', 'V_Wide', 'ee'],
  visI: ['viseme_I', 'visemeI', 'ih'],
  visO: ['viseme_O', 'visemeO', 'V_Tight_O', 'oh'],
  visU: ['viseme_U', 'visemeU', 'V_Tight', 'ou'],
  visPP: ['viseme_PP', 'visemePP', 'V_Explosive'],
  visFF: ['viseme_FF', 'visemeFF', 'V_Dental_Lip'],
  visSS: ['viseme_SS', 'visemeSS'],
  visSil: ['viseme_sil', 'visemeSil'],
};

export type BoneKey =
  | 'hips' | 'spine' | 'spine1' | 'spine2' | 'neck' | 'head' | 'eyeL' | 'eyeR'
  | 'shoulderL' | 'shoulderR' | 'armL' | 'armR' | 'foreArmL' | 'foreArmR' | 'handL' | 'handR';

export const BONE_NAMES: Record<BoneKey, string[]> = {
  hips: ['Hips', 'pelvis', 'Root_Hips'],
  spine: ['Spine', 'spine_01'],
  spine1: ['Spine1', 'spine_02', 'Chest'],
  spine2: ['Spine2', 'spine_03', 'UpperChest'],
  neck: ['Neck', 'neck_01'],
  head: ['Head', 'head'],
  eyeL: ['LeftEye', 'eye_L', 'Eye_L', 'leftEye'],
  eyeR: ['RightEye', 'eye_R', 'Eye_R', 'rightEye'],
  shoulderL: ['LeftShoulder', 'clavicle_l', 'leftShoulder'],
  shoulderR: ['RightShoulder', 'clavicle_r', 'rightShoulder'],
  armL: ['LeftArm', 'upperarm_l', 'leftUpperArm', 'LeftUpperArm'],
  armR: ['RightArm', 'upperarm_r', 'rightUpperArm', 'RightUpperArm'],
  foreArmL: ['LeftForeArm', 'lowerarm_l', 'leftLowerArm', 'LeftLowerArm'],
  foreArmR: ['RightForeArm', 'lowerarm_r', 'rightLowerArm', 'RightLowerArm'],
  handL: ['LeftHand', 'hand_l', 'leftHand'],
  handR: ['RightHand', 'hand_r', 'rightHand'],
};

/** Lower-case letters and digits only: "mixamorig:LeftArm" -> "mixamorigleftarm". */
export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

const PREFIXES = ['mixamorig', 'armature', 'avaturn', 'rig', 'cc_base_', 'ccbase', 'def'];

function stripPrefix(normalized: string): string {
  for (const p of PREFIXES) if (normalized.startsWith(p) && normalized.length > p.length + 2) return normalized.slice(p.length);
  return normalized;
}

/**
 * Picks, for each wanted key, the first available name that matches one of its candidates.
 * Exact (normalised) matches win; a prefixed name ("mixamorigHead") matches too.
 */
export function matchNames<K extends string>(available: string[], wanted: Record<K, string[]>): Partial<Record<K, string>> {
  const byNorm = new Map<string, string>();
  for (const name of available) {
    const n = normalizeName(name);
    if (!byNorm.has(n)) byNorm.set(n, name);
    const s = stripPrefix(n);
    if (!byNorm.has(s)) byNorm.set(s, name);
  }
  const out: Partial<Record<K, string>> = {};
  for (const key of Object.keys(wanted) as K[]) {
    for (const candidate of wanted[key]) {
      const hit = byNorm.get(normalizeName(candidate));
      if (hit) { out[key] = hit; break; }
    }
  }
  return out;
}

/** What the avatar supports, for choosing between viseme and ARKit lip-sync. */
export function lipSyncMode(shapes: Partial<Record<FaceShape, string>>): 'visemes' | 'arkit' | 'jaw' | 'none' {
  if (shapes.visAA && (shapes.visO || shapes.visU) && (shapes.visE || shapes.visI)) return 'visemes';
  if (shapes.jawOpen && (shapes.mouthFunnel || shapes.mouthPucker)) return 'arkit';
  if (shapes.jawOpen) return 'jaw';
  return 'none';
}
