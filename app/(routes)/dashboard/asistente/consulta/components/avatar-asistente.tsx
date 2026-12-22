"use client";

import { motion, useReducedMotion } from "framer-motion";

/**
 * La cara del asistente del doctor (Dr. Parra, 21-dic-2026: «un avatar que lo oriente y
 * aparezca en su consultorio»). Es el isotipo de Lymbika en azul sobre azul muy claro, con un
 * aro lima cuando habla: de la marca, sin chispas ni burbujas de IA. Se mueve un poco solo al
 * cambiar lo que dice (clave `voz`), y nada con «reducir movimiento».
 */
export default function AvatarAsistente({ tam = 44, hablando = false, voz }: { tam?: number; hablando?: boolean; voz?: string | number }) {
  const quieto = useReducedMotion();
  return (
    <motion.span
      key={quieto ? undefined : voz}
      initial={quieto ? false : { scale: 0.85, rotate: -8 }}
      animate={{ scale: 1, rotate: 0 }}
      transition={{ type: "spring", bounce: 0.5, duration: 0.5 }}
      aria-hidden
      className="relative inline-flex shrink-0 items-center justify-center rounded-full bg-[#EEF3FF]"
      style={{ width: tam, height: tam, boxShadow: hablando ? "0 0 0 3px #c8f031" : "0 0 0 1px #DCE6FA" }}
    >
      <span
        className="block bg-[#2F6BFF]"
        style={{
          width: tam * 0.68,
          height: tam * 0.68,
          WebkitMaskImage: "url(/logos/isotipo-lymbika.svg)",
          maskImage: "url(/logos/isotipo-lymbika.svg)",
          WebkitMaskSize: "contain",
          maskSize: "contain",
          WebkitMaskRepeat: "no-repeat",
          maskRepeat: "no-repeat",
        }}
      />
    </motion.span>
  );
}
