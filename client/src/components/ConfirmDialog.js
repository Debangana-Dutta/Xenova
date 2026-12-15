import React from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import Modal from './Modal';

const ConfirmDialog = ({
  open,
  title = 'Are you sure?',
  message,
  confirmLabel = 'Delete',
  onConfirm,
  onCancel,
  loading = false,
}) => (
  <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-sm" hideHeader align="center">
    <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-bad/15 text-bad">
      <AlertTriangle size={22} />
    </span>
    <h2 className="mb-1 text-lg font-bold text-ink">{title}</h2>
    <p className="mb-6 text-sm leading-relaxed text-mute">{message}</p>
    <div className="flex justify-end gap-2">
      <button className="btn-secondary" onClick={onCancel} disabled={loading} data-autofocus>
        Cancel
      </button>
      <button className="btn-danger" onClick={onConfirm} disabled={loading}>
        {loading && <Loader2 size={15} className="animate-spin" />}
        {loading ? 'Deleting…' : confirmLabel}
      </button>
    </div>
  </Modal>
);

export default ConfirmDialog;
