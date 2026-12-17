export default function AlertModal({
  message,
  onClose,
  onConfirm,
  cancelLabel = 'Cancelar',
  confirmLabel = 'Entendido',
  busy = false,
  busyLabel = 'Procesando...',
}) {
  if (!message) return null;

  return (
    <div className="modal-overlay active" role="presentation">
      <div className="modal-box" role="alertdialog" aria-modal="true" aria-labelledby="modal-message">
        <img src="https://i.imgur.com/0nJdg7A.png" alt="LolitasNails" className="modal-logo" />
        <div className="modal-brand">LolitasNails</div>
        <p className="modal-msg" id="modal-message">{message}</p>
        {onConfirm ? (
          <div className="modal-actions">
            <button className="modal-btn modal-btn-secondary" onClick={onClose} disabled={busy} type="button">
              {cancelLabel}
            </button>
            <button className="modal-btn modal-btn-danger" onClick={onConfirm} disabled={busy} type="button">
              {busy ? busyLabel : confirmLabel}
            </button>
          </div>
        ) : (
          <button className="modal-btn" onClick={onClose} type="button">Entendido</button>
        )}
      </div>
    </div>
  );
}
