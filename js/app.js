/**
 * 等距圆柱全景查看器
 * 基于 Pannellum 构建
 */

(function() {
    'use strict';

    // ===== DOM 元素 =====
    const els = {
        uploadZone: document.getElementById('upload-zone'),
        fileInput: document.getElementById('file-input'),
        viewerWrapper: document.getElementById('viewer-wrapper'),
        panoramaContainer: document.getElementById('panorama-container'),
        controlPanel: document.getElementById('control-panel'),
        toast: document.getElementById('toast'),
        imgInfo: document.getElementById('img-info'),

        // 按钮
        btnTogglePanel: document.getElementById('btn-toggle-panel'),
        btnClosePanel: document.getElementById('btn-close-panel'),
        btnReload: document.getElementById('btn-reload'),
        btnFullscreen: document.getElementById('btn-fullscreen'),
        btnResetView: document.getElementById('btn-reset-view'),
        btnApply: document.getElementById('btn-apply'),

        // 截图按钮
        btnCapture: document.getElementById('btn-capture'),
        capturePanel: document.getElementById('capture-panel'),
        btnCloseCapture: document.getElementById('btn-close-capture'),
        btnSaveSeparate: document.getElementById('btn-save-separate'),
        btnSaveMerge: document.getElementById('btn-save-merge'),

        // 截图 canvas
        canvasFront: document.getElementById('canvas-front'),
        canvasRight: document.getElementById('canvas-right'),
        canvasBack: document.getElementById('canvas-back'),
        canvasLeft: document.getElementById('canvas-left'),

        // 滑块
        rangeHaov: document.getElementById('range-haov'),
        rangeVaov: document.getElementById('range-vaov'),
        rangeVoffset: document.getElementById('range-voffset'),
        rangeMinHfov: document.getElementById('range-minhfov'),
        rangeMaxHfov: document.getElementById('range-maxhfov'),

        // 值显示
        valHaov: document.getElementById('val-haov'),
        valVaov: document.getElementById('val-vaov'),
        valVoffset: document.getElementById('val-voffset'),
        valMinHfov: document.getElementById('val-minhfov'),
        valMaxHfov: document.getElementById('val-maxhfov'),

        // 复选框
        chkAutoRotate: document.getElementById('chk-auto-rotate'),
        chkShowCompass: document.getElementById('chk-show-compass'),
        chkShowZoom: document.getElementById('chk-show-zoom'),
        chkShowFullscreen: document.getElementById('chk-show-fullscreen'),

        // 截图设置
        rangeFov: document.getElementById('range-fov'),
        valFov: document.getElementById('val-fov'),
        rangePitch: document.getElementById('range-pitch'),
        valPitch: document.getElementById('val-pitch'),
        inputWidth: document.getElementById('input-width'),
        inputHeight: document.getElementById('input-height'),
        aspectBtns: document.querySelectorAll('.aspect-btn'),

        // 灯箱
        lightbox: document.getElementById('lightbox'),
        lightboxOverlay: document.querySelector('.lightbox-overlay'),
        lightboxImg: document.getElementById('lightbox-img'),
        lightboxLabel: document.getElementById('lightbox-label'),
        lightboxClose: document.getElementById('lightbox-close'),
        lightboxPrev: document.getElementById('lightbox-prev'),
        lightboxNext: document.getElementById('lightbox-next'),
    };

    // ===== 状态 =====
    let viewer = null;
    let currentImageData = null;  // { file, dataUrl, width, height, xmp, img }
    let panelVisible = true;
    let capturePanelVisible = false;
    let toastTimer = null;

    // 截图设置
    let captureSettings = {
        aspectRatio: 'free',
        fov: 90,
        pitch: 0,
        width: 320,
        height: 320,
    };

    // 灯箱状态
    let lightboxIndex = 0;
    const lightboxItems = [
        { canvas: 'canvas-front', label: '前 Front' },
        { canvas: 'canvas-right', label: '右 Right' },
        { canvas: 'canvas-back', label: '后 Back' },
        { canvas: 'canvas-left', label: '左 Left' },
    ];

    // ===== 初始化 =====
    function init() {
        bindEvents();
    }

    // ===== 事件绑定 =====
    function bindEvents() {
        // 文件选择
        els.fileInput.addEventListener('change', handleFileSelect);

        // 拖拽上传
        els.uploadZone.addEventListener('dragover', handleDragOver);
        els.uploadZone.addEventListener('dragleave', handleDragLeave);
        els.uploadZone.addEventListener('drop', handleDrop);

        // 工具栏按钮
        els.btnTogglePanel.addEventListener('click', togglePanel);
        els.btnClosePanel.addEventListener('click', hidePanel);
        els.btnReload.addEventListener('click', showUploadZone);
        els.btnFullscreen.addEventListener('click', toggleFullscreen);
        els.btnResetView.addEventListener('click', resetView);
        els.btnApply.addEventListener('click', applySettings);

        // 截图按钮
        els.btnCapture.addEventListener('click', onCaptureClick);
        els.btnCloseCapture.addEventListener('click', hideCapturePanel);
        els.btnSaveSeparate.addEventListener('click', saveSeparate);
        els.btnSaveMerge.addEventListener('click', saveMerge);

        // 滑块实时更新显示值
        bindSlider(els.rangeHaov, els.valHaov, '°');
        bindSlider(els.rangeVaov, els.valVaov, '°');
        bindSlider(els.rangeVoffset, els.valVoffset, '°');
        bindSlider(els.rangeMinHfov, els.valMinHfov, '°');
        bindSlider(els.rangeMaxHfov, els.valMaxHfov, '°');

        // 截图设置事件
        bindSlider(els.rangeFov, els.valFov, '°');
        els.rangeFov.addEventListener('change', onFovChange);

        bindSlider(els.rangePitch, els.valPitch, '°');
        els.rangePitch.addEventListener('change', onPitchChange);

        els.inputWidth.addEventListener('change', () => onSizeChange('width'));
        els.inputHeight.addEventListener('change', () => onSizeChange('height'));

        els.aspectBtns.forEach(btn => {
            btn.addEventListener('click', () => onAspectRatioClick(btn));
        });

        // 灯箱事件
        els.lightboxOverlay.addEventListener('click', closeLightbox);
        els.lightboxClose.addEventListener('click', closeLightbox);
        els.lightboxPrev.addEventListener('click', lightboxPrev);
        els.lightboxNext.addEventListener('click', lightboxNext);
        document.addEventListener('keydown', handleLightboxKey);

        // canvas 点击打开灯箱
        els.canvasFront.addEventListener('click', () => openLightbox(0));
        els.canvasRight.addEventListener('click', () => openLightbox(1));
        els.canvasBack.addEventListener('click', () => openLightbox(2));
        els.canvasLeft.addEventListener('click', () => openLightbox(3));
    }

    function bindSlider(range, display, suffix) {
        range.addEventListener('input', () => {
            display.textContent = range.value + suffix;
        });
    }

    // ===== 文件处理 =====
    function handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) processFile(file);
    }

    function handleDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        els.uploadZone.classList.add('drag-over');
    }

    function handleDragLeave(e) {
        e.preventDefault();
        e.stopPropagation();
        els.uploadZone.classList.remove('drag-over');
    }

    function handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        els.uploadZone.classList.remove('drag-over');
        const files = e.dataTransfer.files;
        if (files.length > 0) processFile(files[0]);
    }

    // ===== 处理文件 =====
    function processFile(file) {
        if (!file.type.startsWith('image/')) {
            showToast('请选择图片文件', 'error');
            return;
        }

        if (file.size > 100 * 1024 * 1024) {
            showToast('图片过大，建议压缩后上传', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const dataUrl = e.target.result;
            loadImage(dataUrl, file);
        };
        reader.onerror = () => {
            showToast('读取文件失败', 'error');
        };
        reader.readAsDataURL(file);
    }

    // ===== 加载图片 =====
    function loadImage(dataUrl, file) {
        const img = new Image();
        img.onload = () => {
            // 解析 XMP
            parseXMP(file, (xmp) => {
                const params = inferParams(img.width, img.height, xmp);
                currentImageData = {
                    file,
                    dataUrl,
                    width: img.width,
                    height: img.height,
                    xmp,
                    params,
                    img: img // 保存 Image 对象供后续截图使用
                };

                // 更新图片信息
                const ratio = (img.width / img.height).toFixed(2);
                els.imgInfo.textContent = `${img.width} × ${img.height}  (${ratio}:1)`;

                // 更新控制面板
                updateControls(params);

                // 显示查看器
                showViewer();

                // 初始化全景
                initViewer(params);

                showToast('图片加载成功', 'success');
            });
        };
        img.onerror = () => {
            showToast('图片解析失败', 'error');
        };
        img.src = dataUrl;
    }

    // ===== XMP 解析 =====
    function parseXMP(file, callback) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const buffer = e.target.result;
            const xmp = extractXMPFromJPEG(buffer);
            callback(xmp);
        };
        reader.onerror = () => callback(null);
        reader.readAsArrayBuffer(file);
    }

    function extractXMPFromJPEG(buffer) {
        const view = new DataView(buffer);
        const markerXMP = stringToBytes('http://ns.adobe.com/xap/1.0/\x00');

        let offset = 2; // 跳过 SOI (FF D8)
        while (offset < buffer.byteLength - 4) {
            if (view.getUint8(offset) !== 0xFF) {
                offset++;
                continue;
            }
            const marker = view.getUint8(offset + 1);
            if (marker === 0xD9 || marker === 0xDA) break; // EOI 或 SOS
            if (marker === 0xE1) { // APP1
                const length = view.getUint16(offset + 2, false);
                const segmentEnd = offset + 2 + length;
                if (segmentEnd <= buffer.byteLength) {
                    const segmentData = new Uint8Array(buffer, offset + 4, length - 2);
                    if (startsWith(segmentData, markerXMP)) {
                        // 跳过标识符，获取 XML
                        let xmlStart = markerXMP.length;
                        while (xmlStart < segmentData.length && segmentData[xmlStart] === 0) xmlStart++;
                        const xmlBytes = segmentData.slice(xmlStart);
                        const xml = new TextDecoder('utf-8').decode(xmlBytes);
                        return parseGPanoXML(xml);
                    }
                }
                offset = segmentEnd;
            } else if (marker >= 0xE0 && marker <= 0xFE) {
                const length = view.getUint16(offset + 2, false);
                offset += 2 + length;
            } else {
                offset += 2;
            }
        }
        return null;
    }

    function stringToBytes(str) {
        const bytes = new Uint8Array(str.length);
        for (let i = 0; i < str.length; i++) {
            bytes[i] = str.charCodeAt(i);
        }
        return bytes;
    }

    function startsWith(data, prefix) {
        if (data.length < prefix.length) return false;
        for (let i = 0; i < prefix.length; i++) {
            if (data[i] !== prefix[i]) return false;
        }
        return true;
    }

    function parseGPanoXML(xml) {
        const result = {};

        // 简单的 XML 属性提取
        const attrMap = {
            'UsePanoramaViewer': 'boolean',
            'CaptureSoftware': 'string',
            'StitchingSoftware': 'string',
            'ProjectionType': 'string',
            'PoseHeadingDegrees': 'number',
            'InitialViewHeadingDegrees': 'number',
            'InitialViewPitchDegrees': 'number',
            'InitialViewRollDegrees': 'number',
            'InitialHorizontalFOVDegrees': 'number',
            'CroppedAreaLeftPixels': 'number',
            'CroppedAreaTopPixels': 'number',
            'CroppedAreaImageWidthPixels': 'number',
            'CroppedAreaImageHeightPixels': 'number',
            'FullPanoWidthPixels': 'number',
            'FullPanoHeightPixels': 'number',
        };

        for (const [attr, type] of Object.entries(attrMap)) {
            const regex = new RegExp(`${attr}\s*=\s*"([^"]*)"`, 'i');
            const match = xml.match(regex);
            if (match) {
                let value = match[1];
                if (type === 'number') value = parseFloat(value);
                if (type === 'boolean') value = value === 'True' || value === 'true';
                result[attr] = value;
            }
        }

        return Object.keys(result).length > 0 ? result : null;
    }

    // ===== 参数推断 =====
    function inferParams(width, height, xmp) {
        const params = {
            haov: 360,
            vaov: 180,
            vOffset: 0,
            minHfov: 30,
            maxHfov: 120,
            autoRotate: 0,
            compass: true,
            showZoomCtrl: true,
            showFullscreenCtrl: true,
        };

        if (xmp) {
            // 使用 XMP 数据
            const fullW = xmp.FullPanoWidthPixels || width;
            const fullH = xmp.FullPanoHeightPixels || height;
            const cropW = xmp.CroppedAreaImageWidthPixels || width;
            const cropH = xmp.CroppedAreaImageHeightPixels || height;
            const cropL = xmp.CroppedAreaLeftPixels || 0;
            const cropT = xmp.CroppedAreaTopPixels || 0;

            params.haov = (cropW / fullW) * 360;
            params.vaov = (cropH / fullH) * 180;
            params.vOffset = ((cropT + cropH / 2 - fullH / 2) / fullH) * 180;

            if (xmp.InitialViewHeadingDegrees !== undefined) {
                params.yaw = xmp.InitialViewHeadingDegrees;
            }
            if (xmp.InitialViewPitchDegrees !== undefined) {
                params.pitch = xmp.InitialViewPitchDegrees;
            }
        } else {
            // 根据图片比例推断
            const ratio = width / height;

            if (Math.abs(ratio - 2) < 0.2) {
                // 接近 2:1，标准球面全景
                params.haov = 360;
                params.vaov = 180;
            } else if (ratio > 2) {
                // 比 2:1 更宽，柱面全景（水平 360°，垂直有限）
                params.haov = 360;
                params.vaov = Math.min(180, Math.round(360 / ratio));
            } else {
                // 比 2:1 窄
                params.vaov = 180;
                params.haov = Math.min(360, Math.round(ratio * 180));
            }

            // 确保 vaov 至少为 30°
            params.vaov = Math.max(30, params.vaov);
        }

        // 根据图片尺寸设置合适的缩放范围
        const pixelPerDegree = width / params.haov;
        params.maxHfov = Math.min(120, Math.round(params.haov * 0.8));
        params.minHfov = Math.max(10, Math.round(50 / pixelPerDegree * 10));

        return params;
    }

    // ===== 更新控制面板 =====
    function updateControls(params) {
        els.rangeHaov.value = Math.round(params.haov);
        els.valHaov.textContent = Math.round(params.haov) + '°';

        els.rangeVaov.value = Math.round(params.vaov);
        els.valVaov.textContent = Math.round(params.vaov) + '°';

        els.rangeVoffset.value = Math.round(params.vOffset);
        els.valVoffset.textContent = Math.round(params.vOffset) + '°';

        els.rangeMinHfov.value = params.minHfov;
        els.valMinHfov.textContent = params.minHfov + '°';

        els.rangeMaxHfov.value = params.maxHfov;
        els.valMaxHfov.textContent = params.maxHfov + '°';

        els.chkAutoRotate.checked = !!params.autoRotate;
        els.chkShowCompass.checked = params.compass !== false;
        els.chkShowZoom.checked = params.showZoomCtrl !== false;
        els.chkShowFullscreen.checked = params.showFullscreenCtrl !== false;
    }

    // ===== 获取当前设置 =====
    function getCurrentSettings() {
        return {
            haov: parseFloat(els.rangeHaov.value),
            vaov: parseFloat(els.rangeVaov.value),
            vOffset: parseFloat(els.rangeVoffset.value),
            minHfov: parseFloat(els.rangeMinHfov.value),
            maxHfov: parseFloat(els.rangeMaxHfov.value),
            autoRotate: els.chkAutoRotate.checked ? -2 : 0,
            compass: els.chkShowCompass.checked,
            showZoomCtrl: els.chkShowZoom.checked,
            showFullscreenCtrl: els.chkShowFullscreen.checked,
        };
    }

    // ===== 显示/隐藏 =====
    function showViewer() {
        els.uploadZone.classList.add('hidden');
        els.viewerWrapper.classList.remove('hidden');
    }

    function showUploadZone() {
        if (viewer) {
            viewer.destroy();
            viewer = null;
        }
        currentImageData = null;
        els.viewerWrapper.classList.add('hidden');
        els.uploadZone.classList.remove('hidden');
        els.fileInput.value = '';
    }

    // ===== 初始化 Pannellum =====
    function initViewer(params) {
        if (viewer) {
            viewer.destroy();
            viewer = null;
        }

        // 清空容器
        els.panoramaContainer.innerHTML = '';

        const config = {
            type: 'equirectangular',
            panorama: currentImageData.dataUrl,
            haov: params.haov,
            vaov: params.vaov,
            vOffset: params.vOffset,
            autoLoad: true,
            compass: params.compass,
            showZoomCtrl: params.showZoomCtrl,
            showFullscreenCtrl: params.showFullscreenCtrl,
            minHfov: params.minHfov,
            maxHfov: params.maxHfov,
            autoRotate: params.autoRotate || 0,
            autoRotateInactivityDelay: 3000,
            friction: 0.15,
            mouseZoom: true,
            doubleClickZoom: true,
            sceneFadeDuration: 500,
        };

        if (params.yaw !== undefined) config.yaw = params.yaw;
        if (params.pitch !== undefined) config.pitch = params.pitch;

        try {
            viewer = pannellum.viewer(els.panoramaContainer, config);
        } catch (err) {
            showToast('初始化查看器失败: ' + err.message, 'error');
            console.error(err);
        }
    }

    // ===== 应用设置 =====
    function applySettings() {
        if (!currentImageData) return;
        const settings = getCurrentSettings();
        const newParams = { ...currentImageData.params, ...settings };
        initViewer(newParams);
        showToast('设置已应用', 'success');
    }

    // ===== 重置视角 =====
    function resetView() {
        if (!viewer) return;
        viewer.setYaw(0, true);
        viewer.setPitch(0, true);
        viewer.setHfov(100, true);
    }

    // ===== 面板控制 =====
    function togglePanel() {
        panelVisible = !panelVisible;
        if (panelVisible) {
            els.controlPanel.classList.remove('collapsed');
        } else {
            els.controlPanel.classList.add('collapsed');
        }
    }

    function hidePanel() {
        panelVisible = false;
        els.controlPanel.classList.add('collapsed');
    }

    // ===== 截图面板控制 =====
    function toggleCapturePanel() {
        capturePanelVisible = !capturePanelVisible;
        if (capturePanelVisible) {
            els.capturePanel.classList.remove('collapsed');
        } else {
            els.capturePanel.classList.add('collapsed');
        }
    }

    function showCapturePanel() {
        capturePanelVisible = true;
        els.capturePanel.classList.remove('collapsed');
    }

    function hideCapturePanel() {
        capturePanelVisible = false;
        els.capturePanel.classList.add('collapsed');
    }

    function onCaptureClick() {
        if (capturePanelVisible) {
            hideCapturePanel();
        } else {
            generateDirectionViews();
            showCapturePanel();
        }
    }

    // ===== 生成方向截图 =====
    function generateDirectionViews() {
        if (!currentImageData || !currentImageData.img) {
            showToast('请先上传全景图片', 'error');
            return;
        }

        showToast('正在生成方向截图...', 'success');

        // 为了性能，将全景图缩放到合理尺寸
        const MAX_SRC_SIZE = 4096;
        let srcW = currentImageData.width;
        let srcH = currentImageData.height;
        if (srcW > MAX_SRC_SIZE) {
            const scale = MAX_SRC_SIZE / srcW;
            srcW = MAX_SRC_SIZE;
            srcH = Math.round(currentImageData.height * scale);
        }

        // 创建临时 canvas 获取像素数据
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = srcW;
        tempCanvas.height = srcH;
        const tempCtx = tempCanvas.getContext('2d');
        tempCtx.drawImage(currentImageData.img, 0, 0, srcW, srcH);
        const srcImageData = tempCtx.getImageData(0, 0, srcW, srcH);
        const srcPixels = srcImageData.data;

        // 输出尺寸
        const outW = captureSettings.width;
        const outH = captureSettings.height;
        const fovDeg = captureSettings.fov;
        const pitchDeg = captureSettings.pitch;

        const directions = [
            { name: 'front', yaw: 0, label: '前' },
            { name: 'right', yaw: 90, label: '右' },
            { name: 'back', yaw: 180, label: '后' },
            { name: 'left', yaw: -90, label: '左' },
        ];

        directions.forEach(dir => {
            const canvas = document.getElementById('canvas-' + dir.name);
            canvas.width = outW;
            canvas.height = outH;
            const ctx = canvas.getContext('2d');
            const dstImageData = ctx.createImageData(outW, outH);

            extractPerspective(
                srcPixels, srcW, srcH,
                dstImageData.data, outW, outH,
                dir.yaw, fovDeg, pitchDeg
            );

            ctx.putImageData(dstImageData, 0, 0);
        });

        showToast('方向截图生成完成', 'success');
    }

    /**
     * 从等距圆柱全景图提取某个方向的透视视图
     * FOV 为水平视野角，垂直方向根据宽高比自动调整，避免拉伸
     *
     * @param {Uint8ClampedArray} srcPixels - 源图像 RGBA 像素数据
     * @param {number} srcW - 源图像宽度
     * @param {number} srcH - 源图像高度
     * @param {Uint8ClampedArray} dstPixels - 目标图像 RGBA 像素数据
     * @param {number} dstW - 目标图像宽度
     * @param {number} dstH - 目标图像高度
     * @param {number} yawDeg - 观察方向角度（度）
     * @param {number} fovDeg - 水平视野角度（度）
     */
    function extractPerspective(srcPixels, srcW, srcH, dstPixels, dstW, dstH, yawDeg, fovDeg, pitchDeg) {
        const yaw = yawDeg * Math.PI / 180;
        const pitch = (pitchDeg || 0) * Math.PI / 180;
        const hfovRad = Math.max(1, Math.min(120, fovDeg)) * Math.PI / 180;
        const tanHalfHfov = Math.tan(hfovRad / 2);

        // 根据宽高比调整垂直方向的视口范围，防止拉伸
        const aspectRatio = dstW / dstH;
        const tanHalfVfov = tanHalfHfov / aspectRatio;

        const cosYaw = Math.cos(yaw);
        const sinYaw = Math.sin(yaw);
        const cosPitch = Math.cos(pitch);
        const sinPitch = Math.sin(pitch);

        for (let py = 0; py < dstH; py++) {
            for (let px = 0; px < dstW; px++) {
                // 归一化到 [-1, 1]，Y 轴翻转（图像坐标系原点在左上）
                const nx = (px / (dstW - 1)) * 2 - 1;
                const ny = 1 - (py / (dstH - 1)) * 2;

                // 相机空间方向向量（透视投影）
                const dx = nx * tanHalfHfov;
                const dy = ny * tanHalfVfov;
                const dz = 1;

                // 归一化方向向量
                const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
                const rdx = dx / len;
                const rdy = dy / len;
                const rdz = dz / len;

                // 绕 X 轴旋转 pitch（俯仰），正值向上看
                const pdx = rdx;
                const pdy = rdy * cosPitch - rdz * sinPitch;
                const pdz = rdy * sinPitch + rdz * cosPitch;

                // 绕 Y 轴旋转 yaw（水平转向），从相机空间转到世界空间
                const wx = pdx * cosYaw + pdz * sinYaw;
                const wy = pdy;
                const wz = -pdx * sinYaw + pdz * cosYaw;

                // 世界空间方向向量转球坐标
                let phi = Math.atan2(wx, wz);   // 水平角 [-π, π]
                let theta = Math.asin(Math.max(-1, Math.min(1, wy))); // 垂直角 [-π/2, π/2]

                // 球坐标转等距圆柱全景图坐标
                let panoU = (phi / (2 * Math.PI) + 0.5) * srcW;
                let panoV = (0.5 - theta / Math.PI) * srcH;

                // U 坐标循环 wrap
                panoU = ((panoU % srcW) + srcW) % srcW;

                // V 坐标 clamp（极点处理）
                panoV = Math.max(0, Math.min(srcH - 1, panoV));

                // 最近邻采样
                const srcX = Math.round(panoU);
                const srcY = Math.round(panoV);
                const srcIdx = (srcY * srcW + srcX) * 4;
                const dstIdx = (py * dstW + px) * 4;

                dstPixels[dstIdx] = srcPixels[srcIdx];
                dstPixels[dstIdx + 1] = srcPixels[srcIdx + 1];
                dstPixels[dstIdx + 2] = srcPixels[srcIdx + 2];
                dstPixels[dstIdx + 3] = 255;
            }
        }
    }

    // ===== 分开保存 =====
    function saveSeparate() {
        if (!currentImageData) {
            showToast('没有可保存的截图', 'error');
            return;
        }

        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        const directions = [
            { canvas: els.canvasFront, name: 'front', label: '前' },
            { canvas: els.canvasRight, name: 'right', label: '右' },
            { canvas: els.canvasBack, name: 'back', label: '后' },
            { canvas: els.canvasLeft, name: 'left', label: '左' },
        ];

        directions.forEach(dir => {
            const link = document.createElement('a');
            link.download = `panorama-${dir.name}-${timestamp}.png`;
            link.href = dir.canvas.toDataURL('image/png');
            link.click();
        });

        showToast('四个方向截图已分别保存', 'success');
    }

    // ===== 合并保存 =====
    function saveMerge() {
        if (!currentImageData) {
            showToast('没有可保存的截图', 'error');
            return;
        }

        const PADDING = 20;
        const BOTTOM_PADDING = 32;
        const LABEL_HEIGHT = 30;
        const GAP = 16;

        // 获取每个 canvas 的尺寸（假设都是正方形且相同）
        const cellW = els.canvasFront.width;
        const cellH = els.canvasFront.height;

        // 计算合并 canvas 尺寸
        const totalW = cellW * 2 + GAP + PADDING * 2;
        const totalH = cellH * 2 + GAP + PADDING + BOTTOM_PADDING + LABEL_HEIGHT * 2 + 20;

        const mergeCanvas = document.createElement('canvas');
        mergeCanvas.width = totalW;
        mergeCanvas.height = totalH;
        const ctx = mergeCanvas.getContext('2d');

        // 背景
        ctx.fillStyle = '#1a1a24';
        ctx.fillRect(0, 0, totalW, totalH);

        // 标题
        ctx.fillStyle = '#e0e0e0';
        ctx.font = 'bold 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.textAlign = 'center';
        const ratioText = captureSettings.aspectRatio;
        const fovText = captureSettings.fov + '\u00B0';
        ctx.fillText(`全景图方向截图  |  比例 ${ratioText}  |  FOV ${fovText}`, totalW / 2, PADDING + 16);

        // 绘制四个方向
        const directions = [
            { canvas: els.canvasFront, label: '前 Front', col: 0, row: 0 },
            { canvas: els.canvasRight, label: '右 Right', col: 1, row: 0 },
            { canvas: els.canvasBack, label: '后 Back', col: 0, row: 1 },
            { canvas: els.canvasLeft, label: '左 Left', col: 1, row: 1 },
        ];

        const startY = PADDING + LABEL_HEIGHT + 10;

        directions.forEach(dir => {
            const x = PADDING + dir.col * (cellW + GAP);
            const y = startY + dir.row * (cellH + GAP + LABEL_HEIGHT);

            // 标签背景
            ctx.fillStyle = 'rgba(74, 158, 255, 0.1)';
            ctx.fillRect(x, y, cellW, LABEL_HEIGHT);

            // 标签文字
            ctx.fillStyle = '#4a9eff';
            ctx.font = 'bold 13px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(dir.label, x + cellW / 2, y + LABEL_HEIGHT / 2);

            // 图像
            ctx.drawImage(dir.canvas, x, y + LABEL_HEIGHT, cellW, cellH);

            // 边框
            ctx.strokeStyle = '#2a2a3a';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y + LABEL_HEIGHT, cellW, cellH);
        });

        // 下载
        const link = document.createElement('a');
        const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
        link.download = `panorama-directions-${timestamp}.png`;
        link.href = mergeCanvas.toDataURL('image/png');
        link.click();

        showToast('截图已保存', 'success');
    }

    // ===== 全屏 =====
    function toggleFullscreen() {
        if (!document.fullscreenElement) {
            els.viewerWrapper.requestFullscreen().catch(err => {
                showToast('无法进入全屏: ' + err.message, 'error');
            });
        } else {
            document.exitFullscreen();
        }
    }

    // ===== Toast 提示 =====
    function showToast(message, type) {
        if (toastTimer) clearTimeout(toastTimer);
        els.toast.textContent = message;
        els.toast.className = 'toast show ' + (type || '');
        toastTimer = setTimeout(() => {
            els.toast.classList.remove('show');
        }, 3000);
    }

    // ===== 灯箱 =====
    function openLightbox(index) {
        if (!currentImageData) return;
        lightboxIndex = index;
        updateLightbox();
        els.lightbox.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
        els.lightbox.classList.add('hidden');
        document.body.style.overflow = '';
    }

    function lightboxPrev() {
        lightboxIndex = (lightboxIndex - 1 + lightboxItems.length) % lightboxItems.length;
        updateLightbox();
    }

    function lightboxNext() {
        lightboxIndex = (lightboxIndex + 1) % lightboxItems.length;
        updateLightbox();
    }

    function updateLightbox() {
        const item = lightboxItems[lightboxIndex];
        const canvas = document.getElementById(item.canvas);
        els.lightboxImg.src = canvas.toDataURL('image/png');
        els.lightboxLabel.textContent = item.label;
    }

    function handleLightboxKey(e) {
        if (els.lightbox.classList.contains('hidden')) return;
        if (e.key === 'Escape') {
            closeLightbox();
        } else if (e.key === 'ArrowLeft') {
            lightboxPrev();
        } else if (e.key === 'ArrowRight') {
            lightboxNext();
        }
    }

    // ===== 截图设置回调 =====
    function onAspectRatioClick(btn) {
        // 更新按钮状态
        els.aspectBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        captureSettings.aspectRatio = btn.dataset.ratio;
        updateCaptureSizeFromRatio();

        // 如果已有图片，自动重新生成
        if (currentImageData) {
            generateDirectionViews();
        }
    }

    function onFovChange() {
        captureSettings.fov = parseFloat(els.rangeFov.value);
        if (currentImageData) {
            generateDirectionViews();
        }
    }

    function onPitchChange() {
        captureSettings.pitch = parseFloat(els.rangePitch.value);
        if (currentImageData) {
            generateDirectionViews();
        }
    }

    function onSizeChange(changedField) {
        const ratio = captureSettings.aspectRatio;
        const isLocked = ratio !== 'free';

        let w = parseInt(els.inputWidth.value, 10) || 320;
        let h = parseInt(els.inputHeight.value, 10) || 320;

        // 限制范围并 16 对齐
        w = Math.max(64, Math.min(2048, Math.round(w / 16) * 16));
        h = Math.max(64, Math.min(2048, Math.round(h / 16) * 16));

        // 固定比例模式下联动调整
        if (isLocked) {
            const ratioVal = parseRatio(ratio);
            if (changedField === 'width' && ratioVal > 0) {
                h = Math.round(w / ratioVal / 16) * 16;
                h = Math.max(64, Math.min(2048, h));
            } else if (changedField === 'height' && ratioVal > 0) {
                w = Math.round(h * ratioVal / 16) * 16;
                w = Math.max(64, Math.min(2048, w));
            }
        }

        captureSettings.width = w;
        captureSettings.height = h;

        // 同步更新输入框
        els.inputWidth.value = w;
        els.inputHeight.value = h;

        if (currentImageData) {
            generateDirectionViews();
        }
    }

    function parseRatio(ratioStr) {
        if (ratioStr === 'free') return 0;
        const parts = ratioStr.split(':');
        if (parts.length === 2) {
            const w = parseFloat(parts[0]);
            const h = parseFloat(parts[1]);
            if (h > 0) return w / h;
        }
        return 0;
    }

    function updateCaptureSizeFromRatio() {
        const ratio = captureSettings.aspectRatio;

        // "自由" 模式下不做任何事，保持当前尺寸
        if (ratio === 'free') return;

        const baseSize = 320;
        let w, h;

        switch (ratio) {
            case '1:1':  w = baseSize; h = baseSize; break;
            case '4:3':  w = Math.round(baseSize * 4 / 3); h = baseSize; break;
            case '16:9': w = Math.round(baseSize * 16 / 9); h = baseSize; break;
            case '2:1':  w = baseSize * 2; h = baseSize; break;
            case '3:2':  w = Math.round(baseSize * 3 / 2); h = baseSize; break;
            default:     w = baseSize; h = baseSize;
        }

        // 16对齐
        w = Math.round(w / 16) * 16;
        h = Math.round(h / 16) * 16;

        captureSettings.width = w;
        captureSettings.height = h;
        els.inputWidth.value = w;
        els.inputHeight.value = h;
    }

    // ===== 启动 =====
    init();
})();
