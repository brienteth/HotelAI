const axios = require('axios');

const base = 'http://localhost:4000/api/telegram/webhook';

const updates = [
  // /status command
  {
    update_id: 1001,
    message: {
      message_id: 1,
      from: { id: 12345, is_bot: false, first_name: 'TestUser' },
      chat: { id: 12345, type: 'private' },
      date: Math.floor(Date.now() / 1000),
      text: '/status'
    }
  },
  // /discover command with location
  {
    update_id: 1002,
    message: {
      message_id: 2,
      from: { id: 12345, is_bot: false, first_name: 'TestUser' },
      chat: { id: 12345, type: 'private' },
      date: Math.floor(Date.now() / 1000),
      text: '/discover spa',
      location: { latitude: 36.8841, longitude: 30.7056 }
    }
  },
  // /reserve command
  {
    update_id: 1003,
    message: {
      message_id: 3,
      from: { id: 12345, is_bot: false, first_name: 'TestUser' },
      chat: { id: 12345, type: 'private' },
      date: Math.floor(Date.now() / 1000),
      text: '/reserve'
    }
  }
];

(async function run() {
  for (const u of updates) {
    try {
      const res = await axios.post(base, u, { headers: { 'Content-Type': 'application/json' } });
      console.log('Sent update', u.update_id, '->', res.data);
    } catch (err) {
      console.error('Error sending update', u.update_id, err.response ? err.response.data : err.message);
    }
  }
})();
