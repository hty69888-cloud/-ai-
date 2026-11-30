<template>
  <div class="recognition">
    <PageHead title="情绪识别">
      <template #buttons>
        <el-tag effect="plain" round>本地推理 · 画面不上传</el-tag>
      </template>
    </PageHead>

    <div class="hero-tip">
      <div class="hero-emoji">🐲</div>
      <div>
        <b>让奶龙看看你今天的心情</b>
        <p>对着摄像头做几个动作、露出表情，系统会实时识别 7 种情绪与 16 种动作，并可一键记入情绪日记。所有推理都在本机浏览器完成，视频不会离开你的电脑。</p>
      </div>
    </div>

    <div class="layout">
      <!-- 左：摄像头画面 -->
      <section class="stage-panel">
        <div ref="stageEl" class="stage" :class="{ running }">
          <video ref="videoEl" class="video" playsinline muted></video>
          <canvas ref="canvasEl" class="overlay"></canvas>

          <!-- 启动 / 加载 / 错误遮罩 -->
          <div v-if="!running" class="welcome">
            <div class="welcome-card">
              <div class="welcome-emoji">{{ error ? '🥺' : '👋' }}</div>
              <h3>{{ error ? '启动失败' : loading ? '正在准备奶龙的眼镜…' : '准备好了吗？' }}</h3>

              <template v-if="error">
                <p class="error-text">{{ error }}</p>
                <el-button type="primary" @click="start">重试</el-button>
              </template>

              <template v-else-if="loading">
                <el-progress :percentage="Math.round(progress * 100)" :stroke-width="8" style="width: 240px" />
                <p class="loading-text">{{ loadingText }}</p>
              </template>

              <template v-else>
                <p class="welcome-desc">点击下方按钮并允许摄像头权限。<br />建议光线充足、正对镜头，全身动作请后退到 1.5–3 米。</p>
                <el-button type="primary" size="large" @click="start">开启摄像头</el-button>
              </template>
            </div>
          </div>

          <!-- 运行中的工具栏 -->
          <div v-if="running" class="stage-tools">
            <button class="tool" :class="{ active: options.mirror }" @click="toggle('mirror')">镜像 M</button>
            <button class="tool" :class="{ active: options.showPose }" @click="toggle('showPose')">骨架 P</button>
            <button class="tool" :class="{ active: options.showFace }" @click="toggle('showFace')">面部 F</button>
            <button class="tool" @click="switchCamera">切换镜头</button>
            <button class="tool" @click="toggleFullscreen">全屏</button>
            <button class="tool danger" @click="stop">停止</button>
          </div>

          <div v-if="running" class="hud">
            <span>{{ fps || '--' }} FPS</span>
            <span>{{ inferMs ? `推理 ${inferMs.toFixed(0)} ms` : '推理 —' }}</span>
            <span>{{ detected ? '已锁定' : '搜索中' }}</span>
          </div>
        </div>

        <div class="tips">
          <div class="tip"><b>😊 情绪</b><span>正对镜头、保持面部可见，表情维持 0.3–0.5 秒更稳定。</span></div>
          <div class="tip"><b>🙌 动作</b><span>挥手、鼓掌、双手举起等上半身动作坐姿即可；走路/跳跃请后退露出全身。</span></div>
          <div class="tip"><b>🔒 隐私</b><span>模型与 WASM 全在本地加载，无上传、无录制、无第三方请求。</span></div>
        </div>
      </section>

      <!-- 右：识别结果 -->
      <aside class="result-panel">
        <section class="result-card emotion-card">
          <header>
            <h3>当前情绪</h3>
            <span class="status-dot" :class="{ on: emotion }"></span>
          </header>
          <div class="emotion-main" :style="{ '--accent': emotion?.color || '#9a9484' }">
            <span class="big-emoji">{{ emotion?.emoji || '😐' }}</span>
            <div>
              <b class="emotion-name">{{ emotion?.label || '未检测到人脸' }}</b>
              <p v-if="emotion">
                可信度 {{ Math.round(emotion.confidence * 100) }}% · 强度 {{ Math.round(emotion.intensity * 100) }}%
              </p>
              <p v-else>请正对摄像头，保持面部清晰</p>
            </div>
          </div>

          <ul class="emo-bars">
            <li v-for="item in emotionRows" :key="item.id" :class="{ dominant: item.id === emotion?.dominant }">
              <span class="emo-label">{{ item.emoji }} {{ item.label }}</span>
              <span class="emo-track"><i :style="{ width: `${item.percent}%`, background: item.color }"></i></span>
              <span class="emo-val">{{ item.percent }}%</span>
            </li>
          </ul>

          <el-button
            class="checkin-btn"
            type="primary"
            :disabled="!emotion"
            :loading="saving"
            @click="checkin"
          >
            🐲 把此刻心情记入日记
          </el-button>
          <p class="checkin-hint">心情分将根据识别结果自动折算（1–10 分）</p>
        </section>

        <section class="result-card action-card">
          <header>
            <h3>当前动作</h3>
            <span class="status-dot" :class="{ on: action?.detected }"></span>
          </header>
          <div class="action-main" :style="{ '--accent': action?.color || '#9a9484' }">
            <span class="big-emoji">{{ action?.emoji || '👀' }}</span>
            <div>
              <b class="emotion-name">{{ action?.label || '观察中' }}</b>
              <p v-if="action?.detected && action.id !== 'idle'">
                置信度 {{ Math.round(action.confidence * 100) }}% · 持续 {{ formatDuration(action.duration) }}
              </p>
              <p v-else>做一个手势试试，或后退露出全身</p>
            </div>
          </div>
          <div v-if="action?.alternatives?.length" class="alt-row">
            <span v-for="alt in action.alternatives" :key="alt.id" class="alt-chip">
              {{ alt.emoji }} {{ alt.label }} {{ Math.round(alt.confidence * 100) }}%
            </span>
          </div>
        </section>

        <section v-if="checkins.length" class="result-card checkin-card">
          <header><h3>本次识别打卡</h3></header>
          <ul class="checkin-list">
            <li v-for="item in checkins" :key="item.time">
              <span class="checkin-emoji">{{ item.emoji }}</span>
              <div>
                <b>{{ item.emotion }} · {{ item.moodScore }} 分</b>
                <p>{{ item.time }} · {{ item.action }}</p>
              </div>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup>
import PageHead from '@/component/PageHead.vue'
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { FilesetResolver, PoseLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision'
import { ActionRecognizer } from '@/vision/actions.js'
import { EmotionEngine, EMOTIONS } from '@/vision/emotions.js'
import { Renderer } from '@/vision/draw.js'
import { saveDiary } from '@/api/admin'

const BASE = import.meta.env.BASE_URL
const asset = (p) => `${BASE}${p}`

const videoEl = ref(null)
const canvasEl = ref(null)
const stageEl = ref(null)

const running = ref(false)
const loading = ref(false)
const loadingText = ref('')
const progress = ref(0)
const error = ref('')
const detected = ref(false)
const fps = ref(0)
const inferMs = ref(0)
const saving = ref(false)

const options = reactive({ mirror: true, showPose: true, showFace: true })
const action = ref(null)
const emotion = ref(null)
const emotionRows = ref([])
const checkins = ref([])

let renderer = null
let recognizer = null
let emotionEngine = null
let stream = null
let poseLandmarker = null
let faceLandmarker = null
let rafId = 0
let starting = false
let faceModelFailed = false
let videoDevices = []
let lastVideoTime = -1
let lastTimestamp = 0
let lastPoseSeen = 0
let lastFaceSeen = 0
let fpsCount = 0
let fpsSince = performance.now()
let lastUiAt = 0
let lastUiTick = 0

// 绘制循环用的非响应式状态（每帧写入，避免 Vue 深度代理拖慢推理）
const engineState = {
  running: false,
  pose: null,
  face: null,
  action: null,
  emotion: null,
  options: { mirror: true, showPose: true, showFace: true },
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms))
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

const formatDuration = (sec) => {
  if (!Number.isFinite(sec) || sec < 0.05) return '—'
  if (sec < 10) return `${sec.toFixed(1)}s`
  if (sec < 60) return `${Math.round(sec)}s`
  return `${Math.floor(sec / 60)}m${Math.round(sec % 60)}s`
}

const friendlyError = (err) => {
  const name = err?.name || ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return '浏览器或系统拒绝了摄像头权限。请点击地址栏左侧的摄像头图标选择“允许”，并在系统设置中开启相机权限。'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '未找到可用的摄像头，请确认设备已连接。'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '摄像头被其他应用占用，请关闭会议软件或相机应用后重试。'
  }
  if (!window.isSecureContext) {
    return '浏览器禁止在非安全页面使用摄像头，请通过 http://localhost 访问本系统。'
  }
  return err?.message || '发生未知错误，请重试。'
}

/* ---------------- 摄像头 ---------------- */
const waitForVideoReady = (timeout = 4000) =>
  new Promise((resolve) => {
    if (videoEl.value.videoWidth > 0) return resolve()
    let done = false
    const finish = () => {
      if (done) return
      done = true
      videoEl.value?.removeEventListener('loadedmetadata', finish)
      resolve()
    }
    videoEl.value?.addEventListener('loadedmetadata', finish)
    setTimeout(finish, timeout)
  })

const startCamera = async (deviceId = null) => {
  const base = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }
  const constraints = {
    audio: false,
    video: deviceId
      ? { ...base, deviceId: { exact: deviceId } }
      : { ...base, facingMode: 'user' },
  }
  const next = await navigator.mediaDevices.getUserMedia(constraints)
  const previous = stream
  stream = next

  videoEl.value.srcObject = next
  await videoEl.value.play().catch(() => {})
  await waitForVideoReady()
  if (previous && previous !== next) previous.getTracks().forEach((t) => t.stop())

  renderer?.resize()
  try {
    videoDevices = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === 'videoinput'
    )
  } catch {
    videoDevices = []
  }
}

const stopCamera = () => {
  if (stream) {
    stream.getTracks().forEach((t) => t.stop())
    stream = null
  }
  if (videoEl.value) videoEl.value.srcObject = null
}

/* ---------------- 模型 ---------------- */
const createPoseLandmarker = async (fileset) => {
  const opts = (delegate) => ({
    baseOptions: { modelAssetPath: asset('models/pose_landmarker_full.task'), delegate },
    runningMode: 'VIDEO',
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  })
  try {
    return await PoseLandmarker.createFromOptions(fileset, opts('GPU'))
  } catch (err) {
    console.warn('[奶龙情绪识别] GPU 姿态推理不可用，回退 CPU：', err)
    return PoseLandmarker.createFromOptions(fileset, opts('CPU'))
  }
}

const createFaceLandmarker = async (fileset) => {
  const opts = (delegate) => ({
    baseOptions: { modelAssetPath: asset('models/face_landmarker.task'), delegate },
    runningMode: 'VIDEO',
    numFaces: 1,
    outputFaceBlendshapes: true,
    minFaceDetectionConfidence: 0.5,
    minFacePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  })
  try {
    return await FaceLandmarker.createFromOptions(fileset, opts('GPU'))
  } catch (err) {
    console.warn('[奶龙情绪识别] GPU 面部推理不可用，回退 CPU：', err)
    return FaceLandmarker.createFromOptions(fileset, opts('CPU'))
  }
}

/* ---------------- 启动 ---------------- */
const start = async () => {
  if (starting || running.value) return
  starting = true
  loading.value = true
  error.value = ''
  progress.value = 0.08
  loadingText.value = '正在请求摄像头权限…'

  try {
    await startCamera()
    progress.value = 0.32
    loadingText.value = '正在加载姿态识别模型…'
    const fileset = await FilesetResolver.forVisionTasks(asset('wasm/'))
    poseLandmarker = await createPoseLandmarker(fileset)

    progress.value = 0.7
    loadingText.value = '正在加载面部情绪模型…'
    faceModelFailed = false
    try {
      faceLandmarker = await createFaceLandmarker(fileset)
    } catch (err) {
      console.error('[奶龙情绪识别] 面部模型加载失败：', err)
      faceModelFailed = true
    }

    progress.value = 1
    loadingText.value = '准备就绪…'
    await delay(260)

    running.value = true
    engineState.running = true
    lastVideoTime = -1
    lastTimestamp = 0
    requestAnimationFrame(loop)

    if (faceModelFailed) ElMessage.warning('面部模型未能加载，当前仅显示动作识别')
  } catch (err) {
    console.error('[奶龙情绪识别] 启动失败：', err)
    stopCamera()
    running.value = false
    error.value = friendlyError(err)
  } finally {
    loading.value = false
    starting = false
  }
}

const stop = () => {
  running.value = false
  engineState.running = false
  cancelAnimationFrame(rafId)
  stopCamera()
  action.value = null
  emotion.value = null
  detected.value = false
  fps.value = 0
  inferMs.value = 0
  recognizer?.reset()
  emotionEngine?.reset()
}

/* ---------------- 主循环 ---------------- */
const loop = () => {
  if (!engineState.running) return
  rafId = requestAnimationFrame(loop)
  if (document.hidden) return

  const video = videoEl.value
  if (!video || video.readyState < 2 || !video.videoWidth) return
  if (video.currentTime === lastVideoTime) return
  lastVideoTime = video.currentTime

  const detectTs = Math.max(Math.floor(performance.now()), lastTimestamp + 1)
  lastTimestamp = detectTs
  const t = detectTs / 1000
  const t0 = performance.now()

  let poseResult = null
  let faceResult = null
  if (poseLandmarker) {
    try {
      poseResult = poseLandmarker.detectForVideo(video, detectTs)
    } catch (err) {
      console.warn('[奶龙情绪识别] 姿态推理异常：', err)
    }
  }
  if (faceLandmarker) {
    try {
      faceResult = faceLandmarker.detectForVideo(video, detectTs)
    } catch (err) {
      console.warn('[奶龙情绪识别] 面部推理异常：', err)
    }
  }
  engineState.inferMs = performance.now() - t0

  if (poseResult?.landmarks?.length) {
    lastPoseSeen = t
    engineState.pose = poseResult.landmarks[0]
    engineState.action = recognizer.update(
      engineState.pose,
      t,
      video.videoWidth / Math.max(1, video.videoHeight)
    )
  } else {
    engineState.pose = null
    if (t - lastPoseSeen > 0.32) engineState.action = recognizer.miss(t)
  }

  if (faceResult?.faceLandmarks?.length) {
    lastFaceSeen = t
    engineState.face = faceResult.faceLandmarks[0]
    const categories = faceResult.faceBlendshapes?.[0]?.categories
    engineState.emotion = categories?.length
      ? emotionEngine.update(categories, t)
      : emotionEngine.miss(t)
  } else {
    engineState.face = null
    if (t - lastFaceSeen > 0.3) engineState.emotion = emotionEngine.miss(t)
  }

  engineState.options = { ...options }
  renderer.draw(engineState)

  fpsCount++
  const now = performance.now()
  if (now - fpsSince >= 1000) {
    fps.value = Math.round((fpsCount * 1000) / (now - fpsSince))
    fpsCount = 0
    fpsSince = now
  }

  if (now - lastUiAt > 140) {
    updateUI(t)
    lastUiAt = now
  }
  if (now - lastUiTick > 480) {
    lastUiTick = now
  }
}

const updateUI = (t) => {
  const e = engineState.emotion
  const a = engineState.action

  detected.value = !!engineState.pose || !!engineState.face
  inferMs.value = engineState.inferMs || 0

  if (e?.detected && e.probs) {
    emotion.value = { ...e }
    emotionRows.value = Object.keys(EMOTIONS)
      .sort((x, y) => EMOTIONS[x].order - EMOTIONS[y].order)
      .map((id) => ({
        id,
        label: EMOTIONS[id].label,
        emoji: EMOTIONS[id].emoji,
        color: EMOTIONS[id].color,
        percent: Math.round((e.probs[id] || 0) * 100),
      }))
  } else {
    emotion.value = null
    emotionRows.value = emotionRows.value.map((r) => ({ ...r, percent: 0 }))
  }

  action.value = a?.detected ? { ...a } : null
  void t
}

/* ---------------- 控制 ---------------- */
const toggle = (key) => {
  options[key] = !options[key]
  engineState.options = { ...options }
  if (running.value) renderer.draw(engineState)
}

const switchCamera = async () => {
  if (!stream) return
  if (videoDevices.length < 2) {
    ElMessage.info('只检测到一个摄像头')
    return
  }
  const activeId = stream.getVideoTracks()[0]?.getSettings().deviceId
  const idx = videoDevices.findIndex((d) => d.deviceId === activeId)
  const next = videoDevices[(idx + 1) % videoDevices.length]
  try {
    await startCamera(next.deviceId)
    ElMessage.success(`已切换摄像头${next.label ? `：${next.label}` : ''}`)
  } catch (err) {
    ElMessage.error(friendlyError(err))
  }
}

const toggleFullscreen = () => {
  if (!document.fullscreenElement) {
    stageEl.value?.requestFullscreen?.().catch(() => ElMessage.info('当前浏览器不支持全屏'))
  } else {
    document.exitFullscreen?.()
  }
}

/* ---------------- 情绪打卡 ---------------- */
const NEGATIVE = ['sad', 'fear', 'angry', 'disgust']
const MOOD_BASE = { happy: 9, surprise: 7, neutral: 6, sad: 3, fear: 2, angry: 2, disgust: 2 }

const checkin = async () => {
  const e = emotion.value
  if (!e) return

  const info = EMOTIONS[e.dominant]
  const negative = NEGATIVE.includes(e.dominant)
  const moodScore = clamp(
    Math.round((MOOD_BASE[e.dominant] ?? 5) + (negative ? -1 : 1) * e.intensity * 2),
    1,
    10
  )
  const riskLevel = negative ? (e.intensity > 0.55 ? 2 : 1) : 0
  const today = new Date().toISOString().slice(0, 10)

  const analysis = {
    primaryEmotion: info.label,
    emotionScore: Math.round(e.confidence * 100),
    isNegative: negative,
    riskLevel,
    keywords: [info.label, action.value?.label || '观察中'],
    suggestion: negative
      ? '奶龙收到你的心情了。先深呼吸三次，允许自己慢一点，也可以找信任的人聊一聊。'
      : '保持这份心情，把让你开心的瞬间记下来，之后回看会很有力量。',
    icon: info.emoji,
    label: info.label,
    riskDescription: ['情绪稳定', '需要关注', '需要疏导', '高风险'][riskLevel],
    improvementSuggestions: negative
      ? ['做 3 次深呼吸', '离开屏幕活动 5 分钟', '和信任的人说说话']
      : ['记录让你开心的事', '分享给身边的人', '保持规律作息'],
    timestamp: Date.now(),
  }

  saving.value = true
  try {
    await saveDiary({
      diaryDate: today,
      moodScore,
      dominantEmotion: info.label,
      emotionTriggers: '摄像头情绪识别',
      diaryContent: `情绪识别打卡：识别到「${info.label}」（可信度 ${Math.round(e.confidence * 100)}%），当时动作「${action.value?.label || '观察中'}」。`,
      sleepQuality: 3,
      stressLevel: negative ? 4 : 2,
      aiEmotionAnalysis: analysis,
    })
    checkins.value.unshift({
      time: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
      emoji: info.emoji,
      emotion: info.label,
      moodScore,
      action: action.value?.label || '观察中',
    })
    ElMessage.success(`已记入 ${today} 的情绪日记（${moodScore} 分）`)
  } catch {
    // request.js 已提示
  } finally {
    saving.value = false
  }
}

/* ---------------- 生命周期 ---------------- */
const onResize = () => renderer?.resize()

onMounted(() => {
  renderer = new Renderer(canvasEl.value, videoEl.value)
  recognizer = new ActionRecognizer()
  emotionEngine = new EmotionEngine()
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  stop()
  window.removeEventListener('resize', onResize)
  poseLandmarker?.close?.()
  faceLandmarker?.close?.()
  poseLandmarker = null
  faceLandmarker = null
})
</script>

<style scoped lang="scss">
.recognition {
  --ink: #2b2a26;
  --ink-2: #6b6759;
  --muted: #9a9484;
  --brand: #ffd93b;
  --line: #ece6d6;
  padding-bottom: 24px;

  .hero-tip {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    padding: 16px 18px;
    margin-bottom: 18px;
    background: linear-gradient(120deg, #fff7d1, #fffdf4 60%, #ffe9c9);
    border: 2px solid var(--ink);
    border-radius: 14px;
    box-shadow: 4px 4px 0 rgba(43, 42, 38, 0.88);

    .hero-emoji {
      font-size: 34px;
      line-height: 1;
    }
    b {
      color: var(--ink);
      font-size: 16px;
    }
    p {
      margin: 6px 0 0;
      font-size: 13px;
      line-height: 1.7;
      color: #8a6f2e;
    }
  }

  .layout {
    display: grid;
    grid-template-columns: minmax(0, 1.55fr) minmax(320px, 1fr);
    gap: 18px;
  }

  .stage-panel {
    min-width: 0;
  }

  .stage {
    position: relative;
    width: 100%;
    aspect-ratio: 16 / 10;
    background: #17150f;
    border: 3px solid var(--ink);
    border-radius: 16px;
    overflow: hidden;
    box-shadow: 6px 6px 0 rgba(43, 42, 38, 0.85);

    .video {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
    }
    .overlay {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
    }
  }

  .welcome {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle at 50% 35%, #2f2a1c, #14120d 70%);
  }

  .welcome-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    width: min(420px, 86%);
    padding: 26px 24px;
    text-align: center;
    color: #fff8de;
    background: rgba(43, 42, 38, 0.72);
    border: 1px solid rgba(255, 217, 59, 0.32);
    border-radius: 18px;
    backdrop-filter: blur(8px);

    .welcome-emoji {
      font-size: 44px;
    }
    h3 {
      margin: 0;
      font-size: 18px;
      color: #ffe98a;
    }
    p {
      margin: 0;
      font-size: 13px;
      line-height: 1.7;
      color: #d9d3c0;
    }
    .error-text {
      color: #ffb4a2;
    }
    .loading-text {
      color: #c3bda9;
    }
  }

  .stage-tools {
    position: absolute;
    top: 12px;
    right: 12px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: flex-end;

    .tool {
      padding: 6px 10px;
      font-size: 12px;
      color: #f5efdc;
      background: rgba(24, 22, 17, 0.68);
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 999px;
      cursor: pointer;
      backdrop-filter: blur(6px);
      transition: all 0.18s;

      &:hover {
        border-color: rgba(255, 217, 59, 0.6);
      }
      &.active {
        color: #2b2a26;
        background: #ffd93b;
        border-color: #ffd93b;
      }
      &.danger {
        color: #ffc4bb;
        border-color: rgba(255, 130, 110, 0.45);
      }
    }
  }

  .hud {
    position: absolute;
    left: 12px;
    bottom: 12px;
    display: flex;
    gap: 8px;
    span {
      padding: 5px 9px;
      font-size: 11px;
      color: #efe9d6;
      background: rgba(24, 22, 17, 0.62);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 999px;
      font-variant-numeric: tabular-nums;
    }
  }

  .tips {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    margin-top: 14px;

    .tip {
      padding: 12px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: 12px;
      b {
        display: block;
        font-size: 13px;
        color: var(--ink);
      }
      span {
        display: block;
        margin-top: 5px;
        font-size: 12px;
        line-height: 1.6;
        color: var(--ink-2);
      }
    }
  }

  .result-panel {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }

  .result-card {
    padding: 16px 18px;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 14px;

    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
      h3 {
        margin: 0;
        font-size: 15px;
        color: var(--ink);
      }
    }
  }

  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #d8d2c2;
    &.on {
      background: #0ca30c;
      box-shadow: 0 0 0 4px rgba(12, 163, 12, 0.12);
    }
  }

  .emotion-main,
  .action-main {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    background: color-mix(in srgb, var(--accent) 8%, #fff);
    border: 1px solid color-mix(in srgb, var(--accent) 26%, #fff);
    border-radius: 12px;

    .big-emoji {
      font-size: 34px;
      line-height: 1;
    }
    .emotion-name {
      font-size: 18px;
      color: var(--ink);
    }
    p {
      margin: 4px 0 0;
      font-size: 12px;
      color: var(--ink-2);
    }
  }

  .emo-bars {
    display: grid;
    gap: 7px;
    margin: 14px 0 0;
    padding: 0;
    list-style: none;

    li {
      display: grid;
      grid-template-columns: 76px minmax(0, 1fr) 38px;
      align-items: center;
      gap: 8px;

      .emo-label {
        font-size: 12px;
        color: var(--ink-2);
        white-space: nowrap;
      }
      .emo-track {
        height: 8px;
        background: #f4f0e4;
        border-radius: 4px;
        overflow: hidden;
        i {
          display: block;
          height: 100%;
          border-radius: 4px;
          transition: width 0.2s linear;
        }
      }
      .emo-val {
        font-size: 11px;
        color: var(--muted);
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      &.dominant .emo-label {
        color: var(--ink);
        font-weight: 700;
      }
    }
  }

  .checkin-btn {
    width: 100%;
    margin-top: 16px;
    font-weight: 700;
  }
  .checkin-hint {
    margin: 8px 0 0;
    font-size: 11px;
    color: var(--muted);
    text-align: center;
  }

  .alt-row {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 10px;
  }
  .alt-chip {
    padding: 4px 8px;
    font-size: 11px;
    color: var(--ink-2);
    background: #faf8f0;
    border: 1px solid var(--line);
    border-radius: 999px;
  }

  .checkin-list {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
    max-height: 180px;
    overflow-y: auto;

    li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      background: #fffdf4;
      border-radius: 10px;
    }
    .checkin-emoji {
      font-size: 20px;
    }
    b {
      font-size: 13px;
      color: var(--ink);
    }
    p {
      margin: 2px 0 0;
      font-size: 11px;
      color: var(--muted);
    }
  }

  @media (max-width: 1100px) {
    .layout {
      grid-template-columns: 1fr;
    }
    .stage {
      aspect-ratio: 16 / 10;
    }
  }
  @media (max-width: 720px) {
    .tips {
      grid-template-columns: 1fr;
    }
  }
}
</style>
