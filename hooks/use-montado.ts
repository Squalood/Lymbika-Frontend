import { useSyncExternalStore } from "react";

const sinCambios = () => () => {};

/** false en el servidor y en la hidratación; true después. Para lo que sale de localStorage (carrito). */
export const useMontado = () => useSyncExternalStore(sinCambios, () => true, () => false);
