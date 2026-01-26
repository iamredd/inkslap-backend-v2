import { EditorState, Camera, Vec2, ToolMode, Transform, BBox, HitPart } from "./types";

export type EditorAction =
    | { type: "SET_TOOL"; tool: ToolMode }
    | { type: "SELECT_OBJECT"; objectId?: string }
    | { type: "SET_CAMERA"; camera: Camera }
    | { type: "WHEEL_ZOOM"; screen: Vec2; deltaY: number }
    | { type: "UPDATE_OBJECT_TRANSFORM"; objectId: string; transform: Partial<Transform> }
    | { type: "UPDATE_OBJECT_BBOX"; objectId: string; bbox: Partial<BBox> }
    | { type: "SET_INTERACTION"; interaction: EditorState["interaction"] }
    | { type: "SET_HOVER_HIT"; hoverHit?: { objectId: string; part: HitPart } }
    | { type: "UPDATE_OBJECT_CALIBRATION"; objectId: string; calibration: any }
    | { type: "SET_PRODUCT_REAL_WIDTH"; widthMm: number };

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
    switch (action.type) {
        case "SET_TOOL":
            return { ...state, tool: action.tool };
        case "SELECT_OBJECT":
            return { ...state, selectedObjectId: action.objectId };
        case "SET_CAMERA":
            return { ...state, camera: action.camera };
        case "WHEEL_ZOOM": {
            const { camera } = state;
            const zoomSpeed = 0.001;
            const newZoom = Math.max(0.1, Math.min(20, camera.zoom * (1 - action.deltaY * zoomSpeed)));

            // Zoom towards mouse position
            const worldPos = {
                x: (action.screen.x - camera.pan.x) / camera.zoom,
                y: (action.screen.y - camera.pan.y) / camera.zoom
            };

            const newPan = {
                x: action.screen.x - worldPos.x * newZoom,
                y: action.screen.y - worldPos.y * newZoom
            };

            return { ...state, camera: { zoom: newZoom, pan: newPan } };
        }
        case "UPDATE_OBJECT_TRANSFORM": {
            const obj = state.objects[action.objectId];
            if (!obj) return state;
            return {
                ...state,
                objects: {
                    ...state.objects,
                    [action.objectId]: {
                        ...obj,
                        transform: { ...obj.transform, ...action.transform }
                    }
                }
            };
        }
        case "UPDATE_OBJECT_BBOX": {
            const obj = state.objects[action.objectId];
            if (!obj) return state;
            const currentCalib = obj.calibration || {
                method: "bbox", strategy: "average",
                sxMmPerPx: 0, syMmPerPx: 0, errorRatioPct: 0,
                status: "invalid", createdAt: "", updatedAt: "",
                bbox: { x: 0, y: 0, w: 0, h: 0 }
            };
            const oldBBox = (currentCalib as any).bbox || { x: 0, y: 0, w: 0, h: 0 };
            return {
                ...state,
                objects: {
                    ...state.objects,
                    [action.objectId]: {
                        ...obj,
                        calibration: {
                            ...currentCalib,
                            bbox: { ...oldBBox, ...action.bbox },
                            updatedAt: new Date().toISOString()
                        } as any
                    }
                }
            };
        }
        case "UPDATE_OBJECT_CALIBRATION": {
            const obj = state.objects[action.objectId];
            if (!obj) return state;
            return {
                ...state,
                objects: {
                    ...state.objects,
                    [action.objectId]: {
                        ...obj,
                        calibration: action.calibration
                    }
                }
            };
        }
        case "SET_PRODUCT_REAL_WIDTH":
            return { ...state, productRealWidthMm: action.widthMm };
        case "SET_INTERACTION":
            return { ...state, interaction: action.interaction };
        case "SET_HOVER_HIT":
            return { ...state, hoverHit: action.hoverHit };
        default:
            return state;
    }
}
