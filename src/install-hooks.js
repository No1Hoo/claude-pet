// Install Claude Code hooks into ~/.claude/settings.json
const fs = require('fs');
const path = require('path');
const os = require('os');

const SETTINGS_PATH = path.join(os.homedir(), '.claude', 'settings.json');
const ABSOLUTE_HOOK_PATH = path.resolve(__dirname, 'hook.js');

// Hook events to configure
const HOOK_EVENTS = [
  'SessionStart',
  'UserPromptSubmit',
  'PreToolUse',
  'PostToolUse',
  'PostToolUseFailure',
  'Notification',
  'Stop',
  'StopFailure',
  'SubagentStart',
  'SubagentStop',
];

function installHooks() {
  console.log('Installing Claude Pet hooks...');

  // Read existing settings
  let settings = {};
  if (fs.existsSync(SETTINGS_PATH)) {
    try {
      settings = JSON.parse(fs.readFileSync(SETTINGS_PATH, 'utf-8'));
      console.log('Found existing settings.json');
    } catch (e) {
      console.error('Error reading settings.json:', e);
      console.log('Creating new settings.json');
    }
  }

  // Backup existing settings
  if (fs.existsSync(SETTINGS_PATH)) {
    const backupName = `settings.json.backup-${new Date().toISOString().replace(/[:.]/g, '')}`;
    const backupPath = path.join(os.homedir(), '.claude', backupName);
    fs.copyFileSync(SETTINGS_PATH, backupPath);
    console.log(`Backed up to: ${backupPath}`);
  }

  // Ensure hooks object exists
  if (!settings.hooks) {
    settings.hooks = {};
  }

  // Add our hooks without overwriting existing ones
  for (const event of HOOK_EVENTS) {
    if (!settings.hooks[event]) {
      settings.hooks[event] = [];
    }

    // Check if our hook is already registered
    const alreadyRegistered = settings.hooks[event].some(h =>
      h.hooks && h.hooks.some(inner =>
        inner.command && inner.command.includes('claude-pet-runtime')
      )
    );

    if (!alreadyRegistered) {
      settings.hooks[event].push({
        matcher: '',
        hooks: [
          {
            type: 'command',
            command: `node "${ABSOLUTE_HOOK_PATH}"`,
          },
        ],
      });
      console.log(`  Added hook: ${event}`);
    } else {
      console.log(`  Hook already exists: ${event}`);
    }
  }

  // Write back
  const dir = path.dirname(SETTINGS_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2), 'utf-8');
  console.log('Hooks installed successfully!');
  console.log('Restart Claude Code for changes to take effect.');
}

installHooks();
