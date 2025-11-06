import type { NextAuthOptions } from "next-auth";

export const authConfig: NextAuthOptions = {
  pages: {
    signIn: "/", // Página de inicio de sesión
  },

  callbacks: {
    async redirect({ url, baseUrl }) {
      // Si el usuario inicia sesión, redirige a /inicio
      if (url.startsWith("/")) return `${baseUrl}/inicio`;
      if (new URL(url).origin === baseUrl) return url;
      return baseUrl;
    },
  },

  providers: [], // Lo dejamos vacío aquí porque se agregan en auth.ts
};
