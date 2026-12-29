import { useCallback, useEffect, useState } from "react";
import { ChartNoAxesColumn, GraduationCap, House, List, Settings as SettingsIcon, UserRound } from "lucide-react";
import { buildPositions, type GameInfo, type Review } from "../lib/game";
import { useLibrary } from "../lib/library";
import { loadReview, saveReview } from "../lib/store";
import { CoachPage } from "./CoachPage";
import { Games } from "./Games";
import { Home } from "./Home";
import { Profile } from "./Profile";
import { ReviewPage } from "./ReviewPage";
import { SettingsDialog } from "./SettingsDialog";
import { Stats } from "./Stats";

const pages = [
    { id: "home", label: "Home", icon: House },
    { id: "games", label: "Games", icon: List },
    { id: "coach", label: "Coach", icon: GraduationCap },
    { id: "stats", label: "Stats", icon: ChartNoAxesColumn },
    { id: "profile", label: "Profile", icon: UserRound }
] as const;

const reviewId = () => {
    const id = location.hash.match(/^#review-(.+)$/)?.[1];
    return id && decodeURIComponent(id);
};
/** "#coach-puzzles" is the page "coach" with the part "puzzles". */
const pageFromHash = () => {
    const [, name, part = ""] = location.hash.match(/^#([a-z]+)-?(.*)$/) || [];
    return { id: pages.find(page => page.id == name)?.id || "home" as const, part };
};

export function App() {
    const library = useLibrary();
    const [page, setPage] = useState(pageFromHash);
    const [review, setReview] = useState<Review | null>(null);
    const [settingsOpen, setSettingsOpen] = useState(false);

    // The address keeps the open page or game, so refresh and Back work
    useEffect(() => {
        let latest = 0;
        const sync = async () => {
            const request = ++latest;
            const id = reviewId();
            const saved = id ? await loadReview(id) : undefined;
            if (request != latest) return;
            // Storage can be unavailable; keep a game that is already open
            setReview(open => saved || (id && open?.game.id == id ? open : null));
            if (!id) setPage(pageFromHash());
            scrollTo(0, 0);
        };
        sync();
        addEventListener("hashchange", sync);
        return () => removeEventListener("hashchange", sync);
    }, []);

    const openGame = useCallback(async (game: GameInfo) => {
        const saved = await loadReview(game.id);
        const opened = saved || { game, positions: buildPositions(game.pgn) };
        if (!saved) await saveReview(opened);
        setReview(opened);
        location.hash = `review-${encodeURIComponent(game.id)}`;
    }, []);

    const links = pages.map(({ id, label, icon: Icon }) =>
        <a key={id} href={`#${id}`} aria-current={!review && page.id == id ? "page" : undefined}>
            <Icon size={21} /> <span>{label}</span></a>);

    return <div className={review ? "app in-review" : "app"}>
        <header className="top">
            <a className="brand" href="#home"><img src="./icon.svg" alt="" width="30" height="30" />Snowman</a>
            <nav aria-label="Main">{links}</nav>
            <button type="button" className="icon" aria-label="Settings" onClick={() => setSettingsOpen(true)}>
                <SettingsIcon size={22} /></button>
        </header>
        <main>
            {review
                ? <ReviewPage key={review.game.id} initial={review} back={`#${page.id}`}
                    onSaved={library.refreshReviews} onSettings={() => setSettingsOpen(true)} />
                : !library.ready ? <p className="page muted">Loading…</p>
                : page.id == "games" ? <Games library={library} onOpen={openGame} />
                : page.id == "coach" ? <CoachPage library={library} part={page.part} />
                : page.id == "stats" ? <Stats library={library} onOpen={openGame} />
                : page.id == "profile" ? <Profile library={library} onOpen={openGame} />
                : <Home library={library} onOpen={openGame} />}
        </main>
        <footer>
            Built on <a href="https://github.com/WintrCat/wintrchess" target="_blank" rel="noreferrer">WintrChess</a> and
            Stockfish 17. Free software under GPL-3.0. Not affiliated with Chess.com.
        </footer>
        {!review && <nav className="bottom" aria-label="Main">{links}</nav>}
        {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
    </div>;
}
