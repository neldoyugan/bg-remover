import React, { useState, useRef, useEffect } from "react";
import { Upload, Image as ImageIcon, Clipboard } from "lucide-react";

interface DragDropZoneProps {
  onFileSelect: (files: File[]) => void;
  disabled?: boolean;
  multiple?: boolean;
}

const VALID_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 15 * 1024 * 1024; // 15MB

export const DragDropZone: React.FC<DragDropZoneProps> = ({
  onFileSelect,
  disabled = false,
  multiple = true,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Listen for Ctrl+V paste globally
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (disabled) return;

      const items = e.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === "file" && VALID_TYPES.includes(item.type)) {
          const file = item.getAsFile();
          if (file) imageFiles.push(file);
        }
      }

      if (imageFiles.length > 0) {
        e.preventDefault();
        const validated = validateFiles(imageFiles);
        if (validated.length > 0) onFileSelect(validated);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [disabled, onFileSelect]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (disabled) return;
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (disabled) return;
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const files = multiple
        ? Array.from(e.dataTransfer.files)
        : [e.dataTransfer.files[0]];
      const validated = validateFiles(files);
      if (validated.length > 0) onFileSelect(validated);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const files = Array.from(e.target.files);
      const validated = validateFiles(files);
      if (validated.length > 0) onFileSelect(validated);
    }
    // Reset so re-selecting the same file fires onChange again
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleClick = () => {
    if (disabled) return;
    fileInputRef.current?.click();
  };

  const validateFiles = (files: File[]): File[] => {
    const accepted: File[] = [];
    const errors: string[] = [];

    for (const file of files) {
      if (!VALID_TYPES.includes(file.type)) {
        errors.push(`${file.name}: unsupported format`);
        continue;
      }
      if (file.size > MAX_SIZE) {
        errors.push(`${file.name}: exceeds 15MB`);
        continue;
      }
      accepted.push(file);
    }

    // We no longer call alert() — the parent handles toast errors.
    // Returning accepted files; parent can check if fewer files came back.
    return accepted;
  };

  return (
    <div
      className={`drop-zone ${isDragging ? "dragging" : ""} ${disabled ? "btn-disabled" : ""}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      aria-label="Upload image for background removal"
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
    >
      {isDragging && (
        <svg className="drop-zone-border-svg">
          <defs>
            <linearGradient id="cyan-purple-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="hsl(263, 90%, 64%)" />
              <stop offset="100%" stopColor="hsl(190, 95%, 48%)" />
            </linearGradient>
          </defs>
          <rect width="100%" height="100%" />
        </svg>
      )}

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".jpg,.jpeg,.png,.webp"
        multiple={multiple}
        style={{ display: "none" }}
        disabled={disabled}
      />
      
      <div className="drop-icon-container">
        {isDragging ? <ImageIcon size={28} /> : <Upload size={28} />}
      </div>
      
      <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
        <p className="drop-title">
          {isDragging
            ? "Drop your image(s) here"
            : multiple
              ? "Drag & drop images"
              : "Drag & drop your image"}
        </p>
        <p className="drop-subtitle">
          or click to browse from device
        </p>
      </div>

      <div 
        style={{ 
          fontSize: "0.75rem", 
          color: "var(--text-muted)", 
          display: "flex", 
          gap: "1rem", 
          marginTop: "0.5rem" 
        }}
      >
        <span>JPG, PNG, WebP</span>
        <span>•</span>
        <span>Max 15MB</span>
      </div>

      <div className="drop-paste-hint">
        <Clipboard size={12} />
        <span>or press <kbd>Ctrl</kbd>+<kbd>V</kbd> to paste from clipboard</span>
      </div>
    </div>
  );
};
