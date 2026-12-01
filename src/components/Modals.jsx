import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Download, FileArchive } from 'lucide-react';
import { AlertDialog, Dialog } from './ui';

/** Notifikasi kapsul di tengah bawah, di atas tab bar HP. */
export function ToastNotification({ toast }) {
  return (
    <div className="fixed inset-x-0 bottom-24 md:bottom-8 z-[60] flex justify-center px-4 pointer-events-none">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.message}
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="pointer-events-auto flex items-center gap-2.5 max-w-md pl-4 pr-5 py-3 rounded-full bg-surface-strong/95 backdrop-blur-xl shadow-2xl"
          >
            {toast.type === 'error' ? (
              <AlertTriangle className="w-[18px] h-[18px] text-rose-700 shrink-0" />
            ) : (
              <CheckCircle2 className="w-[18px] h-[18px] text-emerald-700 shrink-0" />
            )}
            <span className="text-sm text-ink leading-snug">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FilePreviewModal({ previewModal, onClose }) {
  return (
    <Dialog
      open={Boolean(previewModal)}
      onClose={onClose}
      size="xl"
      title={previewModal?.title}
      description={previewModal?.fileName}
    >
      {previewModal && (
        <div className="h-[68vh] rounded-2xl bg-surface flex items-center justify-center overflow-auto">
          {previewModal.mimeType === 'application/pdf' ? (
            <iframe src={previewModal.url} title={previewModal.fileName} className="w-full h-full rounded-2xl bg-white" />
          ) : previewModal.mimeType?.startsWith('image/') ? (
            <img
              src={previewModal.url}
              alt={previewModal.fileName}
              className="max-w-full max-h-full object-contain rounded-xl"
            />
          ) : (
            <div className="text-center space-y-4 p-8">
              <FileArchive className="w-12 h-12 text-faint mx-auto" />
              <p className="text-sm text-subtle max-w-xs">
                File ini tidak bisa dipratinjau di browser. Unduh untuk membukanya.
              </p>
              <a
                href={previewModal.url}
                download={previewModal.fileName}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-full bg-accent-600 hover:bg-accent-500 text-on-accent text-sm"
              >
                <Download className="w-4 h-4" />
                Unduh file
              </a>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}

export function DeleteConfirmModal({ deleteConfirmId, onCancel, onConfirm }) {
  return (
    <AlertDialog
      open={Boolean(deleteConfirmId)}
      onCancel={onCancel}
      onConfirm={() => onConfirm(deleteConfirmId)}
      title="Hapus lomba ini?"
      message="Semua berkas dan data pengumpulan lomba ini ikut terhapus dan tidak bisa dikembalikan."
      confirmLabel="Hapus"
    />
  );
}
