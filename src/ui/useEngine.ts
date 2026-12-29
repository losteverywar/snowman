import { useCallback, useEffect, useRef } from "react";
import { Engine } from "../engine/engine";

/** One engine per screen, started on first use and stopped on leaving. */
export function useEngine() {
    const engine = useRef<Engine | null>(null);
    useEffect(() => () => {
        engine.current?.terminate();
        engine.current = null;
    }, []);
    return useCallback(() => engine.current ??= new Engine(), []);
}
