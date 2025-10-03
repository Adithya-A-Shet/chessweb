import { useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";

type Orientation = "white" | "black";
type SquareStyles = Record<string, React.CSSProperties>;

export default function ChessGame() {
  const gameRef = useRef(new Chess());

  const [fen, setFen] = useState(gameRef.current.fen());
  const [orientation, setOrientation] = useState<Orientation>("white");

  // UI state
  const [selected, setSelected] = useState<Square | null>(null);
  const [legalTargets, setLegalTargets] = useState<Square[]>([]);
  const [lastMove, setLastMove] = useState<Move | null>(null);

  // Promotion
  const [pendingFrom, setPendingFrom] = useState<Square | null>(null);
  const [pendingTo, setPendingTo] = useState<Square | null>(null);
  const [showPromo, setShowPromo] = useState(false);

  // ---------- helpers ----------
  function isPromotion(from: Square, to: Square): boolean {
    const piece = gameRef.current.get(from);
    if (!piece || piece.type !== "p") return false;
    const rank = Number(to[1]); // "e8" -> 8
    return (piece.color === "w" && rank === 8) || (piece.color === "b" && rank === 1);
  }

  function legalMovesFrom(square: Square): Square[] {
    return gameRef.current.moves({ square, verbose: true }).map(m => m.to as Square);
  }

  function pushMove(from: Square, to: Square, promotion: "q" | "r" | "b" | "n" = "q"): boolean {
    const move = gameRef.current.move({ from, to, promotion });
    if (!move) return false;
    setFen(gameRef.current.fen());
    setLastMove(move as Move);
    setSelected(null);
    setLegalTargets([]);
    return true;
  }

  // ---------- drag & drop ----------
  function onPieceDrop(source: Square, target: Square) {
    if (isPromotion(source, target)) {
      // open promotion picker, then complete later
      setPendingFrom(source);
      setPendingTo(target);
      setShowPromo(true);
      return false; // tell react-chessboard we'll handle it manually
    }
    return pushMove(source, target, "q"); // default queen
  }

  // ---------- click-to-move ----------
  function onSquareClick(square: Square) {
    // deselect if clicking same
    if (selected === square) {
      setSelected(null);
      setLegalTargets([]);
      return;
    }

    if (selected) {
      // try to move selected -> square
      if (isPromotion(selected, square)) {
        setPendingFrom(selected);
        setPendingTo(square);
        setShowPromo(true);
        return;
      }
      const ok = pushMove(selected, square, "q");
      if (!ok) {
        // if clicked your own piece, switch selection; else clear
        const piece = gameRef.current.get(square);
        if (piece && piece.color === gameRef.current.turn()) {
          setSelected(square);
          setLegalTargets(legalMovesFrom(square));
        } else {
          setSelected(null);
          setLegalTargets([]);
        }
      }
    } else {
      // first click: only select if piece is side-to-move
      const piece = gameRef.current.get(square);
      if (piece && piece.color === gameRef.current.turn()) {
        setSelected(square);
        setLegalTargets(legalMovesFrom(square));
      }
    }
  }

  // ---------- styles (highlights) ----------
  const squareStyles: SquareStyles = useMemo(() => {
    const styles: SquareStyles = {};
    if (lastMove) {
      styles[lastMove.from] = { background: "#f6f669" }; // last move (from)
      styles[lastMove.to] = { background: "#f6f669" };   // last move (to)
    }
    if (selected) {
      styles[selected] = { background: "#87cefa" }; // selected
    }
    for (const s of legalTargets) styles[s] = { background: "#bfefff" }; // legal targets
    return styles;
  }, [lastMove, selected, legalTargets]);

  // ---------- controls ----------
  function onUndo() {
    try {
      gameRef.current.undo();
      setFen(gameRef.current.fen());
      setLastMove(null);
      setSelected(null);
      setLegalTargets([]);
    } catch {}
  }
  function onReset() {
    gameRef.current.reset();
    setFen(gameRef.current.fen());
    setLastMove(null);
    setSelected(null);
    setLegalTargets([]);
  }
  function onFlip() {
    setOrientation(o => (o === "white" ? "black" : "white"));
  }

  // ---------- promotion modal ----------
  function choosePromotion(piece: "q" | "r" | "b" | "n") {
    if (pendingFrom && pendingTo) {
      pushMove(pendingFrom, pendingTo, piece);
    }
    setShowPromo(false);
    setPendingFrom(null);
    setPendingTo(null);
  }
  function cancelPromotion() {
    setShowPromo(false);
    setPendingFrom(null);
    setPendingTo(null);
  }

  // move list (simple SAN list)
  const moveList: string[] = useMemo(() => {
    const hist = gameRef.current.history({ verbose: true });
    return hist.map(m => m.san);
  }, [fen]); // recompute when position changes

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(320px, 540px) 1fr", gap: 20 }}>
      <div>
        <Chessboard
          id="analysis-board"
          position={fen}
          onPieceDrop={onPieceDrop}
          onSquareClick={onSquareClick}
          boardOrientation={orientation}
          boardWidth={520}
          customSquareStyles={squareStyles}
          animationDuration={150}
          areArrowsAllowed={true}
          arePiecesDraggable={true}
        />

        <div style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center" }}>
          <button onClick={onReset}>New Game</button>
          <button onClick={onUndo}>Undo</button>
          <button onClick={onFlip}>Flip</button>
          <div style={{ marginLeft: "auto" }}>
            Turn: <b>{gameRef.current.turn() === "w" ? "White" : "Black"}</b>
          </div>
        </div>
      </div>

      <div>
        <h3 style={{ marginTop: 0 }}>Moves</h3>
        <ol style={{ lineHeight: 1.8, background: "#fafafa", padding: 12, borderRadius: 8, border: "1px solid #eee" }}>
          {moveList.map((m, i) => (
            <li key={i}>{m}</li>
          ))}
        </ol>
      </div>

      {/* Promotion picker (very simple modal) */}
      {showPromo && (
        <div
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)",
            display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50
          }}
          onClick={cancelPromotion}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{ background: "#fff", padding: 16, borderRadius: 10, minWidth: 220, boxShadow: "0 8px 32px rgba(0,0,0,0.2)" }}
          >
            <div style={{ marginBottom: 8, fontWeight: 700 }}>Choose promotion</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => choosePromotion("q")}>Queen (Q)</button>
              <button onClick={() => choosePromotion("r")}>Rook (R)</button>
              <button onClick={() => choosePromotion("b")}>Bishop (B)</button>
              <button onClick={() => choosePromotion("n")}>Knight (N)</button>
            </div>
            <div style={{ marginTop: 10, textAlign: "right" }}>
              <button onClick={cancelPromotion} style={{ opacity: 0.7 }}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

