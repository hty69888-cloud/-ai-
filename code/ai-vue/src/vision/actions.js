/**
 * 动作识别：基于 MediaPipe Pose 的 33 个关键点 + 短时窗口运动特征。
 * 无需训练，纯几何/时序规则，可识别 15 种常见动作。
 */

export const ACTIONS = {
  idle:        { label: '观察中',   emoji: '👀', color: '#94a3b8', active: false },
  stand:       { label: '站立',     emoji: '🧍', color: '#5eead4', active: false },
  sit:         { label: '坐着',     emoji: '🪑', color: '#38bdf8', active: false },
  lie:         { label: '躺着',     emoji: '🛌', color: '#a78bfa', active: false },
  walk:        { label: '走路',     emoji: '🚶', color: '#4ade80', active: true,  priority: 0.03 },
  run:         { label: '跑步',     emoji: '🏃', color: '#22d3ee', active: true,  priority: 0.05 },
  jump:        { label: '跳跃',     emoji: '🤸', color: '#f472b6', active: true,  priority: 0.08 },
  squat:       { label: '下蹲',     emoji: '🏋️', color: '#fbbf24', active: true,  priority: 0.04 },
  bend:        { label: '弯腰',     emoji: '🙇', color: '#fb923c', active: true,  priority: 0.05 },
  wave:        { label: '挥手',     emoji: '👋', color: '#facc15', active: true,  priority: 0.12 },
  handsUp:     { label: '双手举起', emoji: '🙌', color: '#f472b6', active: true,  priority: 0.08 },
  handUp:      { label: '举手',     emoji: '✋', color: '#fbbf24', active: true,  priority: 0.05 },
  armsWide:    { label: '张开双臂', emoji: '🤗', color: '#fb7185', active: true,  priority: 0.03 },
  crossed:     { label: '双手抱胸', emoji: '🫂', color: '#c084fc', active: true,  priority: 0.03 },
  handsOnHips: { label: '叉腰',     emoji: '🕺', color: '#f59e0b', active: true,  priority: 0.03 },
  clap:        { label: '鼓掌',     emoji: '👏', color: '#fbbf24', active: true,  priority: 0.1 },
  touchHead:   { label: '摸头',     emoji: '💆', color: '#e879f9', active: true,  priority: 0.04 },
};

const ACTIVE_IDS = Object.keys(ACTIONS).filter((k) => ACTIONS[k].active);
const BASE_IDS = Object.keys(ACTIONS).filter((k) => !ACTIONS[k].active);
const ACTIVE_THRESHOLD = 0.38;

// MediaPipe Pose 关键点索引
const L = {
  NOSE: 0,
  L_EYE: 2, R_EYE: 5, L_EAR: 7, R_EAR: 8,
  L_SHOULDER: 11, R_SHOULDER: 12,
  L_ELBOW: 13, R_ELBOW: 14,
  L_WRIST: 15, R_WRIST: 16,
  L_HIP: 23, R_HIP: 24,
  L_KNEE: 25, R_KNEE: 26,
  L_ANKLE: 27, R_ANKLE: 28,
};

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const avg = (a) => a.reduce((s, v) => s + v, 0) / (a.length || 1);

function mid(a, b) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function angle(a, b, c) {
  const v1x = a.x - b.x, v1y = a.y - b.y;
  const v2x = c.x - b.x, v2y = c.y - b.y;
  const m = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (m < 1e-8) return 180;
  return (Math.acos(clamp((v1x * v2x + v1y * v2y) / m, -1, 1)) * 180) / Math.PI;
}

function zeroCrossings(values, mean) {
  let n = 0;
  for (let i = 1; i < values.length; i++) {
    const a = values[i - 1] - mean;
    const b = values[i] - mean;
    if ((a < 0 && b >= 0) || (a > 0 && b <= 0)) n++;
  }
  return n;
}

function range(values) {
  let lo = Infinity, hi = -Infinity;
  for (const v of values) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return hi - lo;
}

function pathSpeed(points, t0, t1) {
  if (!(t1 > t0)) return 0;
  let d = 0;
  for (let i = 1; i < points.length; i++) d += dist(points[i - 1], points[i]);
  return d / (t1 - t0);
}

function buildFrame(lm, t, aspect) {
  if (!lm || lm.length < 33) return null;
  // x 乘以宽高比，让距离/角度不受画面比例影响
  const p = lm.map((v) => ({
    x: v.x * aspect,
    y: v.y,
    v: v.visibility ?? 1,
  }));

  const sh = mid(p[L.L_SHOULDER], p[L.R_SHOULDER]);
  const hip = mid(p[L.L_HIP], p[L.R_HIP]);
  const knee = mid(p[L.L_KNEE], p[L.R_KNEE]);
  const ankle = mid(p[L.L_ANKLE], p[L.R_ANKLE]);
  const torsoLen = dist(sh, hip);
  const shoulderWidth = Math.max(dist(p[L.L_SHOULDER], p[L.R_SHOULDER]), 1e-3);
  if (!Number.isFinite(torsoLen) || torsoLen < 1e-4) return null;

  const scale = Math.max(torsoLen, shoulderWidth * 1.15, 1e-3);
  const v = (i) => p[i].v;
  const lowerVisible =
    Math.min(v(L.L_HIP), v(L.R_HIP), v(L.L_KNEE), v(L.R_KNEE), v(L.L_ANKLE), v(L.R_ANKLE)) > 0.4;

  const kneeAngles = [angle(p[L.L_HIP], p[L.L_KNEE], p[L.L_ANKLE]), angle(p[L.R_HIP], p[L.R_KNEE], p[L.R_ANKLE])];
  const hipAngles = [angle(p[L.L_SHOULDER], p[L.L_HIP], p[L.L_KNEE]), angle(p[L.R_SHOULDER], p[L.R_HIP], p[L.R_KNEE])];
  const elbowAngles = [angle(p[L.L_SHOULDER], p[L.L_ELBOW], p[L.L_WRIST]), angle(p[L.R_SHOULDER], p[L.R_ELBOW], p[L.R_WRIST])];

  const up = Math.max(0.02, hip.y - sh.y);
  const torsoAngle = (Math.atan2(Math.abs(sh.x - hip.x), up) * 180) / Math.PI;
  const legAngle = lowerVisible
    ? (Math.atan2(Math.abs(ankle.x - hip.x), Math.max(0.02, ankle.y - hip.y)) * 180) / Math.PI
    : 0;

  return {
    t,
    p, sh, hip, knee, ankle,
    nose: p[L.NOSE],
    torsoLen, shoulderWidth, scale,
    torsoAngle, legAngle,
    kneeAngles, hipAngles, elbowAngles,
    avgKnee: avg(kneeAngles),
    avgHip: avg(hipAngles),
    avgElbow: avg(elbowAngles),
    lowerVisible,
    chest: { x: sh.x * 0.5 + hip.x * 0.5, y: sh.y * 0.5 + hip.y * 0.5 },
    wristL: p[L.L_WRIST],
    wristR: p[L.R_WRIST],
    shoulderL: p[L.L_SHOULDER],
    shoulderR: p[L.R_SHOULDER],
    hipL: p[L.L_HIP],
    hipR: p[L.R_HIP],
    vis: {
      wrists: Math.min(v(L.L_WRIST), v(L.R_WRIST)),
      ankles: Math.min(v(L.L_ANKLE), v(L.R_ANKLE)),
      head: Math.min(v(L.NOSE), v(L.L_EAR), v(L.R_EAR)),
    },
  };
}

export class ActionRecognizer {
  constructor() {
    this.history = [];
    this.smooth = {};
    this.current = 'idle';
    this.currentSince = 0;
    this.pending = null;
    this.pendingSince = 0;
    this.lastSeen = 0;
    this.lastSwitch = 0;
    this.lastResult = null;
    this.alternatives = [];
    this.jumpUntil = 0;
  }

  reset(t = 0) {
    this.history.length = 0;
    this.smooth = {};
    this.current = 'idle';
    this.currentSince = t;
    this.pending = null;
    this.lastSwitch = t;
    this.lastResult = null;
    this.jumpUntil = 0;
  }

  miss(t) {
    if (t - this.lastSeen > 0.45) this.reset(t);
    return this.result(t, 0);
  }

  /** 更新一帧姿态。t 单位秒，aspect = 视频宽/高 */
  update(landmarks, t, aspect = 16 / 9) {
    const f = buildFrame(landmarks, t, aspect);
    if (!f) return this.miss(t);
    this.lastSeen = t;
    this.history.push(f);
    while (this.history.length > 2 && t - this.history[0].t > 2.2) this.history.shift();

    const inst = this.score(f);
    // 跳跃是瞬间动作：起跳后短暂锁存，避免落地后立刻消失
    if (inst.jump > 0.5) this.jumpUntil = t + 0.9;
    if (this.jumpUntil > t) inst.jump = Math.max(inst.jump, 0.72);
    for (const id of Object.keys(ACTIONS)) {
      const alpha = ACTIONS[id].active ? 0.34 : 0.2;
      const prev = this.smooth[id] ?? 0;
      let next = prev + ((inst[id] ?? 0) - prev) * alpha;
      if (next < 0.004) next = 0;
      this.smooth[id] = next;
    }

    const candidate = this.pick(f, t);
    this.applySwitch(candidate, t);
    return this.result(t, this.smooth[this.current] ?? 0);
  }

  score(f) {
    const s = {};
    const upness = clamp((60 - f.torsoAngle) / 35);

    // ---------- 基础姿态 ----------
    const straight = f.lowerVisible ? clamp((f.avgKnee - 140) / 30) : 0.18;
    s.stand = upness * (0.35 + 0.65 * straight) * clamp(1 - Math.abs(f.avgKnee - 175) / 90);

    s.idle = f.lowerVisible ? 0.04 : 0.62;

    let sit = 0;
    let squat = 0;
    if (f.lowerVisible) {
      const seatedKnee = 1 - clamp(Math.abs(f.avgKnee - 95) / 48);
      const hipNear = 1 - clamp(Math.abs(f.avgHip - 95) / 55);
      const hipAtKnee = 1 - clamp(Math.abs(f.hip.y - f.knee.y) / (0.35 * f.scale));
      sit = seatedKnee * 0.62 + hipNear * 0.24 + hipAtKnee * 0.14;
      if (f.ankle.y < f.knee.y - 0.04 * f.scale) sit *= 0.45;
      sit *= 0.55 + 0.45 * upness;

      const crouch = clamp((1.3 - (f.ankle.y - f.hip.y) / f.scale) / 0.55);
      const deep = clamp((105 - f.avgKnee) / 35);
      const lean = clamp((f.torsoAngle - 4) / 20);
      squat = clamp(crouch * deep * (0.22 + 0.78 * lean) * 1.2) * (0.6 + 0.4 * upness);
    }
    s.sit = sit;
    s.squat = squat;

    let lie = 0;
    if (f.torsoAngle > 52) {
      const legsHorizontal = f.lowerVisible ? clamp((f.legAngle - 32) / 30) : 0.45;
      const anklesNear = f.lowerVisible
        ? 1 - clamp(Math.abs(f.ankle.y - f.hip.y) / (1.0 * f.scale))
        : 0.35;
      lie = clamp((f.torsoAngle - 48) / 26) * (0.45 + 0.55 * Math.max(legsHorizontal, anklesNear));
    }
    s.lie = lie;

    let bend = 0;
    if (f.torsoAngle > 28 && f.torsoAngle < 105) {
      const legsStraight = f.lowerVisible ? clamp((f.avgKnee - 135) / 35) : 0.5;
      const legsVertical = f.lowerVisible ? clamp((38 - f.legAngle) / 28) : 0.6;
      bend = clamp((f.torsoAngle - 26) / 38) * (0.3 + 0.7 * legsStraight * legsVertical);
    }
    s.bend = bend;

    // ---------- 动态特征窗口 ----------
    const win = this.history.filter((x) => f.t - x.t <= 1.2 && f.t - x.t >= 0);
    const enough = win.length >= 8;

    if (enough && f.lowerVisible) {
      const diffs = win.map((x) => (x.p[L.L_ANKLE].y - x.p[L.R_ANKLE].y) / x.scale);
      const meanDiff = avg(diffs);
      const crossings = zeroCrossings(diffs, meanDiff);
      const strideRange = range(diffs);
      const liftL = range(win.map((x) => x.p[L.L_ANKLE].y)) / f.scale;
      const liftR = range(win.map((x) => x.p[L.R_ANKLE].y)) / f.scale;
      const footLift = Math.max(liftL, liftR);
      const hipSpeeds = pathSpeed(win.map((x) => x.hip), win[0].t, win[win.length - 1].t) / f.scale;
      const bounce = range(win.map((x) => x.hip.y)) / f.scale;

      const cadence = clamp(crossings / 2);
      const stride = clamp((strideRange - 0.16) / 0.42);
      const lift = clamp((footLift - 0.1) / 0.4);
      let walk = upness * cadence * Math.max(stride, lift) * (0.65 + 0.35 * clamp(hipSpeeds / 0.85));
      walk *= 1 - clamp((bounce - 0.28) / 0.4) * 0.5;
      s.walk = clamp(walk);

      const runCadence = clamp((crossings - 2) / 4);
      const runLift = clamp((footLift - 0.3) / 0.55);
      const runBounce = clamp((bounce - 0.07) / 0.22);
      s.run = clamp(upness * (0.55 * runLift + 0.25 * runCadence + 0.2 * runBounce));

      // 双脚同时上移 → 跳跃
      const hipBase = Math.max(...win.map((x) => x.hip.y));
      const ankleBase = Math.max(...win.map((x) => x.ankle.y));
      const rise = (hipBase - f.hip.y) / f.scale;
      const ankleRise = (ankleBase - f.ankle.y) / f.scale;
      const together = 1 - clamp(Math.abs(f.p[L.L_ANKLE].y - f.p[L.R_ANKLE].y) / (0.45 * f.scale));
      s.jump = clamp((rise - 0.1) / 0.22) * clamp(0.2 + ankleRise * 1.8) * together * upness;
    } else {
      s.walk = s.run = s.jump = 0;
    }

    // 跳跃兜底：髋部快速上移且双脚同时离地
    if (!s.jump && enough && f.lowerVisible) {
      const win2 = this.history.filter((x) => f.t - x.t <= 0.9);
      if (win2.length >= 6) {
        const base = Math.max(...win2.map((x) => x.hip.y));
        const ankleBase = Math.max(...win2.map((x) => x.ankle.y));
        const rise = (base - f.hip.y) / f.scale;
        const ankleRise = (ankleBase - f.ankle.y) / f.scale;
        if (rise > 0.2 && ankleRise > 0.08) s.jump = clamp((rise - 0.18) / 0.3) * 0.8;
      }
    }

    // ---------- 手部动作 ----------
    const raisedL = (f.shoulderL.y - f.wristL.y) / f.scale;
    const raisedR = (f.shoulderR.y - f.wristR.y) / f.scale;
    const aboveHeadL = f.wristL.y < f.nose.y;
    const aboveHeadR = f.wristR.y < f.nose.y;
    const armVisible = f.vis.wrists > 0.35;
    const wristSpeed = this.wristSpeed(f);

    if (enough && armVisible) {
      // 挥手：手腕抬到肩以上并左右摆动
      const waveOne = (wrist, _shoulder, side) => {
        const raised = (mid(f.shoulderL, f.shoulderR).y - wrist.y) / f.scale;
        const xs = win.map((x) => {
          const w = x.p[side === 'L' ? L.L_WRIST : L.R_WRIST];
          const sh = x.p[side === 'L' ? L.L_SHOULDER : L.R_SHOULDER];
          return w.x - sh.x;
        });
        return clamp((raised - 0.12) / 0.4) * clamp((range(xs) - 0.14) / 0.34) * clamp(zeroCrossings(xs, avg(xs)) / 2);
      };
      const wa = waveOne(f.wristL, f.shoulderL, 'L');
      const wb = waveOne(f.wristR, f.shoulderR, 'R');
      const bothAboveHead = aboveHeadL && aboveHeadR;
      s.wave = Math.max(wa, wb) * (bothAboveHead ? 0.5 : 1);

      // 双手并举 / 单臂高举
      const upL = clamp(raisedL / 0.8);
      const upR = clamp(raisedR / 0.8);
      const bothUp = clamp((Math.min(upL, upR) - 0.22) / 0.55) * (bothAboveHead ? 1 : 0.72) * clamp(1 - wristSpeed / 3.2);
      const oneUp = clamp((Math.max(upL, upR) - 0.35) / 0.5) * (1 - clamp(Math.min(upL, upR) / 0.5)) * clamp(1 - wristSpeed / 2.6) * 0.9;
      s.handsUp = bothUp;
      s.handUp = oneUp;

      // 鼓掌：双手接近且开合摆动
      const ds = win.map((x) => dist(x.wristL, x.wristR) / x.scale);
      const minD = Math.min(...ds);
      const nearChest = 1 - clamp(dist(mid(f.wristL, f.wristR), { x: f.sh.x, y: f.sh.y + 0.35 * f.scale }) / (0.95 * f.scale));
      const oscillate = clamp((range(ds) - 0.28) / 0.6) * clamp(zeroCrossings(ds, avg(ds)) / 2);
      const closeFactor = clamp((0.95 - minD) / 0.45);
      s.clap = clamp((0.35 + 0.75 * oscillate) * closeFactor * (0.35 + 0.65 * nearChest));

      // 摸头：手腕靠近头部
      const head = [f.nose, f.p[L.L_EAR], f.p[L.R_EAR], f.p[L.L_EYE], f.p[L.R_EYE]];
      const dHead = Math.min(
        ...head.flatMap((h) => [dist(f.wristL, h), dist(f.wristR, h)])
      ) / f.scale;
      s.touchHead =
        clamp((0.62 - dHead) / 0.38) *
        (Math.max(raisedL, raisedR) > -0.1 ? 1 : 0.25) *
        clamp(1 - wristSpeed / 2.2);
    } else {
      s.wave = s.handsUp = s.handUp = s.clap = s.touchHead = 0;
    }

    // 张开双臂：双手远离身体两侧且高度接近肩部
    const span = dist(f.wristL, f.wristR) / f.scale;
    const levelL = 1 - clamp(Math.abs(f.wristL.y - f.shoulderL.y) / (0.9 * f.scale));
    const levelR = 1 - clamp(Math.abs(f.wristR.y - f.shoulderR.y) / (0.9 * f.scale));
    s.armsWide = clamp((span - 2.45) / 1.3) * clamp((f.avgElbow - 120) / 45) * (0.3 + 0.7 * ((levelL + levelR) / 2)) * 1.05;

    // 双手抱胸：双腕靠近躯干中部，并且左右手交叉
    const torsoMid = { x: f.chest.x, y: f.chest.y };
    const nearChestL = dist(f.wristL, torsoMid) / f.scale;
    const nearChestR = dist(f.wristR, torsoMid) / f.scale;
    const armsNear = clamp((0.85 - Math.max(nearChestL, nearChestR)) / 0.45);
    const crossedOrder = clamp((f.wristR.x - f.wristL.x) / (0.4 * f.shoulderWidth));
    s.crossed =
      armsNear *
      crossedOrder *
      (0.55 + 0.45 * clamp((f.avgElbow - 30) / 90)) *
      0.95;

    // 叉腰：手腕靠近髋部，手肘明显外张于手腕
    const hipNearL = dist(f.wristL, f.hipL) / f.scale;
    const hipNearR = dist(f.wristR, f.hipR) / f.scale;
    const wristHip = clamp((0.65 - Math.max(hipNearL, hipNearR)) / 0.35);
    const outL =
      (Math.abs(f.p[L.L_ELBOW].x - f.shoulderL.x) - Math.abs(f.wristL.x - f.shoulderL.x)) / f.scale;
    const outR =
      (Math.abs(f.p[L.R_ELBOW].x - f.shoulderR.x) - Math.abs(f.wristR.x - f.shoulderR.x)) / f.scale;
    const elbowOut = Math.min(clamp((outL - 0.02) / 0.35), clamp((outR - 0.02) / 0.35));
    s.handsOnHips = wristHip * (0.3 + 0.7 * elbowOut) * 0.95;

    for (const k of Object.keys(s)) s[k] = clamp(s[k] || 0);
    return s;
  }

  wristSpeed(f) {
    const win = this.history.filter((x) => f.t - x.t <= 0.4);
    if (win.length < 3) return 0;
    const dt = win[win.length - 1].t - win[0].t;
    if (dt < 0.08) return 0;
    const path =
      pathSpeed(win.map((x) => x.wristL), win[0].t, win[win.length - 1].t) +
      pathSpeed(win.map((x) => x.wristR), win[0].t, win[win.length - 1].t);
    return path / 2 / f.scale;
  }

  pick(_f, _t) {
    let bestActive = null;
    let bestActiveRank = -1;
    for (const id of ACTIVE_IDS) {
      const sc = this.smooth[id] ?? 0;
      if (sc < ACTIVE_THRESHOLD) continue;
      const rank = sc + (ACTIONS[id].priority || 0) * 0.7 + (id === this.current ? 0.06 : 0);
      if (rank > bestActiveRank) {
        bestActiveRank = rank;
        bestActive = id;
      }
    }
    if (bestActive) return bestActive;

    let bestBase = 'idle';
    let bestBaseRank = -1;
    for (const id of BASE_IDS) {
      const rank = (this.smooth[id] ?? 0) + (id === this.current ? 0.06 : 0);
      if (rank > bestBaseRank) {
        bestBaseRank = rank;
        bestBase = id;
      }
    }
    return bestBase;
  }

  applySwitch(candidate, t) {
    if (candidate === this.current) {
      this.pending = null;
      return;
    }
    if (candidate !== this.pending) {
      this.pending = candidate;
      this.pendingSince = t;
      return;
    }
    const required = ACTIONS[candidate]?.active ? 0.28 : 0.42;
    const dwell = t - this.currentSince;
    const minDwell = ACTIONS[this.current]?.active ? 0.3 : 0.38;
    if (t - this.pendingSince >= required && dwell >= minDwell) {
      this.current = candidate;
      this.currentSince = t;
      this.lastSwitch = t;
      this.pending = null;
    }
  }

  result(t, confidence) {
    const info = ACTIONS[this.current] || ACTIONS.idle;
    const alts = [...ACTIVE_IDS, ...BASE_IDS]
      .filter((id) => id !== this.current && id !== 'idle' && (this.smooth[id] ?? 0) > 0.08)
      .sort((a, b) => (this.smooth[b] ?? 0) - (this.smooth[a] ?? 0))
      .slice(0, 3)
      .map((id) => ({ id, ...ACTIONS[id], confidence: this.smooth[id] ?? 0 }));

    return {
      id: this.current,
      label: info.label,
      emoji: info.emoji,
      color: info.color,
      confidence: clamp(confidence),
      duration: Math.max(0, t - this.currentSince),
      alternatives: alts,
      lowerVisible: this.history.length ? this.history[this.history.length - 1].lowerVisible : false,
      detected: t - this.lastSeen < 0.5 && this.history.length > 0,
    };
  }
}
