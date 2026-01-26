import { EditorState } from "./types";

export const initialState: EditorState = {
    tool: "select",
    interaction: { kind: "idle" },
    camera: {
        zoom: 1, // 1px per 1mm
        pan: { x: 100, y: 100 },
    },
    dpr: window.devicePixelRatio || 1,
    assets: {
        "sample-asset": {
            id: "sample-asset",
            url: "https://placehold.co/600x400/png",
            widthPx: 600,
            heightPx: 400,
            hash: "abc",
        },
    },
    objects: {
        "obj-1": {
            id: "obj-1",
            name: "Sample Object",
            assetId: "sample-asset",
            physicalSize: { wMm: 300, hMm: 200 },
            transform: {
                posMm: { x: 150, y: 100 },
                rotationRad: 0,
                userScale: 1,
            },
            overlayEnabled: true,
            lockedToTrueSize: true,
        },
    },
    objectOrder: ["obj-1"],
    showGrid: true,
    showRuler: true,
    showOverlay: true,
    productRealWidthMm: 200, // Default 20cm
};
