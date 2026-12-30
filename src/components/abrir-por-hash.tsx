"use client";
import { useEffect } from "react";

/** Abre a linha apontada pelo endereço (ex.: /perfil#closets), que começa fechada. */
export default function AbrirPorHash() {
  useEffect(() => {
    const abrir = () => {
      const el = window.location.hash && document.getElementById(window.location.hash.slice(1));
      if (el && el.tagName === "DETAILS") { (el as HTMLDetailsElement).open = true; el.scrollIntoView({ block: "start" }); }
    };
    abrir();
    window.addEventListener("hashchange", abrir);
    return () => window.removeEventListener("hashchange", abrir);
  }, []);
  return null;
}
