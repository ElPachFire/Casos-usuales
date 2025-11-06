import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { username, password } = body ?? {};

    if (!username || !password) {
      return NextResponse.json({ success: false, message: "Parámetros inválidos." }, { status: 400 });
    }

    // Credenciales de prueba (dev). Cambiar por consulta a BD cuando esté disponible.
    const TEST_USER = { username: "admin", password: "123456" };

    if (username === TEST_USER.username && password === TEST_USER.password) {
      return NextResponse.json({ success: true, message: "Autenticado." }, { status: 200 });
    }

    return NextResponse.json({ success: false, message: "Usuario o contraseña incorrectos." }, { status: 401 });
  } catch (err: any) {
    console.error("Error /api/login:", err);
    return NextResponse.json({ success: false, message: err?.message || "Error interno." }, { status: 500 });
  }
}