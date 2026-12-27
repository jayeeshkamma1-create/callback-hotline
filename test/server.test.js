const test = require('node:test');
const assert = require('node:assert');
const { makeVoiceTwiml } = require('../src/server');

test('makeVoiceTwiml wraps a ConversationRelay pointing at the WS url', () => {
  const xml = makeVoiceTwiml('wss://example.com/websocket', 'Hi');
  assert.ok(xml.includes('<ConversationRelay'));
  assert.ok(xml.includes('wss://example.com/websocket'));
  assert.ok(xml.includes('welcomeGreeting="Hi"'));
});

test('escapes XML in the greeting', () => {
  const xml = makeVoiceTwiml('wss://x/ws', 'a & b');
  assert.ok(xml.includes('a &amp; b'));
  assert.ok(!xml.includes('a & b'));
});
