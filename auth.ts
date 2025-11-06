import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { authConfig } from "./auth.config";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { buscarUsuario } from "./lib/actions";

export const authOptions = {
  ...authConfig,
  secret: process.env.NEXTAUTH_SECRET,

  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        documento: { label: "Documento", type: "text", placeholder: "Tu documento" },
        contraseña: { label: "Contraseña", type: "password" },
      },

      async authorize(credentials) {
        // Validar formato
        const parsed = z
          .object({
            documento: z.string(),
            contraseña: z.string().min(6),
          })
          .safeParse(credentials);

        if (!parsed.success) return null;

        const { documento, contraseña } = parsed.data;
        const user = await buscarUsuario(documento);

        if (!user) return null;

        const passwordsMatch = await bcrypt.compare(contraseña, user.contraseña);

        if (!passwordsMatch) return null;

        return user;
      },
    }),
  ],
};

// Exporta funciones de autenticación
export default NextAuth(authOptions);
