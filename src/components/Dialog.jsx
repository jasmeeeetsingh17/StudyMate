import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

// The browser's own dialog: it traps focus, closes on Esc and returns focus afterwards.
export default function Dialog({ title, onClose, children }) {
    const ref = useRef(null);

    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <dialog
            ref={ref}
            aria-label={title}
            onCancel={(event) => { event.preventDefault(); onClose(); }}
            className="panel max-h-[92dvh] w-[min(36rem,calc(100vw-1.5rem))] overflow-y-auto p-5 shadow-2xl sm:p-6"
        >
            <div className="mb-4 flex items-center justify-between gap-4">
                <h2 className="text-xl">{title}</h2>
                <button type="button" className="icon-btn -mr-2" onClick={onClose} aria-label="Close"><X size={20} /></button>
            </div>
            {children}
        </dialog>
    );
}
