/* =====================================================
   SEU Life Hall · hall.js
   东大礼堂正面复刻（最终版）
   
   参考：用户上传的真实照片（2025 春天 / 冬天）
   关键特征：
     · 穹顶 = 绿色截顶半球 + 红色八角装饰圈（不是完整半球）
     · 山花 = 低矮三角（檐口上方、穹顶正下方）
     · 柱廊 = 4 根圆柱（贯穿 2/3 层）
     · 底层 = 3 扇门 + 两侧小窗
     · 两翼 = 很小（从正前方几乎看不到）
     · 外墙 = 厚重石材 + 深色横向腰线
     · 涌泉池 = 金色蘑菇形大喷柱（主体）+ 蓝色水面
     · 树木 = 悬铃木（冬天无叶）大枝干
     · 总高 31.2m（檐 18 + 鼓座 2 + 穹顶 11.2）
   
   交互限制：OrbitControls ±10° 正面摆动
   ===================================================== */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ---------- 建筑尺寸参数（m）---------- */
const D = {
    R: 16,                  // 八边形外接圆半径
    BASE_H: 0.8,            // 基台
    L1: 5.0,                // 底层高
    L2: 5.5,                // 二层
    L3: 6.7,                // 三层
    eaveY: 0.8 + 5.0 + 5.5 + 6.7,  // 18.0 檐口标高
    drumH: 2.0,             // 鼓座
    domeR: 11.2,            // 穹顶半径（半球）
    domeCutTop: 0.58,       // 穹顶顶部截断点（0.58π 处 ≈ 顶部留 42% 高度）
};

/* ---------- 颜色 ---------- */
const C = {
    wallStone:   0xd4d0c4,  // 外墙石材（冷中性灰，参考新图）
    wallShadow:   0x9a9482,  // 阴影面冷灰
    wallTrim:     0x7a7260,  // 深色腰线
    columnIvory:  0xf0ead8,  // 柱身象牙
    columnCap:    0xd0c4a0,  // 柱头稍深
    doorBrown:    0x2a1a10,  // 深棕门
    doorFrame:    0x5a4228,  // 门框
    stoneWindow:  0xd0c8b0,  // 假石窗套
    glass:        0x8a9ab0,  // 玻璃
    domeGreen:    0x4a6a54,  // 穹顶铜绿主色
    domeHi:       0x688874,  // 穹顶高光
    domeDark:     0x2e4838,  // 穹顶阴影
    domeRed:      0x8a3828,  // 顶部红色装饰圈
    domeBrown:    0x8a7a4a,  // 穹顶金属底缘
    pediment:     0x4a5870,  // 山花蓝灰
    trimBronze:   0x6a5a3a,  // 青铜装饰
    stepStone:    0x9a8a6e,
    fountainGold: 0xd4a848,  // 涌泉池金色蘑菇顶
    fountainWater:0x3a7ab0,
    fountainEdge: 0xa89a7a,
    fountainMetal:0xbba860,  // 金色喷柱
};

let scene, camera, renderer, controls;

init();
animate();

function init() {
    scene = new THREE.Scene();

    // 相机：正面稍高，完整看到穹顶+山花+柱廊
    camera = new THREE.PerspectiveCamera(
        42, window.innerWidth / window.innerHeight, 0.5, 2000
    );
    camera.position.set(0, 22, 60);
    camera.lookAt(0, 14, 0);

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
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // OrbitControls ★ 严格限制正面 ±10°
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 28;
    controls.maxDistance = 110;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minAzimuthAngle = -Math.PI / 18;   // -10°
    controls.maxAzimuthAngle =  Math.PI / 18;   // +10°
    controls.target.set(0, 14, 0);

    // 天空 + 地面
    scene.add(makeSky());
    scene.add(makeGround());
    scene.add(makePath());

    // 建筑组（旋转让八边形一条边朝 -Z 正面）
    const building = new THREE.Group();
    building.rotation.y = Math.PI / 8;

    building.add(makeBody());       // 1. 主体墙身 + 基台 + 腰线 + 檐口
    building.add(makeDrum());       // 2. 鼓座
    building.add(makeDome());       // 3. 穹顶（绿色截顶半球）
    building.add(makeDomeTop());    // 4. 穹顶顶部红色八角装饰圈
    building.add(makePediment());   // 5. 低矮三角山花
    building.add(makeColumns());    // 6. 4 根爱奥尼柱
    building.add(makeEntrance());   // 7. 3 扇门 + 门框
    building.add(makeWindows());    // 8. 正立面窗户
    building.add(makeWings());      // 9. 两翼
    building.add(makeStairs());     // 10. 台阶
    scene.add(building);

    // 树木
    makeTrees(scene);

    // ★ 前景遮挡（灰色石质地坪 + 低矮围栏，模拟站在平台上看建筑）
    scene.add(makeForeground());

    setupLights(scene);

    // UI
    document.getElementById('btn-enter-hall').addEventListener('click', () => {
        document.body.classList.add('page-fade-out');
        setTimeout(() => window.location.href = 'gesture-test.html', 400);
    });

    // 自动旋转（用户交互后停止）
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

    setTimeout(() => {
        const m = document.getElementById('loading-mask');
        if (m) m.classList.add('hidden');
    }, 600);

    console.log(
        '%c SEU Life Hall %c 东大礼堂复刻 Ready ',
        'background:#0a1a40;color:#e6c06a;font-weight:bold;padding:4px 8px;border-radius:4px;',
        'background:#2a4a2a;color:#9ad2a0;padding:4px 8px;border-radius:4px;'
    );
}

/* =====================================================
   天空 + 地面 + 程序化纹理
   ===================================================== */
function makeSky() {
    const cvs = document.createElement('canvas');
    cvs.width = 2; cvs.height = 1024;
    const ctx = cvs.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 1024);
    g.addColorStop(0, '#081830'); g.addColorStop(0.5, '#1f4278'); g.addColorStop(1, '#4a7ab0');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 2, 1024);
    const t = new THREE.CanvasTexture(cvs); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16),
        new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false }));
    m.renderOrder = -2;
    return m;
}
function makeGround() {
    const g = new THREE.Group();
    const grassTex = makeGrassTex();
    grassTex.repeat.set(40, 40); grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
    const ground = new THREE.Mesh(
        new THREE.CircleGeometry(200, 56),
        new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    g.add(ground);

    const plazaTex = makeStoneTex();
    plazaTex.repeat.set(6, 6); plazaTex.wrapS = plazaTex.wrapT = THREE.RepeatWrapping;
    const plaza = new THREE.Mesh(
        new THREE.CircleGeometry(30, 48),
        new THREE.MeshStandardMaterial({ map: plazaTex, roughness: 0.88 })
    );
    plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.03; plaza.receiveShadow = true;
    g.add(plaza);
    return g;
}
function makePath() {
    const g = new THREE.Group();
    const tex = makeStoneTex();
    tex.repeat.set(1, 5); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
    [-7, 7].forEach(xo => {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(4, 65), mat);
        p.rotation.x = -Math.PI / 2; p.position.set(xo, 0.04, -55); p.receiveShadow = true;
        g.add(p);
    });
    return g;
}

function makeGrassTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 256; cvs.height = 256;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#4d7838'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
        const x = Math.random()*256, y = Math.random()*256;
        ctx.fillStyle = Math.random()<0.4?`rgba(80,120,55,${Math.random()*0.4+0.2})`
                      :Math.random()<0.8?`rgba(110,155,70,${Math.random()*0.35+0.15})`
                                      :`rgba(50,75,40,${Math.random()*0.3+0.1})`;
        ctx.beginPath(); ctx.arc(x, y, Math.random()*1.2+0.2, 0, Math.PI*2); ctx.fill();
    }
    const t = new THREE.CanvasTexture(cvs); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function makeStoneTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 256; cvs.height = 256;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#a89a7c'; ctx.fillRect(0, 0, 256, 256);
    const bw = 64, bh = 42;
    for (let y = 0; y < 256; y += bh) {
        for (let x = 0; x < 256; x += bw) {
            ctx.strokeStyle = 'rgba(80,65,40,0.5)'; ctx.lineWidth = 2;
            ctx.strokeRect(x+1, y+1, bw-2, bh-2);
        }
    }
    const t = new THREE.CanvasTexture(cvs); t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/* ---------- 外墙石材纹理（厚重感）---------- */
function makeStoneWallTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 512; cvs.height = 512;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#e4dec8';
    ctx.fillRect(0, 0, 512, 512);

    // 大块石材纹理（水平分层缝）
    const rowH = 48;
    for (let y = 0; y < 512; y += rowH) {
        // 水平缝（深色）
        ctx.fillStyle = 'rgba(120,100,70,0.35)';
        ctx.fillRect(0, y, 512, 3);
        // 石材随机亮暗
        for (let x = 0; x < 512; x += 128) {
            ctx.fillStyle = `rgba(${Math.random()*20-10},${Math.random()*20-10},${Math.random()*15-8},${Math.random()*0.25})`;
            ctx.fillRect(x + Math.random()*20, y + 4, 120, rowH - 6);
        }
    }
    // 表面斑驳
    for (let i = 0; i < 3000; i++) {
        ctx.fillStyle = `rgba(${Math.random()*40-20},${Math.random()*40-20},${Math.random()*30-15},${Math.random()*0.25})`;
        ctx.fillRect(Math.random()*512, Math.random()*512, 2, 2);
    }
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 6);
    return t;
}

/* ---------- 穹顶铜绿纹理 ---------- */
function makeCopperTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 512; cvs.height = 512;
    const ctx = cvs.getContext('2d');
    ctx.fillStyle = '#4a6a54'; ctx.fillRect(0, 0, 512, 512);
    // 铜皮拼贴缝（网格）
    for (let y = 0; y < 512; y += 32) {
        for (let x = 0; x < 512; x += 64) {
            ctx.strokeStyle = 'rgba(30,45,35,0.55)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 0.5, y + 0.5, 63, 31);
        }
    }
    // 铜锈斑驳
    for (let i = 0; i < 8000; i++) {
        const x = Math.random()*512, y = Math.random()*512;
        const shade = Math.random();
        let col, a;
        if (shade < 0.35)      { col = '#6a8a75'; a = Math.random()*0.5+0.2; }
        else if (shade < 0.6)  { col = '#3a5a4a'; a = Math.random()*0.6+0.2; }
        else if (shade < 0.85) { col = '#2e4838'; a = Math.random()*0.5+0.15; }
        else                   { col = '#8a7050'; a = Math.random()*0.3+0.1; }
        ctx.globalAlpha = a; ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y, Math.random()*3+0.5, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

/* =====================================================
   1. 主体建筑（正八边形）
   ===================================================== */
function makeBody() {
    const g = new THREE.Group();

    const wallTex = makeStoneWallTex();
    const wallMat = new THREE.MeshStandardMaterial({
        map: wallTex, color: 0xffffff, roughness: 0.85, metalness: 0.0,
    });
    const baseMat = new THREE.MeshStandardMaterial({
        color: C.wallTrim, roughness: 0.85, metalness: 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
        color: C.trimBronze, roughness: 0.4, metalness: 0.5,
    });

    // 基台（两层）
    const s1 = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R + 1.0, D.R + 1.0, 0.25, 8), baseMat);
    s1.position.y = 0.125; s1.castShadow = true; s1.receiveShadow = true; g.add(s1);
    const s2 = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R + 0.4, D.R + 0.4, 0.25, 8), baseMat);
    s2.position.y = 0.375; g.add(s2);
    const base = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R, D.R, D.BASE_H, 8), baseMat);
    base.position.y = D.BASE_H / 2;
    base.castShadow = true; base.receiveShadow = true; g.add(base);

    // 主墙身（通高 3 层）
    const bodyH = D.L1 + D.L2 + D.L3;
    const body = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R - 0.2, D.R - 0.2, bodyH, 8),
        wallMat
    );
    body.position.y = D.BASE_H + bodyH / 2;
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);

    // 横向腰线（3 条：底层/二层/三层之间）
    [D.L1, D.L1 + D.L2, D.L1 + D.L2 + D.L3 - 0.05].forEach(h => {
        const band = new THREE.Mesh(
            new THREE.CylinderGeometry(D.R + 0.02, D.R + 0.02, 0.15, 8),
            trimMat
        );
        band.position.y = D.BASE_H + h;
        band.castShadow = true;
        g.add(band);
    });

    // 檐口（厚实突出）
    const eaveMat = new THREE.MeshStandardMaterial({
        color: '#a89a7a', roughness: 0.45, metalness: 0.35,
    });
    const eave = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R + 0.5, D.R - 0.1, 0.6, 8),
        eaveMat
    );
    eave.position.y = D.eaveY + 0.3;
    eave.castShadow = true;
    g.add(eave);

    return g;
}

/* =====================================================
   2. 鼓座（Drum）
   ===================================================== */
function makeDrum() {
    const tex = makeStoneWallTex(); tex.repeat.set(1, 1);
    const mat = new THREE.MeshStandardMaterial({
        map: tex, color: 0xffffff, roughness: 0.85,
    });
    const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(D.R - 0.8, D.R - 0.5, D.drumH, 18),
        mat
    );
    drum.position.y = D.eaveY + D.drumH / 2;
    drum.castShadow = true; drum.receiveShadow = true;
    return drum;
}

/* =====================================================
   3. 穹顶（★ 绿色截顶半球！不是完整半球）
   
   参考照片：穹顶顶部是八角形平截 + 红色装饰圈
   ===================================================== */
function makeDome() {
    const tex = makeCopperTex();
    const mat = new THREE.MeshStandardMaterial({
        map: tex, color: 0xffffff, roughness: 0.55, metalness: 0.85,
        emissive: 0x081814, emissiveIntensity: 0.08,
    });

    // SphereGeometry 截取：从 y=0 到 y=截顶高度（顶部切掉一块）
    // latStart = 0, latLength = 半球弧度 - 截去部分
    // 要截掉顶部 30% 高度：latLength = π/2 * 0.7 = 1.1（约 63°）
    const cutHeight = D.domeR * 0.30;
    const latLength = Math.PI / 2 - Math.acos(1 - cutHeight / D.domeR);

    const geo = new THREE.SphereGeometry(
        D.domeR, 48, 28,
        0, Math.PI * 2,
        0, latLength
    );
    const dome = new THREE.Mesh(geo, mat);
    dome.position.y = D.eaveY + D.drumH;
    dome.castShadow = true;
    return dome;
}

/* =====================================================
   4. 穹顶顶部红色八角装饰圈（参考图最显著的特征！）
   穹顶底部金属装饰圈
   ===================================================== */
function makeDomeTop() {
    const g = new THREE.Group();

    const redMat = new THREE.MeshStandardMaterial({
        color: C.domeRed, roughness: 0.6, metalness: 0.25,
    });
    const metalMat = new THREE.MeshStandardMaterial({
        color: C.domeBrown, roughness: 0.35, metalness: 0.85,
    });

    const domeBaseY = D.eaveY + D.drumH;
    const cutHeight = D.domeR * 0.30;
    const topY = domeBaseY + D.domeR - cutHeight;

    // 顶部红色八角装饰圈（截顶处的扁平圆盘 + 8 边形）
    const topOct = new THREE.Mesh(
        new THREE.CylinderGeometry(D.domeR * 0.55, D.domeR * 0.55, 0.22, 8),
        redMat
    );
    topOct.position.y = topY + 0.11;
    topOct.castShadow = true;
    g.add(topOct);

    // 圆盘上边的金属装饰环
    const topRing = new THREE.Mesh(
        new THREE.TorusGeometry(D.domeR * 0.55, 0.06, 10, 48),
        metalMat
    );
    topRing.rotation.x = Math.PI / 2;
    topRing.position.y = topY + 0.23;
    g.add(topRing);

    // 穹顶底部金属装饰圈（底缘一圈铜金属）
    const bottomRing = new THREE.Mesh(
        new THREE.TorusGeometry(D.domeR, 0.2, 12, 72),
        metalMat
    );
    bottomRing.rotation.x = Math.PI / 2;
    bottomRing.position.y = domeBaseY;
    g.add(bottomRing);

    return g;
}

/* =====================================================
   5. 低矮三角山花（檐口之上、穹顶正下方）
   参考图：山花很小，高度大约是底宽的 0.25
   ===================================================== */
function makePediment() {
    const g = new THREE.Group();
    const pw = 12.5;               // 底宽
    const ph = pw * 0.24;          // 高度（低矮）
    const pThickness = 0.55;

    const pedMat = new THREE.MeshStandardMaterial({
        color: C.pediment, roughness: 0.5, metalness: 0.2,
    });

    const shape = new THREE.Shape();
    shape.moveTo(-pw/2, 0);
    shape.lineTo( pw/2, 0);
    shape.lineTo( 0, ph);
    shape.lineTo(-pw/2, 0);

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: pThickness, bevelEnabled: false,
    });
    const ped = new THREE.Mesh(geo, pedMat);
    const pedY = D.eaveY + 0.4;
    ped.position.set(0, pedY, -(D.R - 0.2) - pThickness / 2);
    ped.castShadow = true;
    g.add(ped);

    // 山花装饰边框（金属）
    const borderShape = new THREE.Shape();
    const ins = 0.32;
    borderShape.moveTo(-pw/2, 0);
    borderShape.lineTo( pw/2, 0);
    borderShape.lineTo( 0, ph);
    borderShape.lineTo( pw/2 - ins*0.5, 0.02);
    borderShape.lineTo( 0, ph * 0.88);
    borderShape.lineTo(-pw/2 + ins*0.5, 0.02);
    borderShape.lineTo(-pw/2, 0);

    const border = new THREE.Mesh(
        new THREE.ExtrudeGeometry(borderShape, { depth: pThickness + 0.05, bevelEnabled: false }),
        new THREE.MeshStandardMaterial({
            color: C.trimBronze, roughness: 0.35, metalness: 0.6,
        })
    );
    border.position.copy(ped.position);
    border.position.z -= 0.03;
    g.add(border);

    return g;
}

/* =====================================================
   6. 爱奥尼柱 × 4（贯穿二/三层）
   ===================================================== */
function makeColumns() {
    const g = new THREE.Group();

    const colR = 0.52;
    const colBotY = D.BASE_H + D.L1 + 0.05;
    const colTopY = D.BASE_H + D.L1 + D.L2 + D.L3 - 0.1;
    const colH = colTopY - colBotY;

    // 4 根柱 X 位置
    const colXs = [-5.2, -1.7, 1.7, 5.2];

    const colMat = new THREE.MeshStandardMaterial({
        color: C.columnIvory, roughness: 0.55, metalness: 0.05,
    });
    const baseMat = new THREE.MeshStandardMaterial({
        color: C.wallTrim, roughness: 0.55, metalness: 0.2,
    });
    const capMat = new THREE.MeshStandardMaterial({
        color: C.columnCap, roughness: 0.45, metalness: 0.3,
    });

    colXs.forEach(cx => {
        const cg = new THREE.Group();

        // 柱础（两层圆盘）
        const b1 = new THREE.Mesh(new THREE.CylinderGeometry(colR*1.7, colR*1.7, 0.22, 28), baseMat);
        b1.position.y = 0.11; b1.castShadow = true; cg.add(b1);
        const b2 = new THREE.Mesh(new THREE.CylinderGeometry(colR*1.4, colR*1.45, 0.14, 28), baseMat);
        b2.position.y = 0.28; cg.add(b2);

        // 柱身（24 分段近似 24 条凹槽）
        const shaft = new THREE.Mesh(
            new THREE.CylinderGeometry(colR*0.97, colR, colH - 0.88, 24),
            colMat
        );
        shaft.position.y = 0.42 + (colH - 0.88) / 2;
        shaft.castShadow = true; cg.add(shaft);

        // 柱头：扁圆盘 + 两侧涡卷（简化为小球 + 小圆柱）
        const capDisc = new THREE.Mesh(
            new THREE.CylinderGeometry(colR*2.0, colR*1.2, 0.28, 24),
            capMat
        );
        capDisc.position.y = 0.42 + colH - 0.02;
        capDisc.castShadow = true; cg.add(capDisc);

        [-1, 1].forEach(vx => {
            const v1 = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), baseMat);
            v1.position.set(vx * colR * 1.75, 0.42 + colH - 0.02, 0);
            cg.add(v1);
            const v2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 12), capMat);
            v2.position.set(vx * colR * 1.15, 0.42 + colH + 0.16, 0);
            cg.add(v2);
        });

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
    beam.castShadow = true; g.add(beam);

    return g;
}

/* =====================================================
   7. 3 扇大门（底层三门并立）
   ===================================================== */
function makeEntrance() {
    const g = new THREE.Group();

    const doorBot = D.BASE_H + 0.2;
    const doorTop = D.BASE_H + D.L1 - 0.3;
    const doorH = doorTop - doorBot;
    const doorW = 1.3;
    const doorGap = 0.55;
    const totalW = 3 * doorW + 2 * doorGap;
    const doorXs = [-totalW/2 + doorW/2, 0, totalW/2 - doorW/2];

    const stoneMat = new THREE.MeshStandardMaterial({
        color: C.stoneWindow, roughness: 0.75, metalness: 0.0,
    });
    const frameMat = new THREE.MeshStandardMaterial({
        color: C.doorFrame, roughness: 0.5, metalness: 0.4,
    });
    const doorMat = new THREE.MeshStandardMaterial({
        color: C.doorBrown, roughness: 0.55, metalness: 0.08,
    });

    doorXs.forEach(dx => {
        const du = new THREE.Group();

        // 石材门套
        const stone = new THREE.Mesh(
            new THREE.BoxGeometry(doorW + 0.35, doorH + 0.35, 0.35),
            stoneMat
        );
        stone.position.set(0, doorH/2, 0);
        stone.castShadow = true; du.add(stone);

        // 金属门框
        const frame = new THREE.Mesh(
            new THREE.BoxGeometry(doorW + 0.12, doorH + 0.05, 0.26),
            frameMat
        );
        frame.position.set(0, doorH/2, -0.05); du.add(frame);

        // 门扇
        const door = new THREE.Mesh(
            new THREE.BoxGeometry(doorW - 0.08, doorH - 0.08, 0.22),
            doorMat
        );
        door.position.set(0, doorH/2, -0.26);
        door.castShadow = true; du.add(door);

        // 金属把手（门左右各一个）
        const hMat = new THREE.MeshStandardMaterial({
            color: '#ffd48a', roughness: 0.2, metalness: 0.95,
        });
        [-0.3, 0.3].forEach(hx => {
            const h = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), hMat);
            h.position.set(hx, doorH/2 - 0.3, -0.38); du.add(h);
        });

        du.position.set(dx, doorBot, -(D.R - 0.2) - 0.18);
        g.add(du);
    });

    return g;
}

/* =====================================================
   8. 正立面窗户（底层 + 二层 + 三层柱廊背后）
   ===================================================== */
function makeWindows() {
    const g = new THREE.Group();

    const stoneMat = new THREE.MeshStandardMaterial({
        color: C.stoneWindow, roughness: 0.75, metalness: 0.0,
    });
    const frameMat = new THREE.MeshStandardMaterial({
        color: '#4a3820', roughness: 0.5, metalness: 0.3,
    });
    const glassMat = new THREE.MeshStandardMaterial({
        color: C.glass, roughness: 0.05, metalness: 0.85,
        emissive: 0x1a2538, emissiveIntensity: 0.18,
    });

    function makeWin(w, h) {
        const wg = new THREE.Group();
        wg.add(new THREE.Mesh(new THREE.BoxGeometry(w+0.3, h+0.3, 0.28), stoneMat));
        const f = new THREE.Mesh(new THREE.BoxGeometry(w+0.06, h+0.06, 0.2), frameMat);
        f.position.z = -0.05; wg.add(f);
        const gl = new THREE.Mesh(new THREE.BoxGeometry(w-0.06, h-0.06, 0.06), glassMat);
        gl.position.z = -0.1; wg.add(gl);
        const vb = new THREE.Mesh(new THREE.BoxGeometry(0.04, h-0.1, 0.22), frameMat);
        vb.position.z = -0.05; wg.add(vb);
        const hb = new THREE.Mesh(new THREE.BoxGeometry(w-0.1, 0.04, 0.22), frameMat);
        hb.position.z = -0.05; wg.add(hb);
        return wg;
    }

    // 底层：门两侧各 1 扇小窗
    [-totalDoorW()/2 - 0.8, totalDoorW()/2 + 0.8].forEach(xo => {
        const w = makeWin(1.0, 1.4);
        w.position.set(xo, D.BASE_H + 1.2, -(D.R - 0.2) - 0.15);
        w.castShadow = true; g.add(w);
    });

    // 二层（柱廊背后，柱之间空档里放窗）
    const winY2 = D.BASE_H + D.L1 + D.L2 * 0.5;
    [-3.5, 0, 3.5].forEach(xo => {
        const w = makeWin(1.3, 1.8);
        w.position.set(xo, winY2, -(D.R - 0.2) - 0.15);
        w.castShadow = true; g.add(w);
    });

    // 三层（柱廊背后）
    const winY3 = D.BASE_H + D.L1 + D.L2 + D.L3 * 0.5;
    [-3.5, 0, 3.5].forEach(xo => {
        const w = makeWin(1.3, 1.8);
        w.position.set(xo, winY3, -(D.R - 0.2) - 0.15);
        w.castShadow = true; g.add(w);
    });

    return g;

    function totalDoorW() { return 3 * 1.3 + 2 * 0.55; }
}

/* =====================================================
   9. 两翼（参考图里两翼很小，几乎看不到）
   简化：左右各一个小长方体贴在主体两侧后退
   ===================================================== */
function makeWings() {
    const g = new THREE.Group();

    const stuccoTex = makeStoneWallTex();
    stuccoTex.repeat.set(1, 1);
    const wallMat = new THREE.MeshStandardMaterial({
        map: stuccoTex, color: 0xffffff, roughness: 0.88,
    });
    const trimMat = new THREE.MeshStandardMaterial({
        color: C.trimBronze, roughness: 0.4, metalness: 0.4,
    });

    const wingW = 4.0;
    const wingD = 3.5;
    const wingH = D.L2 + D.L3;   // 12.2m（二三层）
    const wingY = D.BASE_H + D.L1 + wingH / 2; // 从二层地板起

    // 两翼 X 位置：贴着八边形两侧顶点，比主体后退一些
    const wingXs = [-16.5, 16.5];
    const wingZ = -(D.R - 0.2) - 1.8; // 后退 1.8m

    wingXs.forEach(wx => {
        const wing = new THREE.Mesh(
            new THREE.BoxGeometry(wingW, wingH, wingD),
            wallMat
        );
        wing.position.set(wx, wingY, wingZ);
        wing.castShadow = true; wing.receiveShadow = true;
        g.add(wing);

        // 翼楼檐口
        const e = new THREE.Mesh(
            new THREE.BoxGeometry(wingW + 0.3, 0.22, wingD + 0.3),
            trimMat
        );
        e.position.set(wx, wingY + wingH / 2 + 0.11, wingZ);
        e.castShadow = true; g.add(e);

        // 翼楼每层之间腰线
        [D.L2 * 0.0].forEach(h => {
            const band = new THREE.Mesh(
                new THREE.BoxGeometry(wingW + 0.15, 0.12, wingD + 0.15),
                trimMat
            );
            band.position.set(wx, wingY - wingH/2 + D.L2, wingZ);
            g.add(band);
        });

        // 翼楼窗户（2 层，每层 2 扇）
        [-1, 1].forEach(side => {
            const wg = new THREE.Group();
            const stone = new THREE.Mesh(
                new THREE.BoxGeometry(1.2 + 0.28, 1.4 + 0.28, 0.24),
                new THREE.MeshStandardMaterial({ color: C.stoneWindow, roughness: 0.75 })
            );
            wg.add(stone);
            const frame = new THREE.Mesh(
                new THREE.BoxGeometry(1.2 + 0.04, 1.4 + 0.04, 0.18),
                new THREE.MeshStandardMaterial({ color: '#4a3820', roughness: 0.5 })
            );
            frame.position.z = -0.04; wg.add(frame);
            const gl = new THREE.Mesh(
                new THREE.BoxGeometry(1.2 - 0.06, 1.4 - 0.06, 0.05),
                new THREE.MeshStandardMaterial({ color: C.glass, roughness: 0.05, metalness: 0.85, emissive: 0x1a2538, emissiveIntensity: 0.18 })
            );
            gl.position.z = -0.09; wg.add(gl);

            // 二层
            const wy2 = D.BASE_H + D.L1 + D.L2 * 0.5;
            const wg2 = wg.clone();
            wg2.position.set(side * wingW * 0.35, wy2, wingZ - wingD / 2 - 0.12);
            g.add(wg2);

            // 三层
            const wy3 = D.BASE_H + D.L1 + D.L2 + D.L3 * 0.45;
            const wg3 = wg.clone();
            wg3.position.set(side * wingW * 0.35, wy3, wingZ - wingD / 2 - 0.12);
            g.add(wg3);
        });
    });

    return g;
}

/* =====================================================
   10. 台阶（3 排踏道）
   ===================================================== */
function makeStairs() {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
        color: C.stepStone, roughness: 0.9,
    });

    const totalW = 9.5;
    const stepD = 0.8;
    const stepH = 0.2;

    for (let i = 0; i < 3; i++) {
        const w = totalW + i * 0.5;
        const step = new THREE.Mesh(
            new THREE.BoxGeometry(w, stepH, stepD),
            mat
        );
        step.position.set(
            0,
            D.BASE_H + stepH * i + stepH / 2,
            -(D.R - 0.2) - 0.18 - stepD * (i + 0.5)
        );
        step.castShadow = true; step.receiveShadow = true;
        g.add(step);
    }
    return g;
}

/* =====================================================
   ★ 前景遮挡（参考图：灰色石质地坪 + 低矮平台边缘）
   
   效果：模拟"站在建筑正前方的地面上看"，画面底部有真实的
   灰色石质地坪 + 低矮围栏 + 地砖拼缝，构成前景遮挡感
   ===================================================== */
function makeForeground() {
    const g = new THREE.Group();

    // 前景地砖（相机前 0~15m 范围，铺成正方形网格）
    const fgTex = makeForegroundTex();
    const fgMat = new THREE.MeshStandardMaterial({
        map: fgTex, color: 0xffffff, roughness: 0.85, metalness: 0.0,
    });
    const fgPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(80, 20),   // 宽 80，纵深 20
        fgMat
    );
    fgPlane.rotation.x = -Math.PI / 2;
    fgPlane.position.set(0, 0.02, 22);    // 相机前方延伸（+Z 方向）
    fgPlane.receiveShadow = true;
    g.add(fgPlane);

    // 左右两侧的石质平台边缘（带高度差，模拟"站在矮平台上"）
    [[-24, 0, 18], [24, 0, 18]].forEach(([x, y, z]) => {
        const edge = new THREE.Mesh(
            new THREE.BoxGeometry(3, 0.4, 20),
            new THREE.MeshStandardMaterial({
                color: 0x9a9482, roughness: 0.85, metalness: 0.0,
            })
        );
        edge.position.set(x, y + 0.2, z);
        edge.castShadow = true; edge.receiveShadow = true;
        g.add(edge);
    });

    // 前景低矮围栏（两侧 1.2m 高的石材围栏，带间隔立柱）
    [-24, 24].forEach(side => {
        for (let i = 0; i < 4; i++) {
            const post = new THREE.Mesh(
                new THREE.BoxGeometry(0.25, 1.1, 0.25),
                new THREE.MeshStandardMaterial({
                    color: 0x8a8472, roughness: 0.75,
                })
            );
            post.position.set(side + (side > 0 ? -1 : 1) * (i - 1.5) * 0.35, 0.55, 8);
            post.castShadow = true;
            g.add(post);
        }
        const railTop = new THREE.Mesh(
            new THREE.BoxGeometry(1.5, 0.15, 0.12),
            new THREE.MeshStandardMaterial({
                color: 0x8a8472, roughness: 0.75,
            })
        );
        railTop.position.set(side * 0.7, 1.05, 8);
        railTop.castShadow = true;
        g.add(railTop);
    });

    // 前景落叶/杂物（用几个小圆盘模拟）
    const rng = mulberry32(88);
    for (let i = 0; i < 20; i++) {
        const leaf = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.12, 0.02, 8),
            new THREE.MeshStandardMaterial({
                color: Math.random() < 0.5 ? 0x6a5a38 : 0x8a7a58,
                roughness: 0.95,
            })
        );
        leaf.position.set(
            (rng() - 0.5) * 15,
            0.02,
            14 + rng() * 10
        );
        leaf.rotation.y = rng() * Math.PI;
        g.add(leaf);
    }

    return g;
}

/* ---------- 前景地砖纹理 ---------- */
function makeForegroundTex() {
    const cvs = document.createElement('canvas');
    cvs.width = 512; cvs.height = 256;
    const ctx = cvs.getContext('2d');

    // 底色：冷灰色地砖
    ctx.fillStyle = '#b8b4a8';
    ctx.fillRect(0, 0, 512, 256);

    // 竖向缝（横向铺砖，竖向缝更明显）
    for (let x = 0; x <= 512; x += 64) {
        ctx.fillStyle = 'rgba(60,55,45,0.5)';
        ctx.fillRect(x, 0, 2, 256);
    }
    // 横向缝（每 4 块错开）
    for (let y = 0; y <= 256; y += 32) {
        ctx.fillStyle = 'rgba(60,55,45,0.45)';
        ctx.fillRect(0, y, 512, 2);
    }

    // 整体斑驳（脚印/落叶痕迹）
    for (let i = 0; i < 600; i++) {
        ctx.fillStyle = `rgba(${30 + Math.random()*30},${25 + Math.random()*25},${20 + Math.random()*15},${Math.random()*0.12})`;
        ctx.fillRect(Math.random()*512, Math.random()*256, 2, 2);
    }
    // 暗角（边缘更暗，模拟透视角）
    const grad = ctx.createRadialGradient(256, 128, 60, 256, 128, 280);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.25)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const t = new THREE.CanvasTexture(cvs);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(8, 2);
    return t;
}

/* =====================================================
   树木（大枝干，参考图悬铃木冬态）
   ===================================================== */
function makeTrees(scene) {
    const rng = mulberry32(42);
    const count = 38;
    for (let i = 0; i < count; i++) {
        const angle = (rng() * 260 - 130) * Math.PI / 180;
        const dist = 34 + rng() * 55;
        const x = Math.sin(angle) * dist;
        const z = Math.cos(angle) * dist - 6;
        if (Math.abs(x) < 25 && Math.abs(z) < 22) continue;
        scene.add(makeTree(x, z, 0.7 + rng() * 0.8, rng));
    }
    [[-38,-40,1.6],[-12,-52,2.0],[20,-54,1.8],[40,-42,1.6],[-50,-26,1.5],[52,-28,1.5]]
        .forEach(([x,z,s]) => scene.add(makeTree(x, z, s, rng)));
}

/* ---------- 冬态悬铃木（参考图：粗壮树干 + 大枝干，无叶）---------- */
function makeTree(x, z, scale, rng) {
    const g = new THREE.Group();

    const barkMat = new THREE.MeshStandardMaterial({
        color: '#5a4838', roughness: 0.95,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
        color: '#efeae0', roughness: 0.85,   // 树干下段白色涂白（防冻）
    });

    // 树干下段白色涂白（悬铃木行道树惯例）
    const trunkWhite = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.45, 1.8, 10),
        whiteMat
    );
    trunkWhite.position.y = 0.9; trunkWhite.castShadow = true;
    g.add(trunkWhite);

    // 树干主体（向上分叉前的主干）
    const trunkMain = new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.5, 3.5, 10),
        barkMat
    );
    trunkMain.position.y = 2.85; trunkMain.castShadow = true;
    g.add(trunkMain);

    // 大枝干（3~4 根，向上分叉展开）
    const branchCount = 3 + Math.floor(rng() * 2);
    for (let i = 0; i < branchCount; i++) {
        const angle = (i / branchCount) * Math.PI * 2 + rng() * 0.6;
        const upAngle = 0.3 + rng() * 0.5;   // 向上仰角
        const len = 3.5 + rng() * 3.0;
        const br = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.35, len, 8),
            barkMat
        );
        // 让枝干从主干顶端分叉向上展开
        const h1 = 4.6;   // 主干顶端 y
        br.position.set(
            Math.sin(angle) * Math.sin(upAngle) * len * 0.3,
            h1 + Math.cos(upAngle) * len * 0.5,
            Math.cos(angle) * Math.sin(upAngle) * len * 0.3
        );
        br.rotation.z = -Math.sin(angle) * upAngle;
        br.rotation.x = Math.cos(angle) * upAngle;
        br.castShadow = true;
        g.add(br);

        // 二级小分叉（每根主枝上加 2-3 根小枝）
        const subCount = 2 + Math.floor(rng() * 2);
        for (let j = 0; j < subCount; j++) {
            const subLen = len * (0.3 + rng() * 0.3);
            const subAng = (j / subCount) * 1.5 - 0.75 + rng() * 0.5;
            const sub = new THREE.Mesh(
                new THREE.CylinderGeometry(0.06, 0.14, subLen, 6),
                barkMat
            );
            sub.position.set(
                br.position.x + Math.sin(subAng) * 1.2,
                br.position.y + 1.0 + subLen * 0.4,
                br.position.z + Math.cos(subAng) * 1.2
            );
            sub.rotation.z = subAng * 0.8;
            sub.castShadow = true;
            g.add(sub);
        }
    }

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
   灯光
   ===================================================== */
function setupLights(scene) {
    scene.add(new THREE.HemisphereLight(0x6890c8, 0x3a4a2a, 0.5));
    scene.add(new THREE.AmbientLight(0xfff0d8, 0.3));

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

    const fill = new THREE.DirectionalLight(0x7a9fcc, 0.3);
    fill.position.set(-40, 28, -10);
    scene.add(fill);

    const topWash = new THREE.DirectionalLight(0xfff0c8, 0.4);
    topWash.position.set(0, 60, 0);
    scene.add(topWash);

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
