import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { UserForm } from "./Home";
import { boards, updateSettings, useSettings, type Settings } from "../lib/store";

function Choices<T extends string | number>({ label, value, options, onChange }: {
    label: string;
    value: T;
    options: { value: T; label: ReactNode; note?: string }[];
    onChange: (value: T) => void;
}) {
    return <fieldset>
        <legend>{label}</legend>
        <div className="choices" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
            {options.map(option => <button type="button" key={option.value}
                aria-pressed={value == option.value} onClick={() => onChange(option.value)}>
                {option.label}{option.note && <small>{option.note}</small>}
            </button>)}
        </div>
    </fieldset>;
}

type Flag = "bestArrow" | "secondArrow" | "evalBar" | "coordinates" | "sound";

export function SettingsDialog({ onClose }: { onClose: () => void }) {
    const settings = useSettings();
    const dialog = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const element = dialog.current!;
        if (!element.open) element.showModal();
    }, []);

    const flag = (id: Flag, label: ReactNode) => <label className="check">
        <span>{label}</span>
        <input type="checkbox" role="switch" checked={settings[id]}
            onChange={event => updateSettings({ [id]: event.target.checked })} />
    </label>;

    return <dialog ref={dialog} onClose={onClose} aria-labelledby="settings-title"
        onClick={event => event.target == dialog.current && dialog.current.close()}>
        <div className="dialog-body">
            <div className="dialog-head">
                <h2 id="settings-title">Settings</h2>
                <button type="button" className="icon" aria-label="Close"
                    onClick={() => dialog.current?.close()}><X size={22} /></button>
            </div>
            <section>
                <h3>Chess.com account</h3>
                <UserForm key={settings.username} library={settings} />
            </section>
            <section>
                <h3>Arrows</h3>
                {flag("bestArrow", <><i className="key best" /> Best move</>)}
                {flag("secondArrow", <><i className="key second" /> Second-best move</>)}
                <Choices label="Show suggestions for" value={settings.arrowsFor}
                    onChange={arrowsFor => updateSettings({ arrowsFor })} options={[
                        { value: "last", label: "Last move", note: "What was better" },
                        { value: "next", label: "Next move", note: "What to play now" }
                    ]} />
                <p className="muted">To draw your own arrows, tap the pencil under the board, then tap two squares.</p>
            </section>
            <section>
                <h3>Board</h3>
                <Choices label="Colours" value={settings.board}
                    onChange={board => updateSettings({ board })}
                    options={Object.entries(boards).map(([id, board]) => ({
                        value: id as Settings["board"], note: board.label,
                        label: <span className="swatch" style={{
                            background: `conic-gradient(${board.dark} 25%, ${board.light} 0 50%, ${board.dark} 0 75%, ${board.light} 0)`
                        }} />
                    }))} />
                <Choices label="Piece movement" value={settings.speed}
                    onChange={speed => updateSettings({ speed })} options={[
                        { value: 450, label: "Slow" }, { value: 280, label: "Smooth" },
                        { value: 140, label: "Fast" }, { value: 0, label: "Off" }
                    ]} />
                {flag("evalBar", "Evaluation bar")}
                {flag("coordinates", "Letters and numbers on the board")}
                {flag("sound", "Move sounds")}
            </section>
            <section>
                <h3>Analysis</h3>
                <Choices label="Depth for new reviews" value={settings.depth}
                    onChange={depth => updateSettings({ depth })} options={[
                        { value: 11, label: "Fast", note: "Quick look" },
                        { value: 14, label: "Standard", note: "Good balance" },
                        { value: 18, label: "Deep", note: "Slower" }
                    ]} />
            </section>
        </div>
    </dialog>;
}
