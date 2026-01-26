import { PDFDocument } from 'pdf-lib';
import { EditorState } from "../state/types";
import { render } from "../renderer/render";

export async function exportPDF(state: EditorState, assetImages: Record<string, HTMLImageElement>) {
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    render({ ...state, dpr: 1 }, ctx, assetImages);

    const pngDataUrl = canvas.toDataURL("image/png");
    const pngImageBytes = await fetch(pngDataUrl).then((res) => res.arrayBuffer());

    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595.28, 841.89]); // A4 in points
    const pngImage = await pdfDoc.embedPng(pngImageBytes);

    const { width, height } = pngImage.scale(0.5);
    page.drawImage(pngImage, {
        x: 50,
        y: page.getHeight() - height - 50,
        width,
        height,
    });

    const pdfBytes = await pdfDoc.save();
    const blob = new Blob([pdfBytes as any], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `measurement-report-${Date.now()}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
}
