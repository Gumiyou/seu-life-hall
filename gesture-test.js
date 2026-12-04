/* =====================================================
   SEU Life Hall · gesture-test.js  (Phase 4)
   手势教学测试：依次完成四种手势，成功后进入礼堂

   跨页面保持摄像头：
     · 启用摄像头成功 → localStorage['seu-gesture-active'] = '1'
     · 手动关闭       → 清 flag
     · 跳转 hall.html 前**不 stop()**，让新页面重新 getUserMedia
       （同 origin 已授权，不再弹权限框）
   ===================================================== */

import { GestureController, GESTURES, preloadLandmarker } from './gesture.js';

// ★ 页面加载完立刻后台预热模型，用户点按钮时 landmarker 基本已就绪
preloadLandmarker();

const FLAG = 'seu-gesture-active';
const STEP_KEYS = ['open_palm', 'pointing_up', 'pinch', 'closed_fist'];
let currentStep = 0;
let started = false;
let completed = false;

const video = document.getElementById('camera-video');
const overlay = document.getElementById('camera-overlay');
const btnEnable = document.getElementById('btn-enable');
const btnClose = document.getElementById('btn-close');
const btnSkip = document.getElementById('btn-skip');
const btnEnter = document.getElementById('btn-enter');
const gestureInd = document.getElementById('gesture-indicator');
const statusInd = document.getElementById('status-indicator');
const stepEls = Array.from(document.querySelectorAll('.step'));

const controller = new GestureController({
    onGesture: (g) => handleFiredGesture(g),
    onStatus: (s) => { statusInd.textContent = statusLabel(s); },
    onFrame: (f) => updateLive(f),
});

/* ---------- 启用摄像头 ---------- */
btnEnable.addEventListener('click', async () => {
    btnEnable.disabled = true;
    btnEnable.textContent = '加载中…';
    statusInd.textContent = '正在加载模型…';
    try {
        await controller.start(video);
        localStorage.setItem(FLAG, '1');          // ★ 跨页面 flag
        started = true;
        overlay.classList.add('hidden');
        btnClose.disabled = false;
        highlightStep(currentStep);
        statusInd.textContent = '摄像头已开启，请做第一个手势';
    } catch (e) {
        btnEnable.disabled = false;
        btnEnable.textContent = '启用摄像头';
        statusInd.textContent = '摄像头启动失败：' + errText(e);
    }
});

/* ---------- 关闭摄像头（用户主动关闭 → 清 flag） ---------- */
btnClose.addEventListener('click', () => {
    controller.stop();
    localStorage.removeItem(FLAG);
    resetTest();
});

/* ---------- 跳过测试（保持摄像头开启，不 stop） ---------- */
btnSkip.addEventListener('click', () => {
    window.location.href = 'hall.html';
});

/* ---------- 进入礼堂（保持摄像头开启，不 stop） ---------- */
btnEnter.addEventListener('click', () => {
    window.location.href = 'hall.html';
});

/* ---------- 稳定手势触发 ---------- */
function handleFiredGesture(g) {
    if (!started) return;

    // 全部手势完成 → 张开手掌进入礼堂（按钮保留作为鼠标备用）
    if (completed) {
        if (g === 'open_palm') window.location.href = 'hall.html';
        return;
    }

    if (currentStep >= STEP_KEYS.length) return;

    if (g === STEP_KEYS[currentStep]) {
        // 当前手势通过
        const el = stepEls[currentStep];
        el.classList.add('done');
        el.querySelector('.step-state').textContent = '✅ 完成';

        currentStep++;
        if (currentStep >= STEP_KEYS.length) {
            completed = true;
            btnEnter.disabled = false;
            statusInd.textContent = '🎉 全部完成！张开手掌进入礼堂（或点击按钮）';
            btnEnter.classList.add('ready');
        } else {
            highlightStep(currentStep);
            statusInd.textContent = '✅ 通过！请做下一个手势';
        }
    }
}

/* ---------- 每帧实时显示 ---------- */
function updateLive(f) {
    if (!started) return;
    if (f.gesture) {
        const meta = GESTURES[f.gesture];
        gestureInd.textContent = `${meta.icon} ${meta.cn}`;
    } else {
        gestureInd.textContent = f.handDetected ? '🤔 识别中…' : '🚫 无手势';
    }
}

/* ---------- 高亮当前待测步骤 ---------- */
function highlightStep(idx) {
    stepEls.forEach((el, i) => {
        el.classList.toggle('current', i === idx && !el.classList.contains('done'));
        if (i === idx && !el.classList.contains('done')) {
            el.querySelector('.step-state').textContent = '请做这个手势…';
        }
    });
}

/* ---------- 重置测试 ---------- */
function resetTest() {
    started = false;
    completed = false;
    currentStep = 0;
    overlay.classList.remove('hidden');
    btnEnable.disabled = false;
    btnEnable.textContent = '启用摄像头';
    btnClose.disabled = true;
    btnEnter.disabled = true;
    btnEnter.classList.remove('ready');
    gestureInd.textContent = '—';
    statusInd.textContent = '摄像头未开启';
    stepEls.forEach(el => {
        el.classList.remove('done', 'current');
        el.querySelector('.step-state').textContent = '待测试';
    });
}

function statusLabel(s) {
    switch (s) {
        case 'idle': return '摄像头未开启';
        case 'loading': return '加载模型中…';
        case 'camera_on': return '摄像头已开启';
        case 'no_hand': return '未检测到手，请将手对准镜头';
        case 'detecting': return '识别中…';
        case 'stable': return '手势稳定，保持住…';
        case 'fired': return '已识别 ✓';
        default: return s;
    }
}

function errText(e) {
    if (e && e.name === 'NotAllowedError') return '权限被拒绝';
    if (e && e.name === 'NotFoundError') return '未找到摄像头设备';
    if (e && e.name === 'NotReadableError') return '摄像头被占用';
    return (e && e.message) || '未知错误';
}
