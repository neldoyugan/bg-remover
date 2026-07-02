
import { useState, useEffect } from "react";
import { Sparkles, Eye, EyeOff, LogIn, UserPlus, ArrowLeft } from "lucide-react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
  type User,
} from "firebase/auth";
import { auth, googleProvider } from "../firebase";

interface LoginPageProps {
  onLoginSuccess: () => void;
  onBack: () => void;
}

// ─── Session helpers (now Firebase-backed) ───
export function saveSession(_username: string) {
  // Firebase manages its own session persistence — nothing to do here.
}

export function clearSession() {
  signOut(auth);
}

export function getSession(): string | null {
  // Firebase restores session synchronously on reload via currentUser
  const user = auth.currentUser;
  return user ? (user.displayName || user.email || user.uid) : null;
}

// ─── Google SVG icon ───
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: "10px",
  padding: "0.78rem 1rem",
  color: "white",
  fontSize: "0.9rem",
  outline: "none",
  boxSizing: "border-box",
  transition: "border-color 0.2s, box-shadow 0.2s",
  fontFamily: "'DM Sans', system-ui, sans-serif",
};

export function LoginPage({ onLoginSuccess, onBack }: LoginPageProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  // If Firebase already has a session restored, skip login screen
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user: User | null) => {
      if (user) onLoginSuccess();
    });
    return () => unsub();
  }, [onLoginSuccess]);

  // ─── Map Firebase error codes to friendly messages ───
  function firebaseError(code: string): string {
    switch (code) {
      case "auth/invalid-email":           return "Invalid email address.";
      case "auth/user-not-found":          return "No account found with this email.";
      case "auth/wrong-password":          return "Incorrect password.";
      case "auth/email-already-in-use":    return "Email already registered. Try signing in.";
      case "auth/weak-password":           return "Password must be at least 6 characters.";
      case "auth/too-many-requests":       return "Too many attempts. Please try again later.";
      case "auth/popup-closed-by-user":    return "Google sign-in was cancelled.";
      case "auth/network-request-failed":  return "Network error. Check your connection.";
      default:                             return "Something went wrong. Please try again.";
    }
  }

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError("Please enter your email and password.");
      return;
    }
    setIsLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setSuccess(`Welcome back, ${cred.user.email}!`);
      setTimeout(() => onLoginSuccess(), 800);
    } catch (err: any) {
      setError(firebaseError(err.code));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async () => {
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError("Please fill in all fields.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setIsLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      setSuccess(`Account created! Welcome, ${cred.user.email}!`);
      setTimeout(() => onLoginSuccess(), 800);
    } catch (err: any) {
      setError(firebaseError(err.code));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      // onAuthStateChanged above will fire and call onLoginSuccess
    } catch (err: any) {
      setError(firebaseError(err.code));
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") mode === "login" ? handleLogin() : handleRegister();
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "hsl(222, 22%, 4%)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      fontFamily: "'DM Sans', system-ui, sans-serif",
      color: "#ffffff",
      padding: "2rem",
      position: "relative",
      overflow: "hidden",
    }}>

      {/* Ambient orbs */}
      <div style={{
        position: "fixed", top: "20%", left: "50%",
        transform: "translateX(-50%)",
        width: "600px", height: "340px",
        background: "radial-gradient(ellipse, rgba(99,70,255,0.11) 0%, transparent 70%)",
        pointerEvents: "none", zIndex: 0,
      }} />
      <div style={{
        position: "fixed", bottom: "-5%", right: "-5%",
        width: "400px", height: "400px",
        background: "radial-gradient(ellipse, rgba(20,210,175,0.07) 0%, transparent 70%)",
        pointerEvents: "none", zIndex: 0,
      }} />

      {/* Card */}
      <div style={{
        background: "rgba(10,13,22,0.82)",
        backdropFilter: "blur(24px)",
        WebkitBackdropFilter: "blur(24px)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: "22px",
        padding: "2.75rem",
        width: "100%",
        maxWidth: "430px",
        boxShadow: "0 30px 70px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04) inset",
        position: "relative",
        zIndex: 1,
        overflow: "hidden",
      }}>

        {/* Gradient top border line */}
        <div style={{
          position: "absolute", top: 0, left: 0, right: 0, height: "1px",
          background: "linear-gradient(90deg, transparent 0%, rgba(99,70,255,0.6) 30%, rgba(20,210,175,0.6) 70%, transparent 100%)",
        }} />

        {/* Back button */}
        <button onClick={onBack} style={{
          position: "absolute", top: "1.35rem", left: "1.35rem",
          background: "rgba(255,255,255,0.05)",
          border: "1px solid rgba(255,255,255,0.09)",
          borderRadius: "8px", padding: "0.38rem 0.75rem",
          color: "rgba(255,255,255,0.55)", fontSize: "0.8rem",
          cursor: "pointer", display: "flex", alignItems: "center", gap: "0.3rem",
          transition: "all 0.18s ease",
          fontFamily: "'DM Sans', system-ui, sans-serif",
        }}
          onMouseEnter={e => { e.currentTarget.style.background = "rgba(255,255,255,0.09)"; e.currentTarget.style.color = "rgba(255,255,255,0.85)"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "rgba(255,255,255,0.05)"; e.currentTarget.style.color = "rgba(255,255,255,0.55)"; }}
        >
          <ArrowLeft size={14} /> Back
        </button>

        {/* Logo */}
        <div style={{ textAlign: "center", marginBottom: "2rem", marginTop: "1.25rem" }}>
          <div style={{
            width: "54px", height: "54px",
            background: "linear-gradient(145deg, hsl(250,84%,64%), hsl(168,80%,50%))",
            borderRadius: "15px",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 1.1rem",
            boxShadow: "0 6px 28px rgba(99,70,255,0.45)",
            position: "relative",
            overflow: "hidden",
          }}>
            <div style={{
              position: "absolute", inset: 0,
              background: "linear-gradient(135deg, rgba(255,255,255,0.2) 0%, transparent 60%)",
            }} />
            <Sparkles size={24} color="white" />
          </div>
          <h1 style={{
            margin: 0, fontSize: "1.55rem", fontWeight: "800",
            letterSpacing: "-0.03em",
            fontFamily: "'Syne', system-ui, sans-serif",
          }}>
            {mode === "login" ? "Welcome back" : "Create account"}
          </h1>
          <p style={{ margin: "0.45rem 0 0", fontSize: "0.85rem", color: "rgba(255,255,255,0.4)" }}>
            {mode === "login" ? "Sign in to Cutout.Ai" : "Join Cutout.Ai for free"}
          </p>
        </div>

        {/* Mode tabs */}
        <div style={{
          display: "grid", gridTemplateColumns: "1fr 1fr",
          background: "rgba(255,255,255,0.04)",
          borderRadius: "11px", padding: "4px", marginBottom: "1.6rem",
          border: "1px solid rgba(255,255,255,0.06)",
        }}>
          {(["login", "register"] as const).map((m) => (
            <button key={m} onClick={() => { setMode(m); setError(null); setSuccess(null); }} style={{
              background: mode === m
                ? "linear-gradient(135deg, hsl(250,84%,62%), hsl(250,80%,50%))"
                : "transparent",
              border: "none", borderRadius: "8px", padding: "0.6rem",
              color: mode === m ? "white" : "rgba(255,255,255,0.4)",
              fontWeight: "600", fontSize: "0.85rem", cursor: "pointer",
              transition: "all 0.22s ease", display: "flex", alignItems: "center",
              justifyContent: "center", gap: "0.4rem",
              boxShadow: mode === m ? "0 2px 10px rgba(99,70,255,0.3)" : "none",
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}>
              {m === "login" ? <><LogIn size={14} /> Sign In</> : <><UserPlus size={14} /> Register</>}
            </button>
          ))}
        </div>

        {/* Google Sign-In */}
        <button onClick={handleGoogle} disabled={isGoogleLoading || isLoading} style={{
          width: "100%", background: "rgba(255,255,255,0.05)",
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: "11px", padding: "0.78rem",
          color: "white", fontSize: "0.9rem", fontWeight: "600",
          cursor: isGoogleLoading ? "not-allowed" : "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", gap: "0.65rem",
          marginBottom: "1.35rem", transition: "all 0.2s ease",
          fontFamily: "'DM Sans', system-ui, sans-serif",
        }}
          onMouseEnter={e => {
            if (!isGoogleLoading && !isLoading) {
              e.currentTarget.style.background = "rgba(255,255,255,0.09)";
              e.currentTarget.style.borderColor = "rgba(255,255,255,0.18)";
            }
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = "rgba(255,255,255,0.05)";
            e.currentTarget.style.borderColor = "rgba(255,255,255,0.12)";
          }}
        >
          <GoogleIcon />
          {isGoogleLoading ? "Connecting..." : "Continue with Google"}
        </button>

        {/* Divider */}
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "1.35rem" }}>
          <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.08)" }} />
          <span style={{ fontSize: "0.73rem", color: "rgba(255,255,255,0.28)", letterSpacing: "0.3px" }}>or with email</span>
          <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.08)" }} />
        </div>

        {/* Fields */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.1rem" }}>

          {/* Email */}
          <div>
            <label style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.5)", display: "block", marginBottom: "0.45rem", fontWeight: 600, letterSpacing: "0.4px", textTransform: "uppercase" as const }}>
              Email
            </label>
            <input
              type="email" value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="you@example.com"
              style={inputStyle}
              onFocus={e => {
                e.target.style.borderColor = "rgba(99,70,255,0.55)";
                e.target.style.boxShadow = "0 0 0 3px rgba(99,70,255,0.12)";
              }}
              onBlur={e => {
                e.target.style.borderColor = "rgba(255,255,255,0.1)";
                e.target.style.boxShadow = "none";
              }}
            />
          </div>

          {/* Password */}
          <div>
            <label style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.5)", display: "block", marginBottom: "0.45rem", fontWeight: 600, letterSpacing: "0.4px", textTransform: "uppercase" as const }}>
              Password
            </label>
            <div style={{ position: "relative" }}>
              <input
                type={showPassword ? "text" : "password"} value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Enter your password"
                style={{ ...inputStyle, paddingRight: "3rem" }}
                onFocus={e => {
                  e.target.style.borderColor = "rgba(99,70,255,0.55)";
                  e.target.style.boxShadow = "0 0 0 3px rgba(99,70,255,0.12)";
                }}
                onBlur={e => {
                  e.target.style.borderColor = "rgba(255,255,255,0.1)";
                  e.target.style.boxShadow = "none";
                }}
              />
              <button onClick={() => setShowPassword(!showPassword)} style={{
                position: "absolute", right: "0.85rem", top: "50%",
                transform: "translateY(-50%)", background: "none", border: "none",
                color: "rgba(255,255,255,0.35)", cursor: "pointer", padding: 0,
                display: "flex", transition: "color 0.2s",
              }}
                onMouseEnter={e => (e.currentTarget.style.color = "rgba(255,255,255,0.7)")}
                onMouseLeave={e => (e.currentTarget.style.color = "rgba(255,255,255,0.35)")}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          {mode === "register" && (
            <div>
              <label style={{ fontSize: "0.78rem", color: "rgba(255,255,255,0.5)", display: "block", marginBottom: "0.45rem", fontWeight: 600, letterSpacing: "0.4px", textTransform: "uppercase" as const }}>
                Confirm Password
              </label>
              <input
                type={showPassword ? "text" : "password"} value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Repeat your password"
                style={inputStyle}
                onFocus={e => {
                  e.target.style.borderColor = "rgba(99,70,255,0.55)";
                  e.target.style.boxShadow = "0 0 0 3px rgba(99,70,255,0.12)";
                }}
                onBlur={e => {
                  e.target.style.borderColor = "rgba(255,255,255,0.1)";
                  e.target.style.boxShadow = "none";
                }}
              />
            </div>
          )}

          {/* Error */}
          {error && (
            <div style={{
              background: "rgba(239,68,68,0.09)", border: "1px solid rgba(239,68,68,0.25)",
              borderLeft: "3px solid #ef4444",
              borderRadius: "10px", padding: "0.7rem 1rem",
              fontSize: "0.83rem", color: "#fca5a5",
              display: "flex", alignItems: "center", gap: "0.5rem",
            }}>
              ⚠ {error}
            </div>
          )}

          {/* Success */}
          {success && (
            <div style={{
              background: "rgba(34,197,94,0.09)", border: "1px solid rgba(34,197,94,0.25)",
              borderLeft: "3px solid #22c55e",
              borderRadius: "10px", padding: "0.7rem 1rem",
              fontSize: "0.83rem", color: "#86efac",
              display: "flex", alignItems: "center", gap: "0.5rem",
            }}>
              ✓ {success}
            </div>
          )}

          {/* Submit */}
          <button
            onClick={mode === "login" ? handleLogin : handleRegister}
            disabled={isLoading || isGoogleLoading}
            style={{
              background: isLoading
                ? "rgba(99,70,255,0.45)"
                : "linear-gradient(135deg, hsl(250,84%,62%), hsl(250,80%,50%))",
              color: "white", border: "none", borderRadius: "11px",
              padding: "0.88rem", fontSize: "0.95rem", fontWeight: "700",
              cursor: isLoading ? "not-allowed" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: "0.5rem", marginTop: "0.25rem",
              boxShadow: isLoading ? "none" : "0 6px 22px rgba(99,70,255,0.38), 0 1px 0 rgba(255,255,255,0.1) inset",
              transition: "all 0.2s ease",
              fontFamily: "'DM Sans', system-ui, sans-serif",
            }}
            onMouseEnter={e => {
              if (!isLoading && !isGoogleLoading) {
                e.currentTarget.style.transform = "translateY(-2px)";
                e.currentTarget.style.boxShadow = "0 12px 32px rgba(99,70,255,0.52), 0 1px 0 rgba(255,255,255,0.12) inset";
              }
            }}
            onMouseLeave={e => {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 6px 22px rgba(99,70,255,0.38), 0 1px 0 rgba(255,255,255,0.1) inset";
            }}
          >
            {isLoading ? "Processing..." : mode === "login"
              ? <><LogIn size={17} /> Sign In</>
              : <><UserPlus size={17} /> Create Account</>
            }
          </button>
        </div>

        {/* Footer */}
        <p style={{
          textAlign: "center", fontSize: "0.73rem",
          color: "rgba(255,255,255,0.22)", marginTop: "1.75rem", marginBottom: 0,
          letterSpacing: "0.2px",
        }}>
          🔒 Secured by Firebase Authentication
        </p>
      </div>
    </div>
  );
}
