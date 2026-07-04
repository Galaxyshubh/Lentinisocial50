import { useState, useEffect, useRef, useCallback } from "react";
import { RotateCcw, Trophy } from "lucide-react";
import { supabase } from "./supabaseClient";

const GRID = 15;
const CELL = 20;
const INK = "#2A1B12";
const COPPER = "#BB5B29";
const SAGE = "#6E7F5C";
const GOLD = "#C9A15B";
const PAPER = "#F1E8D6";

function randomFood(snake) {
  let pos;
  do {
    pos = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
  } while (snake.some((s) => s.x === pos.x && s.y === pos.y));
  return pos;
}

export default function SnakeGame() {
  const canvasRef = useRef(null);
  const [snake, setSnake] = useState([{ x: 7, y: 7 }]);
  const [dir, setDir] = useState({ x: 1, y: 0 });
  const [food, setFood] = useState({ x: 10, y: 7 });
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [running, setRunning] = useState(false);
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);
  const [leaderboard, setLeaderboard] = useState([]);
  const dirRef = useRef(dir);
  dirRef.current = dir;

  const loadLeaderboard = useCallback(async () => {
    const { data } = await supabase.from("game_scores").select("*").order("score", { ascending: false }).limit(5);
    setLeaderboard(data || []);
  }, []);

  useEffect(() => { loadLeaderboard(); }, [loadLeaderboard]);

  function startGame() {
    setSnake([{ x: 7, y: 7 }]);
    setDir({ x: 1, y: 0 });
    setFood(randomFood([{ x: 7, y: 7 }]));
    setScore(0);
    setGameOver(false);
    setSaved(false);
    setRunning(true);
  }

  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => {
      setSnake((prev) => {
        const head = { x: prev[0].x + dirRef.current.x, y: prev[0].y + dirRef.current.y };
        if (head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID || prev.some((s) => s.x === head.x && s.y === head.y)) {
          setRunning(false);
          setGameOver(true);
          return prev;
        }
        const newSnake = [head, ...prev];
        if (head.x === food.x && head.y === food.y) {
          setScore((s) => s + 1);
          setFood(randomFood(newSnake));
        } else {
          newSnake.pop();
        }
        return newSnake;
      });
    }, 160);
    return () => clearInterval(iv);
  }, [running, food]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, GRID * CELL, GRID * CELL);
    ctx.fillStyle = COPPER;
    snake.forEach((s) => ctx.fillRect(s.x * CELL + 1, s.y * CELL + 1, CELL - 2, CELL - 2));
    ctx.fillStyle = SAGE;
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2.6, 0, Math.PI * 2);
    ctx.fill();
  }, [snake, food]);

  function setDirection(nx, ny) {
    if (dirRef.current.x === -nx && dirRef.current.y === -ny) return;
    setDir({ x: nx, y: ny });
  }

  useEffect(() => {
    function onKey(e) {
      if (e.key === "ArrowUp") setDirection(0, -1);
      if (e.key === "ArrowDown") setDirection(0, 1);
      if (e.key === "ArrowLeft") setDirection(-1, 0);
      if (e.key === "ArrowRight") setDirection(1, 0);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function submitScore() {
    if (!name.trim()) return;
    await supabase.from("game_scores").insert([{ player_name: name.trim().slice(0, 20), score }]);
    setSaved(true);
    loadLeaderboard();
  }

  return (
    <div style={{ background: "#fff", border: `1px solid ${GOLD}55` }} className="rounded-2xl p-5 inline-block mx-auto">
      <div className="relative inline-block">
        <canvas ref={canvasRef} width={GRID * CELL} height={GRID * CELL} className="rounded-lg" style={{ border: `2px solid ${INK}` }} />
        {!running && (
          <div style={{ background: "rgba(42,27,18,0.85)" }} className="absolute inset-0 rounded-lg flex flex-col items-center justify-center gap-3 p-3">
            {gameOver && (
              <>
                <span style={{ fontFamily: "Inter", color: PAPER }} className="text-sm font-semibold">Score: {score}</span>
                {!saved && score > 0 && (
                  <div className="flex gap-1.5 w-full max-w-[180px]">
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={20}
                      style={{ fontFamily: "Inter", background: "#3a2a1c", color: PAPER, border: "1px solid #4a3a2c" }} className="flex-1 rounded-full px-3 py-1.5 text-xs" />
                    <button onClick={submitScore} style={{ background: COPPER, color: "#fff", fontFamily: "Inter" }} className="rounded-full px-3 py-1.5 text-xs font-semibold">Save</button>
                  </div>
                )}
                {saved && <span style={{ fontFamily: "Inter", color: SAGE }} className="text-xs">Saved to leaderboard!</span>}
              </>
            )}
            <button onClick={startGame} style={{ background: COPPER, color: "#fff", fontFamily: "Inter" }} className="flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold">
              <RotateCcw size={13} /> {gameOver ? "Play again" : "Start game"}
            </button>
          </div>
        )}
      </div>

      {running && (
        <div style={{ fontFamily: "JetBrains Mono", color: INK }} className="text-center text-sm mt-2 font-bold">Score: {score}</div>
      )}

      <div className="grid grid-cols-3 gap-1.5 mt-3 max-w-[150px] mx-auto">
        <div />
        <button onClick={() => setDirection(0, -1)} style={{ background: "#EDE3D0" }} className="rounded-lg py-2 text-center">↑</button>
        <div />
        <button onClick={() => setDirection(-1, 0)} style={{ background: "#EDE3D0" }} className="rounded-lg py-2 text-center">←</button>
        <button onClick={() => setDirection(0, 1)} style={{ background: "#EDE3D0" }} className="rounded-lg py-2 text-center">↓</button>
        <button onClick={() => setDirection(1, 0)} style={{ background: "#EDE3D0" }} className="rounded-lg py-2 text-center">→</button>
      </div>

      {leaderboard.length > 0 && (
        <div className="mt-4">
          <div style={{ fontFamily: "Inter", color: COPPER }} className="flex items-center gap-1.5 text-xs font-semibold mb-1.5 justify-center">
            <Trophy size={13} /> Top scores
          </div>
          {leaderboard.map((s, i) => (
            <div key={s.id} style={{ fontFamily: "Inter", color: INK }} className="flex justify-between text-xs py-0.5 max-w-[180px] mx-auto">
              <span>{i + 1}. {s.player_name}</span>
              <span style={{ fontFamily: "JetBrains Mono" }}>{s.score}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
    }
