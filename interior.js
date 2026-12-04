/* =====================================================
   SEU Life Hall · interior.js  (Phase 3)
   东南大学大礼堂 · 内部 3D 场景（现代化数字展览礼堂）

   包含：
     · 中央舞台 + 大屏幕
     · 左右座椅 + 中央/两侧通道
     · 天花板 + 灯光
     · 地面（抛光 + 发光边条）
     · 现代科技风装饰（LED 灯带 / 发光标识）
     · 五个信息模块（不同颜色/图标/发光标识，可点击）

   镜头：OrbitControls 自由旋转 + 平滑 tween 切换
   （外观↔内部通过页面导航，内部↔模块通过平滑镜头动画）

   ===================================================== */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createGestureWidget, isGestureActive, preloadLandmarker } from './gesture.js';

// ★ 页面加载完立刻后台预热 MediaPipe 模型
preloadLandmarker();

/* ---------- 五个信息模块 ---------- */
const MODULES = [
    {
        id: 'academic', name: '学业教务', en: 'Academic Affairs',
        color: 0x3b82f6, icon: '📚',
        pos: [-17, 3.2, -16],          // 模块位置
        camPos: [-9, 5.5, -9],         // 模块近景镜头位置
        lookAt: [-17, 3.2, -16],
        desc: '选课 · 成绩 · 考试安排 · 学籍信息 · 培养方案',
    },
    {
        id: 'admin', name: '行政事务', en: 'Administrative',
        color: 0xf59e0b, icon: '🏛️',
        pos: [17, 3.2, -16],
        camPos: [9, 5.5, -9],
        lookAt: [17, 3.2, -16],
        desc: '财务缴费 · 后勤保障 · 证件办理 · 报修服务',
    },
    {
        id: 'resource', name: '学习资源', en: 'Learning Resources',
        color: 0x10b981, icon: '📖',
        pos: [-17, 3.2, 2],
        camPos: [-9, 5.5, 9],
        lookAt: [-17, 3.2, 2],
        desc: '图书馆 · 数据库 · 自习室 · 学术讲座',
    },
    {
        id: 'life', name: '日常生活', en: 'Daily Life',
        color: 0x06b6d4, icon: '🏠',
        pos: [17, 3.2, 2],
        camPos: [9, 5.5, 9],
        lookAt: [17, 3.2, 2],
        desc: '食堂 · 宿舍 · 交通 · 校园卡 · 生活服务',
    },
    {
        id: 'develop', name: '校园发展', en: 'Campus Development',
        color: 0x8b5cf6, icon: '🚀',
        pos: [0, 3.2, 10],
        camPos: [0, 6, 18],
        lookAt: [0, 3.2, 10],
        desc: '校园新闻 · 建设规划 · 校友动态 · 发展历程',
    },
];

/* 全局视角（礼堂全貌）—— 稍远稍高让五个模块都在视野边界内 */
const OVERVIEW = {
    camPos: [0, 15, 34],
    lookAt: [0, 3, -3],
};

/* ---------- 颜色 ---------- */
const COL = {
    floor:        0x141c2e,
    floorGlow:    0x2a7bd4,
    wall:         0x0e1628,
    wallPanel:    0x1a2540,
    ceiling:      0x0c1322,
    stage:        0x1c2740,
    stageEdge:    0x2a7bd4,
    seat:         0x26344f,
    seatBack:     0x1e2a42,
    aisle:        0x0c1220,
    lightPanel:   0x9ab8e8,
    screen:       0x0a1630,
    gold:         0xe6c06a,
};

let scene, camera, renderer, controls;
let raycaster, pointerDown = null;
const clickables = [];      // 可点击的模块 mesh
const modulePods = [];      // 模块组引用（用于高亮）
let activeModule = null;    // 当前激活的模块 index
let hoveredModule = null;   // 手势光标悬停的模块 index
let camAnimId = null;       // 镜头动画帧 id
let INFO_DATA = null;       // 校园信息（fetch JSON 加载）

init();
animate();

function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(COL.ceiling);   // 初始底色（loading-mask 消失前先看到天花板色）
    scene.fog = null;

    camera = new THREE.PerspectiveCamera(
        50, window.innerWidth / window.innerHeight, 0.1, 500
    );
    camera.position.set(...OVERVIEW.camPos);

    const canvas = document.getElementById('scene-canvas');
    renderer = new THREE.WebGLRenderer({
        canvas, antialias: true, powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(COL.ceiling, 1);            // 清屏色 = 天花板色（避免黑屏闪烁）
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 6;
    controls.maxDistance = 60;
    controls.maxPolarAngle = Math.PI / 2 + 0.15;
    controls.target.set(...OVERVIEW.lookAt);

    // 场景构建
    scene.add(buildRoom());
    scene.add(buildStage());
    scene.add(buildSeats());
    scene.add(buildModules());
    scene.add(buildTechDecor());
    setupLights(scene);

    // 交互
    raycaster = new THREE.Raycaster();
    setupInteraction();

    // UI
    setupUI();

    // 手势控制（Phase 4）
    setupGesture();

    // Phase 5 · 异步加载校园信息（后台加载，不阻塞主场景）
    loadInfoData();

    window.addEventListener('resize', onResize);

    setTimeout(() => {
        const m = document.getElementById('loading-mask');
        if (m) m.classList.add('hidden');
    }, 600);

    console.log('%c SEU Life Hall %c Phase 3 · 礼堂内部 Ready ',
        'background:#0a1a40;color:#e6c06a;font-weight:bold;padding:4px 8px;border-radius:4px;',
        'background:#2a4a2a;color:#9ad2a0;padding:4px 8px;border-radius:4px;');
}

/* =====================================================
   房间：地面 / 墙 / 天花板
   ===================================================== */
function buildRoom() {
    const g = new THREE.Group();

    // 地面（抛光深色）
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(40, 40),
        new THREE.MeshStandardMaterial({ color: COL.floor, roughness: 0.25, metalness: 0.4 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);

    // 地面网格（科技感细线）
    const grid = new THREE.GridHelper(40, 40, 0x2a3a5a, 0x1a2640);
    grid.position.y = 0.02;
    g.add(grid);

    // 四周墙面
    const wallMat = new THREE.MeshStandardMaterial({ color: COL.wall, roughness: 0.6, metalness: 0.2 });
    const wallH = 14;
    // 后墙（相机背后，Z 正）
    const back = new THREE.Mesh(new THREE.BoxGeometry(40, wallH, 0.5), wallMat);
    back.position.set(0, wallH / 2, 20); back.receiveShadow = true; g.add(back);
    // 左墙
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH, 40), wallMat);
    left.position.set(-20, wallH / 2, 0); left.receiveShadow = true; g.add(left);
    // 右墙
    const right = new THREE.Mesh(new THREE.BoxGeometry(0.5, wallH, 40), wallMat);
    right.position.set(20, wallH / 2, 0); right.receiveShadow = true; g.add(right);

    // 天花板
    const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(40, 40),
        new THREE.MeshStandardMaterial({ color: COL.ceiling, roughness: 0.7 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = wallH;
    g.add(ceiling);

    // 墙面装饰板（科技蓝竖条）
    const panelMat = new THREE.MeshStandardMaterial({
        color: COL.wallPanel, roughness: 0.5, metalness: 0.4, emissive: 0x0a1a3a, emissiveIntensity: 0.5,
    });
    [-20, 20].forEach(wx => {
        for (let i = 0; i < 8; i++) {
            const panel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 8, 1.4), panelMat);
            panel.position.set(wx + (wx < 0 ? 0.11 : -0.11), 6, -16 + i * 4.5);
            g.add(panel);
        }
    });

    return g;
}

/* =====================================================
   舞台 + 大屏幕
   ===================================================== */
function buildStage() {
    const g = new THREE.Group();

    // 舞台平台（Z 负端）
    const stage = new THREE.Mesh(
        new THREE.BoxGeometry(34, 1.2, 10),
        new THREE.MeshStandardMaterial({ color: COL.stage, roughness: 0.4, metalness: 0.3 })
    );
    stage.position.set(0, 0.6, -17);
    stage.castShadow = true; stage.receiveShadow = true;
    g.add(stage);

    // 舞台前沿发光边
    const edge = new THREE.Mesh(
        new THREE.BoxGeometry(34, 0.12, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: COL.stageEdge, emissiveIntensity: 1.6, roughness: 0.3 })
    );
    edge.position.set(0, 1.25, -12);
    g.add(edge);

    // 舞台后墙大屏幕
    const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(22, 8),
        new THREE.MeshStandardMaterial({
            color: COL.screen, roughness: 0.15, metalness: 0.6,
            emissive: 0x123a6a, emissiveIntensity: 0.7,
        })
    );
    screen.position.set(0, 7, -21.7);
    g.add(screen);

    // 屏幕边框发光
    const screenFrame = new THREE.Mesh(
        new THREE.BoxGeometry(22.4, 8.4, 0.15),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x2a7bd4, emissiveIntensity: 0.9, roughness: 0.4 })
    );
    screenFrame.position.set(0, 7, -21.9);
    g.add(screenFrame);

    return g;
}

/* =====================================================
   座椅（左右两组 + 中央/两侧通道）
   ===================================================== */
function buildSeats() {
    const g = new THREE.Group();
    const seatMat = new THREE.MeshStandardMaterial({ color: COL.seat, roughness: 0.6, metalness: 0.2 });
    const backMat = new THREE.MeshStandardMaterial({ color: COL.seatBack, roughness: 0.6, metalness: 0.25 });

    function makeSeat() {
        const s = new THREE.Group();
        const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 1.0), seatMat);
        cushion.position.y = 0.45; cushion.castShadow = true; s.add(cushion);
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.2), backMat);
        back.position.set(0, 1.1, -0.4); back.castShadow = true; s.add(back);
        const armL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, 0.95), backMat);
        armL.position.set(-0.55, 0.6, 0); s.add(armL);
        const armR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, 0.95), backMat);
        armR.position.set(0.55, 0.6, 0); s.add(armR);
        return s;
    }

    // 左座椅块：X ∈ [-14, -4]，右座椅块：X ∈ [4, 14]
    // 中央通道 X ∈ [-4, 4]，两侧通道 X ∈ [-20,-14] 与 [14,20]
    const cols = 5;                 // 每排 5 列
    const rows = 8;                 // 8 排
    const rowZ = r => -8 + r * 2.2;

    [-1, 1].forEach(side => {
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const seat = makeSeat();
                seat.position.x = side * (6 + c * 2.2 + 1.1);
                seat.position.z = rowZ(r);
                seat.rotation.y = Math.PI;   // 面向舞台（-Z）
                g.add(seat);
            }
        }
    });

    return g;
}

/* =====================================================
   五个信息模块（可点击）
   ===================================================== */
function buildModules() {
    const g = new THREE.Group();

    MODULES.forEach((m, idx) => {
        const pod = makeModulePod(m, idx);
        g.add(pod);
        modulePods[idx] = pod;
    });

    return g;
}

function makeModulePod(m, idx) {
    const g = new THREE.Group();
    const col = m.color;

    // 底座
    const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.6, 1.9, 0.6, 24),
        new THREE.MeshStandardMaterial({ color: 0x1c2740, roughness: 0.4, metalness: 0.5 })
    );
    base.position.y = 0.3; base.castShadow = true; base.receiveShadow = true;
    g.add(base);

    // 发光光环（模块色）
    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.12, 16, 48),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: col, emissiveIntensity: 2.2, roughness: 0.3 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.65;
    g.add(ring);

    // 中央柱体（发光）
    const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.8, 0.9, 2.4, 20),
        new THREE.MeshStandardMaterial({
            color: col, roughness: 0.3, metalness: 0.4,
            emissive: col, emissiveIntensity: 0.55,
        })
    );
    pillar.position.y = 1.8; pillar.castShadow = true;
    g.add(pillar);

    // 顶部圆盘
    const top = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.5, 0.2, 24),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: col, emissiveIntensity: 1.4, roughness: 0.3 })
    );
    top.position.y = 3.1;
    g.add(top);

    // 图标（emoji 精灵）
    const icon = makeSprite(m.icon, 120, '#ffffff', true);
    icon.scale.set(2.2, 2.2, 1);
    icon.position.y = 3.8;
    g.add(icon);

    // 发光标识（模块名文字精灵 + 背景辉光）
    const glow = makeGlowSprite(col);
    glow.scale.set(6.5, 3.2, 1);
    glow.position.y = 5.4;
    g.add(glow);

    const label = makeSprite(m.name, 64, '#ffffff', false);
    label.scale.set(6, 1.5, 1);
    label.position.y = 5.4;
    g.add(label);

    // 点光源（模块色）
    const pl = new THREE.PointLight(col, 1.6, 14, 2);
    pl.position.y = 3.5;
    g.add(pl);

    g.position.set(...m.pos);

    // 注册可点击（加粗命中体，给鼠标点击更多容错）
    const hit = new THREE.Mesh(
        new THREE.CylinderGeometry(2.5, 2.5, 6.5, 16),
        new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 2.8;
    g.add(hit);
    hit.userData.moduleIndex = idx;
    clickables.push(hit);

    return g;
}

/* =====================================================
   现代科技装饰：天花板灯带 / 灯板 / 发光地面边条
   ===================================================== */
function buildTechDecor() {
    const g = new THREE.Group();

    // 天花板灯板（2 排 × 5 个）
    const panel = new THREE.MeshStandardMaterial({
        color: 0xffffff, emissive: COL.lightPanel, emissiveIntensity: 1.0, roughness: 0.4,
    });
    for (let i = 0; i < 10; i++) {
        const x = -12 + (i % 5) * 6;
        const z = -12 + Math.floor(i / 5) * 8;
        const p = new THREE.Mesh(new THREE.BoxGeometry(3, 0.2, 3), panel);
        p.position.set(x, 13.8, z);
        g.add(p);
    }

    // 天花板贯穿灯带（科技蓝）
    const stripMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, emissive: 0x2a7bd4, emissiveIntensity: 1.6, roughness: 0.3,
    });
    for (let i = 0; i < 6; i++) {
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 38), stripMat);
        strip.position.set(-15 + i * 6, 13.6, 0);
        g.add(strip);
    }

    // 地面两侧发光边条（科技蓝）
    const floorStrip = new THREE.MeshStandardMaterial({
        color: 0xffffff, emissive: COL.floorGlow, emissiveIntensity: 1.4, roughness: 0.3,
    });
    [-17.5, 17.5].forEach(x => {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 34), floorStrip);
        s.position.set(x, 0.03, 0);
        g.add(s);
    });

    // 中央通道地面发光条
    const midStrip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 20), floorStrip);
    midStrip.position.set(0, 0.03, -2);
    g.add(midStrip);

    return g;
}

/* =====================================================
   灯光
   ===================================================== */
function setupLights(scene) {
    scene.add(new THREE.HemisphereLight(0x4a6a9a, 0x1a1a2a, 0.5));
    scene.add(new THREE.AmbientLight(0x223050, 0.6));

    // 主顶光
    const key = new THREE.DirectionalLight(0xdfe8ff, 0.9);
    key.position.set(0, 20, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -40;
    key.shadow.camera.right = 40;
    key.shadow.camera.top = 40;
    key.shadow.camera.bottom = -40;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 80;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    // 舞台补光
    const stageLight = new THREE.SpotLight(0xcfe0ff, 1.2, 40, Math.PI / 6, 0.5, 1.5);
    stageLight.position.set(0, 13, -12);
    stageLight.target.position.set(0, 0, -18);
    stageLight.castShadow = true;
    scene.add(stageLight);
    scene.add(stageLight.target);
}

/* =====================================================
   精灵 / 文字 / 辉光
   ===================================================== */
function makeSprite(text, fontSize, color, isEmoji) {
    const cvs = document.createElement('canvas');
    cvs.width = 512; cvs.height = 128;
    const ctx = cvs.getContext('2d');
    ctx.clearRect(0, 0, 512, 128);
    ctx.font = (isEmoji ? `${fontSize}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`
        : `bold ${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    ctx.fillText(text, 256, 64);
    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    return new THREE.Sprite(mat);
}

function makeGlowSprite(colorHex) {
    const cvs = document.createElement('canvas');
    cvs.width = 256; cvs.height = 128;
    const ctx = cvs.getContext('2d');
    const hex = '#' + colorHex.toString(16).padStart(6, '0');
    const grad = ctx.createRadialGradient(128, 64, 10, 128, 64, 128);
    grad.addColorStop(0, hex + 'cc');
    grad.addColorStop(0.5, hex + '55');
    grad.addColorStop(1, hex + '00');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    return new THREE.Sprite(mat);
}

/* =====================================================
   交互：点击模块
   ===================================================== */
function setupInteraction() {
    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', e => {
        pointerDown = { x: e.clientX, y: e.clientY };
    });
    dom.addEventListener('pointerup', e => {
        if (!pointerDown) return;
        const dx = e.clientX - pointerDown.x;
        const dy = e.clientY - pointerDown.y;
        pointerDown = null;
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) {
            onCanvasClick(e);
        }
    });
}

function onCanvasClick(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    const mouse = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(clickables, false);
    if (hits.length > 0) {
        const idx = hits[0].object.userData.moduleIndex;
        openModule(idx);
    }
}

function openModule(idx) {
    if (activeModule === idx) return;
    activeModule = idx;
    const m = MODULES[idx];

    // 取消自动旋转 / 动画
    stopCameraAnim();
    controls.autoRotate = false;

    // 平滑镜头移动到模块近景
    animateCameraTo(m.camPos, m.lookAt, 1.4, () => {
        showInfoPanel(m);
    });
}

function returnToOverview() {
    activeModule = null;
    hideInfoPanel();
    animateCameraTo(OVERVIEW.camPos, OVERVIEW.lookAt, 1.4);
}

/* =====================================================
   镜头平滑动画
   ===================================================== */
function animateCameraTo(pos, target, duration = 1.2, onDone) {
    stopCameraAnim();
    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const endPos = new THREE.Vector3(...pos);
    const endTarget = new THREE.Vector3(...target);
    const startTime = performance.now();

    function step(now) {
        let t = (now - startTime) / (duration * 1000);
        if (t >= 1) t = 1;
        const e = easeInOutCubic(t);
        camera.position.lerpVectors(startPos, endPos, e);
        controls.target.lerpVectors(startTarget, endTarget, e);
        controls.update();
        if (t < 1) {
            camAnimId = requestAnimationFrame(step);
        } else if (onDone) {
            onDone();
        }
    }
    camAnimId = requestAnimationFrame(step);
}

function stopCameraAnim() {
    if (camAnimId) { cancelAnimationFrame(camAnimId); camAnimId = null; }
}

function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/* =====================================================
   UI：信息面板 / 返回按钮
   ===================================================== */
function setupUI() {
    // 返回外观
    const backExterior = document.getElementById('btn-back-exterior');
    if (backExterior) {
        backExterior.addEventListener('click', () => {
            document.body.classList.add('page-fade-out');
            setTimeout(() => window.location.href = 'hall.html', 380);
        });
    }

    // 返回礼堂（模块 -> 全貌）
    const backHall = document.getElementById('btn-back-hall');
    if (backHall) {
        backHall.addEventListener('click', returnToOverview);
    }
}

/* ---------- 手势控制（Phase 4） ----------
   Open Palm   张开手掌  -> 返回外观
   Pointing Up 食指伸出  -> 光标跟随（onCursorMove 射线悬停）
   Pinch       捏合     -> 确认选择悬停模块
   Closed Fist 握拳     -> 退出模块 / 返回内部全貌
   ===================================================== */
function setupGesture() {
    createGestureWidget({
        onGesture: (g) => {
            if (g === 'open_palm') {
                document.body.classList.add('page-fade-out');
                setTimeout(() => window.location.href = 'hall.html', 380);
            } else if (g === 'closed_fist') {
                if (activeModule !== null) returnToOverview();
            } else if (g === 'pinch') {
                if (hoveredModule !== null) openModule(hoveredModule);
            }
        },
        onCursorMove: (pos) => updateHover(pos),
        autoStart: isGestureActive(),   // 跨页面续开摄像头
    });
}

function updateHover(pos) {
    const ndc = new THREE.Vector2(pos.x * 2 - 1, -(pos.y * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(clickables, false);
    const idx = hits.length > 0 ? hits[0].object.userData.moduleIndex : null;
    if (idx !== hoveredModule) {
        hoveredModule = idx;
        highlightHover(idx);
    }
}

function highlightHover(idx) {
    modulePods.forEach((pod, i) => {
        if (!pod) return;
        pod.scale.setScalar(i === idx ? 1.12 : 1);
    });
}

function showInfoPanel(m) {
    const panel = document.getElementById('module-panel');
    const title = document.getElementById('module-title');
    const en = document.getElementById('module-en');
    const cards = document.getElementById('module-cards');
    if (!panel) return;

    const hex = '#' + m.color.toString(16).padStart(6, '0');
    panel.style.setProperty('--module-color', hex);
    if (title) title.textContent = m.name;
    if (en) en.textContent = m.en;

    // 渲染卡片列表
    if (cards) renderInfoCards(cards, m.id, hex);

    const nameBar = document.getElementById('module-name-bar');
    if (nameBar) {
        nameBar.style.setProperty('--module-color', hex);
        nameBar.classList.add('visible');
    }
    panel.classList.add('visible');
}

function hideInfoPanel() {
    const panel = document.getElementById('module-panel');
    const nameBar = document.getElementById('module-name-bar');
    if (panel) panel.classList.remove('visible');
    if (nameBar) nameBar.classList.remove('visible');
}

/* =====================================================
   Phase 5 · 校园信息加载 + 渲染
   ===================================================== */
async function loadInfoData() {
    try {
        const res = await fetch('./data/campus-info.json', { cache: 'no-cache' });
        if (res.ok) INFO_DATA = await res.json();
        else INFO_DATA = null;
    } catch {
        INFO_DATA = null;
    }
}

function renderInfoCards(container, moduleId, accentHex) {
    container.innerHTML = '';

    const items = (INFO_DATA && INFO_DATA[moduleId]) || [];

    if (items.length === 0) {
        container.innerHTML = `<div class="ic-empty">暂无可展示的校园信息。</div>`;
        return;
    }

    items.forEach(item => {
        const card = document.createElement('div');
        card.className = 'info-card';
        const isPending = /待核实/.test(item.description);
        card.innerHTML = `
            <div class="ic-head">
                <div class="ic-title">${escapeHtml(item.title)}</div>
                ${isPending ? `<span class="ic-pending" title="部分内容待核实">待核实</span>` : ''}
            </div>
            <div class="ic-meta">
                <span class="ic-category">${escapeHtml(item.category || '')}</span>
                ${item.campus ? `<span class="ic-campus">📍 ${escapeHtml(item.campus)}</span>` : ''}
            </div>
            <p class="ic-desc">${escapeHtml(item.description || '')}</p>
            <div class="ic-source">
                <span class="ic-type ${item.sourceType === '官方' ? 'official' : 'student'}">${escapeHtml(item.sourceType || '')}</span>
                <span class="ic-sname">${escapeHtml(item.sourceName || '')}</span>
                <span class="ic-date">· ${escapeHtml(item.lastVerified || '')}</span>
            </div>
            ${item.sourceUrl ? `<a class="ic-link" href="${escapeHtml(item.sourceUrl)}" target="_blank" rel="noopener noreferrer" style="color:${accentHex}">查看来源 →</a>` : ''}
        `;
        container.appendChild(card);
    });
}

function escapeHtml(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/* =====================================================
   循环 & 响应式
   ===================================================== */
function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}
