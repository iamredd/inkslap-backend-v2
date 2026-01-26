import { EditorState } from "../state/types";
import { render } from "../renderer/render";

export async function exportPNG(state: EditorState, assetImages: Record<string, HTMLImageElement>) {
    const canvas = document.createElement("canvas");
    const dpr = 2; // High res export
    canvas.width = 1200 * dpr;
    canvas.height = 800 * dpr;

    // Create a temporary state with camera centered on objects or a reasonable viewport
    const exportState = {
        ...state,
        dpr: dpr,
        camera: {
            zoom: 2,
            pan: { x: 100, y: 100 }
        }
    };

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    render(exportState, ctx, assetImages);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `measurement-export-${Date.now()}.png`;
        a.click();
        URL.revokeObjectURL(url);
    }
}
