import { PoseLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';

const BODY_CONNECTIONS = PoseLandmarker.POSE_CONNECTIONS.filter(
  (c) => c.start >= 11 && c.end >= 11
);
const FACE_CONTOURS = FaceLandmarker.FACE_LANDMARKS_CONTOURS;
const UPPER_BODY_POINTS = Array.from({ length: 23 }, (_, i) => i);
const FONT = '"Segoe UI", "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function hexToRgba(hex, alpha = 1) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export class Renderer {
  constructor(canvas, video) {
    this.canvas = canvas;
    this.video = video;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.w = 0;
    this.h = 0;
    this.crop = { sx: 0, sy: 0, sw: 1, sh: 1 };
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
  }

  computeCrop() {
    const vw = this.video.videoWidth || 16;
    const vh = this.video.videoHeight || 9;
    const videoAspect = vw / vh;
    const viewAspect = this.w / this.h;
    let sw = vw, sh = vh, sx = 0, sy = 0;
    if (videoAspect > viewAspect) {
      sw = vh * viewAspect;
      sx = (vw - sw) / 2;
    } else {
      sh = vw / viewAspect;
      sy = (vh - sh) / 2;
    }
    this.srcW = vw;
    this.srcH = vh;
    this.crop = { sx, sy, sw, sh };
    return this.crop;
  }

  /** 视频归一化坐标 → 画布 CSS 坐标（包含镜像与裁切） */
  toScreen(x, y) {
    const { sx, sy, sw, sh } = this.crop;
    const vw = this.srcW || 1;
    const vh = this.srcH || 1;
    const u = clamp((x * vw - sx) / sw, -0.25, 1.25);
    const v = clamp((y * vh - sy) / sh, -0.25, 1.25);
    const px = this.options?.mirror !== false ? (1 - u) * this.w : u * this.w;
    return { x: px, y: v * this.h };
  }

  draw(state) {
    const ctx = this.ctx;
    const { w, h } = this;
    this.options = state.options || {};
    this.computeCrop();

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (this.video.readyState >= 2) {
      ctx.save();
      if (this.options.mirror !== false) {
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
      }
      const pad = 2;
      ctx.drawImage(this.video, -pad, -pad, w + pad * 2, h + pad * 2);
      ctx.restore();
    } else {
      ctx.fillStyle = '#05070b';
      ctx.fillRect(0, 0, w, h);
    }

    this.drawGrade(state);

    const scale = clamp(w / 1280, 0.7, 1.45);
    const actionColor = state.action?.color || '#5eead4';
    const emotionColor = state.emotion?.color || '#94a3b8';
    const pose = state.pose;
    const face = state.face;
    const now = performance.now() / 1000;

    if (pose && this.options.showPose !== false) {
      this.drawPose(pose, actionColor, scale, now, state.action?.lowerVisible !== false);
    }
    if (face && this.options.showFace !== false) {
      this.drawFace(face, emotionColor, scale, state.emotion);
    }

    if (pose && this.options.showPose !== false) {
      const box = this.bounds(
        pose,
        0.32,
        12,
        state.action?.lowerVisible === false ? UPPER_BODY_POINTS : null,
        true
      );
      if (box) {
        this.drawBrackets(box, actionColor, scale, now);
        if (state.action?.detected && state.action.id !== 'idle') {
          const label = `置信度 ${Math.round((state.action.confidence || 0) * 100)}%`;
          this.pill(
            state.action.label,
            state.action.emoji,
            label,
            box.x + box.w / 2,
            Math.max(box.y - 18, 82 * scale),
            actionColor,
            scale
          );
        }
      }
    }

    if (face && this.options.showFace !== false) {
      const fbox = this.bounds(face, 0, 14);
      if (fbox && state.emotion?.detected) {
        this.faceBox(fbox, emotionColor, scale);
        this.pill(
          state.emotion.label,
          state.emotion.emoji,
          `${Math.round((state.emotion.confidence || 0) * 100)}%`,
          fbox.x + fbox.w / 2,
          Math.min(fbox.y + fbox.h + 26 * scale, h - 26),
          emotionColor,
          scale
        );
      }
    }
  }

  drawGrade(_state) {
    const ctx = this.ctx;
    const { w, h } = this;
    const top = ctx.createLinearGradient(0, 0, 0, h * 0.25);
    top.addColorStop(0, 'rgba(3, 7, 12, 0.62)');
    top.addColorStop(1, 'rgba(3, 7, 12, 0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, w, h * 0.25);

    const bottom = ctx.createLinearGradient(0, h * 0.55, 0, h);
    bottom.addColorStop(0, 'rgba(3, 7, 12, 0)');
    bottom.addColorStop(1, 'rgba(3, 7, 12, 0.66)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, h * 0.55, w, h * 0.45);

    const r = Math.max(w, h);
    const vig = ctx.createRadialGradient(w / 2, h * 0.48, r * 0.28, w / 2, h * 0.5, r * 0.78);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(2, 6, 12, 0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  bounds(landmarks, minVis = 0, pad = 10, indices = null, clipFrame = false) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const list = indices ? indices.map((i) => landmarks[i]) : landmarks;
    for (const p of list) {
      if (!p) continue;
      if (minVis > 0 && (p.visibility ?? 1) < minVis) continue;
      if (clipFrame && (p.x < -0.03 || p.x > 1.03 || p.y < -0.03 || p.y > 1.03)) continue;
      const s = this.toScreen(p.x, p.y);
      if (s.x < minX) minX = s.x;
      if (s.y < minY) minY = s.y;
      if (s.x > maxX) maxX = s.x;
      if (s.y > maxY) maxY = s.y;
    }
    if (!Number.isFinite(minX)) return null;
    minX -= pad;
    minY -= pad;
    maxX += pad;
    maxY += pad;
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }

  drawPose(landmarks, color, scale, now, showLower = true) {
    const ctx = this.ctx;
    const pts = landmarks.map((p) => ({ ...this.toScreen(p.x, p.y), v: p.visibility ?? 1 }));
    const inFrame = (p, margin = 0.03) =>
      p.x >= -margin && p.x <= 1 + margin && p.y >= -margin && p.y <= 1 + margin;

    // 骨骼：外层辉光 + 内层亮线
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = hexToRgba(color, 0.9);
    ctx.shadowColor = color;
    ctx.shadowBlur = 16 * scale;
    ctx.lineWidth = 4.2 * scale;
    ctx.beginPath();
    for (const c of BODY_CONNECTIONS) {
      const a = pts[c.start], b = pts[c.end];
      if (!a || !b || a.v < 0.35 || b.v < 0.35) continue;
      if (!inFrame(landmarks[c.start]) || !inFrame(landmarks[c.end])) continue;
      if (!showLower && Math.max(c.start, c.end) >= 23) continue;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.1 * scale;
    ctx.stroke();
    ctx.restore();

    // 关节点
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 * scale;
    for (let i = 11; i < pts.length; i++) {
      const p = pts[i];
      if (!p || p.v < 0.4 || !inFrame(landmarks[i])) continue;
      if (!showLower && i >= 23) continue;
      const r = (i >= 17 ? 2.4 : 3.4) * scale;
      ctx.fillStyle = 'rgba(4, 10, 16, 0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 2.4 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawFace(landmarks, color, scale, _emotion) {
    const ctx = this.ctx;
    const pts = landmarks.map((p) => this.toScreen(p.x, p.y));

    // 面部轮廓线
    ctx.save();
    ctx.strokeStyle = hexToRgba(color, 0.62);
    ctx.shadowColor = color;
    ctx.shadowBlur = 8 * scale;
    ctx.lineWidth = 1.1 * scale;
    ctx.beginPath();
    for (const c of FACE_CONTOURS) {
      const a = pts[c.start], b = pts[c.end];
      if (!a || !b) continue;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.restore();

    // 采样点
    ctx.save();
    ctx.fillStyle = hexToRgba(color, 0.7);
    for (let i = 0; i < pts.length; i += 6) {
      const p = pts[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 0.9 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  faceBox(box, color, scale) {
    const ctx = this.ctx;
    const pad = 8 * scale;
    const x = box.x - pad, y = box.y - pad;
    const w = box.w + pad * 2, h = box.h + pad * 2;
    const r = 14 * scale;
    ctx.save();
    ctx.strokeStyle = hexToRgba(color, 0.42);
    ctx.lineWidth = 1.2 * scale;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10 * scale;
    this.roundRect(x, y, w, h, r);
    ctx.stroke();
    ctx.restore();
  }

  drawBrackets(box, color, scale, now) {
    const ctx = this.ctx;
    const pulse = 0.5 + 0.12 * Math.sin(now * 2.2);
    const len = clamp(Math.min(box.w, box.h) * 0.16, 14 * scale, 46 * scale);
    const lw = 2 * scale;
    ctx.save();
    ctx.strokeStyle = hexToRgba(color, pulse);
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = 12 * scale;
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.globalAlpha = 0.14;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1 * scale;
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    ctx.globalAlpha = 1;

    ctx.strokeStyle = hexToRgba(color, 0.85);
    ctx.lineWidth = lw;
    const corners = [
      [box.x, box.y, 1, 1],
      [box.x + box.w, box.y, -1, 1],
      [box.x, box.y + box.h, 1, -1],
      [box.x + box.w, box.y + box.h, -1, -1],
    ];
    for (const [x, y, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x + dx * len, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y + dy * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  pill(label, emoji, sub, x, y, color, scale) {
    const ctx = this.ctx;
    const fs = 14 * scale;
    const padX = 12 * scale;
    const h = 32 * scale;
    const gap = 7 * scale;
    const emojiSize = 15 * scale;

    ctx.save();
    ctx.font = `600 ${fs}px ${FONT}`;
    const labelW = ctx.measureText(label).width;
    ctx.font = `600 ${fs * 0.8}px ${FONT}`;
    const subW = sub ? ctx.measureText(sub).width : 0;
    const w = padX * 2 + emojiSize + gap + labelW + (sub ? gap + subW : 0);
    const left = clamp(x - w / 2, 12, this.w - w - 12);
    const top = clamp(y - h / 2, 12, this.h - h - 12);

    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 18 * scale;
    ctx.fillStyle = 'rgba(6, 11, 18, 0.78)';
    this.roundRect(left, top, w, h, h / 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = hexToRgba(color, 0.45);
    ctx.lineWidth = 1;
    this.roundRect(left, top, w, h, h / 2);
    ctx.stroke();

    ctx.textBaseline = 'middle';
    ctx.font = `${emojiSize}px ${FONT}`;
    ctx.fillText(emoji, left + padX, top + h / 2 + 1);
    ctx.font = `600 ${fs}px ${FONT}`;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(label, left + padX + emojiSize + gap, top + h / 2 + 1);
    if (sub) {
      ctx.font = `600 ${fs * 0.8}px ${FONT}`;
      ctx.fillStyle = hexToRgba(color, 0.95);
      ctx.fillText(sub, left + padX + emojiSize + gap + labelW + gap, top + h / 2 + 1);
    }
    ctx.restore();
  }

  roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}
