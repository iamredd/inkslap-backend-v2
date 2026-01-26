export type Unit = "mm" | "cm" | "in";

export type ToolMode =
    | "select"
    | "pan"
    | "calibrate-bbox"
    | "measure-overlay";

export type InteractionState =
    | { kind: "idle" }
    | { kind: "panning"; pointerId: number; startScreen: Vec2; startCamera: Camera }
    | { kind: "drag-object"; pointerId: number; objectId: string; startWorld: Vec2; startObjectPos: Vec2 }
    | { kind: "resize-bbox"; pointerId: number; objectId: string; handle: BBoxHandle; startBBox: BBox; anchorWorld: Vec2 }
    | { kind: "create-bbox"; pointerId: number; objectId: string; startWorld: Vec2 }
    | { kind: "rotate-object"; pointerId: number; objectId: string; startAngleRad: number; startRotationRad: number };

export interface Vec2 { x: number; y: number; }

export interface Camera {
    zoom: number; // screenPx per worldMm
    pan: Vec2;    // screen offset in css px
}

export interface Asset {
    id: string;
    url: string;
    widthPx: number;
    heightPx: number;
    hash: string;
}

export interface BBox {
    x: number; // in image pixel space
    y: number;
    w: number;
    h: number;
}

export type CalibrationStatus = "valid" | "warning" | "invalid";
export type CalibrationStrategy = "fitHeight" | "fitWidth" | "average";

export interface Calibration {
    method: "bbox";
    bbox: BBox;
    strategy: CalibrationStrategy;
    sxMmPerPx: number;
    syMmPerPx: number;
    errorRatioPct: number;
    status: CalibrationStatus;
    createdAt: string;
    updatedAt: string;
}

export interface PhysicalSizeMM {
    wMm: number;
    hMm: number;
    dMm?: number;
}

export interface Transform {
    posMm: Vec2;
    rotationRad: number;
    userScale: number;
}

export interface ProductObject {
    id: string;
    name: string;
    assetId: string;
    physicalSize: PhysicalSizeMM;
    calibration?: Calibration;
    transform: Transform;
    overlayEnabled: boolean;
    lockedToTrueSize: boolean;
}

export type BBoxHandle =
    | "nw" | "n" | "ne"
    | "w" | "e"
    | "sw" | "s" | "se";

export interface EditorState {
    tool: ToolMode;
    interaction: InteractionState;

    camera: Camera;
    dpr: number;

    assets: Record<string, Asset>;
    objects: Record<string, ProductObject>;
    objectOrder: string[];

    selectedObjectId?: string;

    showGrid: boolean;
    showRuler: boolean;
    showOverlay: boolean;

    productRealWidthMm: number; // The real width of the product in the photo
    hoverHit?: { objectId: string; part: HitPart };
}

export type HitPart =
    | { kind: "object-body" }
    | { kind: "bbox-handle"; handle: BBoxHandle }
    | { kind: "rotate-handle" }
    | { kind: "none" };
