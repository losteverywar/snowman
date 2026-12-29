const cache = new Map<string, HTMLAudioElement>();

export function playMoveSound(san: string) {
    const name = san.includes("#") ? "gameend"
        : san.includes("+") ? "check"
        : san.includes("=") ? "promote"
        : san.includes("O-O") ? "castle"
        : san.includes("x") ? "capture" : "move";

    let audio = cache.get(name);
    if (!audio) {
        audio = new Audio(`./audio/${name}.mp3`);
        cache.set(name, audio);
    }
    audio.currentTime = 0;
    audio.play().catch(() => { /* the browser blocks sound until a click */ });
}
