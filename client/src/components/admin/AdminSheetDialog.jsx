import React from "react";

export default function AdminSheetDialog({ labelId, onClose, large = false, children }) {
  const ref = React.useRef(null);

  React.useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`sheet sheet--top sheet--dialog admin-sheet-dialog ${large ? "sheet--dialog-lg" : ""}`}
      aria-labelledby={labelId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
