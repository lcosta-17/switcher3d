"use client";

/**
 * Wrapper React/Next per Flazio Switch3D.
 * Il motore e lo stile sono caricati dalla distribuzione HTTPS condivisa.
 * Catalogo, URL e permessi vengono preparati dall'applicazione host.
 *
 * Uso in un layout Next (App Router):
 *
 *   import Switch3D from "@/components/Switch3D";
 *   …
 *   <Switch3D assetUrl={process.env.NEXT_PUBLIC_SWITCH3D_URL}
 *     tools={[{ name, tagline, description, url, current, locked }]} />
 */
import { useEffect, useRef } from "react";

function loadScript(src) {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.FlazioSwitch3D) return Promise.resolve();
  const existing = document.querySelector(`script[src="${src}"]`);
  if (existing) {
    return new Promise((resolve) => existing.addEventListener("load", resolve, { once: true }));
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export default function Switch3D({ assetUrl, tools, onOpen, holdKey = "Shift" }) {
  const instanceRef = useRef(null);

  useEffect(() => {
    if (!assetUrl || !tools?.length) return undefined;
    let disposed = false;
    const base = String(assetUrl).replace(/\/$/, "");
    const scriptUrl = `${base}/switch3d.js`;
    const cssUrl = `${base}/switch3d.css`;

    loadScript(scriptUrl)
      .then(() => {
        if (disposed || !window.FlazioSwitch3D) return null;
        return window.FlazioSwitch3D.init({ cssUrl, onOpen, holdKey, tools });
      })
      .then((instance) => {
        if (disposed) instance?.destroy?.();
        else instanceRef.current = instance;
      })
      .catch((error) => console.error("Impossibile caricare Flazio Switch3D", error));

    return () => {
      disposed = true;
      instanceRef.current?.destroy?.();
      instanceRef.current = null;
    };
  }, [assetUrl, tools, onOpen, holdKey]);

  return null; // il widget vive in un overlay creato fuori dall'albero React
}
