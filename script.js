/* =====================================================
   SEU Life Hall · script.js
   Phase 1 - 欢迎页交互
   ===================================================== */

(function () {
    'use strict';

    // -----------------------------------------------------
    // 1. 卡片鼠标跟随高光（柔光效果）
    // -----------------------------------------------------
    const cards = document.querySelectorAll('.gesture-card');
    cards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 100;
            const y = ((e.clientY - rect.top) / rect.height) * 100;
            card.style.setProperty('--mx', x + '%');
            card.style.setProperty('--my', y + '%');
        });
    });

    // -----------------------------------------------------
    // 2. 星空层：随机散点（可选补充）
    // -----------------------------------------------------
    const starsLayer = document.getElementById('stars');
    if (starsLayer) {
        const extra = document.createElement('div');
        extra.style.cssText = `
            position: absolute; inset: 0;
            background-image:
                radial-gradient(1px 1px at 5% 10%, rgba(230,192,106,0.8) 50%, transparent 51%),
                radial-gradient(1px 1px at 25% 70%, rgba(255,255,255,0.7) 50%, transparent 51%),
                radial-gradient(1px 1px at 45% 25%, rgba(255,255,255,0.5) 50%, transparent 51%),
                radial-gradient(1px 1px at 80% 45%, rgba(230,192,106,0.6) 50%, transparent 51%),
                radial-gradient(1px 1px at 95% 85%, rgba(255,255,255,0.7) 50%, transparent 51%);
            animation: twinkle 6s ease-in-out infinite alternate;
        `;
        starsLayer.appendChild(extra);
    }

    // -----------------------------------------------------
    // 3. 页面淡出跳转动画
    // -----------------------------------------------------
    function navigateTo(url) {
        document.body.classList.add('page-fade-out');
        setTimeout(() => {
            window.location.href = url;
        }, 360);
    }

    // -----------------------------------------------------
    // 4. 按钮事件
    // -----------------------------------------------------
    const btnGesture = document.getElementById('btn-gesture');
    const btnMouse   = document.getElementById('btn-mouse');

    if (btnGesture) {
        btnGesture.addEventListener('click', () => {
            navigateTo('gesture-test.html');
        });
    }

    if (btnMouse) {
        btnMouse.addEventListener('click', () => {
            navigateTo('hall.html');
        });
    }

    // -----------------------------------------------------
    // 5. 预留接口 —— 供 Phase 2 接入 Three.js / MediaPipe
    // -----------------------------------------------------
    window.SEULifeHall = {
        version: '0.1.0',
        phase:   1,
        // Phase 2 接入 Three.js 时使用：
        // initScene: function(canvasId) { ... },
        // Phase 2 接入 MediaPipe 时使用：
        // initHandsTracker: function(videoId) { ... },
    };

    // -----------------------------------------------------
    // 6. 控制台友好输出
    // -----------------------------------------------------
    console.log(
        '%c SEU Life Hall %c Phase 1 · Welcome Page Ready ',
        'background:#0a1a40;color:#e6c06a;font-weight:bold;padding:4px 8px;border-radius:4px;',
        'background:#1a3a7a;color:#fff;padding:4px 8px;border-radius:4px;'
    );
})();
