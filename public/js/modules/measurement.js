/**
 * MeasurementModule - Advanced Professional Engine
 * Logic migrated from the React MVP to ensure production-grade accuracy.
 * Handles: Calibration via reference box, real-world metric conversion, 
 * and 4-way relative positioning lines.
 */
export const MeasurementModule = {
    state: {
        canvas: null,
        ctx: null,
        img: null,
        mode: 'calibrate', // 'calibrate' or 'measure'
        rects: [],
        currentRect: null,

        // Transform state
        scale: 1,
        offset: { x: 0, y: 0 },

        // Calibration
        ppm: null, // pixels per metric unit (cm)
        refWidth: 10, // cm
        refHeight: 10, // cm

        // Interaction
        isPanning: false,
        lastMousePos: { x: 0, y: 0 },
        selectedIdx: null,
        isDrawing: false,
        currentPhoto: null
    },

    init(canvasId) {
        this.state.canvas = document.getElementById(canvasId);
        if (!this.state.canvas) return;
        this.state.ctx = this.state.canvas.getContext('2d');

        // Attach Event Listeners
        this.attachListeners();
        console.log('Advanced Measurement Engine Initialized.');
    },

    async loadImage(url) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                this.state.img = img;
                this.state.currentPhoto = url;
                this.resetTransform();
                this.render();
                resolve();
            };
            img.src = url;
        });
    },

    resetTransform() {
        if (!this.state.canvas || !this.state.img) return;
        this.state.canvas.width = 600; // Standardized display width
        this.state.canvas.height = (this.state.img.height / this.state.img.width) * 600;
        this.state.scale = 1;
        this.state.offset = { x: 0, y: 0 };
        this.state.rects = [];
        this.state.ppm = null;
        this.state.mode = 'calibrate';
    },

    setMode(mode) {
        this.state.mode = mode;
        this.render();
    },

    setRefSize(w, h) {
        this.state.refWidth = parseFloat(w) || 10;
        this.state.refHeight = parseFloat(h) || 10;
        this.render();
    },

    confirmCalibration() {
        if (!this.state.img || this.state.refWidth <= 0) return;
        const canvas = this.state.canvas;
        const guideWidthPx = canvas.width * 0.4; // Fixed reference width in screen coords

        // Calculate PPM: (Pixels on screen / current zoom) / (Real world cm)
        this.state.ppm = (guideWidthPx / this.state.scale) / this.state.refWidth;
        this.state.mode = 'measure';
        this.render();
        return this.state.ppm;
    },

    getInternalPos(e) {
        const canvas = this.state.canvas;
        const rect = canvas.getBoundingClientRect();
        const clientX = e.clientX - rect.left;
        const clientY = e.clientY - rect.top;
        const viewScaleX = canvas.width / rect.width;
        const viewScaleY = canvas.height / rect.height;
        return {
            x: (clientX * viewScaleX - this.state.offset.x) / this.state.scale,
            y: (clientY * viewScaleY - this.state.offset.y) / this.state.scale
        };
    },

    attachListeners() {
        const canvas = this.state.canvas;
        canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        window.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        window.addEventListener('mouseup', () => this.handleMouseUp());
        canvas.addEventListener('wheel', (e) => this.handleWheel(e), { passive: false });
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    },

    handleMouseDown(e) {
        if (!this.state.img) return;

        // Panning with Middle Mouse or Right Mouse or in Calibrate mode
        if (e.button === 1 || e.button === 2 || this.state.mode === 'calibrate') {
            this.state.isPanning = true;
            this.state.lastMousePos = { x: e.clientX, y: e.clientY };
            return;
        }

        // Measure Mode - Start Drawing
        const pos = this.getInternalPos(e);
        this.state.currentRect = { x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y };
        this.state.isDrawing = true;
    },

    handleMouseMove(e) {
        if (this.state.isPanning) {
            const dx = e.clientX - this.state.lastMousePos.x;
            const dy = e.clientY - this.state.lastMousePos.y;
            this.state.offset.x += dx;
            this.state.offset.y += dy;
            this.state.lastMousePos = { x: e.clientX, y: e.clientY };
            this.render();
            return;
        }

        if (this.state.isDrawing && this.state.currentRect) {
            const pos = this.getInternalPos(e);
            this.state.currentRect.x2 = pos.x;
            this.state.currentRect.y2 = pos.y;
            this.render();
        }
    },

    handleMouseUp() {
        this.state.isPanning = false;
        if (this.state.isDrawing && this.state.currentRect) {
            const rw = Math.abs(this.state.currentRect.x2 - this.state.currentRect.x1);
            const rh = Math.abs(this.state.currentRect.y2 - this.state.currentRect.y1);
            if (rw > 5 && rh > 5) {
                this.state.rects.push({ ...this.state.currentRect });
            }
            this.state.currentRect = null;
            this.state.isDrawing = false;
            this.render();
        }
    },

    handleWheel(e) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        const newScale = Math.max(0.1, Math.min(10, this.state.scale * delta));

        // Zoom towards mouse
        const rect = this.state.canvas.getBoundingClientRect();
        const mx = (e.clientX - rect.left) * (this.state.canvas.width / rect.width);
        const my = (e.clientY - rect.top) * (this.state.canvas.height / rect.height);

        const worldX = (mx - this.state.offset.x) / this.state.scale;
        const worldY = (my - this.state.offset.y) / this.state.scale;

        this.state.scale = newScale;
        this.state.offset.x = mx - worldX * newScale;
        this.state.offset.y = my - worldY * newScale;

        this.render();
    },

    render() {
        if (!this.state.ctx || !this.state.img) return;
        const { ctx, canvas, img, scale, offset, mode, rects, currentRect, ppm, refWidth, refHeight } = this.state;

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 1. Draw Image
        ctx.save();
        ctx.translate(offset.x, offset.y);
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);

        // Guide bounds in image coords
        const guideW = canvas.width * 0.4;
        const guideH = guideW * (refHeight / (refWidth || 1));
        const gx = (canvas.width - guideW) / 2;
        const gy = (canvas.height - guideH) / 2;
        const intL = (gx - offset.x) / scale;
        const intR = (gx + guideW - offset.x) / scale;
        const intT = (gy - offset.y) / scale;
        const intB = (gy + guideH - offset.y) / scale;

        // 2. Draw Measurements
        rects.forEach((r, idx) => {
            const rx = Math.min(r.x1, r.x2);
            const ry = Math.min(r.y1, r.y2);
            const rw = Math.abs(r.x2 - r.x1);
            const rh = Math.abs(r.y2 - r.y1);

            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2 / scale;
            ctx.strokeRect(rx, ry, rw, rh);

            if (ppm) {
                ctx.fillStyle = '#ef4444';
                ctx.font = `bold ${14 / scale}px sans-serif`;
                ctx.fillText(`${(rw / ppm).toFixed(1)}x${(rh / ppm).toFixed(1)}cm`, rx, ry - 5 / scale);

                // Helper lines
                ctx.setLineDash([4 / scale, 4 / scale]);
                ctx.lineWidth = 1 / scale;
                ctx.strokeStyle = 'rgba(239, 68, 68, 0.4)';
                const midX = rx + rw / 2;
                const midY = ry + rh / 2;

                // Left & Right lines to reference
                ctx.beginPath(); ctx.moveTo(intL, midY); ctx.lineTo(rx, midY); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(rx + rw, midY); ctx.lineTo(intR, midY); ctx.stroke();
                // Top & Bottom
                ctx.beginPath(); ctx.moveTo(midX, intT); ctx.lineTo(midX, ry); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(midX, ry + rh); ctx.lineTo(midX, intB); ctx.stroke();
                ctx.setLineDash([]);
            }
        });

        if (currentRect) {
            ctx.strokeStyle = '#fbbf24';
            ctx.setLineDash([5 / scale, 5 / scale]);
            ctx.strokeRect(Math.min(currentRect.x1, currentRect.x2), Math.min(currentRect.y1, currentRect.y2), Math.abs(currentRect.x2 - currentRect.x1), Math.abs(currentRect.y2 - currentRect.y1));
            ctx.setLineDash([]);
        }
        ctx.restore();

        // 3. Draw UI Overlay (Fixed on screen)
        if (mode === 'calibrate') {
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 4]);
            ctx.strokeRect(gx, gy, guideW, guideH);
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
            ctx.fillRect(gx, gy, guideW, guideH);
        } else {
            ctx.strokeStyle = 'rgba(59, 130, 246, 0.2)';
            ctx.setLineDash([5, 5]);
            ctx.strokeRect(gx, gy, guideW, guideH);
            ctx.setLineDash([]);
        }
    },

    getData() {
        return {
            img: this.state.currentPhoto,
            rects: this.state.rects,
            ppm: this.state.ppm,
            refWidth: this.state.refWidth,
            refHeight: this.state.refHeight
        };
    }
};

window.MeasurementModule = MeasurementModule;
