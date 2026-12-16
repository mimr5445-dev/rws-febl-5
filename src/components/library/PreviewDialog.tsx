"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { X } from "lucide-react";
import { formatBytes, type LibraryAsset } from "@/lib/library-rules";

const ModelPreview = dynamic(() => import("./ModelPreview").then((m) => m.ModelPreview), {
  ssr: false,
  loading: () => <div className="lib-viewer loading">جارٍ تحميل العارض…</div>,
});

export function PreviewDialog({ asset, onClose }: { asset: LibraryAsset | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (asset && !dialog.open) dialog.showModal();
    if (!asset && dialog.open) dialog.close();
  }, [asset]);

  return (
    <dialog ref={ref} className="lib-dialog" onClose={onClose} aria-labelledby="preview-title">
      {asset ? (
        <div className="lib-dialog-inner">
          <header>
            <div>
              <h2 id="preview-title">{asset.name}</h2>
              <small className="latin">
                {asset.fileName} · {formatBytes(asset.bytes)}
              </small>
            </div>
            <button className="lib-icon-btn" onClick={onClose} aria-label="إغلاق">
              <X size={16} aria-hidden="true" />
            </button>
          </header>
          {asset.kind === "model" ? (
            <ModelPreview url={asset.url} label={asset.name} />
          ) : (
            <audio className="lib-audio" controls preload="metadata" src={asset.url}>
              <track kind="captions" />
            </audio>
          )}
          <a className="lib-link accent" href={asset.url} download={asset.fileName}>
            تنزيل الملف
          </a>
        </div>
      ) : null}
    </dialog>
  );
}
