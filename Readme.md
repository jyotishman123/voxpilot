![Voice Agent](docs/banner.svg)

A Windows desktop app built with Electron. Speak a command, and an AI model picks an action that the app runs on your PC.

## What it can do

- Open files and folders
- Create folders
- Run Windows commands, such as launching apps

It asks for your permission before opening anything or running a command. Creating a folder runs without asking.

## Requirements

- Windows with a microphone
- [Node.js](https://nodejs.org) (LTS version)
- An [OpenAI API key](https://platform.openai.com/api-keys) with billing credit

## Getting started

1. Open PowerShell in the project folder and install the packages:

   ```powershell
   npm install
   ```

2. Create a file named `.env` in the project folder (see below).

3. Start the app:

   ```powershell
   npm start
   ```

4. Click **Start**, say “Create a folder called test”, then click **Stop**.

## Environment variables

```dotenv
OPENAI_API_KEY=
OPENAI_MODEL=gpt-6-luna
DATABASE_URL=
```

| Variable | Required | Description |
| --- | --- | --- |
| `OPENAI_API_KEY` | Yes | Your secret OpenAI key |
| `OPENAI_MODEL` | Yes | A model that supports function calling |
| `DATABASE_URL` | Only if you use a database | Connection string for your database. The basic voice agent does not read it |

Write values without quotes. Restart the app after changing them.

## Project structure

| File | Purpose |
| --- | --- |
| `main.js` | OpenAI calls, tools and permission popups |
| `preload.js` | Bridge between the page and `main.js` |
| `index.html` | Interface and microphone recording |

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Error 401 | The API key |
| Error 429 | Rate limit or billing credit |
| Model not found | `OPENAI_MODEL` |
| Microphone error | Windows Settings → Privacy & security → Microphone |

## Security

- Never commit or share `.env`. Keep it listed in `.gitignore`.
- Do not ship your own keys or database password inside the app.
- Read every permission popup before clicking **Yes**.
- Your voice, commands and tool results are sent to OpenAI.