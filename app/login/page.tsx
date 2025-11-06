"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError("Completa usuario y contraseña.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        sessionStorage.setItem("user", username.trim());
        router.push("/inicio");
      } else {
        setError(data.message || "Credenciales incorrectas.");
      }
    } catch {
      setError("Error de conexión con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background:
          "linear-gradient(180deg, rgba(99,102,241,0.12) 0%, rgba(14,165,233,0.06) 100%)",
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
        padding: 24,
      }}
    >
      <section
        aria-labelledby="login-title"
        style={{
          width: "100%",
          maxWidth: 440,
          background: "#ffffff",
          borderRadius: 12,
          padding: 28,
          boxShadow: "0 10px 30px rgba(2,6,23,0.08)",
          border: "1px solid rgba(15,23,42,0.04)",
        }}
      >
        <header style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 10,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(135deg,#6366f1,#06b6d4)",
              color: "#fff",
              fontSize: 26,
            }}
          >
            🔐
          </div>
          <div>
            <h1 id="login-title" style={{ margin: 0, fontSize: 20, color: "#0f172a" }}>
              Iniciar sesión
            </h1>
            <p style={{ margin: 0, fontSize: 13, color: "#6b7280" }}>
              Accede con tu usuario para continuar
            </p>
          </div>
        </header>

        <form onSubmit={onSubmit} style={{ display: "grid", gap: 12 }}>
          {error && (
            <div
              role="alert"
              style={{
                background: "#fee2e2",
                color: "#7f1d1d",
                padding: "10px 12px",
                borderRadius: 8,
                fontSize: 13,
              }}
            >
              {error}
            </div>
          )}

          <label style={{ fontSize: 13, color: "#374151" }}>
            Usuario
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              placeholder="tu usuario"
              style={{
                width: "100%",
                marginTop: 8,
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
                outline: "none",
                fontSize: 14,
                boxSizing: "border-box",
              }}
            />
          </label>

          <label style={{ fontSize: 13, color: "#374151" }}>
            Contraseña
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="••••••••"
              style={{
                width: "100%",
                marginTop: 8,
                padding: "10px 12px",
                borderRadius: 8,
                border: "1px solid #e6edf3",
                outline: "none",
                fontSize: 14,
                boxSizing: "border-box",
              }}
            />
          </label>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: 4,
              padding: "10px 12px",
              background: loading ? "#93c5fd" : "#2563eb",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              fontSize: 15,
              cursor: loading ? "not-allowed" : "pointer",
            }}
            aria-busy={loading}
          >
            {loading ? "Validando..." : "Entrar"}
          </button>

        </form>
      </section>
    </main>
  );
}