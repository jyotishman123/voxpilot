const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const { exec } = require('child_process');
const fs = require('fs/promises');
const os = require('os');
const OpenAI = require('openai');
const { pool } = require('./db');
const {
  listChats,
  createChat,
  getChatWithMessages,
  addMessage,
  deleteChat,
} = require('./db/chats');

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

ipcMain.handle('chats:list', () => listChats());
ipcMain.handle('chats:get', (_event, chatId) => getChatWithMessages(Number(chatId)));
ipcMain.handle('chats:create', (_event, title) => createChat(title));
ipcMain.handle('chats:delete', (_event, chatId) => deleteChat(Number(chatId)));

ipcMain.handle('voice', async (event, payload) => {
  const isEnvelope = payload && typeof payload === 'object'
    && !(payload instanceof ArrayBuffer) && !ArrayBuffer.isView(payload);
  const audioBuffer = Buffer.from(isEnvelope ? payload.audio : payload);
  const requestedChatId = isEnvelope && payload.chatId ? Number(payload.chatId) : null;

  const client = new OpenAI();
  const { text } = await client.audio.transcriptions.create({
    model: 'gpt-transcribe',
    file: await OpenAI.toFile(audioBuffer, 'voice.webm')
  });
 
  const existing = requestedChatId ? await getChatWithMessages(requestedChatId) : null;
  const chat = existing ? existing.chat : await createChat();
  const { chat: updatedChat } = await addMessage(chat.id, 'user', text);

  event.sender.send('voice:transcription', {
    chatId: updatedChat.id,
    title: updatedChat.title,
    text
  });

  const history = existing ? existing.messages : [];
  const input = [
    ...history.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: text }
  ];
  const executedTools = [];

  for (let i = 0; i < 8; i++) {
     
    const res = await client.responses.create({
      model: process.env.OPENAI_MODEL, input, tools,
      instructions: `You control a Windows PC. Home folder: ${os.homedir()}`
    });
    input.push(...res.output);
    // console.log("This is the response from gpt model: ", res.output, os.homedir());
    const calls = res.output.filter(o => o.type === 'function_call');
    if (!calls.length) {
      const reply = res.output_text;
      await addMessage(updatedChat.id, 'assistant', reply, executedTools);
      return { chatId: updatedChat.id, title: updatedChat.title, heard: text, reply };
    }
    for (const c of calls) {
      let output;
      const args = JSON.parse(c.arguments);
      try { output = await runTool(c.name, args); }
      catch (err) { output = err.message; }
      executedTools.push({ name: c.name, arguments: args, output });
      input.push({ type: 'function_call_output', call_id: c.call_id, output });
    }
  }

  const fallbackReply = 'Stopped after too many steps.';
  await addMessage(updatedChat.id, 'assistant', fallbackReply, executedTools);
  return { chatId: updatedChat.id, title: updatedChat.title, heard: text, reply: fallbackReply };
});

app.whenReady().then(() => new BrowserWindow({
  width: 480, height: 640,
  webPreferences: { preload: path.join(__dirname, 'preload.js') }
}).loadFile('index.html'));

app.on('window-all-closed', async () => {
  await pool.end().catch(() => {});
  app.quit();
});
