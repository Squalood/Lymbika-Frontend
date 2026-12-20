/**
 * Comprime una foto en el navegador antes de subirla (máx. 1600 px, JPEG): una
 * foto de celular pesa 3–6 MB y Amplify topa las peticiones en ~6 MB. PDF y lo
 * que el navegador no pueda leer pasan tal cual.
 */
const LADO_MAX = 1600;

export async function comprimirFoto(f: File): Promise<File> {
  if (!f.type.startsWith("image/") || f.type === "image/gif") return f;
  try {
    const img = await createImageBitmap(f);
    const escala = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
    if (escala === 1 && f.size < 1.2 * 1024 * 1024) return f;
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(img.width * escala);
    lienzo.height = Math.round(img.height * escala);
    lienzo.getContext("2d")?.drawImage(img, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, "image/jpeg", 0.82));
    return blob ? new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch {
    return f;
  }
}
