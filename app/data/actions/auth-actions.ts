"use server";
import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  registerUserService,
  loginUserService,
} from "@/app/data/services/auth-service";
import { AuthState } from "@/types/auth";
import { translateAuthError } from "@/app/data/services/auth-errors";
import { conEntrada, destinoInterno } from "@/lib/destino-seguro";

const config = {
  maxAge: 60 * 60 * 24 * 7, // 1 week
  path: "/",
  domain: undefined,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production" && process.env.HOST !== "localhost",
};

const schemaRegister = z.object({
  username: z.string().min(3).max(20, {
    message: "Username must be between 3 and 20 characters",
  }),
  password: z.string().min(6).max(100, {
    message: "Password must be between 6 and 100 characters",
  }),
  email: z.string().email({
    message: "Please enter a valid email address",
  }),
});

export async function registerUserAction(
  prevState: AuthState,
  payload: FormData
): Promise<AuthState> {
  const validatedFields = schemaRegister.safeParse({
    username: payload.get("username"),
    password: payload.get("password"),
    email: payload.get("email"),
  });

  if (!validatedFields.success) {
    return {
      ...prevState,
      zodErrors: validatedFields.error.flatten().fieldErrors,
      strapiErrors: null,
      message: "Missing Fields. Failed to Register.",
    };
  }

  const responseData = await registerUserService(validatedFields.data);

  if (!responseData) {
    return {
      ...prevState,
      strapiErrors: null,
      zodErrors: null,
      message: "Ops! Something went wrong. Please try again.",
    };
  }

  if (responseData.error) {
    return {
      ...prevState,
      strapiErrors: {
        ...responseData.error,
        message: translateAuthError(responseData.error.message),
      },
      zodErrors: null,
      message: "Failed to Register.",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set("jwt", responseData.jwt, config);

  // La liga para médicos manda `callbackUrl` = /dashboard/solicitud-medico; solo rutas internas.
  redirect(destinoInterno(payload.get("callbackUrl")));

  return {
    ...prevState,
    strapiErrors: null,
    zodErrors: null,
    message: null,
  };
}

const schemaLogin = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, {
      message: "Ingresa tu usuario o correo electrónico",
    })
    .max(254, {
      message: "Ingresa un usuario o correo electrónico válido",
    }),
  password: z
    .string()
    .min(1, {
      message: "Ingresa tu contraseña",
    })
    .max(100, {
      message: "La contraseña no puede exceder 100 caracteres",
    }),
});

export async function loginUserAction(
  prevState: AuthState,
  payload: FormData
): Promise<AuthState> {
  const validatedFields = schemaLogin.safeParse({
    identifier: payload.get("identifier"),
    password: payload.get("password"),
  });

  if (!validatedFields.success) {
    return {
      ...prevState,
      zodErrors: validatedFields.error.flatten().fieldErrors,
      message: "Missing Fields. Failed to Login.",
    };
  }

  const responseData = await loginUserService(validatedFields.data);

  if (!responseData) {
    return {
      ...prevState,
      strapiErrors: null,
      zodErrors: null,
      message: "Ops! Something went wrong. Please try again.",
    };
  }

  if (responseData.error) {
    return {
      ...prevState,
      strapiErrors: {
        ...responseData.error,
        message: translateAuthError(responseData.error.message),
      },
      zodErrors: null,
      message: "Failed to Login.",
    };
  }

  const cookieStore = await cookies();
  cookieStore.set("jwt", responseData.jwt, config);

  // Destino del formulario (p. ej. /dashboard/asistente); solo rutas internas.
  redirect(conEntrada(destinoInterno(payload.get("callbackUrl"))));

  return {
    ...prevState,
    strapiErrors: null,
    zodErrors: null,
    message: null,
  };
}

export async function logoutAction() {
  const cookieStore = await cookies();
  cookieStore.set("jwt", "", { ...config, maxAge: 0 });
  redirect("/");
}
