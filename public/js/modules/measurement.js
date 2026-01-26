/**
 * MeasurementModule - Independent module for image-based size marking.
 * Separated from business logic to ensure maintainability.
 */
export const MeasurementModule = {
    state: {
        canvas: null,
        ctx: null,
        img: null,
        ppm: null, // pixels per mm
        refWidth: 10, // cm
        rects: [],
        currentPhoto: null
    },

    init(canvasId) {
        this.state.canvas = document.getElementById(canvasId);
        if (!this.state.canvas) return;
        this.state.ctx = this.state.canvas.getContext('2d');
        console.log('Measurement Engine Initialized on:', canvasId);
    },

    async loadImage(url) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                this.state.img = img;
                this.state.currentPhoto = url;
                this.resizeCanvas();
                this.draw();
                resolve();
            };
            img.src = url;
        });
    },

    resizeCanvas() {
        if (!this.state.img || !this.state.canvas) return;
        const width = 600; // Fixed width for standardization
        const height = (this.state.img.height / this.state.img.width) * width;
        this.state.canvas.width = width;
        this.state.canvas.height = height;
    },

    setRefWidth(cm) {
        this.state.refWidth = parseFloat(cm) || 10;
        console.log('Reference width set to:', this.state.refWidth, 'cm');
    },

    draw() {
        if (!this.state.ctx || !this.state.img) return;
        const { ctx, canvas, img } = this.state;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Placeholder for future features (rects, rulers, etc.)
    },

    // Get current state for saving
    getData() {
        return {
            photo: this.state.currentPhoto,
            refWidth: this.state.refWidth
        };
    }
};

window.MeasurementModule = MeasurementModule;
