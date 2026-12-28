import React, { useId } from 'react';
import IngestionWorkbench from './IngestionWorkbench';
import ModalDialog from './ModalDialog';

export default function UpdateDataModal({ open, onClose, onSaved }) {
  const titleId = useId();

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      title="Update Data Produk & Nota Supplier"
      subtitle="Upload CSV/Excel kasir atau paste teks chat WhatsApp supplier untuk pemetaan otomatis AI."
    >
      <IngestionWorkbench
        compact
        submitLabel="Simpan & Perbarui Dashboard"
        onSaved={async (result) => {
          if (onSaved) await onSaved(result);
          if (onClose) onClose();
        }}
      />
    </ModalDialog>
  );
}
