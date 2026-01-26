import { Vec2, Camera, ProductObject } from "./types";

export function worldToScreen(world: Vec2, camera: Camera): Vec2 {
    return {
        x: world.x * camera.zoom + camera.pan.x,
        y: world.y * camera.zoom + camera.pan.y,
    };
}

export function screenToWorld(screen: Vec2, camera: Camera): Vec2 {
    return {
        x: (screen.x - camera.pan.x) / camera.zoom,
        y: (screen.y - camera.pan.y) / camera.zoom,
    };
}

export function getObjectRenderSizeMm(obj: ProductObject): { w: number; h: number } {
    const w = obj.physicalSize.wMm * obj.transform.userScale;
    const h = obj.physicalSize.hMm * obj.transform.userScale;
    return { w, h };
}

export function pointInRotatedRectScreen(
    pScreen: Vec2,
    rectCenterScreen: Vec2,
    rectSizeScreen: { w: number; h: number },
    rotationRad: number
): boolean {
    const dx = pScreen.x - rectCenterScreen.x;
    const dy = pScreen.y - rectCenterScreen.y;

    const cos = Math.cos(-rotationRad);
    const sin = Math.sin(-rotationRad);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;

    return Math.abs(lx) <= rectSizeScreen.w / 2 && Math.abs(ly) <= rectSizeScreen.h / 2;
}
