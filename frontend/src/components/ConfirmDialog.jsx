import { AlertTriangle, LoaderCircle } from "lucide-react";
import Modal from "./Modal.jsx";

function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = "Confirm", busy = false, tone = "danger" }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className={tone === "danger" ? "btn border-red-600 bg-red-600 text-white hover:bg-red-700" : "btn btn-primary"} onClick={onConfirm} disabled={busy}>
            {busy && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex gap-4">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${tone === "danger" ? "bg-red-100 text-red-600" : "bg-orange-100 text-orange-700"}`}>
          <AlertTriangle className="h-5 w-5" />
        </span>
        <p className="pt-1 text-sm leading-6 text-slate-600">{message}</p>
      </div>
    </Modal>
  );
}

export default ConfirmDialog;
