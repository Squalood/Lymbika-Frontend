"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useActionState } from "react";
import { loginUserAction } from "@/app/data/actions/auth-actions";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Eye, EyeOff } from "lucide-react";
import { ZodErrors } from "@/app/data/actions/zod-errors";
import { StrapiErrors } from "@/app/data/actions/strapi-errors";
import { AuthState } from "@/types/auth";
import { SubmitButton } from "../submit-button";
import { TransicionDeFormulario } from "@/components/features/marca/pantalla-transicion";
import Image from "next/image";

const INITIAL_STATE: AuthState = {
  formData: {
    username: '',
    password: '',
    email: ''
  },
  zodErrors: null,
  strapiErrors: null,
  message: null,
};

interface SigninFormProps extends React.ComponentProps<"div"> {
  callbackUrl?: string;
}

export function SigninForm({ className, callbackUrl, ...props }: SigninFormProps) {
  const [formState, formAction] = useActionState(loginUserAction, INITIAL_STATE);
  const [showPassword, setShowPassword] = useState(false);
  const [isPending] = useTransition();

  return (
    <div className={"flex flex-col gap-6 " + className} {...props}>
      <Card className="overflow-hidden">
        <CardContent className="grid p-0 md:grid-cols-2">
          <form className="p-6 md:p-8" action={formAction}>
            <TransicionDeFormulario texto="Entrando…" />
            {/* Campo oculto para callback URL */}
            <input type="hidden" name="callbackUrl" value={callbackUrl || "/dashboard"} />
            <div className="flex flex-col gap-6">
              <div className="flex flex-col items-center text-center">
                <h1 className="text-2xl font-bold">Bienvenido</h1>
                <p className="text-balance text-muted-foreground">
                  Inicie sesión en su cuenta de Lymbika.
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="identifier">Email o usuario</Label>
                <Input
                  id="identifier"
                  name="identifier"
                  type="text"
                  placeholder="username o email"
                />
                <ZodErrors error={formState?.zodErrors?.identifier || []} />
              </div>
              <div className="grid gap-2 relative">
                <Label htmlFor="password">Contraseña</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-2 top-1/2 -translate-y-1/2"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </Button>
                </div>
                <ZodErrors error={formState?.zodErrors?.password || []} />
              </div>
              <SubmitButton className="w-full" text="Inicia sesión" loadingText="Cargando..." loading={isPending}/>
              <StrapiErrors error={formState?.strapiErrors} />
              <div className="relative flex items-center gap-3">
                <div className="flex-1 border-t border-border" />
                <span className="text-xs text-muted-foreground">o</span>
                <div className="flex-1 border-t border-border" />
              </div>
              <a
                href={
                  // Con destino (p. ej. /asistente sin sesión), se guarda antes de salir a Google.
                  callbackUrl
                    ? `/api/auth/google/iniciar?volver=${encodeURIComponent(callbackUrl)}`
                    : `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/connect/google`
                }
                className="flex w-full items-center justify-center gap-2 rounded-md border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                </svg>
                Continuar con Google
              </a>
              <p className="text-center text-xs text-muted-foreground">
                Cada correo entra por una sola vía. Si creaste tu cuenta con contraseña,
                usa el formulario de arriba; si la creaste con Google, usa este botón.
              </p>
              <div className="text-center text-sm">
                ¿No tienes una cuenta? {" "}
                <Link className="underline" href="/signup">
                  Regístrate
                </Link>
              </div>
            </div>
          </form>
          <div className="relative hidden md:block bg-slate-800 px-12">
            <div className="relative w-full h-full">
              <Image
                src="/logos/logo-lymbika.svg"
                alt="imagen"
                fill
                className="object-contain"
              />
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="text-center text-xs text-muted-foreground [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-primary">
        Al continuar, aceptas nuestros <a href="#">Términos de servicio</a> y nuestra <a href="#">Política de privacidad</a>.
      </div>
    </div>
  );
}