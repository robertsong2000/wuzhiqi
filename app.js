const SIZE = 15;
const EMPTY = "";
const BLACK = "black";
const WHITE = "white";
const HUMAN = BLACK;
const COMPUTER = WHITE;
const AI_DELAY = 260;
const STAR_POINTS = [
  [3, 3],
  [3, 11],
  [7, 7],
  [11, 3],
  [11, 11],
];

const state = {
  board: Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY)),
  current: BLACK,
  history: [],
  winner: EMPTY,
  thinking: false,
  aiTimer: 0,
  scores: {
    [BLACK]: 0,
    [WHITE]: 0,
  },
};

const boardEl = document.querySelector("#board");
const statusText = document.querySelector("#statusText");
const helperText = document.querySelector("#helperText");
const turnText = document.querySelector("#turnText");
const turnPill = document.querySelector("#turnPill");
const undoBtn = document.querySelector("#undoBtn");
const restartBtn = document.querySelector("#restartBtn");
const musicBtn = document.querySelector("#musicBtn");
const moveList = document.querySelector("#moveList");
const moveCount = document.querySelector("#moveCount");
const blackScore = document.querySelector("#blackScore");
const whiteScore = document.querySelector("#whiteScore");
const music = {
  context: null,
  gain: null,
  timer: 0,
  playing: false,
  noteIndex: 0,
  notes: [196, 220, 246.94, 293.66, 329.63, 293.66, 246.94, 220],
};

function buildBoard() {
  boardEl.innerHTML = "";

  STAR_POINTS.forEach(([row, col]) => {
    const star = document.createElement("span");
    star.className = "star";
    star.style.left = `${(col / (SIZE - 1)) * 100}%`;
    star.style.top = `${(row / (SIZE - 1)) * 100}%`;
    boardEl.appendChild(star);
  });

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const point = document.createElement("button");
      point.type = "button";
      point.className = "point";
      point.dataset.row = String(row);
      point.dataset.col = String(col);
      point.style.left = `${(col / (SIZE - 1)) * 100}%`;
      point.style.top = `${(row / (SIZE - 1)) * 100}%`;
      point.setAttribute("role", "gridcell");
      point.setAttribute("aria-label", `${row + 1} 行 ${col + 1} 列`);
      point.addEventListener("click", () => placeStone(row, col));
      boardEl.appendChild(point);
    }
  }
}

function placeStone(row, col) {
  if (
    state.winner ||
    state.thinking ||
    state.current !== HUMAN ||
    state.board[row][col] !== EMPTY
  ) {
    return;
  }

  playMove(row, col, HUMAN);

  if (!state.winner && state.history.length < SIZE * SIZE) {
    state.thinking = true;
    render();
    state.aiTimer = window.setTimeout(computerMove, AI_DELAY);
  }
}

function playMove(row, col, color) {
  state.board[row][col] = color;
  state.history.push({ row, col, color });

  const line = getWinningLine(row, col, color);
  if (line.length >= 5) {
    state.winner = color;
    state.scores[color] += 1;
  } else {
    state.current = color === BLACK ? WHITE : BLACK;
  }
  render(line);
}

function getWinningLine(row, col, color) {
  const directions = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (const [rowStep, colStep] of directions) {
    const line = [
      ...collect(row, col, color, -rowStep, -colStep).reverse(),
      { row, col },
      ...collect(row, col, color, rowStep, colStep),
    ];

    if (line.length >= 5) {
      return line;
    }
  }

  return [];
}

function collect(row, col, color, rowStep, colStep) {
  const stones = [];
  let nextRow = row + rowStep;
  let nextCol = col + colStep;

  while (
    nextRow >= 0 &&
    nextRow < SIZE &&
    nextCol >= 0 &&
    nextCol < SIZE &&
    state.board[nextRow][nextCol] === color
  ) {
    stones.push({ row: nextRow, col: nextCol });
    nextRow += rowStep;
    nextCol += colStep;
  }

  return stones;
}

function undoMove() {
  if (state.history.length === 0 || state.thinking) {
    return;
  }

  if (state.winner) {
    state.scores[state.winner] = Math.max(0, state.scores[state.winner] - 1);
  }

  const steps = state.history.at(-1)?.color === COMPUTER ? 2 : 1;
  for (let index = 0; index < steps; index += 1) {
    const last = state.history.pop();
    if (!last) {
      break;
    }
    state.board[last.row][last.col] = EMPTY;
  }

  state.current = HUMAN;
  state.winner = EMPTY;
  render();
}

function restartGame() {
  window.clearTimeout(state.aiTimer);
  state.board = Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
  state.current = BLACK;
  state.history = [];
  state.winner = EMPTY;
  state.thinking = false;
  render();
}

function computerMove() {
  if (state.winner || state.current !== COMPUTER) {
    state.thinking = false;
    render();
    return;
  }

  const move = chooseComputerMove();
  state.thinking = false;

  if (move) {
    playMove(move.row, move.col, COMPUTER);
  } else {
    render();
  }
}

function chooseComputerMove() {
  const emptyPoints = getEmptyPoints();
  if (emptyPoints.length === 0) {
    return null;
  }

  const winningMove = findWinningMove(COMPUTER, emptyPoints);
  if (winningMove) {
    return winningMove;
  }

  const blockingMove = findWinningMove(HUMAN, emptyPoints);
  if (blockingMove) {
    return blockingMove;
  }

  const center = Math.floor(SIZE / 2);
  let bestMove = null;
  let bestScore = -Infinity;

  for (const point of emptyPoints) {
    const attack = scorePoint(point.row, point.col, COMPUTER);
    const defense = scorePoint(point.row, point.col, HUMAN);
    const centerBias = 18 - Math.abs(point.row - center) - Math.abs(point.col - center);
    const score = attack * 1.08 + defense * 1.18 + centerBias;

    if (score > bestScore) {
      bestScore = score;
      bestMove = point;
    }
  }

  return bestMove;
}

function findWinningMove(color, candidates = getEmptyPoints()) {
  for (const point of candidates) {
    if (wouldWin(point.row, point.col, color)) {
      return point;
    }
  }

  return null;
}

function wouldWin(row, col, color) {
  if (state.board[row][col] !== EMPTY) {
    return false;
  }

  state.board[row][col] = color;
  const isWinning = getWinningLine(row, col, color).length >= 5;
  state.board[row][col] = EMPTY;
  return isWinning;
}

function getEmptyPoints() {
  const points = [];
  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      if (state.board[row][col] === EMPTY && hasNeighbor(row, col)) {
        points.push({ row, col });
      }
    }
  }

  return points.length > 0 ? points : [{ row: 7, col: 7 }];
}

function hasNeighbor(row, col) {
  if (state.history.length === 0) {
    return row === 7 && col === 7;
  }

  for (let rowOffset = -2; rowOffset <= 2; rowOffset += 1) {
    for (let colOffset = -2; colOffset <= 2; colOffset += 1) {
      if (rowOffset === 0 && colOffset === 0) {
        continue;
      }
      const nextRow = row + rowOffset;
      const nextCol = col + colOffset;
      if (
        nextRow >= 0 &&
        nextRow < SIZE &&
        nextCol >= 0 &&
        nextCol < SIZE &&
        state.board[nextRow][nextCol] !== EMPTY
      ) {
        return true;
      }
    }
  }
  return false;
}

function scorePoint(row, col, color) {
  const directions = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  let strongThreats = 0;
  let openThrees = 0;

  const total = directions.reduce((sum, [rowStep, colStep]) => {
    const forward = countDirection(row, col, color, rowStep, colStep);
    const backward = countDirection(row, col, color, -rowStep, -colStep);
    const count = forward.count + backward.count + 1;
    const openEnds = forward.open + backward.open;
    const shapeScore = Math.max(
      scoreShape(count, openEnds),
      scorePattern(row, col, color, rowStep, colStep),
    );

    if (shapeScore >= 50_000) {
      strongThreats += 1;
    }
    if (shapeScore >= 9_000) {
      openThrees += 1;
    }

    return sum + shapeScore;
  }, 0);

  if (strongThreats >= 2) {
    return total + 180_000;
  }
  if (openThrees >= 2) {
    return total + 32_000;
  }

  return total;
}

function countDirection(row, col, color, rowStep, colStep) {
  let count = 0;
  let nextRow = row + rowStep;
  let nextCol = col + colStep;

  while (
    nextRow >= 0 &&
    nextRow < SIZE &&
    nextCol >= 0 &&
    nextCol < SIZE &&
    state.board[nextRow][nextCol] === color
  ) {
    count += 1;
    nextRow += rowStep;
    nextCol += colStep;
  }

  const open =
    nextRow >= 0 &&
    nextRow < SIZE &&
    nextCol >= 0 &&
    nextCol < SIZE &&
    state.board[nextRow][nextCol] === EMPTY
      ? 1
      : 0;

  return { count, open };
}

function scoreShape(count, openEnds) {
  if (count >= 5) return 1_000_000;
  if (count === 4 && openEnds === 2) return 120_000;
  if (count === 4 && openEnds === 1) return 28_000;
  if (count === 3 && openEnds === 2) return 9_000;
  if (count === 3 && openEnds === 1) return 1_200;
  if (count === 2 && openEnds === 2) return 500;
  if (count === 2 && openEnds === 1) return 90;
  if (count === 1 && openEnds === 2) return 24;
  return 4;
}

function scorePattern(row, col, color, rowStep, colStep) {
  const line = getPatternLine(row, col, color, rowStep, colStep);
  const patterns = [
    { regex: /XXXXX/, score: 1_000_000 },
    { regex: /_XXXX_/, score: 260_000 },
    { regex: /XXXX_|XXX_X|XX_XX|X_XXX|_XXXX/, score: 54_000 },
    { regex: /_XXX_|_XX_X_|_X_XX_/, score: 12_000 },
    { regex: /_XX_|_X_X_/, score: 900 },
  ];

  return patterns.find(({ regex }) => regex.test(line))?.score ?? 0;
}

function getPatternLine(row, col, color, rowStep, colStep) {
  const opponent = color === BLACK ? WHITE : BLACK;
  let line = "";

  for (let offset = -4; offset <= 4; offset += 1) {
    const nextRow = row + rowStep * offset;
    const nextCol = col + colStep * offset;

    if (offset === 0) {
      line += "X";
    } else if (nextRow < 0 || nextRow >= SIZE || nextCol < 0 || nextCol >= SIZE) {
      line += "O";
    } else if (state.board[nextRow][nextCol] === color) {
      line += "X";
    } else if (state.board[nextRow][nextCol] === opponent) {
      line += "O";
    } else {
      line += "_";
    }
  }

  return line;
}

function render(winningLine = []) {
  const winningMap = new Set(winningLine.map(({ row, col }) => `${row}-${col}`));

  document.querySelectorAll(".point").forEach((point) => {
    const row = Number(point.dataset.row);
    const col = Number(point.dataset.col);
    const color = state.board[row][col];
    const existingStone = point.querySelector(".stone");
    point.classList.toggle("occupied", Boolean(color));
    point.classList.toggle("locked", Boolean(state.winner));
    point.disabled = Boolean(state.winner) || Boolean(color) || state.thinking || state.current !== HUMAN;

    if (color) {
      const needsNewStone = !existingStone || !existingStone.classList.contains(color);
      const stone = needsNewStone ? document.createElement("span") : existingStone;

      if (needsNewStone) {
        stone.className = `stone ${color} placed`;
        point.replaceChildren(stone);
        window.setTimeout(() => stone.classList.remove("placed"), 180);
      } else {
        stone.className = `stone ${color}`;
      }

      if (winningMap.has(`${row}-${col}`)) {
        stone.classList.add("win");
      }
      point.setAttribute("aria-label", `${row + 1} 行 ${col + 1} 列，${color === BLACK ? "黑棋" : "白棋"}`);
    } else {
      if (existingStone) {
        point.replaceChildren();
      }
      point.setAttribute("aria-label", `${row + 1} 行 ${col + 1} 列，空位`);
    }
  });

  const currentName = state.current === HUMAN ? "玩家" : "电脑";
  const winnerName = state.winner === HUMAN ? "玩家" : "电脑";

  if (state.winner) {
    statusText.textContent = `${winnerName}获胜`;
    helperText.textContent = "胜利五子已高亮，可以重开或悔棋回到上一手。";
    turnText.textContent = "对局结束";
  } else if (state.thinking) {
    statusText.textContent = "电脑思考中";
    helperText.textContent = "电脑正在选择白棋落点。";
    turnText.textContent = "电脑回合";
  } else if (state.history.length === SIZE * SIZE) {
    statusText.textContent = "平局";
    helperText.textContent = "棋盘已经下满，可以重开再来一局。";
    turnText.textContent = "棋盘已满";
  } else {
    statusText.textContent = `${currentName}落子`;
    helperText.textContent = currentName === "玩家"
      ? `第 ${state.history.length + 1} 手，点击棋盘交叉点落黑棋。`
      : "电脑执白棋，会自动落子。";
    turnText.textContent = currentName === "玩家" ? "玩家回合" : "电脑回合";
  }

  turnPill.querySelector(".stone-mini").className = `stone-mini ${state.current}`;
  undoBtn.disabled = state.history.length === 0 || state.thinking;
  blackScore.textContent = String(state.scores[BLACK]);
  whiteScore.textContent = String(state.scores[WHITE]);
  moveCount.textContent = `${state.history.length} 手`;
  renderHistory();
}

function renderHistory() {
  moveList.innerHTML = "";
  state.history
    .slice()
    .reverse()
    .forEach((move, index) => {
      const item = document.createElement("li");
      const moveNumber = state.history.length - index;
      const colorName = move.color === HUMAN ? "玩家黑棋" : "电脑白棋";
      item.textContent = `${moveNumber}. ${colorName}：${move.row + 1} 行 ${move.col + 1} 列`;
      moveList.appendChild(item);
    });
}

function toggleMusic() {
  if (music.playing) {
    stopMusic();
  } else {
    startMusic();
  }
}

function startMusic() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    musicBtn.textContent = "禅音不可用";
    musicBtn.disabled = true;
    return;
  }

  if (!music.context) {
    music.context = new AudioContext();
    music.gain = music.context.createGain();
    music.gain.gain.value = 0.075;
    music.gain.connect(music.context.destination);
  }

  music.context.resume();
  music.playing = true;
  musicBtn.textContent = "禅音：开";
  musicBtn.setAttribute("aria-pressed", "true");
  playAmbientNote();
}

function stopMusic() {
  window.clearTimeout(music.timer);
  music.playing = false;
  musicBtn.textContent = "禅音：关";
  musicBtn.setAttribute("aria-pressed", "false");
}

function playAmbientNote() {
  if (!music.playing || !music.context || !music.gain) {
    return;
  }

  const now = music.context.currentTime;
  const frequency = music.notes[music.noteIndex % music.notes.length];
  music.noteIndex += 1;

  const tone = music.context.createOscillator();
  const toneGain = music.context.createGain();
  const breath = music.context.createOscillator();
  const breathGain = music.context.createGain();

  tone.type = "sine";
  tone.frequency.value = frequency;
  toneGain.gain.setValueAtTime(0, now);
  toneGain.gain.linearRampToValueAtTime(0.18, now + 0.8);
  toneGain.gain.exponentialRampToValueAtTime(0.001, now + 4.8);

  breath.type = "triangle";
  breath.frequency.value = frequency / 2;
  breathGain.gain.setValueAtTime(0, now);
  breathGain.gain.linearRampToValueAtTime(0.05, now + 1.1);
  breathGain.gain.exponentialRampToValueAtTime(0.001, now + 5.2);

  tone.connect(toneGain).connect(music.gain);
  breath.connect(breathGain).connect(music.gain);
  tone.start(now);
  breath.start(now);
  tone.stop(now + 5);
  breath.stop(now + 5.4);

  music.timer = window.setTimeout(playAmbientNote, 3600);
}

undoBtn.addEventListener("click", undoMove);
restartBtn.addEventListener("click", restartGame);
musicBtn.addEventListener("click", toggleMusic);

buildBoard();
render();
