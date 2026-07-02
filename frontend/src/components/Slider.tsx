import React, { useState, useRef, useEffect, useCallback } from "react";
import { Sliders } from "lucide-react";

interface SliderProps {
  originalUrl: string;
  processedUrl: string;
  className?: string;
}

export const Slider: React.FC<SliderProps> = ({ originalUrl, processedUrl, className = "" }) => {
  const [sliderPosition, setSliderPosition] = useState(50); // percentage (0-100)
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const position = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(position);
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => handleMove(e.clientX);
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) handleMove(e.touches[0].clientX);
    };
    const handleUp = () => setIsDragging(false);

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleUp);
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleUp);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleUp);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleUp);
    };
  }, [isDragging, handleMove]);

  // Keyboard support: left/right arrows move slider by 2%
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setSliderPosition((prev) => Math.max(0, prev - 2));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setSliderPosition((prev) => Math.min(100, prev + 2));
    }
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleTouchStart = () => {
    setIsDragging(true);
  };


  return (
    <div 
      ref={containerRef} 
      className={`comparison-slider-container ${className}`}
      onMouseDown={(e) => {
        // Drag even when clicking anywhere on the slider container
        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        setSliderPosition((x / rect.width) * 100);
        setIsDragging(true);
      }}
      tabIndex={0}
      role="slider"
      aria-label="Before and after comparison slider"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(sliderPosition)}
      onKeyDown={handleKeyDown}
    >
      {/* After image container (bottom level, checkered bg for transparency) */}
      <div className="slider-after-container transparent-checkered-bg">
        <img 
          src={processedUrl} 
          alt="Processed background removed" 
          className="slider-image"
        />
        <span className="image-label-badge processed">Background Removed</span>
      </div>

      {/* Before image container (top level, clipped by slider width using clipPath) */}
      <div 
        className="slider-before-container" 
        style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
      >
        <img 
          src={originalUrl} 
          alt="Original" 
          className="slider-image" 
        />
        <span className="image-label-badge original">Original</span>
      </div>

      {/* Sliding bar separating the two images */}
      <div 
        className="slider-handle" 
        style={{ left: `${sliderPosition}%` }}
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
      >
        <div className="slider-handle-button">
          <Sliders size={18} style={{ transform: "rotate(90deg)" }} />
        </div>
      </div>
    </div>
  );
};
