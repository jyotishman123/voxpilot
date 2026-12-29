const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const { exec } = require('child_process');
const fs = require('fs/promises');
const os = require('os');
const OpenAI = require('openai');

const full = p => path.resolve(os.homedir(), p);

const tool = (name, description, arg) => ({
  type: 'function', name, description, strict: true,
  parameters: { type: 'object', properties: { [arg]: { type: 'string' } },
    required: [arg], additionalProperties: false }
});
const tools = [
  tool('open_path', 'Open a file or folder', 'path'),
  tool('create_folder', 'Create a folder', 'path'),
  tool('run_command', 'Run a Windows cmd command, e.g. to open apps', 'command')
];

async function confirm(text) {
  const r = await dialog.showMessageBox({ message: 'Allow this?', detail: text,
    buttons: ['No', 'Yes'], defaultId: 0, cancelId: 0 });
  return r.response === 1;
}

async function runTool(name, a) {
  if (name === 'create_folder') {
    await fs.mkdir(full(a.path), { recursive: true });
    return 'Created ' + full(a.path);
  }
  if (!await confirm(a.command || full(a.path))) return 'User said no';
  if (name === 'open_path') return (await shell.openPath(full(a.path))) || 'Opened';
  return new Promise(done => exec(a.command, { cwd: os.homedir(), timeout: 30000 },
    (err, out, errOut) => done(err ? errOut || err.message : out || 'Done')));
}



ipcMain.handle('voice', async (event, audio) => {
  const client = new OpenAI();
  const { text } = await client.audio.transcriptions.create({
    model: 'gpt-transcribe',
    file: await OpenAI.toFile(Buffer.from(audio), 'voice.webm')
  });
  console.log('Transcribed:', text);
  event.sender.send('voice:transcription', text);
  const input = [{ role: 'user', content: text }];
  for (let i = 0; i < 8; i++) {
    const res = await client.responses.create({
      model: process.env.OPENAI_MODEL, input, tools,
      instructions: `You control a Windows PC. Home folder: ${os.homedir()}`
    });
    input.push(...res.output);
    const calls = res.output.filter(o => o.type === 'function_call');
    if (!calls.length) return { heard: text, reply: res.output_text };
    for (const c of calls) {
      let output;
      try { output = await runTool(c.name, JSON.parse(c.arguments)); }
      catch (err) { output = err.message; }
      input.push({ type: 'function_call_output', call_id: c.call_id, output });
    }
  }
  return { heard: text, reply: 'Stopped after too many steps.' };
});

app.whenReady().then(() => new BrowserWindow({
  width: 480, height: 640,
  webPreferences: { preload: path.join(__dirname, 'preload.js') }
}).loadFile('index.html'));

app.on('window-all-closed', () => app.quit());
