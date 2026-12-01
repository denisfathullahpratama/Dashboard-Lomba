import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileArchive,
  X
} from 'lucide-react';
import { TactileButton } from './TactileButton';

export function ToastNotification({ toast }) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.message}
          initial={{ opacity: 0, y: 24, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3.5 rounded-2xl shadow-xl border backdrop-blur-xl max-w-md overflow-hidden ${
            toast.type === 'error'
              ? 'bg-rose-50/95 border-rose-300 text-rose-900'
              : 'bg-white/95 border-[#D6D3C7] text-[#111318]'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          )}
          <span className="text-xs sm:text-sm font-semibold leading-snug">
            {toast.message}
          </span>
          <motion.span
            initial={{ scaleX: 1 }}
            animate={{ scaleX: 0 }}
            transition={{ duration: 3.6, ease: 'linear' }}
            style={{ originX: 0 }}
            className={`absolute bottom-0 left-0 right-0 h-[3px] ${
              toast.type === 'error' ? 'bg-rose-500' : 'bg-emerald-500'
            }`}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function FilePreviewModal({ previewModal, onClose }) {
  return (
    <AnimatePresence>
      {previewModal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-[#111318]/45 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#E4E2DA] rounded-3xl max-w-4xl w-full h-[85vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-[#EAE8E1] flex items-center justify-between bg-[#FAF9F6]">
              <div>
                <h3 className="font-display text-base font-bold text-[#111318]">
                  {previewModal.title}
                </h3>
                <p className="font-mono text-[11px] text-[#646A78] mt-0.5">
                  {previewModal.fileName}
                </p>
              </div>
              <TactileButton
                variant="secondary"
                size="sm"
                onClick={onClose}
                className="!p-2"
              >
                <X className="w-4 h-4" />
              </TactileButton>
            </div>
            <div className="flex-1 bg-[#F3F1EA] flex items-center justify-center overflow-auto p-4">
              {previewModal.mimeType === 'application/pdf' ? (
                <iframe
                  src={previewModal.url}
                  title={previewModal.fileName}
                  className="w-full h-full rounded-2xl border border-[#DCD9CE] bg-white"
                />
              ) : previewModal.mimeType?.startsWith('image/') ? (
                <img
                  src={previewModal.url}
                  alt={previewModal.fileName}
                  className="max-w-full max-h-full object-contain rounded-2xl border border-[#DCD9CE] shadow-md bg-white"
                />
              ) : (
                <div className="text-center space-y-3 p-6 bg-white rounded-2xl border border-[#E4E2DA]">
                  <FileArchive className="w-12 h-12 text-emerald-600 mx-auto" />
                  <p className="text-sm text-[#525866]">
                    Pratinjau langsung tidak tersedia untuk tipe file{' '}
                    <code className="font-mono text-[#111318] bg-[#F3F1EA] px-1.5 py-0.5 rounded">
                      {previewModal.mimeType}
                    </code>
                    .
                  </p>
                  <a
                    href={previewModal.url}
                    download={previewModal.fileName}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111318] text-white text-xs font-bold"
                  >
                    <Download className="w-4 h-4" />
                    <span>Unduh File Ini</span>
                  </a>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function DeleteConfirmModal({ deleteConfirmId, onCancel, onConfirm }) {
  return (
    <AnimatePresence>
      {deleteConfirmId && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCancel}
          className="fixed inset-0 z-50 bg-[#111318]/40 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.93, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#E4E2DA] rounded-3xl max-w-md w-full p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-bold text-[#111318] flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600">
                <AlertTriangle className="w-5 h-5" />
              </span>
              <span>Hapus Lomba Ini?</span>
            </h3>
            <p className="text-[#525866] text-sm mt-3 leading-relaxed">
              Seluruh rincian berkas dan metadata pengumpulan untuk lomba ini akan terhapus secara permanen.
            </p>
            <div className="flex justify-end gap-2.5 mt-6">
              <TactileButton variant="secondary" onClick={onCancel}>
                Batal
              </TactileButton>
              <TactileButton
                variant="danger"
                onClick={() => onConfirm(deleteConfirmId)}
                className="!bg-rose-600 hover:!bg-rose-700 !text-white !border-rose-700"
              >
                Ya, Hapus Lomba
              </TactileButton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
