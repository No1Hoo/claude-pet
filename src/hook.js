// Hook script: reads Claude Code hook events from stdin and writes to state.json
const fs = require('fs');
const path = require('path');
const os = require('os');

const { writeState, VALID_STATES } = require('./state');

const LOG_PATH = path.join(os.homedir(), '.claude', 'claude-pet', 'logs', 'hook.log');

function log(message) {
  try {
    const logDir = path.dirname(LOG_PATH);
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
    const timestamp = new Date().toISOString();
    fs.appendFileSync(LOG_PATH, `[${timestamp}] ${message}\n`, 'utf-8');
  } catch (e) {
    // Silently ignore logging errors
  }
}

// Map Claude Code hook events to pet states
const EVENT_MAP = {
  SessionStart: 'idle',
  UserPromptSubmit: 'running',
  PreToolUse: 'typing',
  PostToolUse: 'review',
  PostToolUseFailure: 'failed',
  Notification: 'waiting',
  Stop: 'review',
  StopFailure: 'failed',
  SubagentStart: 'running',
  SubagentStop: 'review',
  TaskCreated: 'thinking',
  TaskCompleted: 'celebrating',
  SessionEnd: 'sleeping',
  Thinking: 'thinking',
};

function getCliState(args) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--state') {
      return args[i + 1] || '';
    }
    if (arg.startsWith('--state=')) {
      return arg.slice('--state='.length);
    }
  }
  return '';
}

// Check if input is from CLI flag
const args = process.argv.slice(2);
const cliState = getCliState(args);

if (cliState) {
  if (!VALID_STATES.has(cliState)) {
    log(`CLI ignored invalid state: ${cliState}`);
    process.exit(0);
  }
  if (writeState(cliState)) {
    log(`CLI set state: ${cliState}`);
  }
  process.exit(0);
}

// Read from stdin (Claude Code hook)
let inputData = '';

process.stdin.on('data', (chunk) => {
  inputData += chunk.toString();
});

process.stdin.on('end', () => {
  try {
    if (!inputData.trim()) {
      process.exit(0);
      return;
    }

    const event = JSON.parse(inputData);
    const eventName = event.hook_event_name || event.hookEventName || event.event || '';

    if (!eventName) {
      log('No hook_event_name found, ignoring');
      process.exit(0);
      return;
    }

    let petState = EVENT_MAP[eventName];

    // Special handling for Notification events
    if (eventName === 'Notification' && petState === 'waiting') {
      const notifType = event.type || '';
      if (notifType === 'idle_prompt') {
        petState = 'waving';
      }
      // Other notifications stay as 'waiting'
    }

    if (petState) {
      if (writeState(petState)) {
        log(`Hook: ${eventName} -> pet state: ${petState}`);
      } else {
        log(`Hook: ${eventName} -> invalid pet state: ${petState}`);
      }
    } else {
      log(`Hook: ${eventName} -> no mapping, ignoring`);
    }

    process.exit(0);
  } catch (e) {
    log(`Error processing hook: ${e.message}`);
    process.exit(0); // Don't block Claude Code even on error
  }
});

process.stdin.on('error', () => {
  process.exit(0);
});
