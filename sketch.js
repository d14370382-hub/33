// ==========================================
// 遊戲參數設定
// ==========================================
let cols = 101; // 必須是奇數
let rows = 101; 
let tileSize;   // 改為動態計算
let viewDistance = 12; 
let minimapScale = 2; 

let grid = []; 
let discoveredGrid = []; 
let player, goal;
let enemies = []; 
let bullets = []; 
let gameState = "PLAYING";
let lastDir = { dx: 0, dy: 1 }; 
let showMinimap = false; 

function setup() {
  // 1. 根據螢幕大小動態計算格子尺寸（保留 20 像素的邊距讓畫面不貼邊）
  calculateTileSize();
  
  // 2. 建立剛好符合迷宮大小的畫布
  createCanvas(cols * tileSize, rows * tileSize);
  
  generateNewMaze();
}

function draw() {
  background(5); 

  if (gameState === "PLAYING") {
    revealFog();    
    updateBullets(); 
    updateEnemies(); 
  }

  // 1. 繪製主迷宮視角
  drawMainView();

  // 2. 繪製子彈、小怪與玩家
  drawBullets();
  drawEnemies();
  drawPlayer();

  // 3. 繪製左上角即時小地圖
  if (showMinimap) {
    drawMinimap();
  } else {
    fill(255, 100);
    textSize(max(10, tileSize * 1.5)); // 文字大小也隨螢幕縮放
    textAlign(LEFT);
    text("按 [2] 開啟小地圖", 10, 20);
  }

  // 4. 遊戲結束畫面
  if (gameState === "WIN") showOverlay("👑 傳奇獵手！成功抵達終點\n按 R 重新開始");
  if (gameState === "LOSE") showOverlay("💀 你消失在迷霧中...\n按 R 重啟挑戰");
}

// --- 【新增】當瀏覽器視窗大小改變時，自動重新計算並調整遊戲大小 ---
function windowResized() {
  calculateTileSize();
  resizeCanvas(cols * tileSize, rows * tileSize);
}

// --- 【新增】計算 Tile Size 的核心邏輯 ---
function calculateTileSize() {
  // 取視窗寬度或高度的最小值，減去邊距後除以迷宮格數
  let maxW = windowWidth - 20;
  let maxH = windowHeight - 20;
  tileSize = min(maxW / cols, maxH / rows);
  
  // 限制最低像素，避免格子小到看不見
  if (tileSize < 3) tileSize = 3; 
}

// ==========================================
// 核心系統：戰爭迷霧與小地圖
// ==========================================
function revealFog() {
  for (let i = player.y - viewDistance; i <= player.y + viewDistance; i++) {
    for (let j = player.x - viewDistance; j <= player.x + viewDistance; j++) {
      if (j >= 0 && j < cols && i >= 0 && i < rows) {
        if (dist(player.x, player.y, j, i) < viewDistance) {
          discoveredGrid[i][j] = 1;
        }
      }
    }
  }
}

function drawMinimap() {
  push();
  translate(10, 10);
  fill(0, 180);
  stroke(255, 80);
  rect(0, 0, cols * minimapScale, rows * minimapScale);
  noStroke();
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      if (discoveredGrid[i][j] === 1) {
        if (grid[i][j] === 1) fill(60);
        else if (j === goal.x && i === goal.y) fill(0, 255, 0);
        else fill(150);
        rect(j * minimapScale, i * minimapScale, minimapScale, minimapScale);
      }
    }
  }
  fill(0, 255, 255);
  rect(player.x * minimapScale, player.y * minimapScale, minimapScale, minimapScale);
  fill(255, 0, 0);
  for (let en of enemies) {
    if (dist(player.x, player.y, en.x, en.y) < viewDistance) {
      rect(en.x * minimapScale, en.y * minimapScale, minimapScale, minimapScale);
    }
  }
  pop();
}

// ==========================================
// 控制邏輯：按鍵監聽
// ==========================================
function keyPressed() {
  if (key === 'r' || key === 'R') generateNewMaze();
  if (key === '2') showMinimap = !showMinimap;

  if (gameState !== "PLAYING") return;

  let nx = player.x, ny = player.y;
  if (keyCode === UP_ARROW || key === 'w' || key === 'W') { ny--; lastDir = {dx: 0, dy: -1}; }
  else if (keyCode === DOWN_ARROW || key === 's' || key === 'S') { ny++; lastDir = {dx: 0, dy: 1}; }
  else if (keyCode === LEFT_ARROW || key === 'a' || key === 'A') { nx--; lastDir = {dx: -1, dy: 0}; }
  else if (keyCode === RIGHT_ARROW || key === 'd' || key === 'D') { nx++; lastDir = {dx: 1, dy: 0}; }
  
  if (key === '1') {
    bullets.push({ x: player.x, y: player.y, vx: lastDir.dx, vy: lastDir.dy });
  }

  if (canPass(nx, ny)) {
    player.x = nx; player.y = ny;
    if (player.x === goal.x && player.y === goal.y) gameState = "WIN";
  }
  return false; 
}

// ==========================================
// 其他後台邏輯 (迷宮生成、AI、碰撞等)
// ==========================================
function generateNewMaze() {
  grid = Array.from({ length: rows }, () => Array(cols).fill(1));
  discoveredGrid = Array.from({ length: rows }, () => Array(cols).fill(0));
  bullets = [];
  carvePassage(1, 1);
  player = { x: 1, y: 1 };
  let potentialGoal;
  do {
    potentialGoal = { x: floor(random(1, cols-1)), y: floor(random(1, rows-1)) };
  } while (grid[potentialGoal.y][potentialGoal.x] !== 0 || dist(potentialGoal.x, potentialGoal.y, player.x, player.y) < 60);
  goal = potentialGoal;
  enemies = [];
  while (enemies.length < 20) {
    let ex = floor(random(cols)), ey = floor(random(rows));
    if (grid[ey][ex] === 0 && dist(ex, ey, player.x, player.y) > 30) {
      enemies.push({ x: ex, y: ey, dx: 1, dy: 0 });
    }
  }
  gameState = "PLAYING";
}

function carvePassage(cx, cy) {
  grid[cy][cx] = 0;
  let dirs = [[0, -2], [0, 2], [-2, 0], [2, 0]].sort(() => Math.random() - 0.5);
  for (let [dx, dy] of dirs) {
    let nx = cx + dx, ny = cy + dy;
    if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && grid[ny][nx] === 1) {
      grid[cy + dy / 2][cx + dx / 2] = 0;
      carvePassage(nx, ny);
    }
  }
}

function updateBullets() {
  for (let i = bullets.length - 1; i >= 0; i--) {
    let b = bullets[i];
    b.x += b.vx * 0.4; b.y += b.vy * 0.4;
    let gx = floor(b.x), gy = floor(b.y);
    if (!canPass(gx, gy)) { bullets.splice(i, 1); continue; }
    for (let j = enemies.length - 1; j >= 0; j--) {
      if (dist(b.x, b.y, enemies[j].x, enemies[j].y) < 1.2) {
        enemies.splice(j, 1); bullets.splice(i, 1); break;
      }
    }
  }
}

function updateEnemies() {
  if (frameCount % 8 === 0) { 
    for (let en of enemies) {
      let nx = en.x + en.dx, ny = en.y + en.dy;
      if (!canPass(nx, ny) || random(1) < 0.15) {
        let possible = [[0,1],[0,-1],[1,0],[-1,0]].filter(d => canPass(en.x+d[0], en.y+d[1]));
        if (possible.length > 0) {
          let nd = random(possible);
          en.dx = nd[0]; en.dy = nd[1];
        }
      }
      if (canPass(en.x + en.dx, en.y + en.dy)) { en.x += en.dx; en.y += en.dy; }
      if (en.x === player.x && en.y === player.y) gameState = "LOSE";
    }
  }
}

function canPass(nx, ny) {
  if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) return false;
  return grid[ny][nx] !== 1;
}

function drawMainView() {
  let startCol = max(0, floor(player.x - viewDistance));
  let endCol = min(cols, ceil(player.x + viewDistance));
  let startRow = max(0, floor(player.y - viewDistance));
  let endRow = min(rows, ceil(player.y + viewDistance));
  for (let i = startRow; i < endRow; i++) {
    for (let j = startCol; j < endCol; j++) {
      let d = dist(player.x, player.y, j, i);
      if (d < viewDistance) {
        let brightness = map(d, 0, viewDistance, 255, 0);
        if (grid[i][j] === 1) fill(35, 35, 45, brightness);
        else if (i === goal.y && j === goal.x) fill(0, 255, 0, brightness);
        else fill(230, brightness);
        noStroke();
        rect(j * tileSize, i * tileSize, tileSize, tileSize);
      }
    }
  }
  if (dist(player.x, player.y, goal.x, goal.y) >= viewDistance) {
    fill(0, 255, 0, 30);
    rect(goal.x * tileSize, goal.y * tileSize, tileSize, tileSize);
  }
}

function drawBullets() {
  fill(255, 255, 0);
  for (let b of bullets) {
    if (dist(player.x, player.y, b.x, b.y) < viewDistance) ellipse(b.x * tileSize + tileSize/2, b.y * tileSize + tileSize/2, max(3, tileSize/2));
  }
}

function drawEnemies() {
  for (let en of enemies) {
    let d = dist(player.x, player.y, en.x, en.y);
    if (d < viewDistance) {
      fill(255, 0, 0, map(d, 0, viewDistance, 255, 0));
      rect(en.x * tileSize, en.y * tileSize, tileSize, tileSize);
    }
  }
}

function drawPlayer() {
  fill(0, 255, 255);
  rect(player.x * tileSize, player.y * tileSize, tileSize, tileSize);
}

function showOverlay(txt) {
  fill(0, 230); rect(0, 0, width, height);
  fill(255); textAlign(CENTER, CENTER); textSize(max(16, tileSize * 3));
  text(txt, width / 2, height / 2);
}