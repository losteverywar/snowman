/** Openings are the only lessons whose practice also repeats the lines. */
export interface Part {
    /** Starting position; the normal starting position if left out. */
    fen?: string;
    text: string;
    arrows?: string[];
    /** Moves in order, both sides. The learner plays every second one. */
    moves?: string;
    /** The opponent makes the first move. */
    opponentFirst?: boolean;
    /** Said after each of the learner's moves. */
    notes?: string[];
    /** Other good answers to the last move. */
    also?: string[];
}

export interface Lesson {
    id: string;
    title: string;
    goal: string;
    parts: Part[];
    remember: string;
    /** Puzzle groups for the practice at the end. */
    themes: string[];
    repeatLines?: boolean;
}

export interface Chapter { id: string; title: string; about: string; lessons: Lesson[] }

export const chapters: Chapter[] = [
    {
        id: "safety", title: "Stop losing pieces", about: "The fastest way to win more games",
        lessons: [
            {
                id: "cct", title: "Checks, captures, threats", goal: "Learn the three questions to ask before every move.",
                themes: ["hangingPiece"], remember: "Checks first, then captures, then threats. Do it on every move, for both sides.",
                parts: [
                    {
                        fen: "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
                        text: "Most games at club level are decided by something that was visible on the board. So ask three questions before every move: which checks do I have, which captures, and which threats? Start with checks. White has one that ends the game. Find it.",
                        moves: "Qxf7#", notes: ["Checkmate. The bishop on c4 protects the queen, so the king can't take it."]
                    },
                    {
                        fen: "6k1/5pp1/7p/8/1n6/8/4QPPP/6K1 w - - 0 1",
                        text: "A check forces your opponent to react, so it can prepare something else. The knight on b4 has no protection. Use two checks to win it.",
                        moves: "Qe8+ Kh7 Qe4+ g6 Qxb4",
                        notes: ["The king has to move.", "The second check also attacks the knight. Your opponent can only save one of them.", "You won a whole piece, and it started with looking at checks."]
                    }
                ]
            },
            {
                id: "counting", title: "Count the attackers", goal: "Know if a capture works before you make it.",
                themes: ["hangingPiece", "capturingDefender"], remember: "You need more attackers than they have defenders, and you take with your cheapest piece first.",
                parts: [
                    {
                        fen: "r1bq1rk1/ppp2ppp/2n2n2/3p4/3P4/2N2N2/PPP2PPP/R1BQR1K1 w - - 0 1",
                        text: "Look at the pawn on d5. White attacks it once, with the knight. Black defends it twice, with the knight and the queen. One attacker against two defenders means that taking loses a knight for a pawn.",
                        arrows: ["c3d5", "f6d5", "d8d5"]
                    },
                    {
                        fen: "3r2k1/pp3ppp/5n2/3p4/8/2N3P1/PP3PBP/3R2K1 w - - 0 1",
                        text: "Now count again. White attacks d5 three times: knight, bishop and rook. Black defends twice. Win the pawn.",
                        moves: "Nxd5 Nxd5 Bxd5", also: ["Rxd5"], notes: ["You start the exchange.", "Three attackers beat two defenders. You are a pawn up."]
                    },
                    {
                        fen: "r3r1k1/ppp1qppp/2n5/1B6/3b4/8/PPPQ1PPP/3R1RK1 w - - 0 1",
                        text: "If there is one defender too many, get rid of it. The knight on c6 is the only thing that protects the bishop on d4.",
                        moves: "Bxc6 bxc6 Qxd4", notes: ["The defender is gone, and Black has to spend a move taking back.", "The bishop had nobody left to protect it."]
                    }
                ]
            },
            {
                id: "threats", title: "What does my opponent want?", goal: "See the threat before it hurts you.",
                themes: ["defensiveMove"], remember: "After every move your opponent makes, ask: what would they play next if I did nothing?",
                parts: [
                    {
                        fen: "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3",
                        text: "You are Black. The queen and the bishop both look at f7, so White threatens checkmate. Block the queen and attack it at the same time.",
                        arrows: ["h5f7", "c4f7"], moves: "g6 Qf3 Nf6",
                        notes: ["The queen has to move again, so White loses time.", "You stop the second mate threat and bring out a piece. White's early queen attack gave you a better position."]
                    },
                    {
                        fen: "r1bqkbnr/pppp1ppp/8/4N3/2BnP3/8/PPPP1PPP/RNBQK2R b KQkq - 0 4",
                        text: "White took a free pawn on e5 without asking why it was free. You are Black. Punish it by attacking two things with your queen.",
                        moves: "Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#",
                        notes: ["The queen attacks the knight on e5 and the pawn on g2.", "White got greedy again. You take the pawn and attack the rook.", "Check first. White can only block.", "Checkmate. The bishop on e2 is pinned, so it can't take the knight."]
                    },
                    {
                        fen: "3r2k1/5ppp/8/8/8/1P6/P1R2PPP/6K1 w - - 0 1",
                        text: "You are White. What does Black threaten? If you do nothing, the rook goes to d1 and it is checkmate. Give your king an escape square.",
                        arrows: ["d8d1"], moves: "h3", also: ["g3", "Kf1", "h4", "g4", "f3", "f4", "Rc1"],
                        notes: ["The threat is gone. One quiet pawn move can save a whole game."]
                    }
                ]
            }
        ]
    },
    {
        id: "tactics", title: "Tactics", about: "The patterns that win material",
        lessons: [
            {
                id: "fork", title: "The fork", goal: "Attack two things with one piece.", themes: ["fork"],
                remember: "Look for squares where one piece hits two targets. Knights are best at it.",
                parts: [
                    {
                        fen: "r3k2r/ppp2ppp/8/3N4/8/8/PPP2PPP/4K2R w Kkq - 0 1",
                        text: "A fork is one piece attacking two things at once. Your opponent has one move, so something falls. Find the knight move that hits the king and a rook.",
                        moves: "Nxc7+ Kd7 Nxa8", notes: ["The king must move, and the rook on a8 has to stay.", "You won a rook with a two-move idea."]
                    },
                    {
                        fen: "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq - 5 4",
                        text: "Pawns can fork too. You are Black, and this position happens often. Give up a knight for a moment, and win it back with a pawn fork.",
                        moves: "Nxe4 Nxe4 d5", notes: ["It looks like you lose a knight.", "The pawn attacks the bishop and the knight. You get a piece back, and you control the centre."]
                    }
                ]
            },
            {
                id: "pin", title: "The pin", goal: "Freeze a piece, then attack it.", themes: ["pin"],
                remember: "A pinned piece can't run away. Attack it again, best of all with a pawn.",
                parts: [
                    {
                        fen: "rnb1kbnr/ppp1pppp/2q5/8/8/2N5/PPPP1PPP/R1BQKBNR w KQkq - 2 4",
                        text: "A pin means a piece can't move because something more valuable stands behind it. The black queen stands on the same diagonal as its king. Use that.",
                        moves: "Bb5 Qxb5 Nxb5", notes: ["The queen can't leave the diagonal, because the king is behind it.", "You gave a bishop and won a queen."]
                    },
                    {
                        fen: "4k3/ppp2ppp/8/4n3/8/8/PPP2PPP/3KR3 w - - 0 1",
                        text: "The knight on e5 is pinned to its king by your rook. Don't take it straight away. Attack it with something cheaper.",
                        arrows: ["e1e8"], moves: "f4 f6 fxe5", notes: ["The knight can't move, so the pawn will win it.", "A piece for a pawn. That is how a pin pays off."]
                    }
                ]
            },
            {
                id: "skewer", title: "The skewer", goal: "Attack the big piece, win the one behind it.", themes: ["skewer"],
                remember: "When a king and another piece stand on one line, look for a check on that line.",
                parts: [
                    {
                        fen: "4q3/8/8/4k3/8/8/6PP/R5K1 w - - 0 1",
                        text: "A skewer is a pin turned around: the valuable piece is in front. The king and the queen stand on the same file.",
                        moves: "Re1+ Kd6 Rxe8", notes: ["The king has to step away.", "The queen behind it was lost from the first check."]
                    },
                    {
                        fen: "8/1r6/8/3k4/8/8/4B1PP/6K1 w - - 0 1",
                        text: "The same idea on a diagonal. Which check attacks the king with the rook behind it?",
                        moves: "Bf3+ Kc5 Bxb7", notes: ["King in front, rook behind.", "You won a rook for nothing."]
                    }
                ]
            },
            {
                id: "discovered", title: "Discovered attacks", goal: "Move one piece and attack with another.", themes: ["discoveredAttack"],
                remember: "If one of your pieces stands in front of your queen, rook or bishop, ask where it could go with a check.",
                parts: [
                    {
                        fen: "rnbqkb1r/pppp1ppp/5n2/4N3/8/8/PPPPQPPP/RNB1KB1R w KQkq - 2 5",
                        text: "Your knight stands between your queen and the black king. When it moves, the queen gives check. So the knight can go almost anywhere for free. Where does it do the most damage?",
                        moves: "Nc6+ Be7 Nxd8", notes: ["Check from the queen, and the knight attacks the black queen.", "Black had to deal with the check, so the queen was lost."]
                    },
                    {
                        fen: "3q2k1/5ppp/8/8/8/3B4/5PPP/3R2K1 w - - 0 1",
                        text: "Your bishop blocks your own rook. Move it with a check, so Black has no time to save the queen.",
                        moves: "Bxh7+ Kxh7 Rxd8", notes: ["The bishop is a gift that Black can't enjoy.", "The queen is yours."]
                    }
                ]
            },
            {
                id: "defender", title: "Remove the defender", goal: "Win by attacking the piece that holds everything together.", themes: ["deflection", "capturingDefender"],
                remember: "Find the one piece that stops your idea. Take it, chase it or lure it away.",
                parts: [
                    {
                        fen: "r4rk1/ppp1qppp/5n2/6B1/8/3Q4/PPB2PPP/6K1 w - - 0 1",
                        text: "Your queen and bishop aim at h7. Only one black piece stops the checkmate: the knight on f6.",
                        arrows: ["d3h7", "f6h7"], moves: "Bxf6 Qxf6 Qxh7#", notes: ["The guard is gone.", "Checkmate. The whole attack depended on one defender."]
                    },
                    {
                        fen: "r2r2k1/5ppp/8/8/8/8/3Q1PPP/3R2K1 w - - 0 1",
                        text: "Here Black has two rooks to guard the last row. Trade one away and lure the other.",
                        moves: "Qxd8+ Rxd8 Rxd8#", notes: ["A queen for a rook, because you have seen what comes next.", "Checkmate. Material doesn't matter when the king falls."]
                    }
                ]
            }
        ]
    },
    {
        id: "mates", title: "Checkmate patterns", about: "Finish the game when you get the chance",
        lessons: [
            {
                id: "backrank", title: "The back rank", goal: "Use the king's own pawns against it.", themes: ["backRankMate"],
                remember: "No escape square behind the pawns? Then every rook or queen check on the last row is dangerous.",
                parts: [
                    {
                        fen: "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1",
                        text: "The three pawns protect the king, but they also lock it in. One check ends the game.",
                        moves: "Rd8#", notes: ["Checkmate. This is the most common way that club games end suddenly."]
                    },
                    {
                        fen: "4r1k1/5ppp/8/8/8/8/1Q3PPP/4R1K1 w - - 0 1",
                        text: "Black guards the last row once, with the rook. You can attack that rook. Which capture wins at once?",
                        moves: "Rxe8#", notes: ["Checkmate again. The king has nowhere to go."]
                    },
                    {
                        fen: "3r2k1/pp3ppp/8/8/8/8/PP3PPP/2R3K1 w - - 0 1",
                        text: "The same thing can happen to you. In quiet moments, spend one move on an escape square, for example with the h-pawn. It costs almost nothing.",
                        arrows: ["h2h3"], moves: "h3", also: ["g3", "h4", "g4", "Kf1", "f3", "f4"], notes: ["Now your king can go to h2, and your rook is free to leave the last row."]
                    }
                ]
            },
            {
                id: "smothered", title: "The smothered mate", goal: "Checkmate with a knight when the king has no air.", themes: ["smotheredMate"],
                remember: "Knight and queen near a cornered king? Look for the queen sacrifice on g8.",
                parts: [
                    {
                        fen: "6rk/6pp/8/6N1/8/8/6PP/6K1 w - - 0 1",
                        text: "The black king is trapped by its own pieces. A knight check can't be blocked.",
                        moves: "Nf7#", notes: ["Checkmate. The king's own army took away all its squares."]
                    },
                    {
                        fen: "r4rk1/5Npp/8/8/2Q5/8/6PP/7K w - - 0 1",
                        text: "This is the most famous version. The knight blocks your own queen on f7. Move it with a double check, then force Black to block the last free square. Every move is a check.",
                        moves: "Nh6+ Kh8 Qg8+ Rxg8 Nf7#",
                        notes: ["Double check, from the queen and the knight. The king must go to the corner.", "The queen sacrifice. Black has to take with the rook, and now g8 is blocked.", "Checkmate with a single knight."]
                    }
                ]
            },
            {
                id: "attack", title: "Attacking the king", goal: "Bring the queen and one helper.", themes: ["kingsideAttack", "mateIn2"],
                remember: "A queen needs a helper next to the king: a pawn, a bishop or a knight. Bring pieces first, then attack.",
                parts: [
                    {
                        fen: "5rk1/5p1p/5Pp1/8/8/7Q/6PP/6K1 w - - 0 1",
                        text: "Your pawn on f6 is the helper. It protects g7. Bring the queen to the right square.",
                        arrows: ["f6g7"], moves: "Qh6 Kh8 Qg7#", notes: ["Black can't stop the mate on g7.", "Checkmate. The queen and one pawn were enough."]
                    },
                    {
                        fen: "rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 5 7",
                        text: "The knight that normally guards h7 is on d7. That is the signal for a classic attack: bishop takes h7, the knight jumps in, and the queen follows.",
                        arrows: ["d3h7"], moves: "Bxh7+ Kxh7 Ng5+ Kg8 Qh5",
                        notes: ["The sacrifice pulls the king out.", "The knight joins with check.", "Queen and knight together. The threat is mate on h7, and Black's king is nearly alone."]
                    }
                ]
            }
        ]
    },
    {
        id: "openings", title: "Openings", about: "One for White and two for Black",
        lessons: [
            {
                id: "italian", title: "Italian Game", goal: "Play a calm, strong setup as White after 1.e4 e5.", themes: ["Italian_Game"], repeatLines: true,
                remember: "Centre, pieces, castle. Then prepare d4 when your pieces are ready.",
                parts: [
                    {
                        text: "You are White. In an opening, learn the reasons and not only the moves. Start by taking the centre.",
                        moves: "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1",
                        notes: ["The pawn takes the centre and opens lines for the bishop and the queen.", "A piece comes out and attacks e5.", "The bishop looks at f7, the weakest point near Black's king.", "This prepares d4 later and gives the bishop a square to retreat to.", "The pawn on e4 is safe. This slow version is solid, and strong players use it all the time.", "The king is safe and the rook joins.", "The rook supports e4. Now you are ready to build up for d4."]
                    },
                    {
                        text: "Black can also bring the other knight out first. Your setup stays the same, so you don't need to learn much more.",
                        moves: "e4 e5 Nf3 Nc6 Bc4 Nf6 d3", notes: ["Centre first.", "Attack e5.", "Aim at f7.", "Protect e4 and continue with castling and c3."]
                    },
                    {
                        fen: "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQR1K1 b - - 1 7",
                        text: "The plan from here: bring the last knight from b1 through d2 and f1 to g3, near Black's king. Then play d4 at a good moment. Don't rush it.",
                        arrows: ["b1d2", "d2f1", "f1g3", "d3d4"]
                    }
                ]
            },
            {
                id: "caro", title: "Caro-Kann Defense", goal: "A solid answer as Black against 1.e4.", themes: ["Caro-Kann_Defense"], repeatLines: true,
                remember: "Play c6 and d5, get the light-squared bishop out before e6, then hit back with c5.",
                parts: [
                    {
                        text: "You are Black. The idea is simple: attack the centre with d5, supported by the c-pawn. Here White pushes past you.",
                        opponentFirst: true, moves: "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5",
                        notes: ["This prepares d5.", "Now you challenge the pawn on e4.", "Very important: the bishop comes out before e6 closes the door.", "A strong pawn chain, and your bishop is already outside it.", "Attack the base of White's centre. This is your main plan in this line."]
                    },
                    {
                        text: "White can also protect e4 with the knight. Then you take and develop with tempo.",
                        opponentFirst: true, moves: "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6",
                        notes: ["Prepare d5.", "Challenge the centre.", "Take now, before White gets a strong centre.", "The bishop comes out and attacks the knight.", "The bishop stays on its good diagonal."]
                    },
                    {
                        text: "And if White exchanges on d5, take back with the c-pawn and develop normally.",
                        opponentFirst: true, moves: "e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6",
                        notes: ["Prepare d5.", "Challenge the centre.", "Always the c-pawn, so you keep a pawn in the centre.", "Attack d4.", "Natural development. You have no weaknesses."]
                    }
                ]
            },
            {
                id: "qgd", title: "Queen's Gambit Declined", goal: "A solid answer as Black against 1.d4.", themes: ["Queens_Gambit_Declined"], repeatLines: true,
                remember: "Hold d5, develop, castle, and then free yourself with c5.",
                parts: [
                    {
                        text: "You are Black. White offers a pawn on c4. You don't take it. You hold the centre.",
                        opponentFirst: true, moves: "d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O",
                        notes: ["Take your share of the centre.", "The pawn on d5 is protected, and your bishop can come out.", "Another piece that protects d5.", "This breaks the pin on the knight.", "The king is safe. Now you can think about c5."]
                    },
                    {
                        text: "If White exchanges on d5, take back with the e-pawn. That opens the diagonal for your other bishop.",
                        opponentFirst: true, moves: "d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7",
                        notes: ["Your share of the centre.", "Protect d5.", "Develop.", "Now the bishop on c8 is free.", "Support d5.", "Break the pin and prepare to castle."]
                    },
                    {
                        fen: "r1bqkb1r/pppn1ppp/5n2/3N2B1/3P4/8/PP2PPPP/R2QKBNR b KQkq - 0 6",
                        text: "A trap that wins games. White thinks your knight on f6 is pinned to the queen and takes on d5. Prove that it isn't.",
                        moves: "Nxd5 Bxd8 Bb4+ Qd2 Bxd2+",
                        notes: ["You let White take the queen.", "This is the point. White has only one way to stop the check.", "You win the queen back and stay a piece ahead."]
                    }
                ]
            }
        ]
    },
    {
        id: "plans", title: "Making a plan", about: "What to do when nothing is attacked",
        lessons: [
            {
                id: "files", title: "Open files", goal: "Give your rooks work to do.", themes: ["middlegame"],
                remember: "Rooks belong on open files, and their dream square is the seventh row.",
                parts: [
                    {
                        fen: "r4rk1/pp3ppp/2n1b3/8/8/2N1B3/PP3PPP/R4RK1 w - - 0 1",
                        text: "Nothing is attacked, so what now? Look for the piece that does the least. Your rooks are asleep, and the d-file has no pawns. Take it before Black does.",
                        moves: "Rfd1", also: ["Rad1"], notes: ["You control the open file. The other rook can join later."]
                    },
                    {
                        fen: "5rk1/pp3ppp/4p3/8/8/4P3/PP3PPP/2R3K1 w - - 0 1",
                        text: "A rook on the open file wants to go deeper. On the seventh row it attacks pawns from the side.",
                        moves: "Rc7 b6 Rxa7", notes: ["The rook attacks b7. Black can protect it with the rook, but then that rook is stuck there. Pushing the pawn leaves a7 alone.", "An open file became an extra pawn. That is a complete plan."]
                    }
                ]
            },
            {
                id: "pieces", title: "Good and bad pieces", goal: "Improve your worst piece and trap theirs.", themes: ["trappedPiece"],
                remember: "With no tactics on the board, find your worst piece and give it a better square.",
                parts: [
                    {
                        fen: "r1b2rk1/pp1n1ppp/1q2p3/3pP3/3P4/3B1N2/PP3PPP/R2Q1RK1 b - - 0 1",
                        text: "Look at Black's bishop on c8. Its own pawns stand on light squares and block it. White's bishop on d3 is free and points at the king. The material is equal, but White's pieces are better.",
                        arrows: ["c8d7", "d3h7"]
                    },
                    {
                        fen: "r2q1rk1/pp3ppp/2npb3/4p3/4P3/2N5/PPP1BPPP/R2Q1RK1 w - - 0 1",
                        text: "The square d5 can never be attacked by a black pawn again. A square like that is called an outpost, and knights love it.",
                        moves: "Nd5", also: ["Bg4", "Bb5"], notes: ["A strong knight in the middle of the board. If Black trades it, you get a strong pawn there."]
                    },
                    {
                        fen: "2k5/Bpp2ppp/8/8/8/8/PPP2PPP/6K1 b - - 0 1",
                        text: "You are Black. The white bishop took a pawn on a7. One small pawn move closes the door behind it.",
                        moves: "b6 Kf1 Kb7 Bb8 Kxb8", notes: ["The bishop has no way out.", "The king comes to collect it.", "A pawn for a bishop. Check the way back before you take a pawn in the corner."]
                    }
                ]
            },
            {
                id: "pawns", title: "Weak and passed pawns", goal: "Know which pawns to attack and which to push.", themes: ["advancedPawn"],
                remember: "Attack pawns that no other pawn can protect. Push pawns that no other pawn can stop.",
                parts: [
                    {
                        fen: "3r2k1/pp3ppp/4bn2/3p4/3N4/4P3/PP2BPPP/3R2K1 w - - 0 1",
                        text: "The pawn on d5 has no neighbour that can protect it. That makes it a target for the whole game. White blocks it with a knight on d4 and then attacks it with other pieces.",
                        arrows: ["d1d5", "e2f3"]
                    },
                    {
                        fen: "6k1/ppp5/8/PPP5/8/8/8/6K1 w - - 0 1",
                        text: "Three pawns against three, and the black king is far away. White can force one pawn through by giving up the other two. Start in the middle.",
                        moves: "b6 axb6 c6 bxc6 a6", notes: ["If Black takes with the c-pawn, you play a6 instead.", "The second pawn clears the way.", "Nobody can stop this pawn from becoming a queen."]
                    }
                ]
            }
        ]
    },
    {
        id: "endgames", title: "Endgames", about: "Turn small advantages into wins",
        lessons: [
            {
                id: "kingpawn", title: "King and pawn", goal: "Know when one extra pawn wins and when it is a draw.", themes: ["pawnEndgame"],
                remember: "King in front of the pawn wins. The defender wants the kings face to face with the other side to move.",
                parts: [
                    {
                        fen: "4k3/8/4K3/4P3/8/8/8/8 w - - 0 1",
                        text: "Your king is on the sixth row in front of the pawn. That always wins. Go to the side to make room for the pawn.",
                        moves: "Kd6 Kd8 e6 Ke8 e7 Kf7 Kd7", notes: ["The king makes room and controls d7.", "Now the pawn can move.", "Black's king is pushed out.", "Your king protects the last square. The pawn becomes a queen."]
                    },
                    {
                        fen: "8/4k3/8/3KP3/8/8/8/8 b - - 0 1",
                        text: "Now you defend as Black. The trick: when you must step back, go straight back, so that you can meet White's king face to face.",
                        moves: "Kd7 e6+ Ke7 Ke5 Ke8 Kd6 Kd8", notes: ["Stay in front of the pawn.", "Block it.", "Straight back. This is the move that saves the game.", "Face to face, with White to move. If the pawn moves on with check, you block it, and it is a draw."]
                    }
                ]
            },
            {
                id: "rooks", title: "Rook endings", goal: "The two positions behind most rook endings.", themes: ["rookEndgame"],
                remember: "Attacking: build a bridge with the rook on the fourth row. Defending: hold the third row from your side, then check from behind.",
                parts: [
                    {
                        fen: "1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1",
                        text: "Your pawn is one step from becoming a queen, but your king is in the way. Black will give checks as soon as it steps out. Build a bridge: the rook goes to the fourth row to block the checks later.",
                        moves: "Rd1+ Ke7 Rd4 Ra1 Kc7 Rc1+ Kb6 Rb1+ Kc6 Rc1+ Kb5 Rb1+ Rb4",
                        notes: ["Push the king one file further away.", "The key move. The rook waits on the fourth row.", "The king comes out.", "Walk towards your rook.", "Stay next to the pawn.", "One more step.", "The bridge is finished. The checks are over, and the pawn becomes a queen."]
                    },
                    {
                        fen: "4k3/7R/8/3KP3/8/8/8/1r6 b - - 0 1",
                        text: "You are Black and a pawn down, but this is a draw if you know how. Put your rook on your third row, so White's king can't come forward.",
                        moves: "Rb6 e6 Rb1 Kd6 Rd1+", notes: ["The white king can't cross this line.", "The pawn moved, so the king lost its shelter. Go far behind it.", "Now you can check from behind for ever. It is a draw."]
                    }
                ]
            },
            {
                id: "convert", title: "Winning when ahead", goal: "Finish safely without giving anything back.", themes: ["promotion", "queenEndgame"],
                remember: "Ahead in material? Trade pieces, not pawns. And look at your opponent's moves so you never give a stalemate.",
                parts: [
                    {
                        fen: "r2q2k1/pp3pp1/7p/8/8/4N3/PP3PPP/R2Q2K1 w - - 0 1",
                        text: "You are a knight ahead. The fewer pieces are left, the more that knight counts. Trade the biggest pieces.",
                        moves: "Qxd8+ Rxd8 Kf1", also: ["g3", "h3", "h4", "g4", "Rc1", "Re1", "Rb1", "b3"],
                        notes: ["Now Black has no queen to attack you with.", "No hurry. You stop the check on d1 from being dangerous, and your king walks towards the centre."]
                    },
                    {
                        fen: "7k/8/4K3/8/8/8/8/5Q2 w - - 0 1",
                        text: "Be careful at the finish. If you put the queen on f7 now, Black has no legal move, and it is a draw by stalemate. Bring the king instead.",
                        arrows: ["f1f7"], moves: "Kf7 Kh7 Qh1#", also: ["Qh3#"], notes: ["The black king still has a move, so there is no stalemate.", "Checkmate. King and queen work together."]
                    }
                ]
            }
        ]
    }
];

export const lessons = chapters.flatMap(chapter => chapter.lessons);
