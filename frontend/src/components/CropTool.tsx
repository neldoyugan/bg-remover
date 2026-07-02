import { useState, useRef, useEffect, useCallback } from "react";

const STAGES = { IDLE: "idle", CROPPING: "cropping", DONE: "done" } as const;
type Stage = typeof STAGES[keyof typeof STAGES];

interface Preset {
  label: string;
  ratio: number | null;
}

interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Size {
  w: number;
  h: number;
}

interface DragStart {
  x: number;
  y: number;
  box: CropBox;
}

type HandleType = "nw" | "ne" | "sw" | "se" | "n" | "s" | "e" | "w" | "move";

const PRESETS: Preset[] = [
  { label: "Free", ratio: null },
  { label: "1:1", ratio: 1 },
  { label: "4:3", ratio: 4 / 3 },
  { label: "3:4", ratio: 3 / 4 },
  { label: "16:9", ratio: 16 / 9 },
  { label: "2:3", ratio: 2 / 3 },
  { label: "3:2", ratio: 3 / 2 },
  { label: "Passport\n35×45mm", ratio: 35 / 45 },
  { label: "Passport\n2×2in", ratio: 1 },
  { label: "ID\n1×1.25in", ratio: 1 / 1.25 },
];

export function CropTool({ externalImageUrl }: { externalImageUrl?: string | null }) {
  const [stage, setStage] = useState<Stage>(STAGES.IDLE);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [croppedDataUrl, setCroppedDataUrl] = useState<string | null>(null);
  const [cropBox, setCropBox] = useState<CropBox>({ x: 50, y: 50, w: 200, h: 200 });
  const [dragging, setDragging] = useState<HandleType | null>(null);
  const [dragStart, setDragStart] = useState<DragStart | null>(null);
  const [imgNaturalSize, setImgNaturalSize] = useState<Size>({ w: 1, h: 1 });
  const [canvasSize, setCanvasSize] = useState<Size>({ w: 600, h: 400 });
  const [activePreset, setActivePreset] = useState<Preset>(PRESETS[0]);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cropCanvasRef = useRef<HTMLCanvasElement>(null);
  const cropImgRef = useRef<HTMLImageElement>(null);

  // Load image from a URL string (used for externalImageUrl)
  const loadFromUrl = useCallback((url: string) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const maxW = Math.min(660, window.innerWidth - 48);
      const maxH = 460;
      const ratio = img.naturalWidth / img.naturalHeight;
      let w = maxW, h = maxW / ratio;
      if (h > maxH) { h = maxH; w = maxH * ratio; }
      setImgNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
      setCanvasSize({ w: Math.round(w), h: Math.round(h) });
      setActivePreset(PRESETS[0]);
      setCropBox({
        x: Math.round(w * 0.1),
        y: Math.round(h * 0.1),
        w: Math.round(w * 0.8),
        h: Math.round(h * 0.8),
      });
      setImageUrl(url);
      setCroppedDataUrl(null);
      setStage(STAGES.CROPPING);
    };
    img.src = url;
  }, []);

  // Auto-load when externalImageUrl changes
  useEffect(() => {
    if (externalImageUrl) {
      loadFromUrl(externalImageUrl);
    }
  }, [externalImageUrl, loadFromUrl]);

  const applyPreset = useCallback((preset: Preset) => {
    setActivePreset(preset);
    if (!preset.ratio) return;
    setCropBox((prev) => {
      const cx = prev.x + prev.w / 2;
      const cy = prev.y + prev.h / 2;
      let nw = prev.w;
      let nh = nw / preset.ratio!;
      if (nh > canvasSize.h * 0.9) { nh = canvasSize.h * 0.9; nw = nh * preset.ratio!; }
      if (nw > canvasSize.w * 0.9) { nw = canvasSize.w * 0.9; nh = nw / preset.ratio!; }
      const nx = Math.max(0, Math.min(canvasSize.w - nw, cx - nw / 2));
      const ny = Math.max(0, Math.min(canvasSize.h - nh, cy - nh / 2));
      return { x: Math.round(nx), y: Math.round(ny), w: Math.round(nw), h: Math.round(nh) };
    });
  }, [canvasSize]);

  const handleFile = useCallback((file: File) => {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e: ProgressEvent<FileReader>) => {
      const result = e.target?.result as string;
      loadFromUrl(result);
    };
    reader.readAsDataURL(file);
  }, [loadFromUrl]);

  const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  // Draw overlay
  useEffect(() => {
    if (stage !== STAGES.CROPPING) return;
    const canvas = cropCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.clearRect(cropBox.x, cropBox.y, cropBox.w, cropBox.h);

    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.strokeRect(cropBox.x, cropBox.y, cropBox.w, cropBox.h);

    ctx.strokeStyle = "rgba(255,255,255,0.3)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(cropBox.x + cropBox.w * i / 3, cropBox.y); ctx.lineTo(cropBox.x + cropBox.w * i / 3, cropBox.y + cropBox.h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cropBox.x, cropBox.y + cropBox.h * i / 3); ctx.lineTo(cropBox.x + cropBox.w, cropBox.y + cropBox.h * i / 3); ctx.stroke();
    }

    // L-shaped corner handles
    const hLen = 14, hThick = 3;
    ctx.fillStyle = "#fff";
    const corners: [number, number, number, number][] = [
      [cropBox.x, cropBox.y, 1, 1],
      [cropBox.x + cropBox.w, cropBox.y, -1, 1],
      [cropBox.x, cropBox.y + cropBox.h, 1, -1],
      [cropBox.x + cropBox.w, cropBox.y + cropBox.h, -1, -1],
    ];
    corners.forEach(([cx, cy, sx, sy]) => {
      ctx.fillRect(cx - (sx < 0 ? hLen : 0), cy - (sy < 0 ? hThick : 0), hLen, hThick);
      ctx.fillRect(cx - (sx < 0 ? hThick : 0), cy - (sy < 0 ? hLen : 0), hThick, hLen);
    });

    // Size badge
    const outW = Math.round(cropBox.w * imgNaturalSize.w / canvasSize.w);
    const outH = Math.round(cropBox.h * imgNaturalSize.h / canvasSize.h);
    const badge = `${outW} × ${outH}`;
    ctx.font = "12px sans-serif";
    const tw = ctx.measureText(badge).width;
    const bx = cropBox.x + cropBox.w / 2 - tw / 2 - 6;
    const by = cropBox.y + cropBox.h / 2 - 10;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(bx, by, tw + 12, 20);
    ctx.fillStyle = "#fff";
    ctx.fillText(badge, bx + 6, by + 14);
  }, [stage, cropBox, canvasSize, imgNaturalSize]);

  const getHandle = useCallback((x: number, y: number): HandleType | null => {
    const hs = 14;
    const { x: bx, y: by, w: bw, h: bh } = cropBox;
    if (Math.abs(x - bx) < hs && Math.abs(y - by) < hs) return "nw";
    if (Math.abs(x - (bx + bw)) < hs && Math.abs(y - by) < hs) return "ne";
    if (Math.abs(x - bx) < hs && Math.abs(y - (by + bh)) < hs) return "sw";
    if (Math.abs(x - (bx + bw)) < hs && Math.abs(y - (by + bh)) < hs) return "se";
    if (Math.abs(x - (bx + bw / 2)) < hs && Math.abs(y - by) < hs) return "n";
    if (Math.abs(x - (bx + bw / 2)) < hs && Math.abs(y - (by + bh)) < hs) return "s";
    if (Math.abs(x - bx) < hs && Math.abs(y - (by + bh / 2)) < hs) return "w";
    if (Math.abs(x - (bx + bw)) < hs && Math.abs(y - (by + bh / 2)) < hs) return "e";
    if (x > bx && x < bx + bw && y > by && y < by + bh) return "move";
    return null;
  }, [cropBox]);

  const getCanvasPos = useCallback((e: React.MouseEvent | React.TouchEvent): { x: number; y: number } => {
    const canvas = cropCanvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const touch = (e as React.TouchEvent).touches?.[0];
    const clientX = touch ? touch.clientX : (e as React.MouseEvent).clientX;
    const clientY = touch ? touch.clientY : (e as React.MouseEvent).clientY;
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const onMouseDown = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const pos = getCanvasPos(e);
    const handle = getHandle(pos.x, pos.y);
    if (!handle) return;
    setDragging(handle);
    setDragStart({ ...pos, box: { ...cropBox } });
  }, [getCanvasPos, getHandle, cropBox]);

  const onMouseMove = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!dragging) {
      const pos = getCanvasPos(e);
      const handle = getHandle(pos.x, pos.y);
      const cursors: Record<HandleType, string> = { nw: "nw-resize", ne: "ne-resize", sw: "sw-resize", se: "se-resize", n: "n-resize", s: "s-resize", e: "e-resize", w: "w-resize", move: "move" };
      if (cropCanvasRef.current) cropCanvasRef.current.style.cursor = handle ? cursors[handle] : "crosshair";
      return;
    }
    if (!dragStart) return;
    e.preventDefault();
    const pos = getCanvasPos(e);
    const dx = pos.x - dragStart.x;
    const dy = pos.y - dragStart.y;
    const { box } = dragStart;
    const minS = 30;
    let nb: CropBox = { ...box };
    const ratio = activePreset.ratio;

    if (dragging === "move") {
      nb.x = Math.max(0, Math.min(canvasSize.w - box.w, box.x + dx));
      nb.y = Math.max(0, Math.min(canvasSize.h - box.h, box.y + dy));
    } else if (ratio) {
      if (dragging === "se" || dragging === "e" || dragging === "s") {
        const nw = Math.max(minS, Math.min(canvasSize.w - box.x, box.w + dx));
        nb.w = Math.round(nw); nb.h = Math.round(nw / ratio);
      } else if (dragging === "nw" || dragging === "n" || dragging === "w") {
        const nw = Math.max(minS, box.w - dx);
        const nh = nw / ratio;
        nb.x = Math.max(0, box.x + box.w - nw); nb.y = Math.max(0, box.y + box.h - nh);
        nb.w = Math.round(box.x + box.w - nb.x); nb.h = Math.round(box.y + box.h - nb.y);
      } else if (dragging === "ne") {
        const nw = Math.max(minS, box.w + dx);
        const nh = nw / ratio;
        nb.y = Math.max(0, box.y + box.h - nh);
        nb.w = Math.round(nw); nb.h = Math.round(box.y + box.h - nb.y);
      } else if (dragging === "sw") {
        const nw = Math.max(minS, box.w - dx);
        nb.x = Math.max(0, box.x + box.w - nw);
        nb.w = Math.round(box.x + box.w - nb.x); nb.h = Math.round(nb.w / ratio);
      }
    } else {
      if (dragging.includes("e")) nb.w = Math.max(minS, Math.min(canvasSize.w - box.x, box.w + dx));
      if (dragging.includes("w")) { const nw = Math.max(minS, box.w - dx); nb.x = box.x + box.w - nw; nb.w = nw; }
      if (dragging.includes("s")) nb.h = Math.max(minS, Math.min(canvasSize.h - box.y, box.h + dy));
      if (dragging.includes("n")) { const nh = Math.max(minS, box.h - dy); nb.y = box.y + box.h - nh; nb.h = nh; }
    }
    setCropBox(nb);
  }, [dragging, dragStart, canvasSize, getCanvasPos, getHandle, activePreset]);

  const onMouseUp = useCallback(() => {
    setDragging(null);
    setDragStart(null);
    if (cropCanvasRef.current) cropCanvasRef.current.style.cursor = "crosshair";
  }, []);

  const applyCrop = useCallback(() => {
    const img = cropImgRef.current;
    if (!img) return;
    const scaleX = imgNaturalSize.w / canvasSize.w;
    const scaleY = imgNaturalSize.h / canvasSize.h;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(cropBox.w * scaleX);
    canvas.height = Math.round(cropBox.h * scaleY);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, cropBox.x * scaleX, cropBox.y * scaleY, cropBox.w * scaleX, cropBox.h * scaleY, 0, 0, canvas.width, canvas.height);
    setCroppedDataUrl(canvas.toDataURL("image/png"));
    setStage(STAGES.DONE);
  }, [cropBox, canvasSize, imgNaturalSize]);

  const download = useCallback(() => {
    if (!croppedDataUrl) return;
    const a = document.createElement("a");
    a.href = croppedDataUrl; a.download = "cropped.png"; a.click();
  }, [croppedDataUrl]);

  const reset = useCallback(() => {
    setStage(STAGES.IDLE);
    setImageUrl(null);
    setCroppedDataUrl(null);
    setActivePreset(PRESETS[0]);
  }, []);

  const outW = Math.round(cropBox.w * imgNaturalSize.w / canvasSize.w);
  const outH = Math.round(cropBox.h * imgNaturalSize.h / canvasSize.h);

  return (
    <div style={{ fontFamily: "inherit", padding: "0.75rem 0", maxWidth: 740, margin: "0 auto" }}>

      {/* IDLE — show upload zone only if no externalImageUrl */}
      {stage === STAGES.IDLE && (
        !externalImageUrl ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={() => setIsDragOver(false)}
            style={{
              border: `2px dashed ${isDragOver ? "#7c6cf0" : "var(--border-light)"}`,
              borderRadius: "var(--radius-md)",
              padding: "2.5rem 1.5rem",
              textAlign: "center",
              cursor: "pointer",
              background: isDragOver ? "rgba(124,108,240,0.06)" : "rgba(255,255,255,0.03)",
              transition: "all 0.15s",
            }}
          >
            <div style={{ fontSize: 36, marginBottom: 10 }}>✂️</div>
            <p style={{ fontSize: 14, fontWeight: 500, margin: "0 0 6px", color: "var(--text-primary)" }}>Drop your image here</p>
            <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "0 0 14px" }}>PNG, JPG, WEBP — transparent PNGs work great</p>
            <button className="btn btn-secondary" style={{ fontSize: 12, padding: "5px 16px" }}>Browse files</button>
            <input
              ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }}
            />
          </div>
        ) : (
          <div style={{ textAlign: "center", padding: "1.5rem", color: "var(--text-muted)", fontSize: 13 }}>
            Loading image...
          </div>
        )
      )}

      {/* CROPPING */}
      {stage === STAGES.CROPPING && (
        <div>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: "var(--text-muted)", letterSpacing: "0.05em", marginBottom: 8, textTransform: "uppercase" }}>
              Crop Size Presets
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              {PRESETS.map((p) => {
                const isActive = activePreset.label === p.label;
                return (
                  <button key={p.label} onClick={() => applyPreset(p)} style={{
                    padding: "4px 11px", fontSize: 11, fontWeight: isActive ? 600 : 400,
                    borderRadius: "var(--radius-sm)", cursor: "pointer",
                    whiteSpace: "pre", lineHeight: 1.35, textAlign: "center",
                    background: isActive ? "hsl(var(--primary))" : "rgba(255,255,255,0.05)",
                    color: isActive ? "#fff" : "var(--text-secondary)",
                    border: `1px solid ${isActive ? "hsl(var(--primary))" : "var(--border-light)"}`,
                    transition: "all 0.12s",
                  }}>
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div style={{ marginTop: 7, fontSize: 11, color: "var(--text-muted)" }}>
              {activePreset.ratio
                ? <>🔒 Locked to <strong style={{ fontWeight: 600 }}>{activePreset.label.replace("\n", " ")}</strong> — drag any handle to resize</>
                : "Drag handles freely — no ratio lock"}
            </div>
          </div>

          <div style={{ position: "relative", display: "inline-block", maxWidth: "100%", borderRadius: "var(--radius-md)", overflow: "hidden", border: "1px solid var(--border-light)" }}>
            <img
              ref={cropImgRef}
              src={imageUrl ?? ""}
              alt="crop"
              width={canvasSize.w}
              height={canvasSize.h}
              crossOrigin="anonymous"
              style={{ display: "block", backgroundImage: "repeating-conic-gradient(#2a2a3a 0% 25%, #1a1a2e 0% 50%)", backgroundSize: "16px 16px" }}
            />
            <canvas
              ref={cropCanvasRef}
              width={canvasSize.w}
              height={canvasSize.h}
              style={{ position: "absolute", top: 0, left: 0, cursor: "crosshair", touchAction: "none" }}
              onMouseDown={onMouseDown}
              onMouseMove={onMouseMove}
              onMouseUp={onMouseUp}
              onMouseLeave={onMouseUp}
              onTouchStart={onMouseDown}
              onTouchMove={onMouseMove}
              onTouchEnd={onMouseUp}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              Output: <strong style={{ fontWeight: 600, color: "var(--text-secondary)" }}>{outW} × {outH} px</strong>
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-secondary" onClick={reset} style={{ padding: "6px 13px", fontSize: 12 }}>← New image</button>
              <button className="btn" onClick={applyCrop} style={{ padding: "6px 18px", fontSize: 13 }}>✂️ Apply crop</button>
            </div>
          </div>
        </div>
      )}

      {/* DONE */}
      {stage === STAGES.DONE && croppedDataUrl && (
        <div>
          <div style={{ borderRadius: "var(--radius-md)", border: "1px solid var(--border-light)", overflow: "hidden", marginBottom: "1rem" }}>
            <div style={{ backgroundImage: "repeating-conic-gradient(#2a2a3a 0% 25%, #1a1a2e 0% 50%)", backgroundSize: "16px 16px", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, minHeight: 160 }}>
              <img src={croppedDataUrl} alt="Cropped result" style={{ maxWidth: "100%", maxHeight: 300, display: "block" }} />
            </div>
            <div style={{ padding: "7px 12px", fontSize: 11, color: "var(--text-muted)", fontWeight: 500, display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--border-light)" }}>
              <span>Cropped · {activePreset.label.replace("\n", " ")}</span>
              <span>{outW} × {outH} px</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn" onClick={download} style={{ flex: 1, padding: "8px 0", fontWeight: 600, fontSize: 13 }}>⬇ Download PNG</button>
            <button className="btn btn-secondary" onClick={() => setStage(STAGES.CROPPING)} style={{ padding: "8px 13px", fontSize: 13 }}>✂️ Re-crop</button>
            <button className="btn btn-secondary" onClick={reset} style={{ padding: "8px 11px", fontSize: 13 }}>✕ New image</button>
          </div>
        </div>
      )}
    </div>
  );
}