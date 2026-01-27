import React, { useState, useRef, useEffect } from 'react';
import {
  Ruler, ImageIcon, Crosshair, Trash2, CheckCircle, Info,
  ZoomIn, ZoomOut, Maximize, Move, XCircle,
  ChevronUp, ChevronDown, ChevronLeft, ChevronRight, MousePointer2,
  Camera, FileText, Download
} from 'lucide-react';

const App = () => {
  const [image, setImage] = useState<string | null>(null);
  const [mode, setMode] = useState<'calibrate' | 'measure'>('calibrate');
  const [rects, setRects] = useState<any[]>([]);
  const [currentRect, setCurrentRect] = useState<any | null>(null);

  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const [ppm, setPpm] = useState<number | null>(null);
  const [refWidth, setRefWidth] = useState(10); // cm
  const [refHeight, setRefHeight] = useState(10); // cm

  const [isPanning, setIsPanning] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result) {
          const img = new Image();
          img.onload = () => {
            let targetWidth = img.width;
            let targetHeight = img.height;
            const MAX_SIZE = 1600;
            if (img.width > MAX_SIZE || img.height > MAX_SIZE) {
              const ratio = MAX_SIZE / Math.max(img.width, img.height);
              targetWidth = img.width * ratio;
              targetHeight = img.height * ratio;
            }
            const offscreenCanvas = document.createElement('canvas');
            offscreenCanvas.width = targetWidth;
            offscreenCanvas.height = targetHeight;
            const ctx = offscreenCanvas.getContext('2d');
            if (ctx) ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

            const resizedDataUrl = offscreenCanvas.toDataURL(file.type);
            const resizedImg = new Image();
            resizedImg.onload = () => {
              imageRef.current = resizedImg;
              setImage(resizedDataUrl);
              resetTool();
            };
            resizedImg.src = resizedDataUrl;
          };
          img.src = reader.result as string;
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const resetTool = () => {
    setRects([]);
    setCurrentRect(null);
    setPpm(null);
    setMode('calibrate');
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setSelectedIdx(null);
  };

  const getInternalPos = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    const viewScaleX = canvas.width / rect.width;
    const viewScaleY = canvas.height / rect.height;
    return {
      x: (clientX * viewScaleX - offset.x) / scale,
      y: (clientY * viewScaleY - offset.y) / scale
    };
  };

  const nudge = (dx: number, dy: number) => setOffset(prev => ({ x: prev.x + dx * (1 / scale), y: prev.y + dy * (1 / scale) }));
  const zoomAtCenter = (factor: number) => setScale(prev => Math.max(0.1, Math.min(10, prev * factor)));

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!image) return;

    if (e.button === 1 || (mode === 'calibrate')) {
      setIsPanning(true);
      setLastMousePos({ x: e.clientX, y: e.clientY });
      return;
    }

    const pos = getInternalPos(e);
    const hitIdx = rects.findIndex(r => {
      const x_min = Math.min(r.x1, r.x2); const x_max = Math.max(r.x1, r.x2);
      const y_min = Math.min(r.y1, r.y2); const y_max = Math.max(r.y1, r.y2);
      return pos.x >= x_min && pos.x <= x_max && pos.y >= y_min && pos.y <= y_max;
    });

    if (hitIdx !== -1) {
      setSelectedIdx(hitIdx);
    } else {
      setSelectedIdx(null);
      setCurrentRect({ x1: pos.x, y1: pos.y, x2: pos.x, y2: pos.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      const dx = e.clientX - lastMousePos.x;
      const dy = e.clientY - lastMousePos.y;
      setOffset(prev => ({ x: prev.x + dx, y: prev.y + dy }));
      setLastMousePos({ x: e.clientX, y: e.clientY });
      return;
    }

    const pos = getInternalPos(e);
    if (currentRect) {
      setCurrentRect((prev: any) => ({ ...prev, x2: pos.x, y2: pos.y }));
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
    if (currentRect) {
      const w_px = Math.abs(currentRect.x2 - currentRect.x1);
      const h_px = Math.abs(currentRect.y2 - currentRect.y1);
      if (w_px > 5 && h_px > 5) {
        setRects(prev => [...prev, { ...currentRect, type: 'measurement' }]);
      }
      setCurrentRect(null);
    }
  };

  const confirmCalibration = () => {
    if (!imageRef.current || refWidth <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const guideWidthPx = canvas.width * 0.4;

    const currentPpm = (guideWidthPx / scale) / (refWidth / 10); // px per mm? No, let's keep it consistent.
    // If refWidth is cm, currentPpm is px/cm. 
    const ppmValue = (guideWidthPx / scale) / refWidth;
    setPpm(ppmValue);
    setMode('measure');
  };

  const deleteSelected = () => {
    if (selectedIdx !== null) {
      setRects(prev => prev.filter((_, i) => i !== selectedIdx));
      setSelectedIdx(null);
    }
  };

  useEffect(() => {
    if (!image || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = imageRef.current;
    if (!img) return;

    // Standardize canvas size based on parent or fixed height
    canvas.width = img.width;
    canvas.height = img.height;

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.save();
      ctx.translate(offset.x, offset.y);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);

      const guideW = canvas.width * 0.4;
      const guideH = guideW * (refHeight / (refWidth || 1));
      const gx = (canvas.width - guideW) / 2;
      const gy = (canvas.height - guideH) / 2;

      const internalGuideL = (gx - offset.x) / scale;
      const internalGuideT = (gy - offset.y) / scale;
      const internalGuideR = (gx + guideW - offset.x) / scale;
      const internalGuideB = (gy + guideH - offset.y) / scale;

      rects.forEach((rect, idx) => {
        const isSelected = selectedIdx === idx;
        const baseLineWidth = (Math.max(img.width / 400, 1.5)) / scale;
        ctx.lineWidth = isSelected ? baseLineWidth * 2.5 : baseLineWidth;
        ctx.strokeStyle = isSelected ? '#fbbf24' : '#ef4444';

        const rx = Math.min(rect.x1, rect.x2);
        const ry = Math.min(rect.y1, rect.y2);
        const rw = Math.abs(rect.x2 - rect.x1);
        const rh = Math.abs(rect.y2 - rect.y1);
        const r_right = rx + rw;
        const r_bottom = ry + rh;

        ctx.strokeRect(rx, ry, rw, rh);

        if (ppm) {
          const w_cm = (rw / ppm).toFixed(2);
          const h_cm = (rh / ppm).toFixed(2);
          ctx.fillStyle = isSelected ? '#fbbf24' : '#ef4444';
          ctx.font = `bold ${Math.max(img.width / 60 / scale, 14)}px sans-serif`;
          ctx.fillText(`${w_cm}x${h_cm}cm`, rx, ry - 10 / scale);

          ctx.setLineDash([4 / scale, 4 / scale]);
          ctx.lineWidth = baseLineWidth / 3;
          ctx.strokeStyle = isSelected ? 'rgba(251, 191, 36, 0.6)' : 'rgba(239, 68, 68, 0.5)';
          const labelFont = `${Math.max(img.width / 80 / scale, 12)}px sans-serif`;
          ctx.font = labelFont;

          const midX = rx + rw / 2;
          const midY = ry + rh / 2;

          // Dists
          const drawLabel = (t: string, x: number, y: number, rot = 0) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rot);
            ctx.fillText(t, 0, 0);
            ctx.restore();
          };

          // Left
          ctx.beginPath(); ctx.moveTo(internalGuideL, midY); ctx.lineTo(rx, midY); ctx.stroke();
          drawLabel(`${((rx - internalGuideL) / ppm).toFixed(2)}cm`, internalGuideL + (rx - internalGuideL) / 2, midY - 5 / scale);

          // Right
          ctx.beginPath(); ctx.moveTo(r_right, midY); ctx.lineTo(internalGuideR, midY); ctx.stroke();
          drawLabel(`${((internalGuideR - r_right) / ppm).toFixed(2)}cm`, r_right + (internalGuideR - r_right) / 2, midY - 5 / scale);

          // Top
          ctx.beginPath(); ctx.moveTo(midX, internalGuideT); ctx.lineTo(midX, ry); ctx.stroke();
          drawLabel(`${((ry - internalGuideT) / ppm).toFixed(2)}cm`, midX + 5 / scale, internalGuideT + (ry - internalGuideT) / 2);

          // Bottom
          ctx.beginPath(); ctx.moveTo(midX, r_bottom); ctx.lineTo(midX, internalGuideB); ctx.stroke();
          drawLabel(`${((internalGuideB - r_bottom) / ppm).toFixed(2)}cm`, midX + 5 / scale, r_bottom + (internalGuideB - r_bottom) / 2);

          ctx.setLineDash([]);
        }
      });

      if (currentRect) {
        ctx.strokeStyle = '#fbbf24';
        ctx.setLineDash([5 / scale, 5 / scale]);
        ctx.strokeRect(Math.min(currentRect.x1, currentRect.x2), Math.min(currentRect.y1, currentRect.y2), Math.abs(currentRect.x2 - currentRect.x1), Math.abs(currentRect.y2 - currentRect.y1));
      }
      ctx.restore();

      if (mode === 'calibrate') {
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 5]);
        ctx.strokeRect(gx, gy, guideW, guideH);

        ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
        ctx.fillRect(gx, gy, guideW, guideH);

        ctx.fillStyle = '#3b82f6';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`標定範圍: ${refWidth}x${refHeight}cm`, canvas.width / 2, gy - 20);
        ctx.strokeRect(gx - 10, gy - 10, 20, 20); // corners
        ctx.strokeRect(gx + guideW - 10, gy - 10, 20, 20);
      } else {
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.3)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(gx, gy, guideW, guideH);
      }
    };

    draw();
  }, [image, rects, currentRect, scale, offset, ppm, mode, refWidth, refHeight, selectedIdx]);

  return (
    <div className="min-h-screen bg-slate-950 p-4 md:p-8 font-sans text-slate-100 selection:bg-primary/30" onContextMenu={(e) => e.preventDefault()}>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/50 p-6 rounded-2xl border border-slate-800 backdrop-blur-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-xl">
              <Ruler className="w-8 h-8 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">INKSLAP 尺寸測量工具</h1>
              <p className="text-slate-400 text-sm">專業生產標註與物理尺寸校準系統</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!image ? (
              <label className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-6 py-3 rounded-xl cursor-pointer transition-all shadow-lg shadow-primary/20">
                <ImageIcon className="w-5 h-5" />
                上傳底圖
                <input type="file" className="hidden" onChange={handleImageUpload} accept="image/*" />
              </label>
            ) : (
              <button onClick={resetTool} className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 px-4 py-2 rounded-lg transition-colors text-sm">
                <Trash2 className="w-4 h-4" /> 重新開始
              </button>
            )}
          </div>
        </div>

        {image && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
            {/* Sidebar Controls */}
            <div className="lg:col-span-1 space-y-4">
              {/* Mode Switcher */}
              <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden">
                <div className="p-4 border-bottom border-slate-800 bg-slate-800/50 flex items-center gap-2">
                  <Maximize className="w-4 h-4 text-primary" />
                  <span className="text-sm font-semibold uppercase tracking-wider">工具模式</span>
                </div>
                <div className="p-2 grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setMode('calibrate')}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all ${mode === 'calibrate' ? 'bg-primary text-white shadow-lg' : 'hover:bg-slate-800 text-slate-400'}`}
                  >
                    <Crosshair className="w-6 h-6 mb-1" />
                    <span className="text-xs">比例標定</span>
                  </button>
                  <button
                    disabled={!ppm}
                    onClick={() => setMode('measure')}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl transition-all ${mode === 'measure' ? 'bg-primary text-white shadow-lg' : 'hover:bg-slate-800 text-slate-400'} disabled:opacity-30 disabled:cursor-not-allowed`}
                  >
                    <Ruler className="w-6 h-6 mb-1" />
                    <span className="text-xs">範圍測量</span>
                  </button>
                </div>
              </div>

              {/* Configuration Panel */}
              <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 space-y-4">
                {mode === 'calibrate' ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-primary">
                      <Info className="w-4 h-4" />
                      <h3 className="text-sm font-bold">標定引導</h3>
                    </div>
                    <p className="text-xs text-slate-400">請移動並縮放底圖，讓照片中的已知物件填滿下方的藍色參考框。</p>

                    <div className="space-y-3 pt-2">
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-500 uppercase font-bold">基準寬度 (cm)</label>
                        <input
                          type="number" value={refWidth} onChange={(e) => setRefWidth(Number(e.target.value))}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:border-primary outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-500 uppercase font-bold">基準高度 (cm)</label>
                        <input
                          type="number" value={refHeight} onChange={(e) => setRefHeight(Number(e.target.value))}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:border-primary outline-none"
                        />
                      </div>
                      <button
                        onClick={confirmCalibration}
                        className="w-full bg-primary hover:bg-primary/90 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 transition-all mt-4"
                      >
                        <CheckCircle className="w-5 h-5" /> 完成校準
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                        <CheckCircle className="w-4 h-4" /> 校準完成
                      </h3>
                      <span className="text-[10px] bg-emerald-400/10 text-emerald-400 px-2 py-0.5 rounded-full">{ppm?.toFixed(1)} px/cm</span>
                    </div>

                    <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
                      <p className="text-[11px] text-slate-500 mb-2">已建立標記 ({rects.length})</p>
                      <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
                        {rects.map((r, i) => (
                          <div key={i} onClick={() => setSelectedIdx(i)} className={`flex items-center justify-between p-2 rounded-md cursor-pointer text-xs border ${selectedIdx === i ? 'bg-primary/10 border-primary text-primary' : 'bg-slate-900 border-transparent text-slate-400'}`}>
                            <span>標記 #{i + 1}</span>
                            <span className="font-mono font-bold">{Math.abs(r.x2 - r.x1 / ppm!).toFixed(1)}⨯{Math.abs(r.y2 - r.y1 / ppm!).toFixed(1)}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {selectedIdx !== null && (
                      <button onClick={deleteSelected} className="w-full bg-red-500/10 hover:bg-red-500/20 text-red-500 py-2 rounded-lg text-sm transition-colors flex items-center justify-center gap-2">
                        <Trash2 className="w-4 h-4" /> 刪除選取標記
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* View Controls */}
              <div className="bg-slate-900 p-2 rounded-2xl border border-slate-800 grid grid-cols-4 gap-1">
                <button onClick={() => zoomAtCenter(1.2)} className="p-2 hover:bg-slate-800 rounded-lg flex justify-center"><ZoomIn className="w-5 h-5" /></button>
                <button onClick={() => zoomAtCenter(0.8)} className="p-2 hover:bg-slate-800 rounded-lg flex justify-center"><ZoomOut className="w-5 h-5" /></button>
                <button onClick={() => nudge(0, -30)} className="p-2 hover:bg-slate-800 rounded-lg flex justify-center"><ChevronUp className="w-5 h-5" /></button>
                <button onClick={() => nudge(0, 30)} className="p-2 hover:bg-slate-800 rounded-lg flex justify-center"><ChevronDown className="w-5 h-5" /></button>
              </div>
            </div>

            {/* Main Editor Canvas */}
            <div className="lg:col-span-3 space-y-4">
              <div className="relative group bg-black rounded-3xl border border-slate-800 shadow-2xl overflow-hidden aspect-video flex items-center justify-center">
                <canvas
                  ref={canvasRef}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUp}
                  className={`max-w-full max-h-full ${isPanning ? 'cursor-grabbing' : mode === 'calibrate' ? 'cursor-move' : 'cursor-crosshair'}`}
                />

                {mode === 'measure' && (
                  <div className="absolute top-4 left-4 bg-slate-900/80 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 text-xs font-bold flex items-center gap-3">
                    <MousePointer2 className="w-3 h-3 text-primary animate-pulse" />
                    拖拉滑鼠以繪製客製標記區域
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3">
                <button className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 px-6 py-3 rounded-xl transition-colors font-bold text-sm">
                  <Download className="w-5 h-5" /> 匯出 PNG
                </button>
                <button className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 px-8 py-3 rounded-xl transition-all shadow-lg shadow-emerald-600/20 font-bold text-sm">
                  <FileText className="w-5 h-5" /> 產生生產 PDF
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!image && (
          <div className="flex flex-col items-center justify-center py-32 bg-slate-900/30 rounded-[3rem] border-2 border-dashed border-slate-800">
            <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-6">
              <ImageIcon className="w-10 h-10 text-slate-500" />
            </div>
            <h2 className="text-xl font-bold text-slate-300">尚未上傳底圖</h2>
            <p className="text-slate-500 mt-2">請上傳一張包含比例尺或已知尺寸物件的照片以開始</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default App;
