/* =====================================================
   SEU Life Hall · hall.js
   Phase 2 · 大礼堂外观 3D 场景
   —— 依据真实东南大学四牌楼大礼堂建模 ——
   
   建筑规格（来源于官方资料）：
   · 平面：正八边形（英国公和洋行 Palmer & Turner, 1931）
   · 风格：欧洲文艺复兴 + 西方古典主义柱式
   · 檐高：16.7 m   总高（含穹顶）：31.2 m
   · 主立面：底层三门，二/三层 4 根爱奥尼柱，檐口之上三角山花
   · 屋顶：青铜大穹窿顶（绿色铜锈 patina）
   
   ===================================================== */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ---------- 统一颜色 ---------- */
const C = {
    // 主体石材
    wallStone:    0xd8cfb8,   // 暖米黄（类似石材贴面）
    wallStoneDark:0xc0b596,
    foundation:    0x8c7c60,
    // 柱式（爱奥尼）
    columnIvory:   0xe8dcc0,
    columnBase:    0xa89578,
    columnCapital: 0xd0c2a0, // 柱头稍暗区分
    // 穹顶（青铜绿 patina）
    domeCopper:    0x4a6a52,   // 主色：铜绿
    domeHighlight: 0x6a8a72,   // 高光
    domeDark:      0x2e4a3a,   // 阴影面
    domeRidge:     0x8a7a4a,   // 穹顶底缘青铜
    // 山花
    pediment:      0x3a4860,
    pedimentTrim:  0x8a7a4a,
    // 门 / 窗
    doorBrown:     0x281a10,
    doorFrame:     0x5a4228,
    windowFrame:   0x4a3820,
    windowGlass:   0x98a8c0,
    // 其他
    trimMetal:     0x6a5a3a,   // 金属装饰（青铜色）
    stoneStep:     0x948264,
    groundGreen:   0x4a6e38,
    skyTop:        0x061630,
    goldAccent:    0xe6c06a,
};

/* ---------- 场景全局 ---------- */
let scene, camera, renderer, controls;

/* =====================================================
   启动
   ===================================================== */
init();
animate();

function init() {
    scene = new THREE.Scene();

    // 相机：斜角正视穹顶最显著角度
    camera = new THREE.PerspectiveCamera(
        42, window.innerWidth / window.innerHeight, 0.5, 2000
    );
    camera.position.set(60, 35, 55);
    camera.lookAt(0, 12, -5); // 焦点落在主立面门 + 穹顶中部

    // 渲染器
    const canvas = document.getElementById('scene-canvas');
    renderer = new THREE.WebGLRenderer({
        canvas, antialias: true,
        powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // 控制器
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 20;
    controls.maxDistance = 180;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.target.set(0, 12, -5);

    // 场景
    scene.add(createSkyDome());
    scene.add(createGround());
    scene.add(createApproachPath());
    scene.add(createAuditorium());
    createEnvironment(scene);
    setupLights(scene);

    // UI
    document.getElementById('btn-enter-hall').addEventListener('click', () => {
        document.body.classList.add('page-fade-out');
        setTimeout(() => window.location.href = 'gesture-test.html', 400);
    });

    // 自动旋转（用户交互后停止）
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.5;
    const stopAuto = () => {
        controls.autoRotate = false;
        ['pointerdown','wheel','keydown'].forEach(e =>
            window.removeEventListener(e, stopAuto));
    };
    ['pointerdown','wheel','keydown'].forEach(e =>
        window.addEventListener(e, stopAuto));

    window.addEventListener('resize', onResize);

    // 隐藏 loading
    setTimeout(() => {
        const m = document.getElementById('loading-mask');
        if (m) m.classList.add('hidden');
    }, 600);

    console.log(
        '%c SEU Life Hall %c 东南大学大礼堂 · 复刻版 Ready ',
        'background:#0a1a40;color:#e6c06a;font-weight:bold;padding:4px 8px;border-radius:4px;',
        'background:#2a4a2a;color:#9ad2a0;padding:4px 8px;border-radius:4px;'
    );
}

/* =====================================================
   天空 + 地面（复用程序化纹理，效果好）
   ===================================================== */
function createSkyDome() {
    const tex = makeSkyTexture();
    const m = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false }));
    m.renderOrder = -2;
    return m;
}
function makeSkyTexture() {
    const cvs = document.createElement('canvas');
    cvs.width = 2; cvs.height = 1024;
    const ctx = cvs.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0.00, '#061430');
    g.addColorStop(0.45, '#1a3a66');
    g.addColorStop(0.75, '#2f5a90');
    g.addColorStop(1.00, '#4a7ab0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 2, 1024);
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

function createGround() {
    const group = new THREE.Group();

    // 草坪（圆形 180m 范围）
    const grassTex = makeGrassTex();
    grassTex.repeat.set(40, 40);
    grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;

    const ground = new THREE.Mesh(
        new THREE.CircleGeometry(180, 56),
        new THREE.MeshStandardMaterial({ map: grassTex, color: 0xffffff, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    group.add(ground);

    // 中心石砖广场（正八边形，匹配建筑朝向）
    const plazaTex = makeStoneTex();
    plazaTex.repeat.set(6, 6);
    plazaTex.wrapS = plazaTex.wrapT = THREE.RepeatWrapping;

    const plazaShape = new THREE.Shape();
    const R = 28;
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 8;
        const x = Math.cos(a) * R;
        const y = Math.sin(a) * R;
        if (i === 0) plazaShape.moveTo(x, y); else plazaShape.lineTo(x, y);
    }
    const plazaGeo = new THREE.ShapeGeometry(plazaShape);
    const plaza = new THREE.Mesh(
        plazaGeo,
        new THREE.MeshStandardMaterial({ map: plazaTex, color: 0xffffff, roughness: 0.88 })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.rotation.z = Math.PI / 8;
    plaza.position.y = 0.03;
    plaza.receiveShadow = true;
    group.add(plaza);

    return group;
}

function createApproachPath() {
    // 从广场前方延伸的石路（指向主立面方向 -Z）
    const group = new THREE.Group();
    const tex = makeStoneTex();
    tex.repeat.set(1, 5);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.9 });

    [-5.5, 5.5].forEach(xo => {
        const path = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 65), mat);
        path.rotation.x = -Math.PI / 2;
        path.position.set(xo, 0.04, -50); // 向 -Z 方向延伸
        path.receiveShadow = true;
        group.add(path);
    });
    return group;
}

/* ---------- 程序化纹理 ---------- */
function makeGrassTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 256; cvs.height = 256;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#4d7838'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
        const x = Math.random() * 256, y = Math.random() * 256;
        const r = Math.random() * 1.2 + 0.2;
        const s = Math.random();
        ctx.fillStyle = s < 0.4 ? `rgba(80,120,55,${Math.random()*0.4+0.2})`
                      : s < 0.8 ? `rgba(110,155,70,${Math.random()*0.35+0.15})`
                                : `rgba(50,75,40,${Math.random()*0.3+0.1})`;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
    }
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

function makeStoneTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 256; cvs.height = 256;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#a89a7c'; ctx.fillRect(0, 0, 256, 256);
    const bw = 64, bh = 42;
    for (let y = 0; y < 256; y += bh) {
        for (let x = 0; x < 256; x += bw) {
            ctx.strokeStyle = 'rgba(80,65,40,0.5)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, bw - 2, bh - 2);
            ctx.fillStyle = `rgba(${Math.random()*20-10},${Math.random()*20-10},${Math.random()*15-8},0.15)`;
            ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        }
    }
    for (let i = 0; i < 800; i++) {
        const x = Math.random() * 256, y = Math.random() * 256;
        ctx.fillStyle = `rgba(${Math.random()*40},${Math.random()*30},${Math.random()*20},${Math.random()*0.1})`;
        ctx.fillRect(x, y, 1, 1);
    }
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

function makeMarbleTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 256; cvs.height = 256;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#e4d9bf'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 20; i++) {
        ctx.beginPath();
        const y0 = Math.random() * 256;
        ctx.moveTo(0, y0);
        for (let x = 0; x <= 256; x += 14) {
            ctx.lineTo(x, y0 + Math.sin(x * 0.03 + i) * 14 + (Math.random() - 0.5) * 6);
        }
        ctx.strokeStyle = `rgba(140,120,85,${Math.random()*0.2+0.04})`;
        ctx.lineWidth = Math.random() * 1.4 + 0.3;
        ctx.stroke();
    }
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

function makeGoldText(text) {
    const cvs = document.createElement('canvas');
    cvs.width = 1024; cvs.height = 256;
    const ctx = cvs.getContext('2d');
    ctx.clearRect(0, 0, 1024, 256);

    const grad = ctx.createLinearGradient(0, 40, 0, 216);
    grad.addColorStop(0.00, '#fff0b8');
    grad.addColorStop(0.40, '#f7df9a');
    grad.addColorStop(0.60, '#e6c06a');
    grad.addColorStop(0.80, '#b08838');
    grad.addColorStop(1.00, '#704a10');

    ctx.font = 'bold 112px "Georgia", "Times New Roman", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(30,15,5,0.6)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 4;

    ctx.fillStyle = grad;
    ctx.fillText(text, 512, 128);

    ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(70,40,10,0.7)';
    ctx.strokeText(text, 512, 128);

    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

/* =====================================================
   ★ 主建筑：东南大学大礼堂（复刻版）
   
   建模思路：
   1. 正八边形基座 + 主楼（3 层墙身，檐高 16.7m）
   2. 主立面（-Z 面）开 3 扇大门（底层）、4 根爱奥尼柱（二/三层）、三角山花（檐口之上）
   3. 八边形其他 7 面：开窗户，简化柱式
   4. 顶部：巨大青铜绿穹窿顶（总高 31.2m）
   5. 主立面前：3 排台阶
   
   整体比例参考：
   · 八边形外接圆半径 ≈ 16（单位 m）
   · 穹顶半径 ≈ 14，半球 → 高 14
   ===================================================== */
function createAuditorium() {
    const group = new THREE.Group();

    const R = 16;       // 八边形外接圆半径
    const BASE_H = 0.6; // 基台高度
    const STORY1 = 5.0; // 第一层（底层）高
    const STORY2 = 5.8; // 第二层高
    const STORY3 = 5.8; // 第三层高（含柱顶装饰带）
    const EAVE_Y = BASE_H + STORY1 + STORY2 + STORY3; // = 17.2，接近 16.7

    // ---------- 材质 ----------
    const marbleTex = makeMarbleTex();
    const wallMat = new THREE.MeshStandardMaterial({
        map: marbleTex, color: 0xffffff, roughness: 0.7, metalness: 0.0,
    });
    const wallPlainMat = new THREE.MeshStandardMaterial({
        color: C.wallStone, roughness: 0.85, metalness: 0.0,
    });
    const columnMat = new THREE.MeshStandardMaterial({
        color: C.columnIvory, roughness: 0.55, metalness: 0.05,
    });
    const columnBaseMat = new THREE.MeshStandardMaterial({
        color: C.columnBase, roughness: 0.65, metalness: 0.2,
    });
    const columnCapMat = new THREE.MeshStandardMaterial({
        color: C.columnCapital, roughness: 0.5, metalness: 0.25,
    });
    const trimMat = new THREE.MeshStandardMaterial({
        color: C.domeRidge, roughness: 0.4, metalness: 0.5,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
        color: C.stoneStep, roughness: 0.9, metalness: 0.0,
    });
    const foundationMat = new THREE.MeshStandardMaterial({
        color: C.foundation, roughness: 0.9, metalness: 0.0,
    });
    const doorMat = new THREE.MeshStandardMaterial({
        color: C.doorBrown, roughness: 0.5, metalness: 0.05,
    });
    const doorFrameMat = new THREE.MeshStandardMaterial({
        color: C.doorFrame, roughness: 0.45, metalness: 0.35,
    });
    const windowMat = new THREE.MeshStandardMaterial({
        color: C.windowFrame, roughness: 0.5, metalness: 0.25,
    });
    const glassMat = new THREE.MeshStandardMaterial({
        color: C.windowGlass, roughness: 0.05, metalness: 0.85,
        emissive: 0x1a2538, emissiveIntensity: 0.15,
    });
    const pedimentMat = new THREE.MeshStandardMaterial({
        color: C.pediment, roughness: 0.45, metalness: 0.25,
    });
    const copperDomeMat = new THREE.MeshStandardMaterial({
        color: C.domeCopper, roughness: 0.55, metalness: 0.75,
        emissive: 0x102018, emissiveIntensity: 0.08,
    });
    const copperRingMat = new THREE.MeshStandardMaterial({
        color: C.domeRidge, roughness: 0.35, metalness: 0.85,
    });

    /* =========================================================
       1. 八边形基台（外凸一圈的石材底座）
       ========================================================= */
    const baseGroup = new THREE.Group();

    function makeOctagonPrism(radius, h, mat) {
        // CylinderGeometry 的 radialSegments = 8 就是正八棱柱
        const g = new THREE.CylinderGeometry(radius, radius, h, 8, 1);
        const m = new THREE.Mesh(g, mat);
        m.castShadow = true; m.receiveShadow = true;
        return m;
    }

    // 扩大一圈的基台（step）
    const step1 = makeOctagonPrism(R + 1.2, 0.2, foundationMat);
    step1.position.y = 0.1;
    baseGroup.add(step1);

    const step2 = makeOctagonPrism(R + 0.6, 0.2, foundationMat);
    step2.position.y = 0.3;
    baseGroup.add(step2);

    const base = makeOctagonPrism(R, BASE_H, stoneMat);
    base.position.y = BASE_H / 2;
    baseGroup.add(base);

    // 基台顶面金属装饰圈（青铜色）
    const baseRing = new THREE.Mesh(
        new THREE.TorusGeometry(R + 0.02, 0.12, 12, 48),
        copperRingMat
    );
    baseRing.rotation.x = Math.PI / 2;
    baseRing.position.y = BASE_H + 0.02;
    baseGroup.add(baseRing);

    group.add(baseGroup);

    /* =========================================================
       2. 八边形主楼墙身（3 层）
       ========================================================= */
    // 主墙（通高），用 CylinderGeometry(..., 8)
    const mainBody = new THREE.Mesh(
        new THREE.CylinderGeometry(R - 0.3, R - 0.3, STORY1 + STORY2 + STORY3, 8, 1),
        wallMat
    );
    mainBody.position.y = BASE_H + (STORY1 + STORY2 + STORY3) / 2;
    mainBody.castShadow = true; mainBody.receiveShadow = true;
    group.add(mainBody);

    // 腰线（每层之间的金属装饰带）
    [STORY1, STORY1 + STORY2].forEach(hc => {
        const band = new THREE.Mesh(
            new THREE.CylinderGeometry(R - 0.15, R - 0.15, 0.18, 8, 1),
            trimMat
        );
        band.position.y = BASE_H + hc;
        band.castShadow = true;
        group.add(band);
    });

    // 檐口（Eaves Cornice，最上方突出一圈）
    const eaves = new THREE.Mesh(
        new THREE.CylinderGeometry(R + 0.35, R - 0.1, 0.45, 8, 1),
        trimMat
    );
    eaves.position.y = BASE_H + STORY1 + STORY2 + STORY3 + 0.225;
    eaves.castShadow = true;
    group.add(eaves);

    /* =========================================================
       3. 主立面（-Z 方向）· 底层 3 扇大门
       ========================================================= */
    // 正门位置：在 -Z 面上，正中间
    // 正八边形 -Z 面的法线方向：yaw = 0, 面中心方向：yaw = 0, ±pi/4 两侧面
    // 直接在 -Z 平面（z = -(R-0.3)/√2... 算了用 Cylinder 的 segment 定位太复杂
    // 简单办法：旋转整个 group 让 0° segment 朝 -Z，然后直接在 -Z 面布置
    // CylinderGeometry 的 segment 起点在 XZ 平面 +X 方向，需要旋转 group 3π/8
    // 让八边形的一条边（法线 0°）朝 -Z
    // 八边形相邻边法线角度差 = 45° = π/4，边的中点法线 = k * π/4 + π/8
    // 朝 -Z 的法线是 π/2（从 +X 逆时针算）
    // 我们希望 π/2 = k * π/4 + π/8 + rot，找 rot
    // 取 k=1: π/4 + π/8 = 3π/8 → rot = π/2 - 3π/8 = π/8
    group.rotation.y = Math.PI / 8; // 旋转后：一条边的法线朝向 -Z

    // 正门墙身区域（挖出三门的"假洞"：用深色 box 覆盖模拟门洞）
    // 底层高度 = STORY1 = 5.0，从 BASE_H 到 BASE_H + STORY1
    const doorY = BASE_H + STORY1 / 2;
    const doorBottom = BASE_H + 0.3; // 底部留脚线
    const doorTop    = BASE_H + STORY1 - 0.1; // 顶部留横梁

    const doorW = 1.5; // 每扇门宽
    const doorGap = 0.1; // 门之间门框宽
    const frameW = 0.3; // 整体外框宽
    const totalDoorW = 3 * doorW + 2 * doorGap;

    // 三扇门整体外框
    const doorFrame = new THREE.Mesh(
        new THREE.BoxGeometry(totalDoorW + 2 * frameW, doorTop - doorBottom + 2 * frameW, 0.3),
        doorFrameMat
    );
    doorFrame.position.set(0, (doorTop + doorBottom) / 2, -(R - 0.3) - 0.15);
    doorFrame.castShadow = true;
    group.add(doorFrame);

    // 每扇门（3 扇）
    for (let i = 0; i < 3; i++) {
        const x = -(doorW + doorGap) + i * (doorW + doorGap);
        const door = new THREE.Mesh(
            new THREE.BoxGeometry(doorW - 0.08, doorTop - doorBottom - 0.08, 0.2),
            doorMat
        );
        door.position.set(x, (doorTop + doorBottom) / 2, -(R - 0.3) - 0.3);
        door.castShadow = true;
        group.add(door);

        // 金属门把手
        const handle = new THREE.Mesh(
            new THREE.SphereGeometry(0.08, 16, 12),
            new THREE.MeshStandardMaterial({
                color: C.goldAccent, roughness: 0.2, metalness: 0.95,
            })
        );
        handle.position.set(
            x + (i === 0 ? 0.3 : i === 2 ? -0.3 : 0),
            (doorTop + doorBottom) / 2,
            -(R - 0.3) - 0.42
        );
        group.add(handle);

        // 门上方的半圆拱饰（简单的半圆环贴在门框上）
        const archMat = new THREE.MeshStandardMaterial({
            color: C.trimMetal, roughness: 0.4, metalness: 0.5,
        });
        const arch = new THREE.Mesh(
            new THREE.TorusGeometry(doorW / 2 + 0.02, 0.05, 8, 16, Math.PI),
            archMat
        );
        arch.rotation.z = Math.PI;
        arch.position.set(
            x,
            doorTop - 0.02,
            -(R - 0.3) - 0.18
        );
        group.add(arch);
    }

    /* =========================================================
       4. 主立面 · 4 根爱奥尼柱（二/三层）
       
       爱奥尼柱特征：
       - 柱身有 24 条垂直凹槽（fluting）
       - 柱头有一对涡卷（volute）
       - 柱础为圆形
       
       简化实现：圆柱体 + 顶部/底部圆盘 + 装饰环
       ========================================================= */
    const colStartY = BASE_H + STORY1; // 二层地板起
    const colEndY   = BASE_H + STORY1 + STORY2 + STORY3 - 0.3; // 三层天花板下
    const colH = colEndY - colStartY; // ≈ 11.1
    const colR = 0.55;

    // 4 根柱在主立面等间距分布
    const colSpacing = totalDoorW / 3; // 门的宽度作参考
    const colXs = [-colSpacing * 1.5 - 0.5, -colSpacing * 0.5,
                   colSpacing * 0.5,  colSpacing * 1.5 + 0.5];

    colXs.forEach(cx => {
        const colGroup = new THREE.Group();

        // 柱础（圆形扁盘，两层）
        const base1 = new THREE.Mesh(
            new THREE.CylinderGeometry(colR * 1.6, colR * 1.6, 0.22, 24),
            columnBaseMat
        );
        base1.position.y = 0.11;
        base1.castShadow = true;
        colGroup.add(base1);

        const base2 = new THREE.Mesh(
            new THREE.CylinderGeometry(colR * 1.3, colR * 1.4, 0.15, 24),
            columnBaseMat
        );
        base2.position.y = 0.385;
        colGroup.add(base2);

        // 柱身（带 24 条凹槽的装饰 —— 用一个稍大的圆柱体做柱身，加上凹槽用 torus 近似？
        // 简化：用 CylinderGeometry，渲染时靠高光显得立体，凹槽用顶部标记代替）
        const shaft = new THREE.Mesh(
            new THREE.CylinderGeometry(colR * 0.95, colR, colH - 0.9, 24, 1),
            columnMat
        );
        shaft.position.y = 0.55 + (colH - 0.9) / 2;
        shaft.castShadow = true; shaft.receiveShadow = true;
        colGroup.add(shaft);

        // 柱身顶部装饰环
        const topRing = new THREE.Mesh(
            new THREE.TorusGeometry(colR * 1.02, 0.06, 10, 32),
            columnCapMat
        );
        topRing.rotation.x = Math.PI / 2;
        topRing.position.y = 0.55 + colH - 0.9 - 0.05;
        colGroup.add(topRing);

        // 柱头（Capital）—— 爱奥尼式涡卷：两个小半球 + 一个扁方盘
        // 简化：圆盘 + 两侧圆环模拟涡卷
        const capDisc = new THREE.Mesh(
            new THREE.CylinderGeometry(colR * 1.8, colR * 1.1, 0.22, 24),
            columnCapMat
        );
        capDisc.position.y = 0.55 + colH - 0.05;
        colGroup.add(capDisc);

        // 涡卷 Volute（两个小 sphere 放在圆盘两侧）
        const voluteMat = new THREE.MeshStandardMaterial({
            color: C.columnBase, roughness: 0.45, metalness: 0.3,
        });
        [-1, 1].forEach(vx => {
            const v = new THREE.Mesh(
                new THREE.SphereGeometry(0.18, 16, 12),
                voluteMat
            );
            v.position.set(vx * colR * 1.5, 0.55 + colH - 0.05 + 0.02, 0);
            colGroup.add(v);
        });

        // 放置柱组
        colGroup.position.set(cx, colStartY, -(R - 0.3) - 0.1);
        group.add(colGroup);
    });

    // 柱顶檐梁（连接 4 根柱上方的横梁）
    const beam = new THREE.Mesh(
        new THREE.BoxGeometry(colXs[3] - colXs[0] + colR * 3.6, 0.35, 0.6),
        columnCapMat
    );
    beam.position.set(
        (colXs[0] + colXs[3]) / 2,
        colEndY + 0.18,
        -(R - 0.3) - 0.1
    );
    beam.castShadow = true;
    group.add(beam);

    /* =========================================================
       5. 三角山花 Pediment（檐口之上）
       ========================================================= */
    const pedimentBotY = EAVE_Y + 0.02;
    const pedimentTopY = pedimentBotY + 4.5; // 山花高度
    const pedimentHalfW = colXs[3] - colXs[0] + colR * 1.5; // 山花底宽

    const pedimentShape = new THREE.Shape();
    pedimentShape.moveTo(-pedimentHalfW, 0);
    pedimentShape.lineTo(pedimentHalfW, 0);
    pedimentShape.lineTo(0, pedimentTopY - pedimentBotY);
    pedimentShape.lineTo(-pedimentHalfW, 0);

    const pedimentGeo = new THREE.ExtrudeGeometry(pedimentShape, {
        depth: 0.5, bevelEnabled: false,
    });
    const pediment = new THREE.Mesh(pedimentGeo, pedimentMat);
    pediment.position.set(
        0, pedimentBotY,
        -(R - 0.3) - 0.1 + 0.25 // 挤出方向默认 +Z，我们要让它往 Z 方向
    );
    pediment.rotation.x = 0; // ExtrudeGeometry 默认在 XY 平面，不需要旋转
    pediment.castShadow = true;
    group.add(pediment);

    // 山花装饰描边（三角形边框）
    const borderShape = new THREE.Shape();
    const inset = 0.35;
    borderShape.moveTo(-pedimentHalfW, 0);
    borderShape.lineTo(pedimentHalfW, 0);
    borderShape.lineTo(0, pedimentTopY - pedimentBotY);
    borderShape.lineTo(-pedimentHalfW + inset * 0.6, 0);
    borderShape.lineTo(0, (pedimentTopY - pedimentBotY) * 0.88);
    borderShape.lineTo(pedimentHalfW - inset * 0.6, 0);
    borderShape.lineTo(-pedimentHalfW, 0);

    const borderGeo = new THREE.ExtrudeGeometry(borderShape, {
        depth: 0.55, bevelEnabled: false,
    });
    const border = new THREE.Mesh(borderGeo, trimMat);
    border.position.copy(pediment.position);
    border.position.z -= 0.05;
    group.add(border);

    // 山花顶部装饰（小雕塑简化：一个三角帽）
    const acro = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 0.8, 8),
        trimMat
    );
    acro.position.set(0, pedimentTopY + 0.4, -(R - 0.3) - 0.1 + 0.25);
    group.add(acro);

    /* =========================================================
       6. SEU LIFE HALL 金色招牌（挂在正门上方）
       ========================================================= */
    const goldTex = makeGoldText('SEU LIFE HALL');
    const signMat = new THREE.MeshBasicMaterial({
        map: goldTex, transparent: true, depthWrite: false,
    });
    const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(9, 2.3),
        signMat
    );
    sign.position.set(0, BASE_H + STORY1 - 0.8, -(R - 0.3) - 0.48);
    group.add(sign);

    /* =========================================================
       7. 八边形其他各面的窗户
       ========================================================= */
    // 在每一面墙上放 2 扇窗（二/三层，上下排列），底层不放（因为底层是实墙 + 门）
    function makeWindow(w, h, frameColor) {
        const g = new THREE.Group();
        const frame = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.25, h + 0.25, 0.12),
            new THREE.MeshStandardMaterial({
                color: frameColor, roughness: 0.5, metalness: 0.3,
            })
        );
        frame.castShadow = true;
        g.add(frame);
        const glass = new THREE.Mesh(
            new THREE.BoxGeometry(w - 0.08, h - 0.08, 0.06),
            glassMat
        );
        glass.position.z = 0.05;
        g.add(glass);
        // 十字窗棱
        const vb = new THREE.Mesh(
            new THREE.BoxGeometry(0.05, h - 0.12, 0.14),
            new THREE.MeshStandardMaterial({ color: C.windowFrame, roughness: 0.5, metalness: 0.3 })
        );
        vb.position.z = 0.07;
        g.add(vb);
        const hb = vb.clone();
        hb.scale.set((w - 0.08) / 0.05, 1, 1);
        hb.rotation.z = Math.PI / 2;
        g.add(hb);
        return g;
    }

    // 8 个面，每面放窗（主立面 -Z 面不放，主立面已经有门和柱了）
    // 每个面朝外方向：法线角度 k*π/4 + π/8（因 group.rotation.y = π/8）
    // 主立面 -Z 的法线角度是 π/2 → 对应 k=0 时：π/8 + rot = π/2 → rot = 3π/8... 不对我再算算
    // 简化：手动列 8 个法线方向（360°/8，从 +Z 顺时针）
    // 8 个面：从 +Z 开始，每次旋转 45° 顺时针
    const faceDirs = [];
    for (let i = 0; i < 8; i++) {
        // 面法线方向（世界坐标），从 +Z 开始顺时针 45°
        const angle = -Math.PI / 2 + i * Math.PI / 4; // 让第 0 面（index 0）的法线朝向 -Z
        faceDirs.push(new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)));
    }

    // 主立面（朝 -Z 的面）不放窗，已经有门和柱了
    faceDirs.forEach((dir, i) => {
        // 跳过主立面（-Z 方向）
        if (dir.z < -0.7 && Math.abs(dir.x) < 0.5) return;

        const faceCenterY = BASE_H + (STORY1 + STORY2 + STORY3) / 2;
        // 面中心到原点的距离（八边形边的中点到中心的距离）
        const faceMidR = R * Math.cos(Math.PI / 8);

        // 在这个面上放 2 扇窗（二层 + 三层），左右各 1
        for (let lvl = 0; lvl < 2; lvl++) {
            const wy = BASE_H + STORY1 + (lvl === 0 ? STORY2 * 0.6 : STORY2 + STORY3 * 0.45);

            // 面的局部坐标：沿面方向 ±3m 各放一扇
            // 面方向向量 = 法线旋转 90° 逆时针（在 XZ 平面）
            const faceTan = new THREE.Vector3(-dir.z, 0, dir.x); // 切向
            const offset = 3.5; // 每扇窗偏离中心的距离

            [-1, 1].forEach(side => {
                const wx = dir.x * faceMidR + faceTan.x * side * offset;
                const wz = dir.z * faceMidR + faceTan.z * side * offset;

                const win = makeWindow(1.2, 2.0, C.windowFrame);
                win.position.set(wx, wy, wz);
                // 让窗的法线方向对齐面的法线
                const targetQ = new THREE.Quaternion();
                targetQ.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir.clone().normalize());
                win.quaternion.copy(targetQ);
                win.castShadow = true;
                group.add(win);
            });
        }
    });

    /* =========================================================
       8. 巨大青铜绿穹窿顶 ★ 最显著特征
       
       穹顶：半球形，半径 ≈ 14，从檐口顶部开始向上
       总高 = 檐高 16.7 + 穹顶高 14 ≈ 30.7（接近 31.2 官方数据）
       
       穹顶下方有一个圆形"鼓座"（drum）连接檐口
       ========================================================= */
    const EAVE_TOP_Y = EAVE_Y + 0.45; // 檐口顶部（加了 0.45 高的檐口）

    // 鼓座（Drum）：连接檐口的圆柱
    const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(R - 0.6, R - 0.3, 2.2, 16, 1),
        wallMat
    );
    drum.position.y = EAVE_TOP_Y + 1.1;
    drum.castShadow = true; drum.receiveShadow = true;
    group.add(drum);

    // 鼓座顶部装饰带（金属）
    const drumTopBand = new THREE.Mesh(
        new THREE.CylinderGeometry(R - 0.2, R - 0.3, 0.3, 16),
        trimMat
    );
    drumTopBand.position.y = EAVE_TOP_Y + 2.2 + 0.15;
    drumTopBand.castShadow = true;
    group.add(drumTopBand);

    // ★ 青铜绿穹窿顶（半球 + 顶部小尖塔 Finial）
    const domeR = 14.5;
    const domeBaseY = EAVE_TOP_Y + 2.5; // 穹顶底部位置（半球下沿）

    const domeGeo = new THREE.SphereGeometry(domeR, 48, 24,
        0, Math.PI * 2, 0, Math.PI / 2); // 只取上半球
    const dome = new THREE.Mesh(domeGeo, copperDomeMat);
    dome.position.y = domeBaseY;
    dome.castShadow = true;
    group.add(dome);

    // 穹顶底部金属环（青铜装饰圈）
    const domeRing = new THREE.Mesh(
        new THREE.TorusGeometry(domeR, 0.18, 16, 72),
        copperRingMat
    );
    domeRing.rotation.x = Math.PI / 2;
    domeRing.position.y = domeBaseY;
    group.add(domeRing);

    // 穹顶尖塔 Finial（顶部装饰）
    const finialGroup = new THREE.Group();

    // 基座球
    const finialBase = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 16, 12),
        copperRingMat
    );
    finialBase.position.y = domeR;
    finialGroup.add(finialBase);

    // 尖锥
    const finialSpire = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 1.8, 12),
        copperRingMat
    );
    finialSpire.position.y = domeR + 1.1;
    finialGroup.add(finialSpire);

    // 小圆盘装饰
    for (let i = 0; i < 2; i++) {
        const fDisk = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28 + i * 0.06, 0.28 + i * 0.06, 0.06, 16),
            copperRingMat
        );
        fDisk.position.y = domeR + 0.3 + i * 0.5;
        finialGroup.add(fDisk);
    }

    finialGroup.position.y = domeBaseY;
    group.add(finialGroup);

    /* =========================================================
       9. 主立面台阶（3 排踏）
       ========================================================= */
    const stepW = totalDoorW + 4; // 台阶宽略大于门
    const stepD = 4.8;            // 台阶总深
    const steps = 3;

    for (let i = 0; i < steps; i++) {
        const sw = stepW + i * 0.8;
        const sd = stepD / steps;
        const step = new THREE.Mesh(
            new THREE.BoxGeometry(sw, 0.22, sd),
            stoneMat
        );
        step.position.set(
            0,
            BASE_H + 0.22 * i + 0.11,
            -(R - 0.3) - 0.1 - 0.15 - (stepD / steps) * (i + 0.5)
        );
        step.castShadow = true; step.receiveShadow = true;
        group.add(step);

        // 前缘深色线
        const edge = new THREE.Mesh(
            new THREE.BoxGeometry(sw, 0.02, 0.05),
            new THREE.MeshStandardMaterial({ color: 0x4a3a20, roughness: 0.5, metalness: 0.1 })
        );
        edge.position.set(
            0,
            step.position.y - 0.08,
            step.position.z - sd / 2 + 0.02
        );
        group.add(edge);
    }

    /* =========================================================
       10. 入口壁灯（柔和金色点缀）
       ========================================================= */
    [-1, 1].forEach(side => {
        const lampGroup = new THREE.Group();
        const socket = new THREE.Mesh(
            new THREE.CylinderGeometry(0.1, 0.12, 0.3, 14),
            new THREE.MeshStandardMaterial({
                color: C.goldAccent, roughness: 0.3, metalness: 0.9,
            })
        );
        socket.position.y = 0.15;
        lampGroup.add(socket);

        const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.22, 14, 10),
            new THREE.MeshStandardMaterial({
                color: 0xffd48a, emissive: 0xffd48a,
                emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.1,
            })
        );
        bulb.position.y = 0.42;
        lampGroup.add(bulb);

        // 放在正门两侧
        lampGroup.position.set(
            side * (totalDoorW / 2 + 0.6),
            BASE_H + STORY1 - 1.5,
            -(R - 0.3) - 0.4
        );
        lampGroup.castShadow = false;
        group.add(lampGroup);

        // 跟随场景的点光源（不跟随 group 旋转，直接加到 scene）
        const pl = new THREE.PointLight(0xffd48a, 1.0, 8, 2);
        pl.position.copy(lampGroup.position);
        pl.position.y += 0.42;
        scene.add(pl);
    });

    // 让整个 group 回到正八边形中心位置
    // （group.rotation.y 已经设为 π/8 让 -Z 面正对前方）

    return group;
}

/* =====================================================
   环境装饰：树木（固定随机种子）
   ===================================================== */
function createEnvironment(scene) {
    const rng = mulberry32(42);
    const count = 48;
    for (let i = 0; i < count; i++) {
        const angle = (rng() * 260 - 130) * Math.PI / 180; // -130° ~ 130°（避开正前方 -Z 的 ±50°）
        const dist = 32 + rng() * 55;
        const x = Math.sin(angle) * dist;
        const z = Math.cos(angle) * dist - 5;
        if (Math.abs(x) < 22 && Math.abs(z) < 22) continue;
        scene.add(createTree(x, z, 0.7 + rng() * 0.8, rng));
    }
    // 远景天际线几棵大树
    [[-35,-38,1.5],[-12,-48,1.8],[18,-52,1.6],[35,-40,1.4],[-45,-22,1.3],[48,-25,1.3]]
        .forEach(([x,z,s]) => scene.add(createTree(x, z, s, rng)));
}

function createTree(x, z, scale, rng) {
    const g = new THREE.Group();

    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.34, 2.2, 8),
        new THREE.MeshStandardMaterial({
            color: 0x4a3820, roughness: 0.95,
        })
    );
    trunk.position.y = 1.1;
    trunk.castShadow = true; trunk.receiveShadow = true;
    g.add(trunk);

    // 3 层圆锥树冠，层次丰富
    const crownColors = [0x355a28, 0x4a7530, 0x5a8842];
    crownColors.forEach((col, i) => {
        const crown = new THREE.Mesh(
            new THREE.ConeGeometry(1.35 - i * 0.32, 2.8 - i * 0.6, 10),
            new THREE.MeshStandardMaterial({
                color: col, roughness: 0.85, metalness: 0.0,
            })
        );
        crown.position.y = 2.2 + i * 0.9 + (2.8 - i * 0.6) / 2;
        crown.castShadow = true;
        g.add(crown);
    });

    g.position.set(x, 0, z);
    g.scale.setScalar(scale);
    g.rotation.y = rng() * Math.PI * 2;
    return g;
}

function mulberry32(seed) {
    return function () {
        let t = (seed += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/* =====================================================
   灯光（与之前一致，柔和暖色为主）
   ===================================================== */
function setupLights(scene) {
    const hemi = new THREE.HemisphereLight(0x6890c8, 0x3a4a2a, 0.48);
    scene.add(hemi);

    const amb = new THREE.AmbientLight(0xfff0d8, 0.28);
    scene.add(amb);

    // 主太阳光（暖色，较高斜角）
    const sun = new THREE.DirectionalLight(0xffe2a8, 1.4);
    sun.position.set(45, 70, 35);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.left = -70;
    sun.shadow.camera.right = 70;
    sun.shadow.camera.top = 70;
    sun.shadow.camera.bottom = -70;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 250;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);

    // 冷色补光
    const fill = new THREE.DirectionalLight(0x7a9fcc, 0.35);
    fill.position.set(-35, 28, -15);
    scene.add(fill);

    // 建筑正面柔光灯
    const frontWash = new THREE.DirectionalLight(0xfff0c8, 0.5);
    frontWash.position.set(0, 15, 40);
    scene.add(frontWash);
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
