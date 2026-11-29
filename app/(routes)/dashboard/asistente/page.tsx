import type { Metadata } from "next";
import Asistente from "./components/asistente";

export const metadata: Metadata = {
  title: "Asistente | Lymbika",
  robots: { index: false, follow: false },
  alternates: { canonical: "/dashboard/asistente" },
};

export default function AsistentePage() {
  return <Asistente />;
}
