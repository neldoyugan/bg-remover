import JSZip from "jszip";
import { CropTool } from "./components/CropTool";
import { LoginPage, getSession, clearSession } from "./components/LoginPage";
import { useState, useEffect, useCallback, useRef } from "react";
import { 
  Sparkles, 
  Trash2, 
  Download, 
  ShieldCheck, 
  SlidersHorizontal,
  Flame,
  Layers,
  User,
  Shirt,
  Zap,
  Paintbrush,
  LogOut,
  Scissors,
  Wand2,
  SlidersVertical,
  Plus,
  Crop,
  Type,
} from "lucide-react";

import { WelcomePage } from "./components/WelcomePage";
import { DragDropZone } from "./components/DragDropZone";
import { HistoryList } from "./components/HistoryList";
import { ToastContainer, useToast } from "./components/Toast";
import type { HistoryItem } from "./components/HistoryList";

interface TextItem {
  id: string;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
  bgColor: string;
  fontFamily: string;
  bold: boolean;
  italic: boolean;
  shadow: boolean;
}

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://127.0.0.1:8000";

async function prepareImage(file: File, maxSize = 1536): Promise<Blob> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  if (scale === 1) { img.close(); return file; }
  const canvas = new OffscreenCanvas(Math.round(img.width * scale), Math.round(img.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.convertToBlob({ type: "image/png" });
}

function debounce<T extends (...args: any[]) => void>(fn: T, delay: number): T {
  let timer: ReturnType<typeof setTimeout>;
  return ((...args: any[]) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); }) as T;
}

function App() {
  // ─── State ───────────────────────────────────────────────────────────────
    const [bulkResults, setBulkResults] = useState<{ name: string; url: string }[]>([]);
    const [showFormatMenu, setShowFormatMenu] = useState<boolean>(false);
    const [showWelcome, setShowWelcome] = useState<boolean>(true);
    const [showLogin, setShowLogin] = useState<boolean>(false);
    const [currentUser, setCurrentUser] = useState<string | null>(getSession());
    const [fileQueue, setFileQueue] = useState<File[]>([]);
    const [currentFileIndex, setCurrentFileIndex] = useState(0);
    const [originalFile, setOriginalFile] = useState<File | null>(null);
    const [originalUrl, setOriginalUrl] = useState<string | null>(null);
    const [processedUrl, setProcessedUrl] = useState<string | null>(null);
    const [modelName, setModelName] = useState<string>("u2net_human_seg");
    const [alphaMatting, setAlphaMatting] = useState<boolean>(false);
    const [bgColor, setBgColor] = useState<string>("#ffffff");
    const [isReplacingBg, setIsReplacingBg] = useState<boolean>(false);
    const [replacedUrl, setReplacedUrl] = useState<string | null>(null);
    const [isProcessing, setIsProcessing] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [activeHistoryIndex, setActiveHistoryIndex] = useState<number>(-1);
    const { toasts, addToast, dismissToast } = useToast();
    const [activeTab, setActiveTab] = useState<"cutout" | "background" | "effects" | "adjust" | "crop" | "text">("cutout");
    const [exportFormat, setExportFormat] = useState<string>("PNG");
    const [texts, setTexts] = useState<TextItem[]>([]);
    const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
    const [imgSize, setImgSize] = useState<{ w: number; h: number } | null>(null);
    const [isDraggingText, setIsDraggingText] = useState<boolean>(false);
    const dragStartPos = useRef<{ x: number; y: number; itemX: number; itemY: number } | null>(null);
    const imageWrapperRef = useRef<HTMLDivElement>(null);
    const [brightness, setBrightness] = useState<number>(100);
    const [contrast, setContrast] = useState<number>(100);
    const [saturation, setSaturation] = useState<number>(100);
    const [sharpness, setSharpness] = useState<number>(0);
    const [hue, setHue] = useState<number>(0);
    const [opacity, setOpacity] = useState<number>(100);
    const abortControllerRef = useRef<AbortController | null>(null);

  const imageFilter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) hue-rotate(${hue}deg) blur(${sharpness === 0 ? 0 : parseFloat(((10 - sharpness) * 0.3).toFixed(2))}px)`;

  // ─── Text drag ───────────────────────────────────────────────────────────
  const handleTextDragStart = (
    e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>,
    text: TextItem
  ) => {
    e.stopPropagation();
    setSelectedTextId(text.id);
    setIsDraggingText(true);
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    dragStartPos.current = { x: clientX, y: clientY, itemX: text.x, itemY: text.y };
  };

  useEffect(() => {
    if (!isDraggingText || !selectedTextId || !dragStartPos.current || !imageWrapperRef.current) return;
    const handleMouseMove = (e: MouseEvent | TouchEvent) => {
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      const deltaX = clientX - dragStartPos.current!.x;
      const deltaY = clientY - dragStartPos.current!.y;
      const rect = imageWrapperRef.current!.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const pctDeltaX = (deltaX / rect.width) * 100;
      const pctDeltaY = (deltaY / rect.height) * 100;
      setTexts((prev) => prev.map((t) => t.id === selectedTextId ? {
        ...t,
        x: Math.max(0, Math.min(100, parseFloat((dragStartPos.current!.itemX + pctDeltaX).toFixed(2)))),
        y: Math.max(0, Math.min(100, parseFloat((dragStartPos.current!.itemY + pctDeltaY).toFixed(2)))),
      } : t));
    };
    const handleMouseUp = () => { setIsDraggingText(false); dragStartPos.current = null; };
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("touchmove", handleMouseMove, { passive: false });
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("touchend", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("touchmove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchend", handleMouseUp);
    };
  }, [isDraggingText, selectedTextId]);

  // ─── File select ─────────────────────────────────────────────────────────
  const handleFileSelect = useCallback((files: File[]) => {
    if (files.length === 0) {
      addToast({ type: "error", title: "No valid files", message: "Please upload JPG, PNG, or WebP images under 15MB." });
      return;
    }
    if (files.length === 1) {
      const file = files[0];
      setOriginalFile(file); setOriginalUrl(URL.createObjectURL(file));
      setProcessedUrl(null); setReplacedUrl(null); setError(null);
      setFileQueue([]); setCurrentFileIndex(0);
    } else {
      setFileQueue(files); setCurrentFileIndex(0);
      const firstFile = files[0];
      setOriginalFile(firstFile); setOriginalUrl(URL.createObjectURL(firstFile));
      setProcessedUrl(null); setReplacedUrl(null); setError(null);
      addToast({ type: "info", title: `${files.length} images queued`, message: "Click Remove Background to process them sequentially." });
    }
  }, [addToast]);

  // ─── Process single image ────────────────────────────────────────────────
  const processImage = useCallback(async (file: File, signal?: AbortSignal): Promise<{ originalUrl: string; processedUrl: string } | null> => {
    const optimizedBlob = await prepareImage(file);
    const formData = new FormData();
    formData.append("file", optimizedBlob, file.name);
    formData.append("model_name", modelName);
    formData.append("alpha_matting", String(alphaMatting));
    const response = await fetch(`${BACKEND_URL}/api/remove-bg`, { method: "POST", body: formData, signal });
    if (!response.ok) {
      let errMessage = "Failed to process image";
      try { const errData = await response.json(); errMessage = errData.detail || errMessage; } catch {}
      throw new Error(errMessage);
    }
    const blob = await response.blob();
    return { originalUrl: URL.createObjectURL(file), processedUrl: URL.createObjectURL(blob) };
  }, [modelName, alphaMatting]);

  // ─── Remove background (single or batch) ─────────────────────────────────
  const handleRemoveBackground = useCallback(async () => {
    if (!originalFile) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsProcessing(true); setError(null); setReplacedUrl(null);
    setBulkResults([]); // clear previous bulk results
    const filesToProcess = fileQueue.length > 1 ? fileQueue : [originalFile];
    const isBatch = filesToProcess.length > 1;
    try {
      const chunkSize = 3;
      for (let i = 0; i < filesToProcess.length; i += chunkSize) {
        const chunk = filesToProcess.slice(i, i + chunkSize);
        const chunkResults = await Promise.all(
          chunk.map(async (file, chunkIndex) => {
            const globalIndex = i + chunkIndex;
            setCurrentFileIndex(globalIndex);
            setOriginalFile(file);
            setOriginalUrl(URL.createObjectURL(file));
            setProcessedUrl(null);
            const result = await processImage(file, controller.signal);
            return { file, result, globalIndex };
          })
        );
        for (const { file, result, globalIndex } of chunkResults) {
          if (result) {
            setOriginalUrl(result.originalUrl);
            setProcessedUrl(result.processedUrl);
            setHistory((prev) => [{ id: crypto.randomUUID(), fileName: file.name, originalUrl: result.originalUrl, processedUrl: result.processedUrl, timestamp: new Date() }, ...prev]);
            if (isBatch) {
              addToast({ type: "success", title: `Processed ${globalIndex + 1}/${filesToProcess.length}`, message: file.name, duration: 2500 });
              // ✅ Collect result for ZIP download
              setBulkResults(prev => [...prev, {
                name: file.name.replace(/\.[^.]+$/, "") + "_cutout.png",
                url: result.processedUrl,
              }]);
            }
          }
        }
      }
      setActiveHistoryIndex(0);
      setFileQueue([]); setCurrentFileIndex(0);
      if (isBatch) addToast({ type: "success", title: "Batch complete!", message: `Successfully processed ${filesToProcess.length} images. Click Download ZIP to save all.` });
      else addToast({ type: "success", title: "Background removed!", message: filesToProcess[0].name });
    } catch (err: any) {
      if (err.name === "AbortError") return;
      const msg = err.message || "An error occurred.";
      setError(msg);
      addToast({ type: "error", title: "Processing failed", message: msg });
    } finally {
      setIsProcessing(false);
    }
  }, [originalFile, fileQueue, processImage, addToast]);

  // ─── Replace background color ─────────────────────────────────────────────
  const handleReplaceBackground = useCallback(async (color: string) => {
    if (!processedUrl || !originalFile) return;
    setIsReplacingBg(true); setError(null);
    try {
      const blob = await fetch(processedUrl).then((r) => r.blob());
      const pngFile = new File([blob], "cutout.png", { type: "image/png" });
      const formData = new FormData();
      formData.append("file", pngFile); formData.append("color", color);
      const response = await fetch(`${BACKEND_URL}/api/replace-bg`, { method: "POST", body: formData });
      if (!response.ok) throw new Error("Failed to replace background");
      const url = URL.createObjectURL(await response.blob());
      setReplacedUrl(url);
      addToast({ type: "success", title: "Background color applied!", message: `Color set to ${color}`, duration: 2000 });
    } catch (err: any) {
      const msg = err.message || "Failed to replace background color.";
      setError(msg);
      addToast({ type: "error", title: "Error", message: msg });
    } finally { setIsReplacingBg(false); }
  }, [processedUrl, originalFile, addToast]);

  const handleReplaceBackgroundDebounced = useCallback(
    debounce((color: string) => handleReplaceBackground(color), 400),
    [handleReplaceBackground]
  );

  // ─── Download single image ────────────────────────────────────────────────
  const handleDownload = async () => {
    const urlToDownload = replacedUrl || processedUrl;
    if (!urlToDownload || !originalFile) return;
    const originalBaseName = originalFile.name.substring(0, originalFile.name.lastIndexOf('.')) || originalFile.name;
    const suffix = replacedUrl ? "_bg_replaced" : "_cutout";
    const ext = exportFormat.toLowerCase();
    const downloadName = `${originalBaseName}${suffix}.${ext}`;
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = urlToDownload;
      await new Promise((res) => (img.onload = res));
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.filter = imageFilter; ctx.globalAlpha = opacity / 100;
      ctx.drawImage(img, 0, 0);
      ctx.filter = "none"; ctx.globalAlpha = 1.0;
      if (texts.length > 0 && imageWrapperRef.current) {
        const previewWidth = imageWrapperRef.current.clientWidth;
        const scale = canvas.width / previewWidth;
        texts.forEach((text) => {
          const canvasX = (text.x / 100) * canvas.width;
          const canvasY = (text.y / 100) * canvas.height;
          const scaledFontSize = text.fontSize * scale;
          ctx.font = `${text.italic ? 'italic ' : ''}${text.bold ? 'bold ' : ''}${scaledFontSize}px ${text.fontFamily}`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          const lines = text.text.split("\n");
          const lineHeight = scaledFontSize * 1.25;
          lines.forEach((line, index) => {
            const offset = (index - (lines.length - 1) / 2) * lineHeight;
            const lineY = canvasY + offset;
            if (text.bgColor && text.bgColor !== "transparent") {
              const metrics = ctx.measureText(line);
              const bgPadX = scaledFontSize * 0.3; const bgPadY = scaledFontSize * 0.2;
              ctx.fillStyle = text.bgColor;
              ctx.fillRect(canvasX - metrics.width / 2 - bgPadX, lineY - scaledFontSize / 2 - bgPadY, metrics.width + bgPadX * 2, scaledFontSize + bgPadY * 2);
            }
            if (text.shadow) {
              ctx.strokeStyle = text.color === "#ffffff" ? "#000000" : "#ffffff";
              ctx.lineWidth = Math.max(3, scaledFontSize / 8);
              ctx.strokeText(line, canvasX, lineY);
            }
            ctx.fillStyle = text.color;
            ctx.fillText(line, canvasX, lineY);
          });
        });
      }
      const mimeType = exportFormat === "JPG" ? "image/jpeg" : exportFormat === "WEBP" ? "image/webp" : "image/png";
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = downloadName;
        document.body.appendChild(a); a.click();
        document.body.removeChild(a); URL.revokeObjectURL(url);
      }, mimeType, exportFormat === "PNG" ? undefined : 0.92);
      addToast({ type: "success", title: "Download started", message: downloadName, duration: 2500 });
    } catch {
      addToast({ type: "error", title: "Download failed", message: "Could not convert image." });
    }
  };

  // ─── Download all bulk results as ZIP ────────────────────────────────────
  const handleBulkDownload = async () => {
    if (bulkResults.length === 0) return;
    const zip = new JSZip();
    const folder = zip.folder("cutouts")!;
    addToast({ type: "info", title: "Preparing ZIP...", message: `Zipping ${bulkResults.length} images.` });
    await Promise.all(
      bulkResults.map(async ({ name, url }) => {
        const blob = await fetch(url).then(r => r.blob());
        folder.file(name, blob);
      })
    );
    const zipBlob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(zipBlob);
    a.download = "cutouts.zip";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    addToast({ type: "success", title: "ZIP downloaded!", message: `${bulkResults.length} images saved in cutouts.zip` });
  };

  // ─── History ──────────────────────────────────────────────────────────────
  const handleSelectHistoryItem = (index: number) => {
    const item = history[index];
    setOriginalUrl(item.originalUrl); setProcessedUrl(item.processedUrl);
    setReplacedUrl(null); setActiveHistoryIndex(index);
    setOriginalFile(new File([], item.fileName));
  };
  const handleDeleteHistoryItem = (index: number) => {
    setHistory((prev) => prev.filter((_, i) => i !== index));
    if (index === activeHistoryIndex) setActiveHistoryIndex(-1);
    else if (index < activeHistoryIndex) setActiveHistoryIndex((prev) => prev - 1);
  };
  const handleClearHistory = () => { setHistory([]); setActiveHistoryIndex(-1); addToast({ type: "info", title: "History cleared" }); };

  // ─── Reset ────────────────────────────────────────────────────────────────
  const handleReset = () => {
    abortControllerRef.current?.abort();
    setOriginalFile(null); setOriginalUrl(null); setProcessedUrl(null);
    setReplacedUrl(null); setError(null); setActiveHistoryIndex(-1);
    setFileQueue([]); setCurrentFileIndex(0);
    setTexts([]); setSelectedTextId(null); setImgSize(null);
    setBulkResults([]); // ✅ clear bulk results on reset
  };

  const handleResetAdjust = () => { setBrightness(100); setContrast(100); setSaturation(100); setSharpness(0); setHue(0); setOpacity(100); };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape" && !isProcessing) handleReset(); };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isProcessing]);

  const isBatchMode = fileQueue.length > 1;
  const batchTotal = fileQueue.length;
  const batchProgress = batchTotal > 0 ? ((currentFileIndex + 1) / batchTotal) * 100 : 0;

  if (showWelcome && !currentUser) {
    return <WelcomePage onGetStarted={() => { setShowWelcome(false); setShowLogin(true); }} />;
  }
  if (showLogin && !currentUser) {
    return <LoginPage onLoginSuccess={() => { setShowLogin(false); setCurrentUser(getSession()); }} onBack={() => { setShowWelcome(true); setShowLogin(false); }} />;
  }

  return (
    <div className="app-container">
      <header className="header">
        <div className="logo-container">
          <div className="logo-icon"><Sparkles size={22} color="white" /></div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
            <h1 className="logo-text">Cutout.Ai</h1>
            <span className="logo-badge">Unlimited</span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--text-secondary)", fontSize: "0.85rem" }}>
            <ShieldCheck size={16} color="hsl(var(--secondary))" />
            <span>Local ONNX Engine</span>
          </div>
          <button className="btn btn-secondary"
            onClick={() => { clearSession(); setCurrentUser(null); setShowWelcome(true); setShowLogin(false); }}
            style={{ fontSize: "0.8rem", padding: "0.4rem 0.85rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
            <LogOut size={15} />Logout
          </button>
        </div>
      </header>

      <main className="dashboard-grid">
        <section className="glass-panel controls-card">
          <div>
            <h2 className="section-title"><SlidersHorizontal size={18} color="hsl(var(--primary))" />Inference Settings</h2>
            <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "-0.25rem" }}>Configure AI parameters for precise cutouts.</p>
          </div>

          <div className="form-group">
            <label className="form-label">AI Model Architecture</label>
            <div className="model-cards-list">
              {[
                { id: "u2net", title: "U2Net General", desc: "Objects, animals, and product photos.", icon: <Sparkles size={16} />, speed: "medium" },
                { id: "u2net_human_seg", title: "U2Net Human", desc: "Portraits, people, and fine hair.", icon: <User size={16} />, speed: "medium" },
                { id: "u2net_cloth_seg", title: "U2Net Cloth", desc: "E-commerce, apparel, and clothing.", icon: <Shirt size={16} />, speed: "medium" },
                { id: "u2netp", title: "U2Netp Fast", desc: "Ultra-lightweight and fast previews.", icon: <Zap size={16} />, speed: "fast" },
              ].map((m) => (
                <div key={m.id} className={`model-card-item ${modelName === m.id ? "active" : ""} ${isProcessing ? "disabled" : ""}`}
                  onClick={() => !isProcessing && setModelName(m.id)} role="button" tabIndex={isProcessing ? -1 : 0}
                  onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !isProcessing) { e.preventDefault(); setModelName(m.id); } }}>
                  <div className="model-card-icon-box">{m.icon}</div>
                  <div className="model-card-details">
                    <span className="model-card-title">{m.title}</span>
                    <span className="model-card-desc">{m.desc}</span>
                    <div className="model-card-meta"><span className={`model-speed-badge ${m.speed}`}>{m.speed}</span></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className={`toggle-container ${alphaMatting ? "active" : ""} ${isProcessing ? "btn-disabled" : ""}`}
            onClick={() => !isProcessing && setAlphaMatting(!alphaMatting)} role="switch" aria-checked={alphaMatting}
            aria-label="Toggle alpha matting" tabIndex={0}
            onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !isProcessing) { e.preventDefault(); setAlphaMatting(!alphaMatting); } }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
              <span style={{ fontSize: "0.9rem", fontWeight: "600" }}>Alpha Matting</span>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Soft feathering for hair/edges</span>
            </div>
            <div className="toggle-switch"></div>
          </div>

          {processedUrl && (
            <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-light)", borderRadius: "var(--radius-md)", padding: "0.85rem 1rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <Paintbrush size={15} color="hsl(var(--primary))" />
                <span style={{ fontSize: "0.9rem", fontWeight: "600" }}>Background Color</span>
              </div>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Replace transparent background with a solid color.</span>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                {["#ffffff", "#000000", "#ff0000", "#0000ff", "#00ff00", "#ffff00"].map((c) => (
                  <div key={c} onClick={() => { setBgColor(c); handleReplaceBackground(c); }} title={c}
                    style={{ width: "22px", height: "22px", borderRadius: "50%", background: c, border: bgColor === c ? "2px solid hsl(var(--primary))" : "2px solid var(--border-light)", cursor: "pointer", flexShrink: 0 }} />
                ))}
                <input type="color" value={bgColor}
                  onChange={(e) => { setBgColor(e.target.value); handleReplaceBackgroundDebounced(e.target.value); }}
                  style={{ width: "28px", height: "28px", border: "none", borderRadius: "50%", cursor: "pointer", padding: 0, background: "none" }} />
              </div>
              {replacedUrl && <button className="btn btn-secondary" onClick={() => setReplacedUrl(null)} style={{ width: "100%", fontSize: "0.8rem", padding: "0.4rem" }}>Reset to Transparent</button>}
              {isReplacingBg && <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Applying color...</span>}
            </div>
          )}

          <div style={{ borderTop: "1px solid var(--border-light)", margin: "0.5rem 0" }}></div>

          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            {originalFile && !processedUrl && !isProcessing && (
              <button className="btn" onClick={handleRemoveBackground} style={{ width: "100%" }}>
                {isBatchMode ? <><Layers size={18} />Process {batchTotal} Images</> : <><Flame size={18} />Remove Background</>}
              </button>
            )}
            {originalFile && (
              <button className="btn btn-secondary" onClick={handleReset} disabled={isProcessing} style={{ width: "100%" }}>
                <Trash2 size={16} />Reset &amp; Clear
              </button>
            )}
          </div>

          <HistoryList items={history} activeIndex={activeHistoryIndex} onSelect={handleSelectHistoryItem} onDelete={handleDeleteHistoryItem} onClearAll={handleClearHistory} />
        </section>

        <section className="glass-panel" style={{ display: "flex", flexDirection: "column", minHeight: "450px" }}>
          <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>

            {!originalUrl && !isProcessing && (
              <div className="preview-state-enter" style={{ width: "100%", maxWidth: "500px" }}>
                <DragDropZone onFileSelect={handleFileSelect} />
              </div>
            )}

            {isProcessing && (
              <div className="loading-container">
                <div className="loading-spinner"></div>
                <div style={{ textAlign: "center" }}>
                  <p className="loading-text">Processing background removal...</p>
                  <p style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "0.35rem" }}>Downloading/loading weights on first run might take a moment.</p>
                </div>
                {isBatchMode && (
                  <div className="batch-progress">
                    <div className="batch-progress-bar"><div className="batch-progress-fill" style={{ width: `${batchProgress}%` }} /></div>
                    <span className="batch-progress-text">Image {currentFileIndex + 1} of {batchTotal}{originalFile && ` — ${originalFile.name}`}</span>
                  </div>
                )}
              </div>
            )}

            {originalUrl && !processedUrl && !isProcessing && (
              <div className="preview-state-enter" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem", width: "100%" }}>
                <div style={{ width: "100%", maxWidth: "600px", borderRadius: "var(--radius-md)", overflow: "hidden", border: "1px solid var(--border-light)" }}>
                  <img src={originalUrl} alt="Original upload preview" style={{ width: "100%", maxHeight: "400px", objectFit: "contain", display: "block", padding: "1rem" }} />
                </div>
                <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                  {isBatchMode
                    ? <><strong>{batchTotal} images</strong> queued. Click <strong>{batchTotal > 1 ? `Process ${batchTotal} Images` : "Remove Background"}</strong> to begin.</>
                    : <>Image successfully loaded. Click <strong>Remove Background</strong> to process.</>}
                </p>
              </div>
            )}

            {originalUrl && processedUrl && !isProcessing && (
              <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", width: "100%", height: "100%" }}>

                <div style={{ display: "flex", gap: "1rem", width: "100%" }}>
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    <span style={{ fontSize: "0.78rem", fontWeight: "600", color: "var(--text-muted)", textAlign: "center", textTransform: "uppercase", letterSpacing: "0.05em" }}>Original</span>
                    <div style={{ borderRadius: "var(--radius-md)", overflow: "hidden", border: "1px solid var(--border-light)", background: "rgba(255,255,255,0.03)", display: "flex", alignItems: "center", justifyContent: "center", minHeight: "300px" }}>
                      <img src={originalUrl!} alt="Original" style={{ width: "100%", maxHeight: "400px", objectFit: "contain", display: "block", padding: "1rem" }} />
                    </div>
                  </div>

                  <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    <span style={{ fontSize: "0.78rem", fontWeight: "600", color: "var(--text-muted)", textAlign: "center", textTransform: "uppercase", letterSpacing: "0.05em" }}>Result</span>
                    <div style={{ borderRadius: "var(--radius-md)", overflow: "hidden", border: "1px solid var(--border-light)", backgroundImage: "repeating-conic-gradient(#2a2a3a 0% 25%, #1a1a2e 0% 50%)", backgroundSize: "20px 20px", display: "flex", alignItems: "center", justifyContent: "center", minHeight: "300px", position: "relative", width: "100%" }}>
                      <div ref={imageWrapperRef} style={{ position: "relative", width: "100%", maxWidth: "100%", maxHeight: "400px", aspectRatio: imgSize ? `${imgSize.w} / ${imgSize.h}` : undefined, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <img
                          src={replacedUrl || processedUrl!} alt="Result"
                          onLoad={(e) => { const img = e.currentTarget; setImgSize({ w: img.naturalWidth, h: img.naturalHeight }); }}
                          style={{ width: "100%", height: "100%", objectFit: "contain", display: "block", filter: imageFilter, opacity: opacity / 100 }}
                        />
                        {texts.map((text) => {
                          const isSelected = selectedTextId === text.id;
                          return (
                            <div key={text.id}
                              onMouseDown={(e) => handleTextDragStart(e, text)}
                              onTouchStart={(e) => handleTextDragStart(e, text)}
                              onClick={(e) => { e.stopPropagation(); setSelectedTextId(text.id); setActiveTab("text"); }}
                              style={{
                                position: "absolute", left: `${text.x}%`, top: `${text.y}%`, transform: "translate(-50%, -50%)",
                                color: text.color, fontFamily: text.fontFamily, fontSize: `${text.fontSize}px`,
                                fontWeight: text.bold ? "bold" : "normal", fontStyle: text.italic ? "italic" : "normal",
                                userSelect: "none", cursor: isDraggingText && isSelected ? "grabbing" : "grab",
                                whiteSpace: "pre-wrap", textAlign: "center", padding: "4px 8px", borderRadius: "4px",
                                border: isSelected ? "1px dashed hsl(var(--primary))" : "1px dashed transparent",
                                background: isSelected
                                  ? (text.bgColor && text.bgColor !== "transparent" ? text.bgColor : "rgba(124, 108, 240, 0.15)")
                                  : (text.bgColor && text.bgColor !== "transparent" ? text.bgColor : "transparent"),
                                textShadow: text.shadow ? "0 2px 4px rgba(0,0,0,0.8), -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000" : "none",
                                transition: isDraggingText ? "none" : "border-color 0.15s, background-color 0.15s",
                                zIndex: isSelected ? 50 : 10,
                              }}>
                              {text.text}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* ─── Toolbar ─────────────────────────────────────────────── */}
                <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", background: "rgba(255,255,255,0.04)", border: "1px solid var(--border-light)", borderRadius: "var(--radius-md)", padding: "0.4rem 0.5rem", flexWrap: "wrap" }}>
                  {[
                    { id: "cutout", label: "Cutout", icon: <Scissors size={15} /> },
                    { id: "background", label: "Background", icon: <Paintbrush size={15} /> },
                    { id: "effects", label: "Effects", icon: <Wand2 size={15} /> },
                    { id: "adjust", label: "Adjust", icon: <SlidersVertical size={15} /> },
                    { id: "crop", label: "Crop", icon: <Crop size={15} /> },
                    { id: "text", label: "Text", icon: <Type size={15} /> },
                  ].map((tab) => (
                    <button key={tab.id}
                      onClick={() => setActiveTab(activeTab === tab.id ? "cutout" : tab.id as "cutout" | "background" | "effects" | "adjust" | "crop" | "text")}
                      style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.2rem", padding: "0.4rem 0.85rem", borderRadius: "calc(var(--radius-md) - 2px)", border: "none", cursor: "pointer", fontSize: "0.75rem", fontWeight: activeTab === tab.id ? "700" : "500", background: activeTab === tab.id ? "hsl(var(--primary))" : "transparent", color: activeTab === tab.id ? "white" : "var(--text-secondary)", transition: "all 0.15s ease", minWidth: "60px" }}>
                      {tab.icon}{tab.label}
                    </button>
                  ))}

                  <div style={{ flex: 1 }} />

                  {/* Format picker */}
                  <div style={{ position: "relative" }}>
                    <div onClick={() => setShowFormatMenu(!showFormatMenu)}
                      style={{ background: "rgba(255,255,255,0.07)", border: "1px solid var(--border-light)", borderRadius: "var(--radius-sm)", color: "var(--text-primary)", padding: "0.3rem 0.75rem", fontSize: "0.8rem", cursor: "pointer", userSelect: "none", display: "flex", alignItems: "center", gap: "0.3rem" }}>
                      {exportFormat} ▾
                    </div>
                    {showFormatMenu && (
                      <div style={{ position: "absolute", bottom: "110%", right: 0, background: "#1a1a2e", border: "1px solid var(--border-light)", borderRadius: "var(--radius-sm)", overflow: "hidden", zIndex: 100, minWidth: "80px" }}>
                        {["PNG", "JPG", "WEBP"].map((fmt) => (
                          <div key={fmt} onClick={() => { setExportFormat(fmt); setShowFormatMenu(false); }}
                            style={{ padding: "0.4rem 0.75rem", fontSize: "0.8rem", color: exportFormat === fmt ? "hsl(var(--primary))" : "#ffffff", background: exportFormat === fmt ? "rgba(255,255,255,0.08)" : "transparent", cursor: "pointer" }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(255,255,255,0.1)")}
                            onMouseLeave={(e) => (e.currentTarget.style.background = exportFormat === fmt ? "rgba(255,255,255,0.08)" : "transparent")}>
                            {fmt}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* ✅ Single image download */}
                  <button className="btn" onClick={handleDownload}
                    style={{ padding: "0.4rem 1rem", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <Download size={15} />Download
                  </button>

                  {/* ✅ Bulk ZIP download — only shows after batch processing */}
                  {bulkResults.length > 1 && (
                    <button className="btn" onClick={handleBulkDownload}
                      style={{ padding: "0.4rem 1rem", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.4rem", background: "hsl(142, 71%, 35%)" }}>
                      <Download size={15} />Download ZIP ({bulkResults.length})
                    </button>
                  )}

                  <button className="btn btn-secondary" onClick={handleReset}
                    style={{ padding: "0.4rem 0.75rem", fontSize: "0.85rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <Plus size={15} />New
                  </button>
                </div>

                {/* ─── Tab Panels ──────────────────────────────────────────── */}
                {activeTab === "cutout" && (
                  <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-light)", borderRadius: "var(--radius-md)", padding: "0.85rem 1rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                    <span style={{ fontSize: "0.85rem", fontWeight: "600" }}>Cutout Preview</span>
                    <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Original and result shown side by side above.</span>
                    <button className="btn btn-secondary" onClick={() => setReplacedUrl(null)} style={{ fontSize: "0.8rem", padding: "0.4rem" }}>Show Transparent Cutout</button>
                  </div>
                )}

                {activeTab === "background" && (
                  <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-light)", borderRadius: "var(--radius-md)", padding: "0.85rem 1rem", display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                    <span style={{ fontSize: "0.85rem", fontWeight: "600" }}>Background Color</span>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Replace transparent background with a solid color.</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                      {["#ffffff", "#000000", "#ff0000", "#0000ff", "#00ff00", "#ffff00"].map((c) => (
                        <div key={c} onClick={() => { setBgColor(c); handleReplaceBackground(c); }} title={c}
                          style={{ width: "24px", height: "24px", borderRadius: "50%", background: c, border: bgColor === c ? "2px solid hsl(var(--primary))" : "2px solid var(--border-light)", cursor: "pointer" }} />
                      ))}
                      <input type="color" value={bgColor}
                        onChange={(e) => { setBgColor(e.target.value); handleReplaceBackgroundDebounced(e.target.value); }}
                        style={{ width: "28px", height: "28px", border: "none", borderRadius: "50%", cursor: "pointer", padding: 0, background: "none" }} />
                    </div>
                    {isReplacingBg && <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Applying color...</span>}
                    {replacedUrl && <button className="btn btn-secondary" onClick={() => setReplacedUrl(null)} style={{ width: "100%", fontSize: "0.8rem", padding: "0.4rem" }}>Reset to Transparent</button>}
                  </div>
                )}

                {activeTab === "effects" && (
                  <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-light)", borderRadius: "var(--radius-md)", padding: "0.85rem 1rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    <span style={{ fontSize: "0.85rem", fontWeight: "600" }}>Effects</span>
                    {[
                      { label: "Brightness", value: brightness, setter: setBrightness, min: 0, max: 200, unit: "%" },
                      { label: "Contrast", value: contrast, setter: setContrast, min: 0, max: 200, unit: "%" },
                      { label: "Saturation", value: saturation, setter: setSaturation, min: 0, max: 200, unit: "%" },
                    ].map(({ label, value, setter, min, max, unit }) => (
                      <div key={label} style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                          <span>{label}</span><span>{value}{unit}</span>
                        </div>
                        <input type="range" min={min} max={max} value={value} onChange={(e) => setter(Number(e.target.value))} style={{ width: "100%", accentColor: "hsl(var(--primary))" }} />
                      </div>
                    ))}
                    <button className="btn btn-secondary" onClick={() => { setBrightness(100); setContrast(100); setSaturation(100); }} style={{ fontSize: "0.8rem", padding: "0.4rem" }}>Reset Effects</button>
                  </div>
                )}

                {activeTab === "adjust" && (
                  <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-light)", borderRadius: "var(--radius-md)", padding: "0.85rem 1rem", display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                    <span style={{ fontSize: "0.85rem", fontWeight: "600" }}>Adjust</span>
                    {[
                      { label: "Sharpness", value: sharpness, setter: setSharpness, min: 0, max: 10, unit: "", hint: "0 = original, 10 = sharpest" },
                      { label: "Hue Rotate", value: hue, setter: setHue, min: 0, max: 360, unit: "°", hint: "" },
                      { label: "Opacity", value: opacity, setter: setOpacity, min: 0, max: 100, unit: "%", hint: "" },
                    ].map(({ label, value, setter, min, max, unit, hint }) => (
                      <div key={label} style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                          <span>{label}{hint ? <span style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginLeft: "0.4rem" }}>({hint})</span> : null}</span>
                          <span>{value}{unit}</span>
                        </div>
                        <input type="range" min={min} max={max} value={value} onChange={(e) => setter(Number(e.target.value))} style={{ width: "100%", accentColor: "hsl(var(--primary))" }} />
                      </div>
                    ))}
                    <button className="btn btn-secondary" onClick={handleResetAdjust} style={{ fontSize: "0.8rem", padding: "0.4rem" }}>Reset All Adjustments</button>
                  </div>
                )}

                {activeTab === "crop" && (
                  <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-light)", borderRadius: "var(--radius-md)", padding: "0.85rem 1rem" }}>
                    <CropTool key={replacedUrl || processedUrl || "crop"} externalImageUrl={replacedUrl || processedUrl} />
                  </div>
                )}

                {activeTab === "text" && (
                  <div style={{ background: "rgba(255,255,255,0.03)", border: "1px solid var(--border-light)", borderRadius: "var(--radius-md)", padding: "0.85rem 1rem", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "0.85rem", fontWeight: "600" }}>Text Overlays</span>
                      <button className="btn" onClick={() => {
                        const newText: TextItem = { id: crypto.randomUUID(), text: "Double-click to edit", x: 50, y: 50, fontSize: 24, color: "#ffffff", bgColor: "transparent", fontFamily: "sans-serif", bold: false, italic: false, shadow: true };
                        setTexts((prev) => [...prev, newText]); setSelectedTextId(newText.id);
                      }} style={{ padding: "0.3rem 0.75rem", fontSize: "0.75rem", display: "flex", alignItems: "center", gap: "0.3rem" }}>
                        <Plus size={13} />Add Text
                      </button>
                    </div>

                    {texts.length === 0 ? (
                      <div style={{ textAlign: "center", padding: "1.5rem", color: "var(--text-muted)", fontSize: "0.8rem", border: "1px dashed var(--border-light)", borderRadius: "var(--radius-sm)" }}>
                        No text overlays added yet. Click "Add Text" to start.
                      </div>
                    ) : (
                      <>
                        <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem", maxHeight: "120px", overflowY: "auto", paddingRight: "0.2rem" }}>
                          {texts.map((t, idx) => (
                            <div key={t.id} onClick={() => setSelectedTextId(t.id)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0.4rem 0.6rem", borderRadius: "var(--radius-sm)", cursor: "pointer", border: "1px solid", borderColor: selectedTextId === t.id ? "hsl(var(--primary))" : "var(--border-light)", background: selectedTextId === t.id ? "rgba(124,108,240,0.08)" : "rgba(255,255,255,0.02)", fontSize: "0.78rem" }}>
                              <span style={{ textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap", maxWidth: "160px" }}>{idx + 1}. {t.text || "(empty)"}</span>
                              <button onClick={(e) => { e.stopPropagation(); setTexts((prev) => prev.filter((item) => item.id !== t.id)); if (selectedTextId === t.id) setSelectedTextId(null); }}
                                style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", display: "flex", alignItems: "center" }}
                                onMouseEnter={(e) => e.currentTarget.style.color = "#ef4444"}
                                onMouseLeave={(e) => e.currentTarget.style.color = "var(--text-muted)"}>
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}
                        </div>

                        {selectedTextId && (() => {
                          const currentText = texts.find((t) => t.id === selectedTextId);
                          if (!currentText) return null;
                          return (
                            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", borderTop: "1px solid var(--border-light)", paddingTop: "0.75rem" }}>
                              <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                                <label style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)" }}>Text Content</label>
                                <textarea value={currentText.text}
                                  onChange={(e) => setTexts((prev) => prev.map((t) => t.id === selectedTextId ? { ...t, text: e.target.value } : t))}
                                  style={{ width: "100%", height: "54px", background: "rgba(0,0,0,0.2)", color: "#fff", border: "1px solid var(--border-light)", borderRadius: "var(--radius-sm)", padding: "0.4rem 0.5rem", fontSize: "0.8rem", resize: "none", fontFamily: "inherit" }}
                                  placeholder="Type your text here..." />
                              </div>

                              <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                                <label style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)" }}>Font Family</label>
                                <select value={currentText.fontFamily}
                                  onChange={(e) => setTexts((prev) => prev.map((t) => t.id === selectedTextId ? { ...t, fontFamily: e.target.value } : t))}
                                  style={{ width: "100%", background: "#1a1a2e", color: "#fff", border: "1px solid var(--border-light)", borderRadius: "var(--radius-sm)", padding: "0.3rem 0.5rem", fontSize: "0.8rem", cursor: "pointer" }}>
                                  <option value="sans-serif">Sans-serif</option>
                                  <option value="'Syne', sans-serif">Syne (Premium)</option>
                                  <option value="'DM Sans', sans-serif">DM Sans</option>
                                  <option value="serif">Serif</option>
                                  <option value="monospace">Monospace</option>
                                  <option value="Impact">Impact (Meme Style)</option>
                                  <option value="Georgia">Georgia</option>
                                  <option value="'Courier New'">Courier New</option>
                                  <option value="'Comic Sans MS'">Comic Sans MS</option>
                                </select>
                              </div>

                              {[
                                { label: "Font Size", value: currentText.fontSize, min: 10, max: 120, unit: "px", setter: (val: number) => setTexts((prev) => prev.map((t) => t.id === selectedTextId ? { ...t, fontSize: val } : t)) },
                                { label: "Position X", value: currentText.x, min: 0, max: 100, unit: "%", setter: (val: number) => setTexts((prev) => prev.map((t) => t.id === selectedTextId ? { ...t, x: val } : t)) },
                                { label: "Position Y", value: currentText.y, min: 0, max: 100, unit: "%", setter: (val: number) => setTexts((prev) => prev.map((t) => t.id === selectedTextId ? { ...t, y: val } : t)) },
                              ].map(({ label, value, min, max, unit, setter }) => (
                                <div key={label} style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "var(--text-secondary)" }}>
                                    <span>{label}</span><span>{value}{unit}</span>
                                  </div>
                                  <input type="range" min={min} max={max} value={value} onChange={(e) => setter(Number(e.target.value))} style={{ width: "100%", accentColor: "hsl(var(--primary))" }} />
                                </div>
                              ))}

                              <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                                {[
                                  { label: "Bold", active: currentText.bold, toggle: () => setTexts(p => p.map(t => t.id === selectedTextId ? { ...t, bold: !t.bold } : t)), style: { fontWeight: "700" } },
                                  { label: "Italic", active: currentText.italic, toggle: () => setTexts(p => p.map(t => t.id === selectedTextId ? { ...t, italic: !t.italic } : t)), style: { fontStyle: "italic" } },
                                  { label: "Outline", active: currentText.shadow, toggle: () => setTexts(p => p.map(t => t.id === selectedTextId ? { ...t, shadow: !t.shadow } : t)), style: {} },
                                ].map(({ label, active, toggle, style }) => (
                                  <button key={label} onClick={toggle}
                                    style={{ flex: 1, padding: "0.35rem", fontSize: "0.75rem", border: "1px solid", borderRadius: "var(--radius-sm)", cursor: "pointer", borderColor: active ? "hsl(var(--primary))" : "var(--border-light)", background: active ? "rgba(124,108,240,0.12)" : "transparent", color: active ? "hsl(var(--primary))" : "var(--text-secondary)", ...style }}>
                                    {label}
                                  </button>
                                ))}
                              </div>

                              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                                <label style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)" }}>Text Color</label>
                                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                                  {["#ffffff", "#000000", "#ff0000", "#0000ff", "#00ff00", "#ffff00", "#ff00ff", "#00ffff"].map((c) => (
                                    <div key={c} onClick={() => setTexts((prev) => prev.map((t) => t.id === selectedTextId ? { ...t, color: c } : t))} title={c}
                                      style={{ width: "20px", height: "20px", borderRadius: "50%", background: c, border: currentText.color === c ? "2px solid hsl(var(--primary))" : "1px solid var(--border-light)", cursor: "pointer" }} />
                                  ))}
                                  <input type="color" value={currentText.color}
                                    onChange={(e) => setTexts((prev) => prev.map((t) => t.id === selectedTextId ? { ...t, color: e.target.value } : t))}
                                    style={{ width: "24px", height: "24px", border: "none", borderRadius: "50%", cursor: "pointer", padding: 0, background: "none" }} />
                                </div>
                              </div>

                              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                                <label style={{ fontSize: "0.75rem", fontWeight: "600", color: "var(--text-secondary)" }}>Text Background</label>
                                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                                  <div onClick={() => setTexts((prev) => prev.map((t) => t.id === selectedTextId ? { ...t, bgColor: "transparent" } : t))} title="No background"
                                    style={{ width: "20px", height: "20px", borderRadius: "50%", background: "linear-gradient(135deg, #fff 45%, #f00 45%, #f00 55%, #fff 55%)", border: (!currentText.bgColor || currentText.bgColor === "transparent") ? "2px solid hsl(var(--primary))" : "1px solid var(--border-light)", cursor: "pointer", flexShrink: 0 }} />
                                  {["#ffffff", "#000000", "#ff0000", "#0000ff", "#00ff00", "#ffff00", "#ff00ff", "#00ffff"].map((c) => (
                                    <div key={c} onClick={() => setTexts((prev) => prev.map((t) => t.id === selectedTextId ? { ...t, bgColor: c } : t))} title={c}
                                      style={{ width: "20px", height: "20px", borderRadius: "50%", background: c, border: currentText.bgColor === c ? "2px solid hsl(var(--primary))" : "1px solid var(--border-light)", cursor: "pointer" }} />
                                  ))}
                                  <input type="color" value={(!currentText.bgColor || currentText.bgColor === "transparent") ? "#000000" : currentText.bgColor}
                                    onChange={(e) => setTexts((prev) => prev.map((t) => t.id === selectedTextId ? { ...t, bgColor: e.target.value } : t))}
                                    style={{ width: "24px", height: "24px", border: "none", borderRadius: "50%", cursor: "pointer", padding: 0, background: "none" }} />
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </>
                    )}
                  </div>
                )}

              </div>
            )}
          </div>

          {error && (
            <div className="error-banner">
              <span style={{ fontWeight: "700" }}>Error:</span> {error}
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        <p>Cutout.Ai © 2026 — Secure, self-contained AI-powered image editing processing right on your local hardware.</p>
        <p style={{ marginTop: "0.5rem", fontSize: "0.75rem", color: "var(--text-muted)" }}>
          Powered by <a href="https://github.com/danielgatis/rembg" target="_blank" rel="noopener noreferrer" className="footer-link">Rembg</a> & <a href="https://github.com/xuebinqin/U-2-Net" target="_blank" rel="noopener noreferrer" className="footer-link">U-2-Net (ONNX)</a>.
        </p>
      </footer>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;