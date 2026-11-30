/**
 * 情绪识别：使用 MediaPipe Face Landmarker 的 52 个面部混合形状
 * （表情肌肉动作单元）组合推断 7 类情绪，再做时序平滑与抑制抖动。
 */

export const EMOTIONS = {
  happy:    { label: '开心', emoji: '😊', color: '#fbbf24', order: 0 },
  surprise: { label: '惊讶', emoji: '😮', color: '#38bdf8', order: 1 },
  angry:    { label: '生气', emoji: '😠', color: '#f87171', order: 2 },
  sad:      { label: '难过', emoji: '😔', color: '#60a5fa', order: 3 },
  fear:     { label: '害怕', emoji: '😨', color: '#a78bfa', order: 4 },
  disgust:  { label: '厌恶', emoji: '🤢', color: '#84cc16', order: 5 },
  neutral:  { label: '平静', emoji: '😐', color: '#94a3b8', order: 6 },
};

const IDS = Object.keys(EMOTIONS);
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const avg = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);

function softmax(raw, temp = 3.2) {
  const keys = Object.keys(raw);
  const maxRaw = Math.max(...keys.map((k) => raw[k]));
  const exps = keys.map((k) => Math.exp((raw[k] - maxRaw) * temp));
  const sum = exps.reduce((s, v) => s + v, 0) || 1;
  const out = {};
  keys.forEach((k, i) => (out[k] = exps[i] / sum));
  return out;
}

/** categories: [{categoryName, score}] → 归一化后的 7 类情绪概率 */
export function emotionFromBlendshapes(categories) {
  const b = {};
  for (const c of categories || []) b[c.categoryName] = c.score;

  const smile = clamp((avg([b.mouthSmileLeft ?? 0, b.mouthSmileRight ?? 0]) - 0.08) * 1.25);
  const frown = avg([b.mouthFrownLeft ?? 0, b.mouthFrownRight ?? 0]);
  const browDown = avg([b.browDownLeft ?? 0, b.browDownRight ?? 0]);
  const browInnerUp = b.browInnerUp ?? 0;
  const browOuterUp = avg([b.browOuterUpLeft ?? 0, b.browOuterUpRight ?? 0]);
  const eyeWide = avg([b.eyeWideLeft ?? 0, b.eyeWideRight ?? 0]);
  const eyeSquint = avg([b.eyeSquintLeft ?? 0, b.eyeSquintRight ?? 0]);
  const cheek = avg([b.cheekSquintLeft ?? 0, b.cheekSquintRight ?? 0]);
  const jawOpen = b.jawOpen ?? 0;
  const noseSneer = avg([b.noseSneerLeft ?? 0, b.noseSneerRight ?? 0]);
  const mouthPress = avg([b.mouthPressLeft ?? 0, b.mouthPressRight ?? 0]);
  const mouthStretch = avg([b.mouthStretchLeft ?? 0, b.mouthStretchRight ?? 0]);
  const lowerDown = avg([b.mouthLowerDownLeft ?? 0, b.mouthLowerDownRight ?? 0]);
  const upperUp = avg([b.mouthUpperUpLeft ?? 0, b.mouthUpperUpRight ?? 0]);
  const dimple = avg([b.mouthDimpleLeft ?? 0, b.mouthDimpleRight ?? 0]);

  const raw = {
    happy: clamp(1.05 * smile + 0.3 * cheek + 0.15 * dimple + 0.1 * eyeSquint - 0.45 * frown),
    surprise: clamp(0.72 * eyeWide + 0.62 * (browInnerUp * 0.55 + browOuterUp * 0.45) + 0.58 * jawOpen - 0.4 * smile),
    angry: clamp(0.9 * browDown + 0.42 * mouthPress + 0.28 * noseSneer + 0.18 * frown - 0.5 * smile),
    sad: clamp(0.78 * browInnerUp + 0.62 * frown + 0.34 * lowerDown - 0.5 * smile - 0.2 * eyeWide),
    fear: clamp(0.58 * eyeWide + 0.5 * browInnerUp + 0.4 * mouthStretch + 0.15 * jawOpen - 0.45 * smile),
    disgust: clamp(0.92 * noseSneer + 0.38 * upperUp + 0.24 * browDown - 0.4 * smile),
  };
  const expression = Math.max(...Object.values(raw));
  raw.neutral = clamp(0.5 - 0.42 * expression + 0.12 * (1 - jawOpen));

  const probs = softmax(raw);
  // 置信度过低时向"平静"收拢，避免随机抖动
  for (const k of IDS) probs[k] = clamp(probs[k]);
  const total = IDS.reduce((s, k) => s + probs[k], 0) || 1;
  for (const k of IDS) probs[k] /= total;

  let dominant = 'neutral';
  for (const k of IDS) if (probs[k] > probs[dominant]) dominant = k;
  return { probs, dominant, intensity: clamp(1 - probs.neutral) };
}

export class EmotionEngine {
  constructor() {
    this.probs = null;
    this.dominant = 'neutral';
    this.dominantSince = 0;
    this.pending = null;
    this.pendingSince = 0;
    this.lastSeen = 0;
  }

  reset(t = 0) {
    this.probs = null;
    this.dominant = 'neutral';
    this.dominantSince = t;
    this.pending = null;
  }

  miss(t) {
    if (t - this.lastSeen > 0.6) {
      this.probs = null;
      this.dominant = 'neutral';
      this.pending = null;
    }
    return this.result(false);
  }

  update(categories, t) {
    if (!categories || !categories.length) return this.miss(t);
    this.lastSeen = t;
    const instant = emotionFromBlendshapes(categories);

    if (!this.probs) {
      this.probs = { ...instant.probs };
      this.dominant = instant.dominant;
      this.dominantSince = t;
    } else {
      const a = 0.3;
      for (const k of IDS) this.probs[k] += (instant.probs[k] - this.probs[k]) * a;
      const total = IDS.reduce((s, k) => s + this.probs[k], 0) || 1;
      for (const k of IDS) this.probs[k] /= total;

      let best = 'neutral';
      for (const k of IDS) if (this.probs[k] > this.probs[best]) best = k;
      if (best !== this.dominant) {
        if (best !== this.pending) {
          this.pending = best;
          this.pendingSince = t;
        }
        if (t - this.pendingSince > 0.4 && this.probs[best] > this.probs[this.dominant] + 0.07) {
          this.dominant = best;
          this.dominantSince = t;
          this.pending = null;
        }
      } else {
        this.pending = null;
      }
    }

    return this.result(true);
  }

  result(detected) {
    const info = EMOTIONS[this.dominant] || EMOTIONS.neutral;
    return {
      detected,
      dominant: this.dominant,
      label: info.label,
      emoji: info.emoji,
      color: info.color,
      confidence: this.probs ? this.probs[this.dominant] : 0,
      probs: this.probs ? { ...this.probs } : null,
      intensity: this.probs ? clamp(1 - this.probs.neutral) : 0,
    };
  }
}
