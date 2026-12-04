/* =====================================================
   SEU Life Hall · gesture.js  (Phase 4)
   基于 MediaPipe Tasks Vision Hand Landmarker 的手势识别

   四种手势：
     · open_palm   张开手掌   —— 外观↔内部切换
     · pointing_up 食指伸出   —— 移动选择光标（跟随指尖）
     · pinch       拇指食指捏合 —— 确认选择模块
     · closed_fist 握拳      —— 退出模块 / 返回内部

   防误识别：手势稳定 500ms 才触发 + 每次触发后 1200ms 冷却
   隐私：视频仅本地处理，不上传、不保存
   ===================================================== */

import { HandLandmarker, FilesetResolver } from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";

const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

/* ---------- 手势元数据 ---------- */
export const GESTURES = {
    open_palm:   { cn: '张开手掌', icon: '✋', en: 'Open Palm',   usage: '外观 ↔ 内部切换' },
    pointing_up: { cn: '食指伸出', icon: '☝️', en: 'Pointing Up', usage: '移动选择光标' },
    pinch:       { cn: '拇指食指捏合', icon: '🤏', en: 'Pinch',       usage: '确认选择模块' },
    closed_fist: { cn: '握拳',   icon: '✊', en: 'Closed Fist', usage: '退出模块 / 返回内部' },
};

/* ---------- 距离 ---------- */
function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/* ---------- 手势分类（纯函数） ----------
   输入：MediaPipe 21 个关键点 [{x,y,z}, ...]（归一化 0~1）
   输出：'open_palm' | 'pointing_up' | 'pinch' | 'closed_fist' | null
   ===================================================== */
export function classifyGesture(lm) {
    if (!lm || lm.length < 21) return null;

    const wrist = lm[0];
    const thumbMcp = lm[2], thumbTip = lm[4];
    const indexPip = lm[6], indexTip = lm[8], indexMcp = lm[5];
    const middlePip = lm[10], middleTip = lm[12];
    const ringPip = lm[14], ringTip = lm[16];
    const pinkyPip = lm[18], pinkyTip = lm[20];

    const handSize = dist(wrist, lm[9]) || 0.001;   // 参考尺度（腕→中指根）

    const extended = (tip, pip) => dist(tip, wrist) > dist(pip, wrist) * 1.2;
    const indexExt = extended(indexTip, indexPip);
    const middleExt = extended(middleTip, middlePip);
    const ringExt = extended(ringTip, ringPip);
    const pinkyExt = extended(pinkyTip, pinkyPip);
    const thumbExt = dist(thumbTip, indexMcp) > dist(thumbMcp, indexMcp) * 1.2;

    // 捏合：拇指尖与食指尖距离很近
    const pinch = dist(thumbTip, indexTip) < handSize * 0.35;

    if (pinch) return 'pinch';
    if (indexExt && middleExt && ringExt && pinkyExt && thumbExt) return 'open_palm';
    if (indexExt && !middleExt && !ringExt && !pinkyExt) return 'pointing_up';
    if (!indexExt && !middleExt && !ringExt && !pinkyExt) return 'closed_fist';
    return null;
}

/* =====================================================
   GestureController —— 摄像头 + 识别循环 + 防误识别

   共享 landmarker 单例 + 预热：
     · 模块首次 import 就创建静态 PROMISE，开始后台下载模型
     · 所有 GestureController 实例共享同一个 landmarker
     · 用户点击"开启摄像头"时 landmarker 早已就绪（首次访问可能需要几秒下载）
     · 跨页面（hall ↔ interior）切换不再重新下载/初始化
   ===================================================== */

/* 共享单例 */
let _sharedLandmarker = null;
let _sharedVision = null;
let _initPromise = null;

export function preloadLandmarker() {
    // 页面加载完立刻后台预热，不阻塞 UI
    if (_initPromise) return _initPromise;
    _initPromise = (async () => {
        try {
            _sharedVision = await FilesetResolver.forVisionTasks(WASM_URL);
            const makeOptions = (delegate) => ({
                baseOptions: { modelAssetPath: MODEL_URL, delegate },
                runningMode: 'VIDEO',
                numHands: 1,
                minHandDetectionConfidence: 0.5,
                minHandPresenceConfidence: 0.5,
                minTrackingConfidence: 0.5,
            });
            try {
                _sharedLandmarker = await HandLandmarker.createFromOptions(_sharedVision, makeOptions('GPU'));
            } catch {
                _sharedLandmarker = await HandLandmarker.createFromOptions(_sharedVision, makeOptions('CPU'));
            }
            console.log('[Gesture] landmarker ready');
        } catch (e) {
            console.warn('[Gesture] preload failed', e);
            _initPromise = null;   // 允许重试
        }
        return _sharedLandmarker;
    })();
    return _initPromise;
}

export class GestureController {
    constructor(opts = {}) {
        this.stableMs = opts.stableMs ?? 500;       // 稳定阈值
        this.cooldownMs = opts.cooldownMs ?? 1200;  // 冷却时间
        this.numHands = opts.numHands ?? 1;

        this.onGesture = opts.onGesture ?? (() => {});   // 稳定触发（一次）
        this.onFrame = opts.onFrame ?? (() => {});       // 每帧回调 { handDetected, gesture, status, cursor }
        this.onStatus = opts.onStatus ?? (() => {});     // 状态变化

        this.landmarker = null;
        this.video = null;
        this.stream = null;
        this.running = false;
        this.rafId = null;
        this._status = 'idle';

        // 防误识别状态
        this.heldGesture = null;
        this.heldSince = 0;
        this.fired = false;
        this.lastFire = 0;
    }

    get status() { return this._status; }
    setStatus(s) { if (s !== this._status) { this._status = s; this.onStatus(s); } }

    async init() {
        if (this.landmarker) return;
        this.setStatus('loading');
        // 复用共享单例 —— 已预热则秒回，未预热则后台加载
        const lm = await preloadLandmarker();
        this.landmarker = lm;
        if (!lm) throw new Error('landmarker init failed');
    }

    /* 开启摄像头（仅在用户主动调用后请求权限）
       关键优化：init（模型加载）与 getUserMedia（摄像头权限）并行
         · 两个任务互相独立，不再串行等待
         · landmarker 在后台加载的同时，摄像头权限弹框已展示
         · 预热后 landmarker 已就绪，start() 几乎瞬时完成
    */
    async start(videoEl) {
        if (this.running) return;

        // 并行：模型加载（若未就绪）+ 摄像头权限请求
        const tasks = [];
        if (!this.landmarker) tasks.push(this.init());
        else tasks.push(Promise.resolve());
        tasks.push(
            navigator.mediaDevices.getUserMedia({
                video: { width: 480, height: 360, facingMode: 'user' },
                audio: false,
            })
        );

        const [, stream] = await Promise.all(tasks);

        this.video = videoEl;
        this.stream = stream;
        this.video.srcObject = this.stream;
        await this.video.play();
        this.running = true;
        this.setStatus('camera_on');
        this.loop();
    }

    /* 关闭摄像头（不上传、不保存，立即释放） */
    stop() {
        this.running = false;
        if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
        if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null; }
        if (this.video) this.video.srcObject = null;
        this.heldGesture = null;
        this.fired = false;
        this.setStatus('idle');
    }

    loop() {
        if (!this.running) return;
        const now = performance.now();
        if (this.landmarker && this.video && this.video.readyState >= 2) {
            try {
                const result = this.landmarker.detectForVideo(this.video, now);
                this._handle(result, now);
            } catch (e) {
                /* 忽略单帧错误 */
            }
        }
        this.rafId = requestAnimationFrame(() => this.loop());
    }

    _handle(result, now) {
        let handDetected = false, gesture = null, cursor = null;

        if (result.landmarks && result.landmarks.length > 0) {
            handDetected = true;
            const lm = result.landmarks[0];
            gesture = classifyGesture(lm);
            cursor = { x: lm[8].x, y: lm[8].y };   // 食指指尖（归一化 0~1）
        }

        // 稳定 + 冷却逻辑
        if (gesture === null) {
            if (this.heldGesture !== null) {
                this.heldGesture = null;
                this.fired = false;
                this.setStatus(handDetected ? 'detecting' : 'no_hand');
            }
        } else {
            if (gesture !== this.heldGesture) {
                this.heldGesture = gesture;
                this.heldSince = now;
                this.fired = false;
                this.setStatus('detecting');
            }
            const stable = (now - this.heldSince) >= this.stableMs;
            if (!this.fired && stable && (now - this.lastFire) >= this.cooldownMs) {
                this.fired = true;
                this.lastFire = now;
                this.setStatus('fired');
                this.onGesture(gesture);
            } else if (stable) {
                this.setStatus('stable');
            }
        }

        // 每帧回调（供 UI 显示 + 光标）
        this.onFrame({ handDetected, gesture, status: this._status, cursor });
    }
}

/* =====================================================
   createGestureWidget —— 在场景页注入手势控制小部件
   （切换按钮 + 摄像头小窗 + 状态 + 光标）

   跨页面保持摄像头：
     · 任何页面 start() 成功后写 localStorage['seu-gesture-active'] = '1'
     · 任何页面 stop() 后清掉 flag
     · 页面跳转后新页面 autoStart: true 自动续开摄像头
       （同 origin 已授权，getUserMedia 直接返回，不再弹权限框）
   ===================================================== */
const FLAG = 'seu-gesture-active';

export function isGestureActive() {
    try { return localStorage.getItem(FLAG) === '1'; } catch { return false; }
}
function setFlag(on) {
    try {
        if (on) localStorage.setItem(FLAG, '1');
        else localStorage.removeItem(FLAG);
    } catch { /* 无痕模式等情况忽略 */ }
}

export function createGestureWidget(opts = {}) {
    const onGesture = opts.onGesture ?? (() => {});
    const onCursorMove = opts.onCursorMove ?? (() => {});
    const mirrored = opts.mirrored ?? true;
    const autoStart = opts.autoStart ?? false;       // 跨页面自动续开

    injectWidgetStyles();

    const root = document.createElement('div');
    root.className = 'gesture-widget';
    root.innerHTML = `
        <button class="gw-toggle" type="button">📷 手势控制</button>
        <div class="gw-body">
            <video class="gw-video" autoplay playsinline muted></video>
            <div class="gw-status">摄像头未开启</div>
        </div>
    `;
    document.body.appendChild(root);

    // 全屏光标（跟随食指指尖，覆盖主场景）
    const cursorEl = document.createElement('div');
    cursorEl.className = 'gw-screen-cursor';
    document.body.appendChild(cursorEl);

    const video = root.querySelector('.gw-video');
    const statusEl = root.querySelector('.gw-status');
    const toggle = root.querySelector('.gw-toggle');

    const controller = new GestureController({
        onGesture,
        onStatus: (s) => { statusEl.textContent = statusText(s); },
        onFrame: (f) => {
            if (f.handDetected && f.cursor) {
                const cx = mirrored ? (1 - f.cursor.x) : f.cursor.x;
                cursorEl.style.left = (cx * 100) + 'vw';
                cursorEl.style.top = (f.cursor.y * 100) + 'vh';
                cursorEl.classList.add('show');
                onCursorMove({ x: cx, y: f.cursor.y });
            } else {
                cursorEl.classList.remove('show');
            }
        },
    });

    // 覆写 start / stop 以管理跨页面 flag
    const _origStart = controller.start.bind(controller);
    const _origStop = controller.stop.bind(controller);
    controller.start = async function (el) {
        await _origStart(el);
        setFlag(true);
    };
    controller.stop = function () {
        _origStop();
        setFlag(false);
        root.classList.remove('active');
        toggle.textContent = '📷 手势控制';
        cursorEl.classList.remove('show');
    };

    toggle.addEventListener('click', async () => {
        if (!controller.running) {
            try {
                await controller.start(video);
                root.classList.add('active');
                toggle.textContent = '📷 关闭摄像头';
            } catch (e) {
                statusEl.textContent = '摄像头授权失败：' + (e && e.name === 'NotAllowedError' ? '权限被拒绝' : (e.message || '未知错误'));
                setFlag(false);
            }
        } else {
            controller.stop();
        }
    });

    // 跨页面自动续开（同 origin 已授权，getUserMedia 不会再弹权限框）
    if (autoStart) {
        controller.start(video).then(() => {
            root.classList.add('active');
            toggle.textContent = '📷 关闭摄像头';
        }).catch(() => {
            setFlag(false);   // 失败则清掉 flag，后续不再自动续开
        });
    }

    return controller;
}

function injectWidgetStyles() {
    if (document.getElementById('gesture-widget-style')) return;
    const style = document.createElement('style');
    style.id = 'gesture-widget-style';
    style.textContent = `
        .gesture-widget {
            position: fixed; right: 20px; bottom: 20px; z-index: 120;
            display: flex; flex-direction: column; align-items: flex-end; gap: 8px;
        }
        .gesture-widget .gw-toggle {
            padding: 10px 16px; border-radius: 999px; cursor: pointer;
            background: rgba(10,26,64,0.85); color: #e6c06a;
            border: 1px solid rgba(230,192,106,0.35);
            font-size: 13px; letter-spacing: 1px; backdrop-filter: blur(6px);
            font-family: "Segoe UI","PingFang SC",sans-serif;
        }
        .gesture-widget .gw-toggle:hover { background: rgba(20,40,90,0.95); }
        .gesture-widget .gw-body {
            display: none; position: relative; width: 200px; aspect-ratio: 4/3;
            border-radius: 12px; overflow: hidden;
            border: 1px solid rgba(230,192,106,0.3); background: #050b18;
        }
        .gesture-widget.active .gw-body { display: block; }
        .gesture-widget .gw-video {
            width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1);
        }
        .gesture-widget .gw-status {
            position: absolute; left: 0; right: 0; bottom: 0;
            padding: 5px 10px; font-size: 11px; color: #fff;
            background: linear-gradient(transparent, rgba(0,0,0,0.75));
        }
        .gw-screen-cursor {
            position: fixed; left: 0; top: 0; z-index: 110;
            width: 18px; height: 18px; border-radius: 50%;
            background: rgba(230,192,106,0.9); border: 2px solid #fff;
            transform: translate(-50%, -50%);
            pointer-events: none; display: none;
            box-shadow: 0 0 12px rgba(230,192,106,0.9);
        }
        .gw-screen-cursor.show { display: block; }
    `;
    document.head.appendChild(style);
}

function statusText(s) {
    switch (s) {
        case 'idle': return '摄像头未开启';
        case 'loading': return '加载模型中…';
        case 'camera_on': return '摄像头已开启，请出手势';
        case 'no_hand': return '未检测到手';
        case 'detecting': return '识别中…';
        case 'stable': return '手势稳定';
        case 'fired': return '已触发';
        default: return s;
    }
}
