import { EditorState } from "../state/types";
import { worldToScreen, getObjectRenderSizeMm } from "../state/geometry";

function drawArrow(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number) {
    const headlen = 10;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2 - headlen * Math.cos(angle - Math.PI / 6), y2 - headlen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headlen * Math.cos(angle + Math.PI / 6), y2 - headlen * Math.sin(angle + Math.PI / 6));
    ctx.stroke();

    // Secondary head
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + headlen * Math.cos(angle - Math.PI / 6), y1 + headlen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 + headlen * Math.cos(angle + Math.PI / 6), y1 + headlen * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
}

export function render(state: EditorState, ctx: CanvasRenderingContext2D, assetImages: Record<string, HTMLImageElement>) {
    const { camera, dpr, objectOrder, objects, selectedObjectId, productRealWidthMm } = state;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, ctx.canvas.width / dpr, ctx.canvas.height / dpr);

    // Objects
    objectOrder.forEach((id) => {
        const obj = objects[id];
        const assetImg = assetImages[obj.assetId];
        if (!assetImg) return;

        // FIXED: The image width is locked to a standard size or based on aspect ratio
        const sizeMm = getObjectRenderSizeMm(obj);
        const screenPos = worldToScreen(obj.transform.posMm, camera);
        const screenW = sizeMm.w * camera.zoom;
        const screenH = sizeMm.h * camera.zoom;

        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(obj.transform.rotationRad);

        // 1. Draw Background Product Image
        ctx.drawImage(assetImg, -screenW / 2, -screenH / 2, screenW, screenH);

        // 2. Draw Customization Area (BBox) and DIMENSIONS ON IT
        const calib = obj.calibration;
        if (calib && calib.bbox) {
            const bx = (calib.bbox.x / assetImg.width) * screenW - screenW / 2;
            const by = (calib.bbox.y / assetImg.height) * screenH - screenH / 2;
            const bw = (calib.bbox.w / assetImg.width) * screenW;
            const bh = (calib.bbox.h / assetImg.height) * screenH;

            // Draw Box
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = "#0099de";
            ctx.lineWidth = 1.5;
            ctx.strokeRect(bx, by, bw, bh);
            ctx.setLineDash([]);

            // Calculate Real World Dimensions of this box
            // Formula: (box_px / total_px) * total_real_mm
            const realW = ((calib.bbox.w / assetImg.width) * productRealWidthMm).toFixed(1);
            const realH = ((calib.bbox.h / assetImg.width) * productRealWidthMm).toFixed(1); // Aspect ratio is preserved from assetImg

            // Draw Dimension Arrows & Labels ON THE BOX
            if (state.showOverlay && parseFloat(realW) > 0) {
                ctx.strokeStyle = "#f65b13";
                ctx.fillStyle = "#f65b13";
                ctx.font = "bold 14px sans-serif";

                // Horizontal Dimension (Bottom of box)
                const yOff = by + bh + 20;
                drawArrow(ctx, bx, yOff, bx + bw, yOff);
                ctx.textAlign = "center";
                ctx.fillText(`${realW} mm`, bx + bw / 2, yOff + 18);

                // Vertical Dimension (Right of box)
                const xOff = bx + bw + 20;
                drawArrow(ctx, xOff, by, xOff, by + bh);
                ctx.save();
                ctx.translate(xOff + 18, by + bh / 2);
                ctx.rotate(Math.PI / 2);
                ctx.textAlign = "center";
                ctx.fillText(`${realH} mm`, 0, 0);
                ctx.restore();
            }

            // Handle points
            ctx.fillStyle = "#0099de";
            [
                { x: bx, y: by }, { x: bx + bw, y: by },
                { x: bx, y: by + bh }, { x: bx + bw, y: by + bh }
            ].forEach(p => {
                ctx.beginPath();
                ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
                ctx.fill();
            });
        }

        // Selection Outline (Only in select mode, subtler)
        if (id === selectedObjectId && state.tool === "select") {
            ctx.strokeStyle = "rgba(0, 153, 222, 0.3)";
            ctx.lineWidth = 1;
            ctx.strokeRect(-screenW / 2, -screenH / 2, screenW, screenH);
        }

        ctx.restore();
    });

    ctx.restore();
}
