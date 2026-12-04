/* =====================================================
   SEU Life Hall · hall.js
   Phase 3（新方案）· 东南大学四牌楼大礼堂正面复刻
   
   参考照片：ref-a.jpg（history.seu.edu.cn）
   建筑规格：
     · 英国公和洋行 设计 · 1931 竣工 · 1965 两翼加建
     · 正八边形平面 · 水刷石外墙
     · 4 根爱奥尼柱 + 三角顶山花（小尺寸）
     · 底层三门并立 · 3 排踏道
     · 青铜绿穹窿顶（半球 + 顶装饰圈，无尖塔）
     · 总高 31.2m · 檐高约 17m
     · 两翼：左右各 3 层教室（1965 杨廷宝设计）
     · 涌泉池（百年校庆，主轴线前方）
   
   ===================================================== */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ---------- 颜色常量（统一管理）---------- */
const C = {
    wallStucco:  0xe8e4d6,   // 水刷石主色（浅米灰）
    wallShadow:  0xc8c2ae,   // 水刷石阴影面
    wallTrim:    0x9a8f70,   // 装饰线条（暖棕灰）
    columnIvory: 0xf0ebdc,   // 柱身象牙白
    columnBase:  0xbba880,   // 柱础暖棕
    columnCap:   0xd8cca8,   // 柱头稍深
    doorBrown:   0x2a1a10,   // 深棕木门
    doorFrame:   0x5a4228,   // 门框
    stoneDoor:   0xd6d0b8,   // 假石窗套（浅石材）
    windowPane:  0x8898b4,   // 玻璃
    copperPatina:0x4a6a5a,   // 铜绿主色
    copperHi:    0x6e8e7a,   // 铜绿高光
    copperBrown: 0x3a4a3a,   // 铜绿阴影
    copperTop:   0x8a7050,   // 穹顶顶部装饰圈（铜棕）
    pediment:    0x4a5870,   // 山花（深蓝灰）
    stepStone:   0x9a8a6e,   // 台阶石材
    trimBronze:  0x7a6a48,   // 青铜装饰
    fountainWater: 0x3a7ab0, // 涌泉池水
    fountainEdge: 0xa89a7a,  // 池石材围边
    fountainMetal:0xbbaa80,  // 喷柱金属
};


/* ---------- 建筑尺寸参数（m）----------
   总高 31.2m 口径：檐高 18.0 + 鼓座 2.0 + 穹顶 11.2 = 31.2 
*/
const D = {
    R: 16,
    BASE_H: 0.8,
    L1: 5.0,
    L2: 5.5,
    L3: 6.7,
    eaveY: 0.8 + 5.0 + 5.5 + 6.7,
    drumH: 2.0,
    domeR: 11.2,
};/* ---------- 全局 ---------- */
let scene, camera, renderer, controls;

/* =====================================================
   启动入口
   ===================================================== */
init();
animate();

function init() {
    scene = new THREE.Scene();

    // 相机：正面稍高视角，完整看到穹顶 + 两翼 + 柱廊
    camera = new THREE.PerspectiveCamera(
        42, window.innerWidth / window.innerHeight, 0.5, 2000
    );
    camera.position.set(0, 22, 58);
    camera.lookAt(0, 12, 0);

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
    renderer.toneMappingExposure = 1.18;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // OrbitControls：严格限制在正面 ±10°
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 28;
    controls.maxDistance = 110;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    // ★ 旋转限制：只允许正面 ±10°
    controls.minAzimuthAngle = -Math.PI / 18;   // -10°
    controls.maxAzimuthAngle =  Math.PI / 18;   // +10°
    controls.target.set(0, 12, 0);

    // 天空 + 地面 + 涌泉池 + 建筑 + 环境 + 灯光
    scene.add(createSkyDome());
    scene.add(createGround());

    // 建筑组（整体旋转让正八边形的一条边朝 -Z 正面）
    const building = new THREE.Group();
    building.rotation.y = Math.PI / 8;

    // 10 个独立组件按依赖顺序组装
    building.add(createMainBody());
    building.add(createDrum());
    building.add(createDome());
    building.add(createDomeTopRing());
    building.add(createPediment());
    building.add(createIonicColonnade());
    building.add(createEntrances());
    building.add(createFrontWindows());
    building.add(createWings());
    building.add(createStairs());
    scene.add(building);

    // 涌泉池（独立，不跟随建筑旋转）
    scene.add(createFountain());
    // 地面装饰
    scene.add(createApproachPath());
    createEnvironment(scene);
    setupLights(scene);

    // UI 交互
    document.getElementById('btn-enter-hall').addEventListener('click', () => {
        document.body.classList.add('page-fade-out');
        setTimeout(() => window.location.href = 'gesture-test.html', 400);
    });

    // 自动旋转（用户首次交互后停止）
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.35;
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
        '%c SEU Life Hall %c 东大礼堂 · 正面复刻版 Ready ',
        'background:#0a1a40;color:#e6c06a;font-weight:bold;padding:4px 8px;border-radius:4px;',
        'background:#2a4a2a;color:#9ad2a0;padding:4px 8px;border-radius:4px;'
    );
}

/* =====================================================
   天空 + 地面（程序化纹理）
   ===================================================== */
function createSkyDome() {
    const tex = makeSkyTex();
    const m = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, depthWrite: false }));
    m.renderOrder = -2;
    return m;
}
function makeSkyTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 2; cvs.height = 1024;
    const ctx = cvs.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0.00, '#061830');
    g.addColorStop(0.45, '#1a3a66');
    g.addColorStop(0.75, '#2f5a90');
    g.addColorStop(1.00, '#4a7ab0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 2, 1024);
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

function createGround() {
    const g = new THREE.Group();

    // 草坪（圆形 200m）
    const grassTex = makeGrassTex();
    grassTex.repeat.set(40, 40);
    grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
    const ground = new THREE.Mesh(
        new THREE.CircleGeometry(200, 56),
        new THREE.MeshStandardMaterial({ map: grassTex, color: 0xffffff, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    g.add(ground);

    // 中心圆形广场（铺石）
    const plazaTex = makeStoneTex();
    plazaTex.repeat.set(6, 6);
    plazaTex.wrapS = plazaTex.wrapT = THREE.RepeatWrapping;
    const plaza = new THREE.Mesh(
        new THREE.CircleGeometry(30, 48),
        new THREE.MeshStandardMaterial({ map: plazaTex, color: 0xffffff, roughness: 0.88 })
    );
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.y = 0.03;
    plaza.receiveShadow = true;
    g.add(plaza);

    return g;
}

function createApproachPath() {
    const g = new THREE.Group();
    const tex = makeStoneTex();
    tex.repeat.set(1, 5);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.9 });
    [-7, 7].forEach(xo => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(4, 65), mat);
        p.rotation.x = -Math.PI / 2;
        p.position.set(xo, 0.04, -55);
        p.receiveShadow = true;
        g.add(p);
    });
    return g;
}

/* ---------- 程序化纹理 ---------- */
function makeGrassTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 256; cvs.height = 256;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#4d7838'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
        const x = Math.random() * 256, y = Math.random() * 256;
        const s = Math.random();
        ctx.fillStyle = s < 0.4 ? `rgba(80,120,55,${Math.random()*0.4+0.2})`
                      : s < 0.8 ? `rgba(110,155,70,${Math.random()*0.35+0.15})`
                                : `rgba(50,75,40,${Math.random()*0.3+0.1})`;
        ctx.beginPath(); ctx.arc(x, y, Math.random() * 1.2 + 0.2, 0, Math.PI*2); ctx.fill();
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
            ctx.strokeRect(x+1, y+1, bw-2, bh-2);
            ctx.fillStyle = `rgba(${Math.random()*20-10},${Math.random()*20-10},${Math.random()*15-8},0.15)`;
            ctx.fillRect(x+2, y+2, bw-4, bh-4);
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

/* ---------- 水刷石纹理（主墙材质）---------- */
function makeStuccoTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 256; cvs.height = 256;
    const ctx = cvs.getContext('2d');
    // 底色：暖灰白
    ctx.fillStyle = '#e8e4d6';
    ctx.fillRect(0, 0, 256, 256);
    // 小石粒（水刷石特征）
    for (let i = 0; i < 6000; i++) {
        const x = Math.random() * 256, y = Math.random() * 256;
        const r = Math.random() * 1.8 + 0.3;
        const shade = Math.random();
        let col;
        if (shade < 0.5)      col = `rgba(210,205,185,${Math.random()*0.6+0.2})`;
        else if (shade < 0.8) col = `rgba(240,235,220,${Math.random()*0.4+0.2})`;
        else                  col = `rgba(160,155,135,${Math.random()*0.5+0.2})`;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
    }
    // 表面微妙斑驳
    for (let i = 0; i < 120; i++) {
        const x = Math.random() * 256, y = Math.random() * 256;
        ctx.fillStyle = `rgba(${Math.random()*30-15},${Math.random()*30-15},${Math.random()*20-10},${Math.random()*0.12})`;
        ctx.beginPath(); ctx.arc(x, y, Math.random()*18+4, 0, Math.PI*2); ctx.fill();
    }
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    return t;
}

/* ---------- 铜皮纹理（穹顶材质）---------- */
function makeCopperTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 512; cvs.height = 512;
    const ctx = cvs.getContext('2d');
    // 底色：铜绿主色
    ctx.fillStyle = '#4a6a5a';
    ctx.fillRect(0, 0, 512, 512);
    // 铜皮拼贴缝（网格）
    for (let y = 0; y < 512; y += 32) {
        for (let x = 0; x < 512; x += 64) {
            ctx.strokeStyle = 'rgba(30,45,35,0.6)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 0.5, y + 0.5, 63, 31);
        }
    }
    // 铜锈斑驳（绿 / 棕 / 青）
    for (let i = 0; i < 8000; i++) {
        const x = Math.random() * 512, y = Math.random() * 512;
        const r = Math.random() * 3 + 0.5;
        const shade = Math.random();
        let col, a;
        if (shade < 0.35) {
            col = '#6a8a75'; a = Math.random() * 0.5 + 0.2;
        } else if (shade < 0.6) {
            col = '#3a5a4a'; a = Math.random() * 0.6 + 0.25;
        } else if (shade < 0.85) {
            col = '#2e4a3a'; a = Math.random() * 0.5 + 0.15;
        } else {
            col = '#8a7050'; a = Math.random() * 0.35 + 0.1; // 金属棕（新鲜铜）
        }
        ctx.fillStyle = col;
        ctx.globalAlpha = a;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 高光斑点
    for (let i = 0; i < 400; i++) {
        const x = Math.random() * 512, y = Math.random() * 512;
        ctx.fillStyle = `rgba(160,190,170,${Math.random()*0.2+0.05})`;
        ctx.beginPath(); ctx.arc(x, y, Math.random()*6+1, 0, Math.PI*2); ctx.fill();
    }
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* =====================================================
   1. 主体建筑（正八边形墙身 + 基台 + 腰线 + 檐口）
   尺寸参数见文件顶部 const D
   ===================================================== */
function createMainBody() {
    const g = new THREE.Group();

    // 材质
    const stuccoTex = makeStuccoTex();
    stuccoTex.repeat.set(3, 3);
    const wallMat = new THREE.MeshStandardMaterial({
        map: stuccoTex, color: 0xffffff, roughness: 0.88, metalness: 0.0,
    });
    const baseMat = new THREE.MeshStandardMaterial({
        color: C.wallTrim, roughness: 0.85, metalness: 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
        color: C.trimBronze, roughness: 0.4, metalness: 0.5,
    });
    const eaveMat = new THREE.MeshStandardMaterial({
        color: '#a89a7a', roughness: 0.45, metalness: 0.35,
    });

    // 基台（两层台阶式）
    const step1 = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R + 1.0, D.R + 1.0, 0.25, 8, 1),
        baseMat
    );
    step1.position.y = 0.125;
    step1.castShadow = true; step1.receiveShadow = true;
    g.add(step1);

    const step2 = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R + 0.4, D.R + 0.4, 0.25, 8, 1),
        baseMat
    );
    step2.position.y = 0.375;
    g.add(step2);

    // 主基台
    const base = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R, D.R, D.BASE_H, 8, 1),
        baseMat
    );
    base.position.y = D.BASE_H / 2;
    base.castShadow = true; base.receiveShadow = true;
    g.add(base);

    // 主体墙身（通高 3 层）
    const bodyH = D.L1 + D.L2 + D.L3; // 17.2
    const body = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R - 0.2, D.R - 0.2, bodyH, 8, 1),
        wallMat
    );
    body.position.y = D.BASE_H + bodyH / 2;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);

    // 腰线（每层之间装饰带，共 2 条）
    [D.L1, D.L1 + D.L2].forEach(h => {
        const band = new THREE.Mesh(
            new THREE.CylinderGeometry(D.R - 0.05, D.R - 0.05, 0.18, 8, 1),
            trimMat
        );
        band.position.y = D.BASE_H + h;
        band.castShadow = true;
        g.add(band);
    });

    // 檐口（厚实、突出一圈）
    const eave = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R + 0.55, D.R - 0.1, 0.55, 8, 1),
        eaveMat
    );
    eave.position.y = D.eaveY + 0.275;
    eave.castShadow = true;
    g.add(eave);

    // 檐口下方装饰线（金属）
    const eaveBand = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R + 0.08, D.R + 0.08, 0.08, 8, 1),
        trimMat
    );
    eaveBand.position.y = D.eaveY - 0.04;
    g.add(eaveBand);

    return g;
}

/* =====================================================
   2. 鼓座（Drum）—— 连接檐口和穹顶的圆柱
   ===================================================== */
function createDrum() {
    const stuccoTex = makeStuccoTex();
    stuccoTex.repeat.set(1, 1);
    const mat = new THREE.MeshStandardMaterial({
        map: stuccoTex, color: 0xffffff, roughness: 0.85,
    });
    const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R - 0.8, D.R - 0.5, D.drumH, 16, 1),
        mat
    );
    drum.position.y = D.eaveY + D.drumH / 2;
    drum.castShadow = true; drum.receiveShadow = true;
    return drum;
}

/* =====================================================
   3. 穹顶（半球，铜绿金属质感，有拼贴缝纹理）
   ===================================================== */
function createDome() {
    const copperTex = makeCopperTex();
    const mat = new THREE.MeshStandardMaterial({
        map: copperTex,
        color: 0xffffff,
        roughness: 0.55,
        metalness: 0.85,
        emissive: 0x081814,
        emissiveIntensity: 0.08,
    });

    // 半球（只取上半球）
    const geo = new THREE.SphereGeometry(D.domeR, 48, 24,
        0, Math.PI * 2, 0, Math.PI / 2);
    const dome = new THREE.Mesh(geo, mat);
    dome.position.y = D.eaveY + D.drumH;
    dome.castShadow = true;
    return dome;
}

/* =====================================================
   4. 穹顶顶部装饰圈（没有尖塔！只有一圈铜棕装饰）
   ===================================================== */
function createDomeTopRing() {
    const g = new THREE.Group();

    const mat = new THREE.MeshStandardMaterial({
        color: C.copperTop, roughness: 0.4, metalness: 0.8,
    });

    // 顶部金属圈（穹顶收口处）
    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(D.domeR, 0.22, 12, 64),
        mat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = D.eaveY + D.drumH;
    g.add(ring);

    // 顶部金属装饰条（穹顶下沿一圈）
    const bottomRing = new THREE.Mesh(
        new THREE.TorusGeometry(D.domeR * 0.55, 0.12, 10, 48),
        mat
    );
    bottomRing.rotation.x = Math.PI / 2;
    bottomRing.position.y = D.eaveY + D.drumH + D.domeR * 0.83;
    g.add(bottomRing);

    // 穹顶正顶部的扁平圆盘装饰（ref-a.jpg 可见顶部有一圈装饰）
    const topDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.8, 0.15, 16),
        mat
    );
    topDisc.position.y = D.eaveY + D.drumH + D.domeR - 0.05;
    g.add(topDisc);

    return g;
}

/* =====================================================
   5. 三角形山花（檐口之上，柱廊之间的小三角）
   官方"檐口之上做山花"，位置在檐口上方、穹顶下方
   
   山花底宽 = 4 根柱间距之和 + 两侧扩展
   山花高 ≈ 底宽的 0.3
   ===================================================== */
function createPediment() {
    const g = new THREE.Group();

    // 山花底宽：4 根柱分布在 ±5.5 范围内 → 底宽 ≈ 13
    const pw = 13;
    const ph = pw * 0.28; // 三角高度

    const pedMat = new THREE.MeshStandardMaterial({
        color: C.pediment, roughness: 0.45, metalness: 0.25,
    });

    const shape = new THREE.Shape();
    shape.moveTo(-pw / 2, 0);
    shape.lineTo( pw / 2, 0);
    shape.lineTo( 0, ph);
    shape.lineTo(-pw / 2, 0);

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.5, bevelEnabled: false,
    });
    const ped = new THREE.Mesh(geo, pedMat);

    // 山花放在 檐口之上 + 鼓座下方 之间
    const pedY = D.eaveY + 0.15;
    ped.position.set(0, pedY, -(D.R - 0.2) - 0.25);
    ped.castShadow = true;
    g.add(ped);

    // 山花装饰边框（三角形轮廓）
    const borderShape = new THREE.Shape();
    const ins = 0.3;
    borderShape.moveTo(-pw / 2, 0);
    borderShape.lineTo( pw / 2, 0);
    borderShape.lineTo( 0, ph);
    borderShape.lineTo( pw / 2 - ins, 0.02);
    borderShape.lineTo( 0, ph * 0.88);
    borderShape.lineTo(-pw / 2 + ins, 0.02);
    borderShape.lineTo(-pw / 2, 0);

    const borderGeo = new THREE.ExtrudeGeometry(borderShape, {
        depth: 0.55, bevelEnabled: false,
    });
    const border = new THREE.Mesh(borderGeo,
        new THREE.MeshStandardMaterial({
            color: C.trimBronze, roughness: 0.35, metalness: 0.6,
        })
    );
    border.position.copy(ped.position);
    border.position.z -= 0.06;
    g.add(border);

    // 山花中央装饰（一个盾徽占位，简单圆球即可）
    const centralDeco = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 16, 12),
        new THREE.MeshStandardMaterial({
            color: C.copperTop, roughness: 0.3, metalness: 0.8,
        })
    );
    centralDeco.position.set(0, pedY + ph * 0.45, -(D.R - 0.2) - 0.55);
    g.add(centralDeco);

    return g;
}

/* =====================================================
   6. 爱奥尼柱廊（4 根）
   
   爱奥尼柱特征：
     · 24 条垂直凹槽 fluting
     · 柱头有一对涡卷 volute
     · 圆形柱础（两层圆盘）
   
   简化实现：
     · 柱身用 CylinderGeometry（fluting 通过高分辨率 + 高光近似）
     · 柱头涡卷用两个 SphereGeometry 在扁圆盘两侧
     · 柱础两层 CylinderGeometry
   
   4 根柱位置：等间距分布在正立面 ±5.5 范围
   柱底：二层地板 (= BASE_H + L1)
   柱顶：檐口下方 (= eaveY - 0.3)
   ===================================================== */
function createIonicColonnade() {
    const g = new THREE.Group();

    const colR = 0.55;
    const colBotY = D.BASE_H + D.L1 + 0.05;    // 柱底
    const colTopY = D.eaveY - 0.3;             // 柱顶
    const colH = colTopY - colBotY;             // ≈ 12.65

    // 4 根柱 X 位置（等间距）
    const colXs = [-5.5, -1.83, 1.83, 5.5];

    const colMat = new THREE.MeshStandardMaterial({
        color: C.columnIvory, roughness: 0.55, metalness: 0.05,
    });
    const baseMat = new THREE.MeshStandardMaterial({
        color: C.columnBase, roughness: 0.55, metalness: 0.15,
    });
    const capMat = new THREE.MeshStandardMaterial({
        color: C.columnCap, roughness: 0.45, metalness: 0.25,
    });

    colXs.forEach(cx => {
        const cg = new THREE.Group();

        // 柱础：两层圆盘
        const base1 = new THREE.Mesh(
            new THREE.CylinderGeometry(colR * 1.7, colR * 1.7, 0.2, 28),
            baseMat
        );
        base1.position.y = 0.1;
        base1.castShadow = true;
        cg.add(base1);

        const base2 = new THREE.Mesh(
            new THREE.CylinderGeometry(colR * 1.35, colR * 1.4, 0.14, 28),
            baseMat
        );
        base2.position.y = 0.27;
        cg.add(base2);

        // 柱身（24 条凹槽：用 CylinderGeometry + 高光模拟 fluting）
        // 高分辨率 CylinderGeometry 自然有分段，配合高光近似凹槽阴影
        const shaftGeo = new THREE.CylinderGeometry(colR * 0.98, colR * 1.0, colH - 0.9, 24, 1);
        const shaft = new THREE.Mesh(shaftGeo, colMat);
        shaft.position.y = 0.42 + (colH - 0.9) / 2;
        shaft.castShadow = true; shaft.receiveShadow = true;
        cg.add(shaft);

        // 柱身顶部装饰环
        const topRing = new THREE.Mesh(
            new THREE.TorusGeometry(colR * 1.02, 0.05, 10, 36),
            capMat
        );
        topRing.rotation.x = Math.PI / 2;
        topRing.position.y = 0.42 + colH - 0.9 - 0.05;
        cg.add(topRing);

        // 柱头：扁圆盘 + 涡卷
        const capDisc = new THREE.Mesh(
            new THREE.CylinderGeometry(colR * 2.0, colR * 1.2, 0.28, 24),
            capMat
        );
        capDisc.position.y = 0.42 + colH - 0.02;
        capDisc.castShadow = true;
        cg.add(capDisc);

        // ★ 爱奥尼涡卷（两个小球 + 两侧小圆柱模拟卷起来的柱头）
        [-1, 1].forEach(vx => {
            const v1 = new THREE.Mesh(
                new THREE.SphereGeometry(0.18, 18, 12),
                new THREE.MeshStandardMaterial({
                    color: C.columnBase, roughness: 0.45, metalness: 0.3,
                })
            );
            v1.position.set(vx * colR * 1.75, 0.42 + colH - 0.02, 0);
            cg.add(v1);

            // 涡卷旁边的装饰小圆柱（增加层次）
            const v2 = new THREE.Mesh(
                new THREE.CylinderGeometry(0.07, 0.07, 0.4, 12),
                capMat
            );
            v2.position.set(vx * colR * 1.15, 0.42 + colH + 0.14, 0);
            v2.castShadow = true;
            cg.add(v2);
        });

        // 放置柱组
        cg.position.set(cx, colBotY, -(D.R - 0.2) - 0.12);
        g.add(cg);
    });

    // 柱顶檐梁（连接 4 根柱头）
    const beam = new THREE.Mesh(
        new THREE.BoxGeometry(colXs[3] - colXs[0] + 3.0, 0.35, 0.6),
        new THREE.MeshStandardMaterial({
            color: C.columnCap, roughness: 0.4, metalness: 0.3,
        })
    );
    beam.position.set(
        (colXs[0] + colXs[3]) / 2,
        colTopY + 0.18,
        -(D.R - 0.2) - 0.1
    );
    beam.castShadow = true;
    g.add(beam);

    // 檐梁上方的金属装饰线
    const beamTrim = new THREE.Mesh(
        new THREE.BoxGeometry(colXs[3] - colXs[0] + 3.2, 0.06, 0.65),
        new THREE.MeshStandardMaterial({
            color: C.trimBronze, roughness: 0.3, metalness: 0.7,
        })
    );
    beamTrim.position.set(
        beam.position.x, beam.position.y + 0.22, beam.position.z
    );
    g.add(beamTrim);

    return g;
}

/* =====================================================
   7. 三个入口（底层，三门并立）
   
   底层高度 L1 = 5.0m
   门底：D.BASE_H + 0.2
   门顶：D.BASE_H + L1 - 0.3
   
   3 扇门等间距，与 4 根柱的布置错开（门在柱之间的空档下方）
   ===================================================== */
function createEntrances() {
    const g = new THREE.Group();

    const doorBot = D.BASE_H + 0.2;
    const doorTop = D.BASE_H + D.L1 - 0.3;
    const doorH = doorTop - doorBot;

    const doorW = 1.3;           // 每扇门宽
    const doorGap = 0.4;         // 门之间墙体宽
    const totalW = 3 * doorW + 2 * doorGap;

    // 3 扇门的 X 位置（居中对称）
    const doorXs = [-totalW / 2 + doorW / 2,
                    -doorW / 2 - doorGap / 2 + doorW + doorGap + doorW / 2,
                     totalW / 2 - doorW / 2];
    // 简化：直接 -2.1, 0, 2.1
    doorXs.splice(0, doorXs.length, -2.1, 0, 2.1);

    const frameMat = new THREE.MeshStandardMaterial({
        color: C.doorFrame, roughness: 0.5, metalness: 0.4,
    });
    const doorMat = new THREE.MeshStandardMaterial({
        color: C.doorBrown, roughness: 0.55, metalness: 0.08,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
        color: C.stoneDoor, roughness: 0.75, metalness: 0.0,
    });

    doorXs.forEach((dx, i) => {
        // 单扇门的石材门套（门框+假石窗套同材质）
        const doorUnit = new THREE.Group();

        // 门套（比门大一圈的石材）
        const stoneSurround = new THREE.Mesh(
            new THREE.BoxGeometry(doorW + 0.4, doorH + 0.4, 0.35),
            stoneMat
        );
        stoneSurround.position.set(0, doorH / 2, 0);
        stoneSurround.castShadow = true;
        doorUnit.add(stoneSurround);

        // 金属门框
        const frame = new THREE.Mesh(
            new THREE.BoxGeometry(doorW + 0.15, doorH + 0.05, 0.3),
            frameMat
        );
        frame.position.set(0, doorH / 2, -0.05);
        doorUnit.add(frame);

        // 门扇
        const door = new THREE.Mesh(
            new THREE.BoxGeometry(doorW - 0.08, doorH - 0.1, 0.2),
            doorMat
        );
        door.position.set(0, doorH / 2, -0.22);
        door.castShadow = true;
        doorUnit.add(door);

        // 金属门把手
        const handleMat = new THREE.MeshStandardMaterial({
            color: '#ffd48a', roughness: 0.2, metalness: 0.95,
        });
        [-0.3, 0.3].forEach((hx, hhi) => {
            const h = new THREE.Mesh(
                new THREE.SphereGeometry(0.06, 14, 10),
                handleMat
            );
            h.position.set(hx, doorH / 2 - 0.2, -0.32);
            doorUnit.add(h);
        });

        // 门上方半圆金属拱饰
        const archMat = new THREE.MeshStandardMaterial({
            color: C.trimBronze, roughness: 0.35, metalness: 0.6,
        });
        const arch = new THREE.Mesh(
            new THREE.TorusGeometry(doorW / 2 + 0.04, 0.06, 8, 20, Math.PI),
            archMat
        );
        arch.rotation.z = Math.PI;
        arch.position.set(0, doorH - 0.02, -0.1);
        doorUnit.add(arch);

        // 放置门组
        doorUnit.position.set(
            dx, doorBot, -(D.R - 0.2) - 0.175
        );
        g.add(doorUnit);
    });

    return g;
}

/* =====================================================
   8. 正立面窗户（假石窗套 + 窗洞 + 玻璃）
   
   分布：二层和三层各一排，左右对称
   避开被柱廊遮挡的位置（窗户应该在柱廊背后的墙上，或者在两翼）
   实际上：ref-a.jpg 看起来二三层正立面是柱廊（柱廊后是墙+窗）
   简化方案：在两翼做窗户，主体正面柱廊背后的墙不挖窗（柱廊遮住了）
   ===================================================== */
function createFrontWindows() {
    const g = new THREE.Group();

    const stoneMat = new THREE.MeshStandardMaterial({
        color: C.stoneDoor, roughness: 0.75, metalness: 0.0,
    });
    const frameMat = new THREE.MeshStandardMaterial({
        color: '#4a3820', roughness: 0.5, metalness: 0.3,
    });
    const glassMat = new THREE.MeshStandardMaterial({
        color: C.windowPane, roughness: 0.05, metalness: 0.85,
        emissive: 0x1a2538, emissiveIntensity: 0.18,
    });

    function makeWin(w, h) {
        const wg = new THREE.Group();
        // 假石窗套（外层）
        const stone = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.35, h + 0.35, 0.3),
            stoneMat
        );
        wg.add(stone);
        // 窗框（内层）
        const frame = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.22),
            frameMat
        );
        frame.position.z = -0.05;
        wg.add(frame);
        // 玻璃
        const glass = new THREE.Mesh(
            new THREE.BoxGeometry(w - 0.06, h - 0.06, 0.06),
            glassMat
        );
        glass.position.z = -0.1;
        wg.add(glass);
        // 十字窗棱
        const vb = new THREE.Mesh(
            new THREE.BoxGeometry(0.04, h - 0.1, 0.24),
            frameMat
        );
        vb.position.z = -0.05;
        wg.add(vb);
        const hb = new THREE.Mesh(
            new THREE.BoxGeometry(w - 0.1, 0.04, 0.24),
            frameMat
        );
        hb.position.z = -0.05;
        wg.add(hb);
        return wg;
    }

    // 主立面：柱廊背后不挖窗（柱廊挡住了）
    // 两翼：各 3 层，每层 2 扇窗
    // 两翼的位置在 createWings 里已经确定，窗户应该在两翼的正面
    // 我们等 createWings 创建好两翼墙体后，从 wing 代码里加窗

    return g; // 先返回空，窗户在 createWings 里做
}

/* =====================================================
   9. 两翼建筑（1965 杨廷宝加建 · 各 3 层）
   
   ref-a.jpg 清晰可见主体两侧有独立翼楼，各 3 层
   两翼稍低于主体，风格统一（水刷石外墙）
   两翼有前退关系（比主体略靠后）
   ===================================================== */
function createWings() {
    const g = new THREE.Group();

    const wingW = 5.5;      // 每层宽度
    const wingD = 3.8;      // 翼楼进深
    const wingH = D.L2 + D.L3 + 0.3; // ≈ 12.5（二层 + 三层高度）
    const wingBaseY = D.BASE_H + D.L1; // 从二层地板开始（避开底层门）
    const wingY = wingBaseY + wingH / 2;

    const stuccoTex = makeStuccoTex();
    stuccoTex.repeat.set(1, 1);
    const wallMat = new THREE.MeshStandardMaterial({
        map: stuccoTex, color: 0xffffff, roughness: 0.88,
    });
    const trimMat = new THREE.MeshStandardMaterial({
        color: C.trimBronze, roughness: 0.4, metalness: 0.45,
    });
    const roofMat = new THREE.MeshStandardMaterial({
        color: '#5a6878', roughness: 0.75, metalness: 0.15,
    });

    // 两翼 X 位置（主体 + 八边形边 = 约 ±D.R，退进主墙 1.5m 更合理）
    // 主体墙外缘 = 八边形顶点 ≈ D.R（朝正前方 ±45° 方向最远）
    // 正八边形 -Z 面中心 ≈ D.R * cos(π/8) = 14.8
    // 两翼贴在 -Z 面两侧，X 位置 ≈ ±(D.R - 0.5) 即 ±15.5
    const wingXs = [-15.5, 15.5];
    const wingZ = -(D.R - 0.2) - 1.8; // 两翼比主体后退 ~1.8m，有前退关系

    wingXs.forEach(wx => {
        const wing = new THREE.Mesh(
            new THREE.BoxGeometry(wingW, wingH, wingD),
            wallMat
        );
        wing.position.set(wx, wingY, wingZ);
        wing.castShadow = true; wing.receiveShadow = true;
        g.add(wing);

        // 翼楼顶（缓坡平顶 + 女儿墙）
        const roof = new THREE.Mesh(
            new THREE.BoxGeometry(wingW + 0.4, 0.25, wingD + 0.6),
            roofMat
        );
        roof.position.set(wx, wingY + wingH / 2 + 0.125, wingZ);
        roof.castShadow = true;
        g.add(roof);

        // 翼楼檐口装饰
        const eaveBand = new THREE.Mesh(
            new THREE.BoxGeometry(wingW + 0.3, 0.12, wingD + 0.4),
            trimMat
        );
        eaveBand.position.set(wx, wingY + wingH / 2 - 0.06, wingZ);
        g.add(eaveBand);

        // 每层之间的腰线（2 层 + 3 层之间）
        const floorBandY2 = wingBaseY + D.L2;    // 二层顶
        const floorBandY3 = wingBaseY + D.L2 + D.L3 - 0.02; // 三层下
        [floorBandY2].forEach(fy => {
            const fb = new THREE.Mesh(
                new THREE.BoxGeometry(wingW + 0.2, 0.14, wingD + 0.25),
                trimMat
            );
            fb.position.set(wx, fy, wingZ);
            g.add(fb);
        });

        // ★ 窗户：3 层，每层 2 扇（正方向）
        const winMat = {
            stone: new THREE.MeshStandardMaterial({
                color: C.stoneDoor, roughness: 0.75,
            }),
            frame: new THREE.MeshStandardMaterial({
                color: '#4a3820', roughness: 0.5, metalness: 0.3,
            }),
            glass: new THREE.MeshStandardMaterial({
                color: C.windowPane, roughness: 0.05, metalness: 0.85,
                emissive: 0x1a2538, emissiveIntensity: 0.2,
            }),
        };

        for (let lvl = 0; lvl < 2; lvl++) {
            // 二层：center  = wingBaseY + D.L2 * 0.6
            // 三层：center  = wingBaseY + D.L2 + D.L3 * 0.45
            const wy = lvl === 0
                ? wingBaseY + D.L2 * 0.55
                : wingBaseY + D.L2 + D.L3 * 0.45;

            [-1, 1].forEach(side => {
                const w = 1.55; const h = 1.8;
                const wxLocal = side * (wingW / 3);

                // 假石窗套
                const stone = new THREE.Mesh(
                    new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.28),
                    winMat.stone
                );
                stone.position.set(wxLocal, wy, wingZ - wingD / 2 - 0.14);
                stone.castShadow = true;
                g.add(stone);

                // 窗框
                const frame = new THREE.Mesh(
                    new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.2),
                    winMat.frame
                );
                frame.position.set(wxLocal, wy, wingZ - wingD / 2 - 0.04);
                g.add(frame);

                // 玻璃
                const glass = new THREE.Mesh(
                    new THREE.BoxGeometry(w - 0.06, h - 0.06, 0.06),
                    winMat.glass
                );
                glass.position.set(wxLocal, wy, wingZ - wingD / 2 + 0.02);
                g.add(glass);

                // 十字窗棱
                const vb = new THREE.Mesh(
                    new THREE.BoxGeometry(0.04, h - 0.1, 0.22),
                    winMat.frame
                );
                vb.position.set(wxLocal, wy, wingZ - wingD / 2 - 0.04);
                g.add(vb);
                const hb = new THREE.Mesh(
                    new THREE.BoxGeometry(w - 0.1, 0.04, 0.22),
                    winMat.frame
                );
                hb.position.set(wxLocal, wy, wingZ - wingD / 2 - 0.04);
                g.add(hb);
            });
        }

        // 底层翼楼也有窗户（一层）
        const wy1 = D.BASE_H + D.L1 * 0.55;
        [-1, 1].forEach(side => {
            const w = 1.55; const h = 1.6;
            const wxLocal = side * (wingW / 3);

            const stone = new THREE.Mesh(
                new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.28),
                winMat.stone
            );
            stone.position.set(wxLocal, wy1, wingZ - wingD / 2 - 0.14);
            stone.castShadow = true;
            g.add(stone);

            const frame = new THREE.Mesh(
                new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.2),
                winMat.frame
            );
            frame.position.set(wxLocal, wy1, wingZ - wingD / 2 - 0.04);
            g.add(frame);

            const glass = new THREE.Mesh(
                new THREE.BoxGeometry(w - 0.06, h - 0.06, 0.06),
                winMat.glass
            );
            glass.position.set(wxLocal, wy1, wingZ - wingD / 2 + 0.02);
            g.add(glass);

            const vb = new THREE.Mesh(
                new THREE.BoxGeometry(0.04, h - 0.1, 0.22),
                winMat.frame
            );
            vb.position.set(wxLocal, wy1, wingZ - wingD / 2 - 0.04);
            g.add(vb);
            const hb = new THREE.Mesh(
                new THREE.BoxGeometry(w - 0.1, 0.04, 0.22),
                winMat.frame
            );
            hb.position.set(wxLocal, wy1, wingZ - wingD / 2 - 0.04);
            g.add(hb);
        });
    });

    return g;
}

/* =====================================================
   10. 台阶（3 排踏道，正面 + 两翼前的通道）
   
   3 排踏道：官方"三排踏道上下"
   ===================================================== */
function createStairs() {
    const g = new THREE.Group();

    const stepMat = new THREE.MeshStandardMaterial({
        color: C.stepStone, roughness: 0.9, metalness: 0.0,
    });

    const totalW = 8.2;  // 台阶总宽（比 3 扇门宽略大）
    const stepD = 0.8;   // 每级深度
    const stepH = 0.2;   // 每级高度
    const steps = 3;

    for (let i = 0; i < steps; i++) {
        const w = totalW + i * 0.6;
        const step = new THREE.Mesh(
            new THREE.BoxGeometry(w, stepH, stepD),
            stepMat
        );
        step.position.set(
            0,
            D.BASE_H + stepH * i + stepH / 2,
            -(D.R - 0.2) - 0.175 - stepD * (i + 0.5)
        );
        step.castShadow = true; step.receiveShadow = true;
        g.add(step);

        // 前缘深色线
        const edge = new THREE.Mesh(
            new THREE.BoxGeometry(w, 0.02, 0.05),
            new THREE.MeshStandardMaterial({
                color: '#4a3a20', roughness: 0.5, metalness: 0.1,
            })
        );
        edge.position.set(
            0,
            step.position.y - stepH / 2 + 0.03,
            step.position.z - stepD / 2 + 0.02
        );
        g.add(edge);
    }

    return g;
}

/* =====================================================
   ★ 涌泉池（官方资料 + ref-a.jpg 都明确有）
   
   圆形水池，中央金属喷柱，周围喷水孔
   ===================================================== */
function createFountain() {
    const g = new THREE.Group();

    const edgeMat = new THREE.MeshStandardMaterial({
        color: C.fountainEdge, roughness: 0.7, metalness: 0.15,
    });
    const waterMat = new THREE.MeshStandardMaterial({
        color: C.fountainWater, roughness: 0.08, metalness: 0.25,
        transparent: true, opacity: 0.85,
    });
    const metalMat = new THREE.MeshStandardMaterial({
        color: C.fountainMetal, roughness: 0.35, metalness: 0.85,
    });

    // 位置：台阶前方约 12m 处（在主轴线 -Z 方向）
    const fz = -38;

    // 外圈石材围墙
    const ringOuter = new THREE.Mesh(
        new THREE.TorusGeometry(5.5, 0.5, 16, 72),
        edgeMat
    );
    ringOuter.rotation.x = Math.PI / 2;
    ringOuter.position.y = 0.3;
    ringOuter.position.z = fz;
    ringOuter.castShadow = true; ringOuter.receiveShadow = true;
    g.add(ringOuter);

    // 水池（圆形平面）
    const pool = new THREE.Mesh(
        new THREE.CircleGeometry(5.2, 48),
        waterMat
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.32;
    pool.position.z = fz;
    pool.receiveShadow = true;
    g.add(pool);

    // 中央金属喷柱（主柱）
    const mainCol = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.25, 2.0, 20),
        metalMat
    );
    mainCol.position.y = 1.3;
    mainCol.position.z = fz;
    mainCol.castShadow = true;
    g.add(mainCol);

    // 喷柱顶部装饰圆盘
    const topDisc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.25, 0.12, 20),
        metalMat
    );
    topDisc.position.y = 2.36;
    topDisc.position.z = fz;
    g.add(topDisc);

    // 周围 4 根小喷柱
    [[-3, 0], [3, 0], [0, -3], [0, 3]].forEach(([x, zoff]) => {
        const sc = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.1, 0.7, 14),
            metalMat
        );
        sc.position.set(x, 0.65, fz + zoff);
        g.add(sc);
    });

    return g;
}

/* =====================================================
   树木 + 灯光（保持之前的逻辑）
   ===================================================== */
function createEnvironment(scene) {
    const rng = mulberry32(42);
    const count = 44;
    for (let i = 0; i < count; i++) {
        const angle = (rng() * 260 - 130) * Math.PI / 180;
        const dist = 34 + rng() * 55;
        const x = Math.sin(angle) * dist;
        const z = Math.cos(angle) * dist - 6;
        if (Math.abs(x) < 25 && Math.abs(z) < 22) continue;
        scene.add(createTree(x, z, 0.7 + rng() * 0.8, rng));
    }
    [[-38,-40,1.6],[-12,-52,1.9],[20,-55,1.7],[40,-42,1.5],[-50,-24,1.4],[52,-28,1.4]]
        .forEach(([x,z,s]) => scene.add(createTree(x, z, s, rng)));
}

function createTree(x, z, scale, rng) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.34, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x4a3820, roughness: 0.95 })
    );
    trunk.position.y = 1.1;
    trunk.castShadow = true; trunk.receiveShadow = true;
    g.add(trunk);
    [0x355a28, 0x4a7530, 0x5a8842].forEach((col, i) => {
        const crown = new THREE.Mesh(
            new THREE.ConeGeometry(1.35 - i * 0.32, 2.8 - i * 0.6, 10),
            new THREE.MeshStandardMaterial({ color: col, roughness: 0.85 })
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

function setupLights(scene) {
    // 半球光
    scene.add(new THREE.HemisphereLight(0x6890c8, 0x3a4a2a, 0.48));
    // 暖色环境光
    scene.add(new THREE.AmbientLight(0xfff0d8, 0.28));

    // 主太阳光（正前方偏左上方，暖色）
    const sun = new THREE.DirectionalLight(0xffe2a8, 1.45);
    sun.position.set(35, 65, 30);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -70;
    sun.shadow.camera.right = 70;
    sun.shadow.camera.top = 70;
    sun.shadow.camera.bottom = -70;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 250;
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);

    // 冷色补光（右侧）
    const fill = new THREE.DirectionalLight(0x7a9fcc, 0.3);
    fill.position.set(-40, 28, -10);
    scene.add(fill);

    // 穹顶高光补光（模拟顶光下铜绿的高光面）
    const topWash = new THREE.DirectionalLight(0xfff0c8, 0.45);
    topWash.position.set(0, 60, 0);
    scene.add(topWash);

    // 正面柔光灯（让建筑正立面不暗）
    const frontWash = new THREE.DirectionalLight(0xfff4dc, 0.55);
    frontWash.position.set(0, 10, 40);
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
