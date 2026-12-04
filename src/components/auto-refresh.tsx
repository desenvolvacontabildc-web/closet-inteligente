"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Atualiza a tela sozinha de tempos em tempos enquanto algo é preparado em segundo plano (por exemplo, as imagens). */
export default function AutoRefresh({ everyMs = 8000, times = 40 }: { everyMs?: number; times?: number }) {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const id = setInterval(() => { n += 1; if (n > times) { clearInterval(id); return; } router.refresh(); }, everyMs);
    return () => clearInterval(id);
  }, [router, everyMs, times]);
  return null;
}
