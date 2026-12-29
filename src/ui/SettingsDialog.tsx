import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { boards, updateSettings, useSettings, type Settings } from "../lib/store";

const depths = [
    { value: 11, label: "Fast", note: "Quick look" },
    { value: 14, label: "Standard", note: "Good balance" },
    { value: 18, label: "Deep", note: "Slower, more exact" }
];

export function SettingsDialog({ onClose }: { onClose: () => void }) {
    const settings = useSettings();
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const element = dialog.current!;
        if (!element.open) element.showModal();
    }, []);

    return <dialog ref={dialog} onClose={onClose} aria-labelledby="settings-title"
        onClick={event => event.target == dialog.current && dialog.current.close()}>
        <div className="dialog-body">
            <div className="dialog-head">
                <h2 id="settings-title">Settings</h2>
                <button type="button" className="icon" aria-label="Close"
                    onClick={() => dialog.current?.close()}><X size={20} /></button>
            </div>
            <fieldset>
                <legend>Analysis depth</legend>
                <div className="choices three">
                    {depths.map(({ value, label, note }) =>
                        <button type="button" key={value} aria-pressed={settings.depth == value}
                            onClick={() => updateSettings({ depth: value })}>
                            <b>{label}</b><small>{note}</small>
                        </button>)}
                </div>
            </fieldset>
            <fieldset>
                <legend>Board</legend>
                <div className="choices four">
                    {Object.entries(boards).map(([id, board]) =>
                        <button type="button" key={id} aria-pressed={settings.board == id}
                            onClick={() => updateSettings({ board: id as Settings["board"] })}>
                            <span className="swatch" style={{
                                background: `conic-gradient(${board.dark} 25%, ${board.light} 0 50%, ${board.dark} 0 75%, ${board.light} 0)`
                            }} />
                            <small>{board.label}</small>
                        </button>)}
                </div>
            </fieldset>
            <label className="check">
                <input type="checkbox" checked={settings.arrows}
                    onChange={event => updateSettings({ arrows: event.target.checked })} />
                Show the better move as an arrow
            </label>
            <label className="check">
                <input type="checkbox" checked={settings.sound}
                    onChange={event => updateSettings({ sound: event.target.checked })} />
                Play move sounds
            </label>
        </div>
    </dialog>;
}
