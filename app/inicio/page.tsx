"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function InicioPage() {
  const router = useRouter();
  const [user, setUser] = useState<string | null>(null);

  useEffect(() => {
    const u = sessionStorage.getItem("user");
    setUser(u);
    // opcional: si no hay usuario, redirigir al login
    if (!u) router.replace("/login");
  }, [router]);

  const handleLogout = () => {
    sessionStorage.removeItem("user");
    router.push("/login");
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: 24,
        fontFamily:
          'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
        background: "linear-gradient(135deg,#f8fafc 0%, #eef2ff 100%)",
      }}
    >
      <header
        style={{
          maxWidth: 1100,
          margin: "0 auto 24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 22, color: "#0f172a" }}>Inicio</h1>
          <p style={{ margin: "6px 0 0", color: "#6b7280" }}>
            Bienvenido{user ? `, ${user}` : ""} — seleccione un caso frecuente.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={handleLogout}
            style={{
              padding: "8px 12px",
              background: "#ef4444",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <section style={{ maxWidth: 1100, margin: "0 auto", display: "grid", gap: 16 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 16,
          }}
        >
          <Link href="/cerrar-folio" style={{ textDecoration: "none" }}>
            <article
              style={{
                background: "#fff",
                padding: 18,
                borderRadius: 10,
                boxShadow: "0 8px 20px rgba(2,6,23,0.06)",
                color: "#0f172a",
              }}
            >
              <h3 style={{ margin: 0, fontSize: 16 }}>Cerrar folio</h3>
              <p style={{ marginTop: 8, color: "#6b7280" }}>Da click aquí para eliminar un folio.</p>
            </article>
          </Link>

          <Link href="/asignar-cama" style={{ textDecoration: "none" }}>
            <article
              style={{
                background: "#fff",
                padding: 18,
                borderRadius: 10,
                boxShadow: "0 8px 20px rgba(2,6,23,0.06)",
                color: "#0f172a",
              }}
            >
              <h3 style={{ margin: 0, fontSize: 16 }}>Asignar cama</h3>
              <p style={{ marginTop: 8, color: "#6b7280" }}>Asignar una cama a un paciente.</p>
            </article>
          </Link>

          <Link href="/sacar-cama" style={{ textDecoration: "none" }}>
            <article
              style={{
                background: "#fff",
                padding: 18,
                borderRadius: 10,
                boxShadow: "0 8px 20px rgba(2,6,23,0.06)",
                color: "#0f172a",
              }}
            >
              <h3 style={{ margin: 0, fontSize: 16 }}>Liberar cama</h3>
              <p style={{ marginTop: 8, color: "#6b7280" }}>Liberar una cama ocupada por un paciente.</p>
            </article>
          </Link>

          <Link href="/rehabilitar-defuncion" style={{ textDecoration: "none" }}>
            <article
              style={{
                background: "#fff",
                padding: 18,
                borderRadius: 10,
                boxShadow: "0 8px 20px rgba(2,6,23,0.06)",
                color: "#0f172a",
              }}
            >
              <h3 style={{ margin: 0, fontSize: 16 }}>Cambia el estado de un paciente</h3>
              <p style={{ marginTop: 8, color: "#6b7280" }}>Restablecer el estado de un paciente a activo.</p>
            </article>
          </Link>

          <Link href="/cambio-contratos" style={{ textDecoration: "none" }}>
            <article
              style={{
                background: "#fff",
                padding: 18,
                borderRadius: 10,
                boxShadow: "0 8px 20px rgba(2,6,23,0.06)",
                color: "#0f172a",
              }}
            >
              <h3 style={{ margin: 0, fontSize: 16 }}>Cambio de contratos</h3>
              <p style={{ marginTop: 8, color: "#6b7280" }}>Realizar cambios en los contratos de los trabajadores.</p>
            </article>
          </Link>

          <Link href="/desconfirmar-cita" style={{ textDecoration: "none" }}>
            <article
              style={{
                background: "#fff",
                padding: 18,
                borderRadius: 10,
                boxShadow: "0 8px 20px rgba(2,6,23,0.06)",
                color: "#0f172a",
              }}
            >
              <h3 style={{ margin: 0, fontSize: 16 }}>Desconfirmar cita</h3>
              <p style={{ marginTop: 8, color: "#6b7280" }}>Desconfirmar una cita previamente agendada.</p>
            </article>
          </Link>

          <Link href="/habilitar-furips" style={{ textDecoration: "none" }}>
                       <article
              style={{
                background: "#fff",
                padding: 18,
                borderRadius: 10,
                boxShadow: "0 8px 20px rgba(2,6,23,0.06)",
                color: "#0f172a",
              }}
            >
              <h3 style={{ margin: 0, fontSize: 16 }}>Habilitar FURIPS</h3>
              <p style={{ marginTop: 8, color: "#6b7280" }}>Se habilitan los furips de los accidentados.</p>
            </article>
          </Link>
          
        </div>
        <footer style={{ textAlign: "center", color: "#94a3b8", marginTop: 12 }}>
          © {new Date().getFullYear()} Sistema — Casos frecuentes
        </footer>
      </section>
    </main>
  );
}