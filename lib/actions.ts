"use server";
import { signIn } from "next-auth/react";
import { usuario } from "./data";

// Función para autenticar al usuario (Server Action)
export async function authenticate(
  prevState: string | undefined, // Evita el warning de variable no usada
  formData: FormData // Recibe el FormData del cliente
) {
  try {
    const credentials = Object.fromEntries(formData.entries());
    await signIn("credentials", { redirect: false, ...credentials }); // Llama a la función signIn con el proveedor "credentials"
  } catch (error) {
    // Manejo de errores de autenticación
    if (error && typeof error === "object" && "type" in error) {
      switch ((error as any).type) {
        case "CredentialsSignin":
          return "Invalid credentials."; // Credenciales inválidas
        default:
          return "Something went wrong."; // Retorna un mensaje de error genérico
      }
    }
    throw error; // Lanza cualquier otro error no manejado
  }
}

// Buscar usuario por documento
export async function buscarUsuario(documento: string) {
  try {
    const resultado = await usuario(documento); // Llama a la función usuario para buscar el usuario en la base de datos
    console.log("Resultado de la busqueda de usuarios", resultado); //Imprime el resultado en la consola
    return resultado; // Devuelve el resultado (puede ser undefined si no se encuentra el usuario)
  } catch (error) {
    console.error("Error al buscar usuario", error); // Imprime el error en la consola
    throw error;
  }
}

export type LoginResult = {
  success: boolean;
  message?: string;
  user?: any;
};

/**
 * Envía el FormData del formulario de login al endpoint /api/login.
 * Devuelve un objeto con success y message (y user si el endpoint lo retorna).
 */
export async function loginAction(formData: FormData): Promise<LoginResult> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { success: false, message: "Completa usuario y contraseña." };
  }

  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok) {
      return { success: false, message: data?.message ?? "Error de autenticación." };
    }

    return { success: true, message: data?.message ?? "Autenticado.", user: data?.user ?? null };
  } catch (error: any) {
    console.error("loginAction error:", error);
    return { success: false, message: error?.message ?? "Error de conexión." };
  }
}



