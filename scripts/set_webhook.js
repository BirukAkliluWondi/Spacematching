const fs = require('fs');
const path = require('path');

try {
  const envPath = path.resolve('.env.local');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.trim().match(/^([A-Za-z0-9_]+)=(.*)$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
      }
    }
  }
} catch {}

const botToken = process.env.TELEGRAM_BOT_TOKEN;
const domain = process.env.NEXT_PUBLIC_APP_URL || process.argv[2];
const webhookSecret = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
const webhookUrl = domain ? `${domain.replace(/\/$/, '')}/api/telegram/webhook` : null;

if (!botToken) {
  console.error('ERROR: TELEGRAM_BOT_TOKEN environment variable is missing.');
  process.exit(1);
}

if (!webhookUrl) {
  console.error('ERROR: Please provide domain via NEXT_PUBLIC_APP_URL or command argument (e.g. node scripts/set_webhook.js https://your-app.vercel.app)');
  process.exit(1);
}

async function main() {
  console.log('Setting Telegram webhook to:', webhookUrl);
  if (webhookSecret) {
    console.log('Configuring Telegram secret_token header verification.');
  } else {
    console.warn('WARNING: TELEGRAM_WEBHOOK_SECRET is not set. Webhook secret verification will not be active.');
  }
  const allowedUpdates = [
    'message',
    'edited_message',
    'channel_post',
    'edited_channel_post',
    'callback_query',
    'my_chat_member',
    'chat_member',
  ];
  const res = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: webhookUrl,
      allowed_updates: allowedUpdates,
      ...(webhookSecret ? { secret_token: webhookSecret } : {}),
    }),
  });
  const json = await res.json();
  console.log('Set Webhook Result:', json);

  const infoRes = await fetch(`https://api.telegram.org/bot${botToken}/getWebhookInfo`);
  const infoJson = await infoRes.json();
  console.log('Current Webhook Info:', infoJson);
}

main();
