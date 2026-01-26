import React, { useRef, useEffect, useReducer, useState } from "react";
import { editorReducer } from "../state/reducer";
import { initialState } from "../state/initialState";
import { render } from "../renderer/render";
import { screenToWorld, getObjectRenderSizeMm, worldToScreen } from "../state/geometry";
import { exportPNG } from "../export/exportPNG";
import { exportPDF } from "../export/exportPDF";

export const EditorCanvas: React.FC = () => {
    const [state, dispatch] = useReducer(editorReducer, initialState);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [assetImages, setAssetImages] = useState<Record<string, HTMLImageElement>>({});

    useEffect(() => {
        Object.values(state.assets).forEach((asset) => {
            const img = new Image();
            img.src = asset.url;
            img.onload = () => {
                setAssetImages((prev) => ({ ...prev, [asset.id]: img }));
            };
        });
    }, []);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const handleResize = () => {
            canvas.width = canvas.parentElement?.clientWidth || 800;
            canvas.height = canvas.parentElement?.clientHeight || 600;
            render(state, ctx, assetImages);
        };

        window.addEventListener("resize", handleResize);
        handleResize();
        return () => window.removeEventListener("resize", handleResize);
    }, [state, assetImages]);

    const handlePointerDown = (e: React.PointerEvent) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const screen = { x: e.clientX - rect.left, y: e.clientY - rect.top };

        // Always target the product in the center for this specific use case
        const hitObjectId = state.objectOrder[0];
        if (!hitObjectId) return;

        canvas.setPointerCapture(e.pointerId);
        const worldPos = screenToWorld(screen, state.camera);

        if (state.tool === "calibrate-bbox") {
            dispatch({
                type: "SET_INTERACTION",
                interaction: { kind: "create-bbox", pointerId: e.pointerId, objectId: hitObjectId, startWorld: worldPos }
            });
        } else if (state.tool === "pan") {
            dispatch({
                type: "SET_INTERACTION",
                interaction: { kind: "panning", pointerId: e.pointerId, startScreen: screen, startCamera: state.camera }
            });
        }
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const screen = { x: e.clientX - rect.left, y: e.clientY - rect.top };

        if (state.interaction.kind === "panning") {
            const deltaScreen = { x: screen.x - state.interaction.startScreen.x, y: screen.y - state.interaction.startScreen.y };
            dispatch({
                type: "SET_CAMERA",
                camera: { ...state.camera, pan: { x: state.interaction.startCamera.pan.x + deltaScreen.x, y: state.interaction.startCamera.pan.y + deltaScreen.y } }
            });
        } else if (state.interaction.kind === "create-bbox") {
            const worldPos = screenToWorld(screen, state.camera);
            const obj = state.objects[state.interaction.objectId];
            const asset = state.assets[obj.assetId];
            const sizeMm = getObjectRenderSizeMm(obj);

            const pxStart = {
                x: ((state.interaction.startWorld.x - obj.transform.posMm.x + sizeMm.w / 2) / sizeMm.w) * asset.widthPx,
                y: ((state.interaction.startWorld.y - obj.transform.posMm.y + sizeMm.h / 2) / sizeMm.h) * asset.heightPx
            };
            const pxCurrent = {
                x: ((worldPos.x - obj.transform.posMm.x + sizeMm.w / 2) / sizeMm.w) * asset.widthPx,
                y: ((worldPos.y - obj.transform.posMm.y + sizeMm.h / 2) / sizeMm.h) * asset.heightPx
            };

            dispatch({
                type: "UPDATE_OBJECT_BBOX",
                objectId: state.interaction.objectId,
                bbox: {
                    x: Math.max(0, Math.min(asset.widthPx, Math.min(pxStart.x, pxCurrent.x))),
                    y: Math.max(0, Math.min(asset.heightPx, Math.min(pxStart.y, pxCurrent.y))),
                    w: Math.max(0, Math.min(asset.widthPx, Math.abs(pxCurrent.x - pxStart.x))),
                    h: Math.max(0, Math.min(asset.heightPx, Math.abs(pxCurrent.y - pxStart.y)))
                }
            });
        }
    };

    const handlePointerUp = (e: React.PointerEvent) => {
        canvasRef.current?.releasePointerCapture(e.pointerId);
        dispatch({ type: "SET_INTERACTION", interaction: { kind: "idle" } });
    };

    const handleWheel = (e: React.WheelEvent) => {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        const screen = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        dispatch({ type: "WHEEL_ZOOM", screen, deltaY: e.deltaY });
    };

    return (
        <div style={{ width: "100%", height: "100%", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column" }}>
            {/* Calibration Panel */}
            <div style={{ background: "#fff", borderBottom: "1px solid #eee", padding: "15px 25px", display: "flex", alignItems: "center", gap: 30, boxShadow: "0 2px 5px rgba(0,0,0,0.05)", zIndex: 10 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "#666" }}>1. 商品照片真實寬度 (mm)</label>
                    <input
                        type="number"
                        value={state.productRealWidthMm}
                        onChange={(e) => dispatch({ type: "SET_PRODUCT_REAL_WIDTH", widthMm: parseInt(e.target.value) || 0 })}
                        style={{ padding: "8px 12px", borderRadius: 6, border: "1px solid #ddd", width: 150, fontSize: 14 }}
                    />
                </div>

                <div style={{ height: 30, width: 1, background: "#eee" }}></div>

                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "#666" }}>2. 操作模式</label>
                    <div style={{ display: "flex", background: "#f1f5f9", borderRadius: 8, padding: 3 }}>
                        <button
                            onClick={() => dispatch({ type: "SET_TOOL", tool: "calibrate-bbox" })}
                            style={{
                                padding: "6px 16px", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 13,
                                background: state.tool === "calibrate-bbox" ? "#fff" : "transparent",
                                boxShadow: state.tool === "calibrate-bbox" ? "0 2px 4px rgba(0,0,0,0.1)" : "none",
                                color: state.tool === "calibrate-bbox" ? "#0099de" : "#64748b",
                                fontWeight: state.tool === "calibrate-bbox" ? 600 : 400
                            }}
                        >📐 定義客製範圍</button>
                        <button
                            onClick={() => dispatch({ type: "SET_TOOL", tool: "pan" })}
                            style={{
                                padding: "6px 16px", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 13,
                                background: state.tool === "pan" ? "#fff" : "transparent",
                                boxShadow: state.tool === "pan" ? "0 2px 4px rgba(0,0,0,0.1)" : "none",
                                color: state.tool === "pan" ? "#0099de" : "#64748b",
                                fontWeight: state.tool === "pan" ? 600 : 400
                            }}
                        >✋ 平移視角</button>
                    </div>
                </div>

                <div style={{ flex: 1 }}></div>

                <div style={{ display: "flex", gap: 10 }}>
                    <button onClick={() => exportPNG(state, assetImages)} style={{ padding: "10px 20px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>匯出圖檔</button>
                    <button onClick={() => exportPDF(state, assetImages)} style={{ padding: "10px 20px", borderRadius: 8, border: "none", background: "#0099de", color: "white", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>下載生產報表</button>
                </div>
            </div>

            <div style={{ flex: 1, position: "relative", cursor: state.tool === "pan" ? "grab" : "crosshair" }}>
                <canvas
                    ref={canvasRef}
                    style={{ width: "100%", height: "100%", touchAction: "none" }}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onWheel={handleWheel}
                />
                <div style={{ position: "absolute", bottom: 20, left: 20, pointerEvents: "none", background: "rgba(0,0,0,0.6)", color: "white", padding: "6px 12px", borderRadius: 6, fontSize: 11 }}>
                    縮放: {(state.camera.zoom * 100).toFixed(0)}% | 物理比例校準中
                </div>
            </div>
        </div>
    );
};
