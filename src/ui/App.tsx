import { useEffect, useState } from "react";
import { Library, Settings as SettingsIcon } from "lucide-react";
import type { GameInfo, Review } from "../lib/game";
import { buildPositions } from "../lib/game";
import { loadReview, saveReview } from "../lib/store";
import { Games } from "./Games";
import { ReviewPage } from "./ReviewPage";
import { SettingsDialog } from "./SettingsDialog";

const idFromHash = () => location.hash.match(/^#review-(.+)$/)?.[1];

export function App() {
    const [review, setReview] = useState<Review | null>(null);
    const [settingsOpen, setSettingsOpen] = useState(false);

    // The address keeps the open game, so refresh and Back work
    useEffect(() => {
        let latest = 0;
        const sync = async () => {
            const request = ++latest;
            const id = idFromHash();
            const saved = id ? await loadReview(decodeURIComponent(id)) : undefined;
            if (request != latest) return;
            if (id && !saved) {
                // Storage can be unavailable; keep a game that is already open
                setReview(open => open?.game.id == decodeURIComponent(id) ? open : null);
            } else {
                setReview(saved || null);
            }
        };
        sync();
        addEventListener("hashchange", sync);
        return () => removeEventListener("hashchange", sync);
    }, []);

    async function openGame(game: GameInfo) {
        const saved = await loadReview(game.id);
        const opened = saved || { game, positions: buildPositions(game.pgn) };
        if (!saved) await saveReview(opened);
        setReview(opened);
        location.hash = `review-${encodeURIComponent(game.id)}`;
        scrollTo(0, 0);
    }

    return <>
        <header className="top">
            <a className="brand" href="#games">
                <img src="./icon.svg" alt="" width="30" height="30" />
                Snowman
            </a>
            <nav>
                <a href="#games" aria-current={review ? undefined : "page"}>
                    <Library size={18} /> Games
                </a>
                <button type="button" onClick={() => setSettingsOpen(true)}>
                    <SettingsIcon size={18} /> Settings
                </button>
            </nav>
        </header>
        <main>
            {review
                ? <ReviewPage key={review.game.id} initial={review} />
                : <Games onOpen={openGame} />}
        </main>
        <footer>
            Built on <a href="https://github.com/WintrCat/wintrchess">WintrChess</a> and
            Stockfish 17. Free software under GPL-3.0. Not affiliated with Chess.com.
        </footer>
        {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
    </>;
}
