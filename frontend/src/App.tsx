import ChessGame from "./components/ChessGame";

export default function App() {
  return (
    <div style={{ padding: 16, maxWidth: 1100, margin: "0 auto" }}>
      <h1 style={{ marginBottom: 12 }}>♟️ Chess Web — Board MVP</h1>
      <ChessGame />
    </div>
  );
}

