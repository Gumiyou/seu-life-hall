/* =====================================================
   SEU Life Hall · hall.js
   东南大学大礼堂 · 正面 3D 复刻（彩色版）

   参考：用户提供的灰模参考图 + 真实大礼堂照片
   结构（正面）：
     · 矩形主体（3 层，横向对称开窗）
     · 中央凸出门廊：4 根爱奥尼柱 + 檐部 + 三角山花
     · 山花后方：鼓座 + 青铜绿穹顶 + 顶部小塔楼
     · 底层 3 扇拱门（门廊之后）
     · 左右两翼 + 平台基座 + 大台阶
     · 无树木

   总高 31.2m（檐 18 + 鼓座 2 + 穹顶 11.2）
   交互：OrbitControls ±10° 正面摆动
   ===================================================== */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createGestureWidget, isGestureActive, preloadLandmarker } from './gesture.js';

// ★ 页面加载完立刻后台预热 MediaPipe 模型（让用户点"手势控制"按钮时秒开）
preloadLandmarker();

/* ---------- 尺寸（m）---------- */
const D = {
    BODY_W: 34,      // 主体宽度
    BODY_D: 18,      // 主体进深
    BASE_H: 0.8,     // 基座
    F1: 5.0,         // 底层高
    F2: 5.5,         // 二层
    F3: 6.7,         // 三层
    eaveY: 18.0,     // 檐口标高 = 0.8+5+5.5+6.7
    drumH: 2.0,      // 鼓座
    domeR: 11.2,     // 穹顶半径（总高 = 18+2+11.2 = 31.2）
    COL_SPAN: 15.0,  // 4 柱总跨度
};

/* ---------- 颜色 ---------- */
const C = {
    wall:        0xe7e0cb,   // 米黄石材外墙
    wallDark:    0xcfc6ab,   // 石材阴影
    column:      0xf3edd9,   // 象牙柱身
    columnCap:   0xd9cdab,   // 柱头
    trim:        0x9a8a66,   // 铜/石装饰线脚
    door:        0x3a2414,   // 深棕门扇
    doorFrame:   0x6a5238,   // 门框
    glass:       0x8a9ab0,   // 玻璃
    domeGreen:   0x4a6a54,   // 穹顶铜绿主色
    domeLight:   0x6c8b76,   // 铜绿高光
    domeDark:    0x2f4838,   // 铜绿阴影
    copper:      0x8a7050,   // 铜金属
    roof:        0x56624f,   // 屋顶灰绿
    step:        0xcbc2a8,   // 台阶
    cupola:      0x7a5f3e,   // 塔楼铜色
    pedimentFace:0xe2dbc4,   // 山花
};

let scene, camera, renderer, controls;

init();
animate();

function init() {
    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(
        42, window.innerWidth / window.innerHeight, 0.5, 2000
    );
    camera.position.set(0, 21, 58);
    camera.lookAt(0, 14, 0);

    const canvas = document.getElementById('scene-canvas');
    renderer = new THREE.WebGLRenderer({
        canvas, antialias: true, powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 30;
    controls.maxDistance = 110;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minAzimuthAngle = -Math.PI / 18;   // -10°
    controls.maxAzimuthAngle =  Math.PI / 18;   // +10°
    controls.target.set(0, 14, 0);

    // 环境
    scene.add(makeSky());
    scene.add(makeGround());

    // 建筑组（正面朝向 -Z，但相机在 +Z，故整体翻转 180° 让门廊/门/山花朝向相机）
    const building = new THREE.Group();
    building.rotation.y = Math.PI;
    building.add(makeBase());
    building.add(makeMainBody());
    building.add(makeWings());
    building.add(makePortico());
    building.add(makeDoors());
    building.add(makeDrum());
    building.add(makeDome());
    building.add(makeStairs());
    scene.add(building);

    setupLights(scene);

    // UI
    document.getElementById('btn-enter-hall').addEventListener('click', enterHall);

    // 手势控制（Phase 4）：张开手掌 -> 进入礼堂内部
    // autoStart：如果用户在之前的页面已开启摄像头（同 origin 已授权），则自动续开，不再弹权限框
    createGestureWidget({
        onGesture: (g) => { if (g === 'open_palm') enterHall(); },
        autoStart: isGestureActive(),
    });

    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.35;
    const stopAuto = () => {
        controls.autoRotate = false;
        ['pointerdown', 'wheel', 'keydown'].forEach(e => window.removeEventListener(e, stopAuto));
    };
    ['pointerdown', 'wheel', 'keydown'].forEach(e => window.addEventListener(e, stopAuto));

    window.addEventListener('resize', onResize);

    setTimeout(() => {
        const m = document.getElementById('loading-mask');
        if (m) m.classList.add('hidden');
    }, 600);

    console.log('%c SEU Life Hall %c 大礼堂 · 正面彩色复刻 Ready ',
        'background:#0a1a40;color:#e6c06a;font-weight:bold;padding:4px 8px;border-radius:4px;',
        'background:#2a4a2a;color:#9ad2a0;padding:4px 8px;border-radius:4px;');
}

/* =====================================================
   纹理
   ===================================================== */
function makeSky() {
    const cvs = document.createElement('canvas');
    cvs.width = 2; cvs.height = 1024;
    const ctx = cvs.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#0a1c38');
    g.addColorStop(0.55, '#2a5588');
    g.addColorStop(1, '#7fa8cf');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 2, 1024);
    const t = new THREE.CanvasTexture(cvs); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(
        new THREE.SphereGeometry(800, 32, 16),
        new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false })
    );
    m.renderOrder = -2;
    return m;
}

function makeGround() {
    const g = new THREE.Group();
    const grass = makeGrassTex();
    grass.repeat.set(40, 40);
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
    const ground = new THREE.Mesh(
        new THREE.CircleGeometry(220, 56),
        new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    g.add(ground);

    const plaza = makeStoneTex();
    plaza.repeat.set(5, 5);
    plaza.wrapS = plaza.wrapT = THREE.RepeatWrapping;
    const p = new THREE.Mesh(
        new THREE.CircleGeometry(34, 48),
        new THREE.MeshStandardMaterial({ map: plaza, roughness: 0.88 })
    );
    p.rotation.x = -Math.PI / 2;
    p.position.y = 0.03;
    p.receiveShadow = true;
    g.add(p);
    return g;
}

function makeGrassTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 256; cvs.height = 256;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#4d7838'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
        ctx.fillStyle = Math.random() < 0.4 ? `rgba(80,120,55,${Math.random()*0.4+0.2})`
            : Math.random() < 0.8 ? `rgba(110,155,70,${Math.random()*0.35+0.15})`
            : `rgba(50,75,40,${Math.random()*0.3+0.1})`;
        ctx.beginPath(); ctx.arc(Math.random()*256, Math.random()*256, Math.random()*1.2+0.2, 0, Math.PI*2); ctx.fill();
    }
    const t = new THREE.CanvasTexture(cvs); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeStoneTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 256; cvs.height = 256;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#cbc2a8'; ctx.fillRect(0, 0, 256, 256);
    const bw = 64, bh = 42;
    for (let y = 0; y < 256; y += bh) {
        for (let x = 0; x < 256; x += bw) {
            ctx.strokeStyle = 'rgba(90,75,50,0.4)'; ctx.lineWidth = 2;
            ctx.strokeRect(x+1, y+1, bw-2, bh-2);
        }
    }
    const t = new THREE.CanvasTexture(cvs); t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/* 石材外墙纹理（米黄，厚重石材缝） */
function makeWallTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 512; cvs.height = 512;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#e7e0cb'; ctx.fillRect(0, 0, 512, 512);
    const rowH = 48;
    for (let y = 0; y < 512; y += rowH) {
        ctx.fillStyle = 'rgba(120,105,75,0.32)';
        ctx.fillRect(0, y, 512, 3);
        for (let x = 0; x < 512; x += 128) {
            ctx.fillStyle = `rgba(${Math.random()*18-9},${Math.random()*16-8},${Math.random()*12-6},${Math.random()*0.2})`;
            ctx.fillRect(x + Math.random()*20, y + 4, 120, rowH - 6);
        }
    }
    for (let i = 0; i < 2500; i++) {
        ctx.fillStyle = `rgba(${Math.random()*30-15},${Math.random()*26-13},${Math.random()*20-10},${Math.random()*0.18})`;
        ctx.fillRect(Math.random()*512, Math.random()*512, 2, 2);
    }
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 6);
    return t;
}

/* 穹顶铜绿纹理 */
function makeCopperTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 512; cvs.height = 512;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#4a6a54'; ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
        for (let x = 0; x < 512; x += 64) {
            ctx.strokeStyle = 'rgba(30,45,35,0.55)'; ctx.lineWidth = 2;
            ctx.strokeRect(x+0.5, y+0.5, 63, 31);
        }
    }
    for (let i = 0; i < 8000; i++) {
        const x = Math.random()*512, y = Math.random()*512, s = Math.random();
        let col, a;
        if (s < 0.35) { col = '#6c8b76'; a = Math.random()*0.5+0.2; }
        else if (s < 0.6) { col = '#3a5a4a'; a = Math.random()*0.6+0.2; }
        else if (s < 0.85) { col = '#2f4838'; a = Math.random()*0.5+0.15; }
        else { col = '#8a7050'; a = Math.random()*0.3+0.1; }
        ctx.globalAlpha = a; ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y, Math.random()*3+0.5, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* =====================================================
   1. 基座平台
   ===================================================== */
function makeBase() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: C.step, roughness: 0.85 });
    const base = new THREE.Mesh(
        new THREE.BoxGeometry(D.BODY_W + 6, D.BASE_H, D.BODY_D + 6),
        mat
    );
    base.position.y = D.BASE_H / 2;
    base.castShadow = true; base.receiveShadow = true;
    g.add(base);
    return g;
}

/* =====================================================
   2. 矩形主体（3 层 + 横向腰线 + 檐口 + 开窗）
   ===================================================== */
function makeMainBody() {
    const g = new THREE.Group();

    const wallTex = makeWallTex();
    const wallMat = new THREE.MeshStandardMaterial({
        map: wallTex, color: 0xffffff, roughness: 0.85, metalness: 0.0,
    });
    const trimMat = new THREE.MeshStandardMaterial({
        color: C.trim, roughness: 0.45, metalness: 0.35,
    });

    const bodyH = D.F1 + D.F2 + D.F3;
    const body = new THREE.Mesh(
        new THREE.BoxGeometry(D.BODY_W, bodyH, D.BODY_D),
        wallMat
    );
    body.position.y = D.BASE_H + bodyH / 2;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);

    // 横向腰线（层间）
    [D.F1, D.F1 + D.F2].forEach(h => {
        const band = new THREE.Mesh(
            new THREE.BoxGeometry(D.BODY_W + 0.1, 0.15, D.BODY_D + 0.1),
            trimMat
        );
        band.position.y = D.BASE_H + h;
        g.add(band);
    });

    // 檐口（厚实突出）
    const cornice = new THREE.Mesh(
        new THREE.BoxGeometry(D.BODY_W + 0.7, 0.55, D.BODY_D + 0.7),
        trimMat
    );
    cornice.position.y = D.eaveY + 0.28;
    cornice.castShadow = true;
    g.add(cornice);

    // 屋顶（平顶 + 绿色覆盖）
    const roof = new THREE.Mesh(
        new THREE.BoxGeometry(D.BODY_W + 0.2, 0.4, D.BODY_D + 0.2),
        new THREE.MeshStandardMaterial({ color: C.roof, roughness: 0.8 })
    );
    roof.position.y = D.eaveY + 0.6;
    g.add(roof);

    // ---- 正立面窗户（对称，门廊两侧）----
    g.add(makeWindowRow(-1, 0));
    g.add(makeWindowRow(1, 0));

    return g;
}

/* 一排窗户（在门廊两侧各一组） */
function makeWindowRow(side, dummy) {
    const g = new THREE.Group();
    // side = -1 左，+1 右
    const cx = side * (D.COL_SPAN / 2 + 4.2);   // 窗组中心

    const floorBases = [
        D.BASE_H + D.F1 * 0.45,
        D.BASE_H + D.F1 + D.F2 * 0.45,
        D.BASE_H + D.F1 + D.F2 + D.F3 * 0.45,
    ];

    floorBases.forEach(y => {
        const w = makeWindow(1.4, 1.9);
        w.position.set(cx, y, -D.BODY_D / 2 - 0.1);
        w.rotation.y = Math.PI;   // 朝向 -Z
        g.add(w);
    });

    return g;
}

/* 单个窗户（石套 + 木框 + 玻璃 + 中梃） */
function makeWindow(w, h) {
    const g = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: C.wallDark, roughness: 0.78 });
    const frame = new THREE.MeshStandardMaterial({ color: C.doorFrame, roughness: 0.5 });
    const glass = new THREE.MeshStandardMaterial({
        color: C.glass, roughness: 0.05, metalness: 0.85,
        emissive: 0x1a2538, emissiveIntensity: 0.18,
    });

    const s = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.28), stone);
    g.add(s);
    const f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.18), frame);
    f.position.z = 0.04; g.add(f);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, h - 0.06, 0.05), glass);
    gl.position.z = 0.08; g.add(gl);
    // 中梃
    const vb = new THREE.Mesh(new THREE.BoxGeometry(0.04, h - 0.1, 0.2), frame);
    vb.position.z = 0.04; g.add(vb);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.04, 0.2), frame);
    hb.position.z = 0.04; g.add(hb);
    return g;
}

/* =====================================================
   3. 两翼（左右，退后，3 层）
   ===================================================== */
function makeWings() {
    const g = new THREE.Group();
    const wallTex = makeWallTex();
    const wallMat = new THREE.MeshStandardMaterial({
        map: wallTex, color: 0xffffff, roughness: 0.87,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: C.trim, roughness: 0.45, metalness: 0.35 });

    const wingW = 7.0;
    const wingD = 8.0;
    const wingH = D.F2 + D.F3;      // 二三层
    const wingY = D.BASE_H + D.F1 + wingH / 2;

    [-1, 1].forEach(side => {
        const cx = side * (D.BODY_W / 2 + wingW / 2 + 0.5);
        const wing = new THREE.Mesh(
            new THREE.BoxGeometry(wingW, wingH, wingD),
            wallMat
        );
        wing.position.set(cx, wingY, -wingD * 0.15);
        wing.castShadow = true; wing.receiveShadow = true;
        g.add(wing);

        // 翼楼檐口
        const e = new THREE.Mesh(
            new THREE.BoxGeometry(wingW + 0.3, 0.22, wingD + 0.3),
            trimMat
        );
        e.position.set(cx, wingY + wingH / 2 + 0.11, -wingD * 0.15);
        g.add(e);

        // 翼楼窗（2 层，正面各 2 扇）
        [D.BASE_H + D.F1 + D.F2 * 0.45, D.BASE_H + D.F1 + D.F2 + D.F3 * 0.45].forEach(y => {
            [-1.6, 1.6].forEach(xo => {
                const w = makeWindow(1.3, 1.7);
                w.position.set(cx + xo, y, -wingD * 0.15 - wingD / 2 - 0.1);
                w.rotation.y = Math.PI;
                g.add(w);
            });
        });
    });

    return g;
}

/* =====================================================
   4. 门廊：4 根爱奥尼柱 + 檐部 + 三角山花（凸出）
   ===================================================== */
function makePortico() {
    const g = new THREE.Group();

    const colR = 0.52;
    const colBotY = D.BASE_H + 0.15;
    const colTopY = D.BASE_H + D.F1 + D.F2;   // 柱顶到二层顶（贯穿两层）
    const colH = colTopY - colBotY;

    const colMat = new THREE.MeshStandardMaterial({ color: C.column, roughness: 0.55, metalness: 0.05 });
    const baseMat = new THREE.MeshStandardMaterial({ color: C.trim, roughness: 0.55, metalness: 0.2 });
    const capMat = new THREE.MeshStandardMaterial({ color: C.columnCap, roughness: 0.45, metalness: 0.3 });

    const colXs = [-7.5, -2.5, 2.5, 7.5];

    colXs.forEach(cx => {
        const cg = new THREE.Group();
        // 柱础
        const b1 = new THREE.Mesh(new THREE.CylinderGeometry(colR*1.7, colR*1.7, 0.22, 28), baseMat);
        b1.position.y = 0.11; b1.castShadow = true; cg.add(b1);
        const b2 = new THREE.Mesh(new THREE.CylinderGeometry(colR*1.4, colR*1.45, 0.14, 28), baseMat);
        b2.position.y = 0.28; cg.add(b2);
        // 柱身（24 段近似凹槽）
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(colR*0.97, colR, colH - 0.9, 24), colMat);
        shaft.position.y = 0.42 + (colH - 0.9) / 2;
        shaft.castShadow = true; cg.add(shaft);
        // 柱头圆盘
        const capDisc = new THREE.Mesh(new THREE.CylinderGeometry(colR*2.0, colR*1.2, 0.28, 24), capMat);
        capDisc.position.y = 0.42 + colH - 0.02;
        capDisc.castShadow = true; cg.add(capDisc);
        // 涡卷（两侧小球）
        [-1, 1].forEach(vx => {
            const v = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), baseMat);
            v.position.set(vx * colR * 1.75, 0.42 + colH - 0.02, 0);
            cg.add(v);
        });

        cg.position.set(cx, colBotY, -D.BODY_D / 2 - 1.4);   // 凸出门廊
        g.add(cg);
    });

    // 檐部（横梁，连接柱头）
    const beam = new THREE.Mesh(
        new THREE.BoxGeometry(D.COL_SPAN + 3.0, 0.9, 1.0),
        capMat
    );
    beam.position.set(0, colTopY + 0.45, -D.BODY_D / 2 - 1.4);
    beam.castShadow = true; g.add(beam);

    // 檐口线脚
    const beamCornice = new THREE.Mesh(
        new THREE.BoxGeometry(D.COL_SPAN + 3.4, 0.28, 1.2),
        new THREE.MeshStandardMaterial({ color: C.trim, roughness: 0.4, metalness: 0.4 })
    );
    beamCornice.position.set(0, colTopY + 0.9 + 0.14, -D.BODY_D / 2 - 1.4);
    g.add(beamCornice);

    // ---- 三角山花 ----
    const pw = D.COL_SPAN + 3.4;    // 山花底宽
    const ph = pw * 0.26;           // 山花高（低矮）
    const pd = 0.9;                 // 厚度

    const shape = new THREE.Shape();
    shape.moveTo(-pw/2, 0);
    shape.lineTo( pw/2, 0);
    shape.lineTo( 0, ph);
    shape.closePath();

    const pedGeo = new THREE.ExtrudeGeometry(shape, { depth: pd, bevelEnabled: false });
    const ped = new THREE.Mesh(pedGeo, new THREE.MeshStandardMaterial({
        color: C.pedimentFace, roughness: 0.6, metalness: 0.05,
    }));
    const pedY = colTopY + 0.9 + 0.28;   // 山花底部 y
    ped.position.set(0, pedY, -D.BODY_D / 2 - 1.4 - pd / 2);
    ped.castShadow = true;
    g.add(ped);

    // 山花中心圆形徽章
    const emblem = new THREE.Mesh(
        new THREE.SphereGeometry(0.8, 20, 16),
        new THREE.MeshStandardMaterial({ color: C.columnCap, roughness: 0.4, metalness: 0.3 })
    );
    emblem.position.set(0, pedY + ph * 0.42, -D.BODY_D / 2 - 1.4 - pd / 2 - 0.05);
    emblem.scale.set(1, 0.6, 0.5);
    g.add(emblem);

    return g;
}

/* =====================================================
   5. 3 扇拱门（门廊之后、主体正面）
   ===================================================== */
function makeDoors() {
    const g = new THREE.Group();

    const doorBot = D.BASE_H + 0.25;
    const doorTop = D.BASE_H + D.F1 - 0.4;
    const doorH = doorTop - doorBot;
    const doorW = 1.4;
    const gap = 0.8;
    const totalW = 3 * doorW + 2 * gap;
    const doorXs = [-totalW/2 + doorW/2, 0, totalW/2 - doorW/2];

    const stoneMat = new THREE.MeshStandardMaterial({ color: C.wallDark, roughness: 0.75 });
    const frameMat = new THREE.MeshStandardMaterial({ color: C.doorFrame, roughness: 0.5, metalness: 0.4 });
    const doorMat = new THREE.MeshStandardMaterial({ color: C.door, roughness: 0.55, metalness: 0.08 });

    doorXs.forEach(dx => {
        const du = new THREE.Group();
        // 石套（矩形门洞外框）
        const stone = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.5, doorH + 0.6, 0.4), stoneMat);
        stone.position.set(0, doorH/2, 0); du.add(stone);
        // 门框（竖向门套）
        const frame = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.12, doorH + 0.1, 0.3), frameMat);
        frame.position.set(0, doorH/2, -0.02); du.add(frame);
        // 水平门楣（矩形门洞的平顶，符合实际非拱形）
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.5, 0.28, 0.42), frameMat);
        lintel.position.set(0, doorH + 0.14, -0.02); du.add(lintel);
        // 门扇（深色矩形窄高门扇）
        const door = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.08, doorH - 0.08, 0.24), doorMat);
        door.position.set(0, doorH/2, -0.22); door.castShadow = true; du.add(door);
        // 把手
        const hMat = new THREE.MeshStandardMaterial({ color: 0xd8b878, roughness: 0.2, metalness: 0.95 });
        [-0.3, 0.3].forEach(hx => {
            const h = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), hMat);
            h.position.set(hx, doorH/2 - 0.3, -0.34); du.add(h);
        });

        du.position.set(dx, doorBot, -D.BODY_D / 2 - 0.35);
        g.add(du);
    });

    return g;
}

/* =====================================================
   6. 鼓座
   ===================================================== */
function makeDrum() {
    const mat = new THREE.MeshStandardMaterial({
        map: makeWallTex(), color: 0xffffff, roughness: 0.85,
    });
    const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(D.domeR - 0.8, D.domeR - 0.5, D.drumH, 24),
        mat
    );
    drum.position.y = D.eaveY + D.drumH / 2;
    drum.castShadow = true; drum.receiveShadow = true;
    return drum;
}

/* =====================================================
   7. 穹顶（青铜绿半球）+ 顶部小塔楼
   ===================================================== */
function makeDome() {
    const g = new THREE.Group();

    const tex = makeCopperTex();
    const mat = new THREE.MeshStandardMaterial({
        map: tex, color: 0xffffff, roughness: 0.55, metalness: 0.85,
        emissive: 0x081814, emissiveIntensity: 0.08,
    });
    const metalMat = new THREE.MeshStandardMaterial({
        color: C.copper, roughness: 0.35, metalness: 0.85,
    });

    const domeBaseY = D.eaveY + D.drumH;

    // 半球穹顶
    const dome = new THREE.Mesh(
        new THREE.SphereGeometry(D.domeR, 48, 28, 0, Math.PI * 2, 0, Math.PI / 2),
        mat
    );
    dome.position.y = domeBaseY;
    dome.castShadow = true;
    g.add(dome);

    // 穹顶底部金属环
    const bottomRing = new THREE.Mesh(new THREE.TorusGeometry(D.domeR, 0.2, 12, 72), metalMat);
    bottomRing.rotation.x = Math.PI / 2;
    bottomRing.position.y = domeBaseY;
    g.add(bottomRing);

    // ---- 顶部小塔楼（参考灰模：穹顶之上有小亭）----
    const cupolaY = domeBaseY + D.domeR;
    const cupolaMat = new THREE.MeshStandardMaterial({ color: C.cupola, roughness: 0.4, metalness: 0.7 });

    // 塔身
    const cupolaBody = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 1.6, 14), cupolaMat);
    cupolaBody.position.y = cupolaY + 0.8;
    cupolaBody.castShadow = true;
    g.add(cupolaBody);

    // 塔顶（小圆顶）
    const cupolaRoof = new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        cupolaMat
    );
    cupolaRoof.position.y = cupolaY + 1.6;
    cupolaRoof.castShadow = true;
    g.add(cupolaRoof);

    // 顶部圆球
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10), metalMat);
    finial.position.y = cupolaY + 2.7;
    g.add(finial);

    return g;
}

/* =====================================================
   8. 大台阶
   ===================================================== */
function makeStairs() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: C.step, roughness: 0.9 });

    const stairW = D.COL_SPAN + 2;   // 与门廊同宽
    const stepD = 0.9;
    const stepH = 0.2;

    for (let i = 0; i < 4; i++) {
        const step = new THREE.Mesh(
            new THREE.BoxGeometry(stairW + i * 0.3, stepH, stepD),
            mat
        );
        step.position.set(
            0,
            D.BASE_H - stepH * i - stepH / 2,
            -D.BODY_D / 2 - 1.4 - stepD * (i + 0.5)
        );
        step.castShadow = true; step.receiveShadow = true;
        g.add(step);
    }

    // 台阶两侧矮墙（抱鼓/栏板）
    [-1, 1].forEach(side => {
        const wall = new THREE.Mesh(
            new THREE.BoxGeometry(0.5, 1.0, stepD * 4),
            mat
        );
        wall.position.set(
            side * (stairW / 2 + 0.25),
            D.BASE_H - 0.5,
            -D.BODY_D / 2 - 1.4 - stepD * 2
        );
        wall.castShadow = true;
        g.add(wall);
    });

    return g;
}

/* =====================================================
   灯光
   ===================================================== */
function setupLights(scene) {
    scene.add(new THREE.HemisphereLight(0x6890c8, 0x3a4a2a, 0.5));
    scene.add(new THREE.AmbientLight(0xfff0d8, 0.3));

    const sun = new THREE.DirectionalLight(0xffe2a8, 1.5);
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

    const fill = new THREE.DirectionalLight(0x7a9fcc, 0.3);
    fill.position.set(-40, 28, -10);
    scene.add(fill);

    const frontWash = new THREE.DirectionalLight(0xfff4dc, 0.5);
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

/* ---------- 进入礼堂：镜头平滑推进 -> 跳转内部 ---------- */
let enterAnimId = null;
function enterHall() {
    controls.autoRotate = false;
    controls.enabled = false;

    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    // 门位于正面前方（建筑已翻转 180°，门在 Z ≈ +9.5），推进至门口
    const endPos = new THREE.Vector3(0, 9, 15);
    const endTarget = new THREE.Vector3(0, 9, 9);
    const duration = 1300;
    const t0 = performance.now();

    function step(now) {
        let t = (now - t0) / duration;
        if (t >= 1) t = 1;
        const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        camera.position.lerpVectors(startPos, endPos, e);
        controls.target.lerpVectors(startTarget, endTarget, e);
        controls.update();
        if (t < 1) {
            enterAnimId = requestAnimationFrame(step);
        } else {
            document.body.classList.add('page-fade-out');
            setTimeout(() => window.location.href = 'interior.html', 380);
        }
    }
    enterAnimId = requestAnimationFrame(step);
}
