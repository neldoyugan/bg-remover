import { useState, useRef, useEffect } from "react";
import { Sparkles, Zap, ShieldCheck, Layers, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

interface WelcomePageProps {
  onGetStarted: () => void;
}

const GALLERY_CATEGORIES = [
  { label: "Products", before: "/products_before.png", after: "/products_after.png" },
  { label: "People",   before: "/people_before.png",   after: "/people_after.png" },
  { label: "Animals",  before: "/animals_before.png",  after: "/animals_after.png" },
  { label: "Cars",     before: "/cars_before.png",     after: "/cars_after.png" },
  { label: "Graphics", before: "/graphics_before.png", after: "/graphics_after.png" },
];

interface BeforeAfterSliderProps {
  before: string;
  after: string;
  label: string;
}

export function BeforeAfterSlider({ before, after, label }: BeforeAfterSliderProps) {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [containerWidth, setContainerWidth] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.getBoundingClientRect().width);
      }
    };
    updateWidth();
    
    const resizeObserver = new ResizeObserver(() => {
      updateWidth();
    });
    resizeObserver.observe(containerRef.current);
    
    return () => resizeObserver.disconnect();
  }, []);

  const handleMove = (clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    handleMove(e.clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 0) return;
    handleMove(e.touches[0].clientX);
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
    handleMove(e.clientX);
  };

  useEffect(() => {
    const handleMouseUp = () => setIsDragging(false);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("touchend", handleMouseUp);
    return () => {
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchend", handleMouseUp);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onTouchMove={handleTouchMove}
      onMouseDown={handleMouseDown}
      onTouchStart={(e) => {
        setIsDragging(true);
        if (e.touches.length > 0) handleMove(e.touches[0].clientX);
      }}
      style={{
        position: "relative",
        width: "100%",
        height: "480px",
        borderRadius: "20px",
        overflow: "hidden",
        boxShadow: "0 30px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.07)",
        background: "rgba(10,13,22,0.8)",
        userSelect: "none",
        cursor: "ew-resize",
      }}
    >
      {/* After image - background removed (with checkered background under it) */}
      <div style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        backgroundImage: `
          linear-gradient(45deg, rgba(255,255,255,0.02) 25%, transparent 25%),
          linear-gradient(-45deg, rgba(255,255,255,0.02) 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.02) 75%),
          linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.02) 75%)
        `,
        backgroundSize: "20px 20px",
        backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
        backgroundColor: "hsl(222, 22%, 6%)",
      }}>
        <img
          src={after}
          alt={`${label} Processed`}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "contain",
            pointerEvents: "none",
          }}
        />
      </div>

      {/* Before image - original with background */}
      <div style={{
        position: "absolute",
        top: 0,
        left: 0,
        bottom: 0,
        width: `${sliderPosition}%`,
        overflow: "hidden",
        zIndex: 1,
        transition: isDragging ? "none" : "width 0.1s ease-out",
        borderRight: "1px solid rgba(255, 255, 255, 0.2)",
      }}>
        <div style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: containerWidth || "100%",
          height: "100%",
        }}>
          <img
            src={before}
            alt={`${label} Original`}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              pointerEvents: "none",
            }}
          />
        </div>
      </div>

      {/* Slider line & handle */}
      <div style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        left: `${sliderPosition}%`,
        width: "2px",
        background: "linear-gradient(to bottom, #a78bfa, #2dd4bf)",
        zIndex: 2,
        pointerEvents: "none",
        transition: isDragging ? "none" : "left 0.1s ease-out",
        boxShadow: "0 0 10px rgba(167,139,250,0.5)",
      }}>
        {/* Handle circle */}
        <div style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "44px",
          height: "44px",
          borderRadius: "50%",
          background: "hsl(222, 22%, 10%)",
          border: "2px solid #a78bfa",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#a78bfa",
          boxShadow: "0 4px 16px rgba(0, 0, 0, 0.4), 0 0 10px rgba(167,139,250,0.3)",
          cursor: "ew-resize",
        }}>
          <span style={{ fontSize: "14px", fontWeight: "bold", userSelect: "none" }}>&lt;&gt;</span>
        </div>
      </div>

      {/* Labels */}
      <span style={{
        position: "absolute",
        bottom: "1rem",
        left: "1rem",
        background: "rgba(10,13,22,0.85)",
        border: "1px solid rgba(255,255,255,0.08)",
        color: "rgba(255,255,255,0.6)",
        fontSize: "0.75rem",
        fontWeight: "bold",
        padding: "0.3rem 0.7rem",
        borderRadius: "6px",
        zIndex: 3,
        pointerEvents: "none",
      }}>
        Original
      </span>
      <span style={{
        position: "absolute",
        bottom: "1rem",
        right: "1rem",
        background: "rgba(10,13,22,0.85)",
        border: "1px solid rgba(255,255,255,0.08)",
        color: "#2dd4bf",
        fontSize: "0.75rem",
        fontWeight: "bold",
        padding: "0.3rem 0.7rem",
        borderRadius: "6px",
        zIndex: 3,
        pointerEvents: "none",
      }}>
        Background Removed
      </span>
    </div>
  );
}

export function WelcomePage({ onGetStarted }: WelcomePageProps) {
  const [activeCategory, setActiveCategory] = useState(0);
  return (
    <div style={{
      minHeight: "100vh",
      background: "hsl(222, 22%, 4%)",
      display: "flex",
      flexDirection: "column",
      fontFamily: "'DM Sans', system-ui, sans-serif",
      color: "#ffffff",
      overflowX: "hidden",
      position: "relative",
    }}>

      {/* Ambient orbs */}
      <div style={{
        position: "fixed", top: "-10%", left: "-5%",
        width: "55vw", height: "55vw",
        background: "radial-gradient(ellipse, rgba(99,70,255,0.1) 0%, transparent 65%)",
        pointerEvents: "none", zIndex: 0,
      }} />
      <div style={{
        position: "fixed", bottom: "-10%", right: "-5%",
        width: "45vw", height: "45vw",
        background: "radial-gradient(ellipse, rgba(20,210,175,0.08) 0%, transparent 65%)",
        pointerEvents: "none", zIndex: 0,
      }} />

      {/* Header */}
      <header style={{
        padding: "1.25rem 2.5rem",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottom: "1px solid rgba(255,255,255,0.055)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
        position: "sticky",
        top: 0,
        zIndex: 10,
        background: "rgba(8,10,18,0.82)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <div style={{
            width: "40px", height: "40px",
            background: "linear-gradient(145deg, hsl(250,84%,64%), hsl(168,80%,50%))",
            borderRadius: "11px",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 4px 16px rgba(99,70,255,0.4)",
          }}>
            <Sparkles size={20} color="white" />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
            <span style={{
              fontSize: "1.15rem", fontWeight: "700", letterSpacing: "-0.03em",
              fontFamily: "'Syne', system-ui, sans-serif",
            }}>
              Cutout.Ai
            </span>
            <span style={{
              background: "linear-gradient(135deg, hsl(168,80%,52%), hsl(195,85%,52%))",
              color: "white",
              fontSize: "0.58rem", fontWeight: "700",
              padding: "0.22rem 0.65rem",
              borderRadius: "999px",
              letterSpacing: "1.1px",
              textTransform: "uppercase" as const,
              boxShadow: "0 2px 10px rgba(20,210,175,0.4)",
            }}>
              UNLIMITED
            </span>
          </div>
        </div>

        <button
          onClick={onGetStarted}
          style={{
            background: "linear-gradient(135deg, hsl(250,84%,62%), hsl(250,80%,50%))",
            color: "white",
            border: "none",
            borderRadius: "10px",
            padding: "0.6rem 1.35rem",
            fontSize: "0.85rem",
            fontWeight: "600",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            boxShadow: "0 4px 16px rgba(99,70,255,0.35)",
            transition: "all 0.2s ease",
          }}
          onMouseEnter={e => {
            e.currentTarget.style.transform = "translateY(-2px)";
            e.currentTarget.style.boxShadow = "0 8px 24px rgba(99,70,255,0.5)";
          }}
          onMouseLeave={e => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = "0 4px 16px rgba(99,70,255,0.35)";
          }}
        >
          Launch App <ArrowRight size={15} />
        </button>
      </header>

      {/* Hero */}
      <section style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "6rem 2rem 3rem",
        textAlign: "center",
        position: "relative",
        zIndex: 1,
      }}>

        {/* Privacy badge */}
        <div style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.4rem",
          background: "rgba(99,70,255,0.08)",
          border: "1px solid rgba(99,70,255,0.22)",
          borderRadius: "999px",
          padding: "0.38rem 1rem",
          fontSize: "0.78rem",
          color: "#a78bfa",
          marginBottom: "2.25rem",
          fontWeight: 600,
          letterSpacing: "0.3px",
        }}>
          <ShieldCheck size={13} />
          100% Local — Your images never leave your PC
        </div>

        {/* Title */}
        <h1 style={{
          fontSize: "clamp(1.75rem, 3.2vw, 2.6rem)",
          fontWeight: "900",
          lineHeight: "1.06",
          margin: "0 0 1.75rem",
          letterSpacing: "-0.04em",
          maxWidth: "860px",
          fontFamily: "'Syne', system-ui, sans-serif",
        }}>
          Remove Backgrounds{" "}
          <span style={{
            background: "linear-gradient(135deg, #a78bfa 0%, #2dd4bf 80%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
          }}>
            Instantly
          </span>
          {" "}with AI
        </h1>

        {/* Subtitle */}
        <p style={{
          fontSize: "1.08rem",
          color: "rgba(255,255,255,0.5)",
          lineHeight: "1.75",
          maxWidth: "520px",
          margin: "0 0 2.75rem",
        }}>
          Powered by U-2-Net ONNX models. Process unlimited images
          privately on your own hardware — no internet required.
        </p>

        {/* CTA */}
        <button
          onClick={onGetStarted}
          style={{
            background: "linear-gradient(135deg, hsl(250,84%,62%), hsl(250,80%,50%))",
            color: "white",
            border: "none",
            borderRadius: "14px",
            padding: "1.05rem 2.75rem",
            fontSize: "1.05rem",
            fontWeight: "700",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "0.65rem",
            boxShadow: "0 8px 32px rgba(99,70,255,0.42), 0 1px 0 rgba(255,255,255,0.12) inset",
            transition: "all 0.25s ease",
            fontFamily: "'DM Sans', system-ui, sans-serif",
            position: "relative",
            overflow: "hidden",
          }}
          onMouseEnter={e => {
            e.currentTarget.style.transform = "translateY(-3px)";
            e.currentTarget.style.boxShadow = "0 16px 48px rgba(99,70,255,0.58), 0 1px 0 rgba(255,255,255,0.14) inset";
          }}
          onMouseLeave={e => {
            e.currentTarget.style.transform = "translateY(0)";
            e.currentTarget.style.boxShadow = "0 8px 32px rgba(99,70,255,0.42), 0 1px 0 rgba(255,255,255,0.12) inset";
          }}
        >
          Launch App
          <ArrowRight size={18} />
        </button>
      </section>

      {/* Feature Cards */}
      <section style={{
        padding: "1rem 2.5rem 5rem",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
        gap: "1rem",
        maxWidth: "1080px",
        margin: "0 auto",
        width: "100%",
        boxSizing: "border-box",
        position: "relative",
        zIndex: 1,
      }}>
        {[
          {
            icon: <Zap size={20} />,
            title: "Lightning Fast",
            desc: "Process images in 2–5 seconds with cached AI models.",
            color: "#6346ff",
            iconColor: "#a78bfa",
            glow: "rgba(99,70,255,0.25)",
          },
          {
            icon: <Layers size={20} />,
            title: "Bulk Processing",
            desc: "Upload up to 50 images and process them all at once.",
            color: "#14d2af",
            iconColor: "#2dd4bf",
            glow: "rgba(20,210,175,0.2)",
          },
          {
            icon: <ShieldCheck size={20} />,
            title: "100% Private",
            desc: "Everything runs locally. Your images never leave your PC.",
            color: "#3b82f6",
            iconColor: "#60a5fa",
            glow: "rgba(59,130,246,0.2)",
          },
          {
            icon: <Sparkles size={20} />,
            title: "4 AI Models",
            desc: "General, Human, Cloth, and Fast models for every use case.",
            color: "#f59e0b",
            iconColor: "#fbbf24",
            glow: "rgba(245,158,11,0.2)",
          },
        ].map((card) => (
          <div
            key={card.title}
            style={{
              background: "rgba(10,13,22,0.7)",
              backdropFilter: "blur(14px)",
              WebkitBackdropFilter: "blur(14px)",
              border: "1px solid rgba(255,255,255,0.055)",
              borderRadius: "18px",
              padding: "1.5rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.85rem",
              transition: "all 0.28s ease",
              cursor: "default",
              position: "relative",
              overflow: "hidden",
            }}
            onMouseEnter={e => {
              const el = e.currentTarget as HTMLElement;
              el.style.borderColor = `${card.color}44`;
              el.style.transform = "translateY(-5px)";
              el.style.boxShadow = `0 20px 40px rgba(0,0,0,0.3), 0 0 0 1px ${card.color}22`;
            }}
            onMouseLeave={e => {
              const el = e.currentTarget as HTMLElement;
              el.style.borderColor = "rgba(255,255,255,0.055)";
              el.style.transform = "translateY(0)";
              el.style.boxShadow = "none";
            }}
          >
            {/* Top inset highlight */}
            <div style={{
              position: "absolute", top: 0, left: 0, right: 0, height: "1px",
              background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.07), transparent)",
            }} />

            <div style={{
              width: "46px", height: "46px",
              background: `${card.color}18`,
              borderRadius: "12px",
              display: "flex", alignItems: "center", justifyContent: "center",
              color: card.iconColor,
              boxShadow: `0 4px 14px ${card.glow}`,
            }}>
              {card.icon}
            </div>
            <p style={{ margin: 0, fontWeight: "700", fontSize: "0.95rem", fontFamily: "'Syne', system-ui" }}>{card.title}</p>
            <p style={{ margin: 0, fontSize: "0.81rem", color: "rgba(255,255,255,0.45)", lineHeight: "1.58" }}>{card.desc}</p>
          </div>
        ))}
      </section>

      {/* Stunning Quality Gallery */}
      <section style={{
        padding: "4rem 2rem 5rem",
        textAlign: "center",
        position: "relative",
        zIndex: 1,
        maxWidth: "1080px",
        margin: "0 auto",
        width: "100%",
        boxSizing: "border-box" as const,
      }}>
        <h2 style={{
          fontSize: "clamp(1.6rem, 2.8vw, 2.2rem)",
          fontWeight: "900",
          letterSpacing: "-0.04em",
          marginBottom: "1.6rem",
          fontFamily: "'Syne', system-ui, sans-serif",
          color: "#ffffff",
        }}>
          Stunning quality
        </h2>

        {/* Category tabs */}
        <div style={{
          display: "flex",
          justifyContent: "center",
          gap: "0.5rem",
          flexWrap: "wrap" as const,
          marginBottom: "2rem",
        }}>
          {GALLERY_CATEGORIES.map((cat, i) => (
            <button
              key={cat.label}
              onClick={() => setActiveCategory(i)}
              style={{
                padding: "0.45rem 1.2rem",
                borderRadius: "999px",
                border: activeCategory === i
                  ? "1.5px solid rgba(167,139,250,0.7)"
                  : "1.5px solid rgba(255,255,255,0.1)",
                background: activeCategory === i
                  ? "rgba(99,70,255,0.18)"
                  : "rgba(255,255,255,0.04)",
                color: activeCategory === i ? "#c4b5fd" : "rgba(255,255,255,0.5)",
                fontSize: "0.88rem",
                fontWeight: activeCategory === i ? 700 : 500,
                cursor: "pointer",
                transition: "all 0.2s ease",
                fontFamily: "'DM Sans', system-ui, sans-serif",
                backdropFilter: "blur(8px)",
              }}
              onMouseEnter={e => {
                if (activeCategory !== i) {
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.25)";
                  e.currentTarget.style.color = "rgba(255,255,255,0.8)";
                }
              }}
              onMouseLeave={e => {
                if (activeCategory !== i) {
                  e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)";
                  e.currentTarget.style.color = "rgba(255,255,255,0.5)";
                }
              }}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Image viewer with slider */}
        <div style={{
          position: "relative",
          width: "100%",
        }}>
          <BeforeAfterSlider
            key={activeCategory}
            before={GALLERY_CATEGORIES[activeCategory].before}
            after={GALLERY_CATEGORIES[activeCategory].after}
            label={GALLERY_CATEGORIES[activeCategory].label}
          />

          {/* Left / Prev button */}
          <button
            onClick={() => setActiveCategory((activeCategory - 1 + GALLERY_CATEGORIES.length) % GALLERY_CATEGORIES.length)}
            style={{
              position: "absolute",
              left: "1.2rem",
              top: "50%",
              transform: "translateY(-50%)",
              width: "44px",
              height: "44px",
              borderRadius: "50%",
              background: "rgba(20,20,35,0.85)",
              border: "1px solid rgba(255,255,255,0.15)",
              color: "white",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              backdropFilter: "blur(10px)",
              transition: "all 0.2s ease",
              zIndex: 10,
              boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = "rgba(99,70,255,0.6)";
              e.currentTarget.style.borderColor = "rgba(167,139,250,0.6)";
              e.currentTarget.style.transform = "translateY(-50%) scale(1.08)";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = "rgba(20,20,35,0.85)";
              e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)";
              e.currentTarget.style.transform = "translateY(-50%) scale(1)";
            }}
          >
            <ChevronLeft size={20} />
          </button>

          {/* Right / Next button */}
          <button
            onClick={() => setActiveCategory((activeCategory + 1) % GALLERY_CATEGORIES.length)}
            style={{
              position: "absolute",
              right: "1.2rem",
              top: "50%",
              transform: "translateY(-50%)",
              width: "44px",
              height: "44px",
              borderRadius: "50%",
              background: "rgba(20,20,35,0.85)",
              border: "1px solid rgba(255,255,255,0.15)",
              color: "white",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              backdropFilter: "blur(10px)",
              transition: "all 0.2s ease",
              zIndex: 10,
              boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = "rgba(99,70,255,0.6)";
              e.currentTarget.style.borderColor = "rgba(167,139,250,0.6)";
              e.currentTarget.style.transform = "translateY(-50%) scale(1.08)";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = "rgba(20,20,35,0.85)";
              e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)";
              e.currentTarget.style.transform = "translateY(-50%) scale(1)";
            }}
          >
            <ChevronRight size={20} />
          </button>

          {/* Dot indicators */}
          <div style={{
            position: "absolute",
            bottom: "1rem",
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            gap: "0.4rem",
            zIndex: 10,
          }}>
            {GALLERY_CATEGORIES.map((_, i) => (
              <button
                key={i}
                onClick={() => setActiveCategory(i)}
                style={{
                  width: i === activeCategory ? "22px" : "7px",
                  height: "7px",
                  borderRadius: "999px",
                  background: i === activeCategory ? "#a78bfa" : "rgba(255,255,255,0.3)",
                  border: "none",
                  cursor: "pointer",
                  padding: 0,
                  transition: "all 0.3s ease",
                }}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{
        padding: "1.5rem",
        textAlign: "center",
        fontSize: "0.78rem",
        color: "rgba(255,255,255,0.22)",
        borderTop: "1px solid rgba(255,255,255,0.055)",
        position: "relative",
        zIndex: 1,
      }}>
        Cutout.Ai © 2026 — Powered by{" "}
        <a href="https://github.com/danielgatis/rembg" target="_blank" rel="noopener noreferrer"
          style={{ color: "rgba(255,255,255,0.38)", textDecoration: "none" }}>
          Rembg
        </a>{" "}& {" "}
        <a href="https://github.com/xuebinqin/U-2-Net" target="_blank" rel="noopener noreferrer"
          style={{ color: "rgba(255,255,255,0.38)", textDecoration: "none" }}>
          U-2-Net (ONNX)
        </a>
      </footer>
    </div>
  );
}