import { SignupForm } from "@/components/forms/signup-form";

/** `?medico=1` = liga para médicos: al registrarse pide su alta y queda «en revisión». */
export default async function SingUoRoute({ searchParams }: { searchParams: Promise<{ medico?: string }> }) {
  const { medico } = await searchParams;
  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted p-6 md:p-10">
      <div className="w-full max-w-3xl">
        <SignupForm medico={medico === "1"} />
      </div>
    </div>
  );
}
