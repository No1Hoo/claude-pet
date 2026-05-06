/**
 * Claude Pet Runtime - Renderer
 * Canvas-based spritesheet animation for Electron transparent window
 */

const canvas = document.getElementById('pet-canvas');
const ctx = canvas.getContext('2d');
const statusIndicator = document.getElementById('status-indicator');
const petContainer = document.getElementById('pet-container');

// Animation config
let animConfig = null;
let petManifest = null;
let spritesheetImage = null;

// Animation state
let currentState = 'idle';
let currentFrame = 0;
let animationTimer = null;
let lastDrawKey = '';
let isDragging = false;
let lastDragClientX = 0;
let dragStartX = 0;  // Store initial drag position for direction

// Canvas dimensions
const DISPLAY_WIDTH = 170;
const DISPLAY_HEIGHT = 185;

function loadSpritesheet(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Spritesheet load failed: ${src}`));
    img.src = src;
  });
}

// Load assets
async function loadAssets() {
  try {
    // Load animation config via IPC
    animConfig = await window.petAPI.loadAnimationConfig();
    if (!animConfig) {
      throw new Error('Failed to load animation config');
    }

    // Load pet manifest via IPC
    petManifest = await window.petAPI.loadPetManifest();
    if (!petManifest) {
      throw new Error('Failed to load pet manifest');
    }

    const spritesheetUrl = await window.petAPI.getSpritesheetUrl();
    if (!spritesheetUrl) {
      throw new Error('Failed to resolve spritesheet URL');
    }
    spritesheetImage = await loadSpritesheet(spritesheetUrl);

    // Set canvas size
    canvas.width = DISPLAY_WIDTH;
    canvas.height = DISPLAY_HEIGHT;

    // Disable smoothing for pixel art
    ctx.imageSmoothingEnabled = false;

    console.log('Assets loaded:', petManifest.displayName);
    console.log('Spritesheet:', spritesheetImage.width, 'x', spritesheetImage.height);

    drawStaticState(currentState);

    // Listen for IPC state changes
    window.petAPI.onStateChanged((state) => {
      if (state && state.state) {
        changeState(state.state);
      }
    });

  } catch (e) {
    console.error('Failed to load assets:', e);
    // Draw error state
    ctx.clearRect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);
    ctx.fillStyle = '#ff4444';
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Load Error', DISPLAY_WIDTH / 2, DISPLAY_HEIGHT / 2 - 10);
    ctx.font = '10px monospace';
    ctx.fillStyle = '#ff8888';
    const msg = e.message.length > 30 ? e.message.substring(0, 30) + '...' : e.message;
    ctx.fillText(msg, DISPLAY_WIDTH / 2, DISPLAY_HEIGHT / 2 + 10);
  }
}

function changeState(newState) {
  if (!animConfig || !animConfig.states[newState]) {
    console.warn('Unknown state:', newState);
    return;
  }
  const oldState = currentState;
  currentState = newState;
  currentFrame = 0;
  lastDrawKey = '';
  updateStatusDot(newState);
  if (!isDragging) {
    stopAnimationLoop();
    drawStaticState(newState);
  }
  // Show notification bubble on state change
  if (oldState !== newState) {
    const bubbleMessages = {
      // 基础状态
      idle: ['休息中...zzZ', '打个盹~', '待机模式', '等等我...'],
      running: ['工作中...', '处理任务中', '加油干！', '马上好！'],
      waiting: ['等待中...', '等我一下', '思考中...', '处理中...'],
      failed: ['遇到问题了', '出错啦！', '需要帮助', '糟糕...'],
      review: ['检查中...', '审核代码', '确认中...', '复查一下'],
      // 动作状态
      'running-right': ['往右跑~', '冲鸭！', '出发！'],
      'running-left': ['往左跑~', '撤退！', '退退退！'],
      waving: ['喵~ 你好呀！', '嗨！', '你好！', '喵喵~'],
      jumping: ['跳跃！', '蹦蹦！', '跳一跳！'],
      // 新增状态
      thinking: ['思考中...', '想想想...', '认真思考', '想想办法'],
      typing: ['打字中...', '输入中...', '敲代码~', '写作中...'],
      celebrating: ['太棒了！', '成功！', '完成啦！', '开心！'],
      sleeping: ['晚安~', '睡着了', '呼噜噜...', '休息时间'],
      excited: ['好兴奋！', '太棒啦！', '赞！', '冲！'],
      confused: ['有点懵', '啥？', '🤔', '等等...'],
      love: ['爱你哟~', '比心~', '❤️', '喜欢！'],
    };
    const messages = bubbleMessages[newState] || bubbleMessages[running] || [''];
    const msg = messages[Math.floor(Math.random() * messages.length)];
    if (msg) {
      showBubble(msg);
    }
  }
}

function updateStatusDot(state) {
  statusIndicator.className = 'status-dot';
  const classMap = {
    idle: 'status-idle',
    running: 'status-running',
    'running-right': 'status-running',
    'running-left': 'status-running',
    waiting: 'status-waiting',
    failed: 'status-failed',
    review: 'status-review',
    waving: 'status-waving',
    jumping: 'status-jumping',
    // 新增状态
    thinking: 'status-thinking',
    typing: 'status-typing',
    celebrating: 'status-celebrating',
    sleeping: 'status-sleeping',
    excited: 'status-excited',
    confused: 'status-confused',
    love: 'status-love',
  };
  statusIndicator.classList.add(classMap[state] || 'status-idle');
}

function startAnimationLoop() {
  if (animationTimer) {
    clearTimeout(animationTimer);
  }
  lastDrawKey = '';
  animate();
}

function stopAnimationLoop() {
  if (animationTimer) {
    clearTimeout(animationTimer);
    animationTimer = null;
  }
  currentFrame = 0;
  lastDrawKey = '';
}

function animate() {
  if (!isDragging) {
    return;
  }

  if (!spritesheetImage || !animConfig) {
    animationTimer = setTimeout(animate, 500);
    return;
  }

  const stateConfig = animConfig.states[currentState];
  if (!stateConfig) {
    animationTimer = setTimeout(animate, 500);
    return;
  }

  if (lastDrawKey) {
    currentFrame++;
  }
  if (currentFrame >= stateConfig.frames) {
    if (stateConfig.loop) {
      currentFrame = 0;
    } else if (stateConfig.after) {
      currentState = stateConfig.after;
      currentFrame = 0;
      updateStatusDot(currentState);
    } else {
      currentFrame = stateConfig.frames - 1;
    }
  }

  const activeConfig = animConfig.states[currentState] || stateConfig;
  const drawKey = `${currentState}:${currentFrame}`;
  if (drawKey !== lastDrawKey) {
    drawFrame(activeConfig, currentFrame);
    lastDrawKey = drawKey;
  }

  const nextDelay = Math.max(activeConfig.frameDurationMs || 150, 250);
  animationTimer = setTimeout(animate, nextDelay);
}

function drawFrame(stateConfig, frameIndex) {
  const { cellWidth, cellHeight } = animConfig;
  const row = stateConfig.row;

  const sx = frameIndex * cellWidth;
  const sy = row * cellHeight;

  ctx.clearRect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);

  ctx.drawImage(
    spritesheetImage,
    sx, sy, cellWidth, cellHeight,
    0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT
  );
}

function drawStaticState(state) {
  if (!spritesheetImage || !animConfig) {
    return;
  }
  const stateConfig = animConfig.states[state] || animConfig.states.idle;
  drawFrame(stateConfig, 0);
  lastDrawKey = `${state}:0`;
}

function startDrag(event) {
  if (event.button !== 0) return;
  isDragging = true;
  dragStartX = event.clientX;  // Store initial position
  lastDragClientX = event.clientX;
  petContainer.classList.add('dragging');
  currentState = 'running-right';
  currentFrame = 0;
  window.petAPI.dragStart();
  startAnimationLoop();
}

function moveDrag(event) {
  if (!isDragging) return;
  // Compare with INITIAL position, not last position - determines drag direction
  const direction = event.clientX < dragStartX ? 'running-left' : 'running-right';
  if (direction !== currentState) {
    currentState = direction;
    currentFrame = 0;
    lastDrawKey = '';
  }
  lastDragClientX = event.clientX;
  window.petAPI.dragMove();
}

function endDrag() {
  if (!isDragging) return;
  isDragging = false;
  petContainer.classList.remove('dragging');
  window.petAPI.dragEnd();
  stopAnimationLoop();
  currentState = 'idle';
  updateStatusDot(currentState);
  drawStaticState(currentState);
}

petContainer.addEventListener('mousedown', startDrag);
document.addEventListener('mousemove', moveDrag);
document.addEventListener('mouseup', endDrag);
document.addEventListener('mouseleave', endDrag);

// Single click - random reaction
petContainer.addEventListener('click', (e) => {
  if (isDragging) return;
  const reactions = ['waving', 'jumping', 'excited', 'love'];
  const reaction = reactions[Math.floor(Math.random() * reactions.length)];
  // Random bubble messages for click reactions
  const clickBubbles = {
    waving: ['喵~ 你好呀！', '嗨！', '你好！', '喵喵~', '想我了？'],
    jumping: ['蹦蹦！', '跳一跳！', '好开心！', '活力满满！'],
    excited: ['太棒啦！', '冲！', '赞赞赞！', '开心！'],
    love: ['爱你哟~', '比心~', '❤️', '喜欢！', '么么哒~'],
  };
  const bubbles = clickBubbles[reaction] || ['你好呀！'];
  const bubbleMsg = bubbles[Math.floor(Math.random() * bubbles.length)];

  if (animConfig.states[reaction]) {
    currentState = reaction;
    currentFrame = 0;
    lastDrawKey = '';
    updateStatusDot(currentState);
    stopAnimationLoop();
    showBubble(bubbleMsg);
    const stateConfig = animConfig.states[reaction];
    const frameDuration = stateConfig.frameDurationMs || 150;
    let frame = 0;

    function reactStep() {
      if (frame >= stateConfig.frames) {
        currentState = 'idle';
        updateStatusDot(currentState);
        drawStaticState(currentState);
        return;
      }
      drawFrame(stateConfig, frame);
      lastDrawKey = `${reaction}:${frame}`;
      frame++;
      animationTimer = setTimeout(reactStep, frameDuration);
    }
    reactStep();
  }
});

// Double-click to wave
petContainer.addEventListener('dblclick', () => {
  if (isDragging) return;
  currentState = 'waving';
  currentFrame = 0;
  lastDrawKey = '';
  updateStatusDot(currentState);
  stopAnimationLoop();
  showBubble('喵~ 你好呀！');

  // Animate through waving frames then return to idle
  const stateConfig = animConfig.states.waving;
  const frameDuration = stateConfig.frameDurationMs || 150;
  let frame = 0;

  function waveStep() {
    if (frame >= stateConfig.frames) {
      // Waving finished, return to idle
      currentState = 'idle';
      updateStatusDot(currentState);
      drawStaticState(currentState);
      return;
    }
    drawFrame(stateConfig, frame);
    lastDrawKey = `waving:${frame}`;
    frame++;
    animationTimer = setTimeout(waveStep, frameDuration);
  }

  waveStep();
});

// Notification bubble (inside window, top area)
const bubble = document.createElement('div');
bubble.id = 'notification-bubble';
bubble.style.cssText = 'position:absolute;top:4px;left:50%;transform:translateX(-50%);background:white;border-radius:8px;padding:4px 10px;font-size:11px;color:#1a1a2e;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.15);opacity:0;transition:opacity 0.2s;pointer-events:none;z-index:10;border:1px solid #e2e8f0;';
petContainer.appendChild(bubble);

function showBubble(text) {
  bubble.textContent = text;
  bubble.style.opacity = '1';
  clearTimeout(bubble._hideTimer);
  bubble._hideTimer = setTimeout(() => {
    bubble.style.opacity = '0';
  }, 2000);
}

// Right-click context menu
document.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

// Init
loadAssets();
