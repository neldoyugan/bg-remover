import React from "react";
import { History, Image as ImageIcon, Download, Trash2, X } from "lucide-react";

export interface HistoryItem {
  id: string;
  fileName: string;
  originalUrl: string;
  processedUrl: string;
  timestamp: Date;
}

interface HistoryListProps {
  items: HistoryItem[];
  activeIndex: number;
  onSelect: (index: number) => void;
  onDelete: (index: number) => void;
  onClearAll: () => void;
}

export const HistoryList: React.FC<HistoryListProps> = ({
  items,
  activeIndex,
  onSelect,
  onDelete,
  onClearAll,
}) => {
  const handleDownload = (e: React.MouseEvent, item: HistoryItem) => {
    e.stopPropagation();
    const baseName =
      item.fileName.substring(0, item.fileName.lastIndexOf(".")) || item.fileName;
    const a = document.createElement("a");
    a.href = item.processedUrl;
    a.download = `${baseName}_cutout.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDelete = (e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    onDelete(index);
  };

  if (items.length === 0) {
    return (
      <div className="history-container">
        <h3 className="section-title">
          <History size={18} />
          Session History
        </h3>
        <div 
          style={{ 
            display: "flex", 
            flexDirection: "column", 
            alignItems: "center", 
            justifyContent: "center", 
            gap: "0.5rem", 
            padding: "2rem", 
            background: "rgba(255, 255, 255, 0.02)", 
            borderRadius: "var(--radius-md)", 
            border: "1px solid var(--border-light)",
            color: "var(--text-muted)",
            fontSize: "0.85rem"
          }}
        >
          <ImageIcon size={20} />
          <span>No processed images yet</span>
        </div>
      </div>
    );
  }

  return (
    <div className="history-container">
      <div className="history-header">
        <h3 className="section-title" style={{ marginBottom: 0 }}>
          <History size={18} />
          Session History ({items.length})
        </h3>
        <button
          className="btn-icon btn-danger"
          onClick={onClearAll}
          title="Clear all history"
          aria-label="Clear all history"
        >
          <Trash2 size={14} />
        </button>
      </div>
      <div className="history-grid">
        {items.map((item, index) => (
          <div
            key={item.id}
            className={`history-card transparent-checkered-bg ${index === activeIndex ? "active" : ""}`}
            onClick={() => onSelect(index)}
          >
            <img
              src={item.processedUrl}
              alt={item.fileName}
              className="history-image"
            />
            <div className="history-overlay">
              <div className="history-actions">
                <button
                  className="btn-icon"
                  onClick={(e) => handleDownload(e, item)}
                  title="Download"
                  aria-label={`Download ${item.fileName}`}
                >
                  <Download size={14} />
                </button>
                <button
                  className="btn-icon btn-danger"
                  onClick={(e) => handleDelete(e, index)}
                  title="Remove"
                  aria-label={`Remove ${item.fileName}`}
                >
                  <X size={14} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
