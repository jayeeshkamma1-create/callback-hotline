// Twilio Conversation Relay wiring: answers calls, runs the agent loop over WebSocket.
// Twilio does STT/TTS; we turn transcripts into replies via src/agent.js.
const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');
const { respond } = require('./agent');

const app = express();

function escapeXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function makeVoiceTwiml(wsUrl, greeting) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay url="${escapeXml(wsUrl)}" welcomeGreeting="${escapeXml(greeting)}"/>
  </Connect>
</Response>`;
}

// Twilio voice webhook: answers the call and hands media to Conversation Relay.
app.post('/voice', (_req, res) => {
  const wsUrl = process.env.PUBLIC_WS_URL;
  if (!wsUrl) {
    return res.status(500).send('PUBLIC_WS_URL not configured');
  }
  const greeting =
    process.env.WELCOME_GREETING || "Hi! You're through to Café Verlaine. I'm Marisol — what can I do for you tonight?";
  res.type('text/xml').send(makeVoiceTwiml(wsUrl, greeting));
});

// Connect action: nothing to do after the relay connects.
app.post('/connect_action', (_req, res) => {
  res.status(200).end();
});

function start(port) {
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const callHistory = new Map(); // callSid -> conversation history

  server.on('upgrade', (request, socket, head) => {
    if (request.url === '/websocket') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    let history = [];
    ws.on('message', (data) => {
      let msg;
      try {
        msg = JSON.parse(data);
      } catch {
        return;
      }
      switch (msg.type) {
        case 'setup':
          history = [];
          break;
        case 'utterance':
          if (!msg || !msg.final) return; // wait for the complete transcript
          (async () => {
            try {
              const { say, history: next } = await respond(msg.transcription, history);
              history = next;
              if (say) {
                ws.send(JSON.stringify({ type: 'text', token: say, last: true }));
              }
            } catch (err) {
              console.error('agent error', err);
              ws.send(JSON.stringify({ type: 'text', token: "Sorry, my line glitched — say that again?", last: true }));
            }
          })();
          break;
        case 'interrupted':
          history = []; // caller barged in; drop in-flight history
          break;
      }
    });
    ws.on('close', () => {
      history = [];
    });
  });

  server.listen(port, () => console.log(`callback-hotline listening on :${port}`));
  return server;
}

if (require.main === module) {
  start(process.env.PORT || 3000);
}

module.exports = { start, app, makeVoiceTwiml };
