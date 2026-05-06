const fs = require('fs');
const path = require('path');
const os = require('os');

const PET_DIR = path.join(os.homedir(), '.claude', 'claude-pet');
const STATE_PATH = path.join(PET_DIR, 'state.json');
const VALID_STATES = new Set([
  'idle',
  'running',
  'running-right',
  'running-left',
  'waiting',
  'failed',
  'review',
  'waving',
  'jumping',
]);

function ensureDir() {
  if (!fs.existsSync(PET_DIR)) {
    fs.mkdirSync(PET_DIR, { recursive: true });
  }
}

function getStatePath() {
  return STATE_PATH;
}

function readState() {
  try {
    if (fs.existsSync(STATE_PATH)) {
      const data = fs.readFileSync(STATE_PATH, 'utf-8');
      const state = JSON.parse(data);
      if (state && VALID_STATES.has(state.state)) {
        return state;
      }
    }
  } catch (e) {
    console.error('Failed to read state:', e);
  }
  return { state: 'idle', updatedAt: Date.now(), message: '', source: '' };
}

function writeState(nextState) {
  try {
    if (!VALID_STATES.has(nextState)) {
      return false;
    }
    ensureDir();
    const previous = readState();
    if (
      previous.state === nextState &&
      Date.now() - (previous.updatedAt || 0) < 500
    ) {
      return true;
    }
    const state = {
      state: nextState,
      updatedAt: Date.now(),
      message: '',
      source: 'claude-code-hook',
    };
    fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2), 'utf-8');
    return true;
  } catch (e) {
    console.error('Failed to write state:', e);
    return false;
  }
}

module.exports = { getStatePath, readState, writeState, VALID_STATES };
