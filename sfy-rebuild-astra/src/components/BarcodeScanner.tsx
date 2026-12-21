"use client";

// BarcodeScanner — a camera modal that decodes a product barcode (EAN/UPC) with
// ZXing and hands the digits back. Loaded dynamically so nothing touches the
// camera or the browser-only decoder during SSR.

import { useEffect, useRef, useState } from "react";

interface Props {
  onDetected: (code: string) => void;
  onClose: () => void;
}

export default function BarcodeScanner({ onDetected, onClose }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let controls: { stop: () => void } | null = null;

    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        if (cancelled) return;
        const reader = new BrowserMultiFormatReader();
        controls = await reader.decodeFromVideoDevice(
          undefined,
          videoRef.current!,
          (result) => {
            if (cancelled || !result) return;
            const text = result.getText();
            if (text) {
              cancelled = true;
              controls?.stop();
              onDetected(text);
            }
          }
        );
        if(cancelled) controls.stop();
      } catch {
        if (!cancelled) setErr("Couldn't start the camera. Allow camera access and try again.");
      }
    })();

    return () => {
      cancelled = true;
      controls?.stop();
    };
  }, [onDetected]);

  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.82)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 70 }}
    >
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 420 }}>
        <h3 className="text-lg font-extrabold text-center mb-1" style={{ color: "#fff" }}>Scan a barcode</h3>
        <p className="text-sm text-center mb-3" style={{ color: "rgba(255,255,255,0.7)" }}>
          Line the barcode up inside the frame.
        </p>
        <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", background: "#000", aspectRatio: "3 / 4" }}>
          <video ref={videoRef} playsInline muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <div aria-hidden style={{ position: "absolute", inset: "28% 12%", border: "3px solid #c6f654", borderRadius: 12, boxShadow: "0 0 0 100vmax rgba(0,0,0,0.25)" }} />
        </div>
        {err && <p className="text-sm mt-3 text-center" style={{ color: "#ffad9c" }}>{err}</p>}
        <button onClick={onClose} className="btn-ghost w-full mt-4 text-sm" style={{ color: "#fff" }}>Cancel</button>
      </div>
    </div>
  );
}
