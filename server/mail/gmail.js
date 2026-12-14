// ============================================================
//  Mail provider: Gmail (Google accounts).
//
//  Metadata only (the gmail.metadata scope): who emails are from, subjects,
//  dates, labels and unread counts. It can't read what emails say, and can't
//  send, change or delete anything.
//
//  Each person makes their own free Google Cloud OAuth client (type "Desktop
//  app") and pastes its Client ID and Client secret into LifeOS. (A desktop
//  app's "secret" isn't really secret; Google still asks for it.) Desktop
//  clients accept any port on 127.0.0.1, so nothing else needs registering.
//  An app left in "Testing" has its logins expire after 7 days; set it to
//  "In production" to stay connected.
// ============================================================

const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
const SCOPE = 'https://www.googleapis.com/auth/gmail.metadata';
const LATEST = 8;

module.exports = {
  id: 'gmail',
  name: 'Gmail',
  authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenUrl: 'https://oauth2.googleapis.com/token',
  revokeUrl: 'https://oauth2.googleapis.com/revoke',
  scope: SCOPE,
  // Google needs these to send a lasting (refresh) token every time
  authorizeExtras: { access_type: 'offline', prompt: 'consent' },
  hasScope: (granted) => String(granted ?? '').split(' ').includes(SCOPE),
  signedOutHint: 'If this happens every week, set your Google Cloud app to "In production" (see the Connect steps).',

  // Your Google OAuth client
  checkApp({ clientId, clientSecret } = {}) {
    const id = String(clientId ?? '').trim();
    const secret = String(clientSecret ?? '').trim();
    if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) {
      throw new Error('The Client ID ends in .apps.googleusercontent.com. Copy it from your OAuth client in Google Cloud (APIs & Services → Credentials).');
    }
    if (secret.length < 10) throw new Error('Paste the Client secret too. It\'s on the same page as the Client ID.');
    return { clientId: id, clientSecret: secret };
  },
  tokenParams: (app) => ({ client_id: app.clientId, client_secret: app.clientSecret }),

  // Google's errors, in words
  errorText(status, body) {
    const reason = body?.error?.errors?.[0]?.reason || body?.error?.status || body?.error;
    const message = body?.error_description || body?.error?.message;
    if (status === 429 || /rateLimitExceeded/.test(String(reason))) return 'Google says too many requests. LifeOS will try again in a few minutes.';
    if (status === 403 && /accessNotConfigured|SERVICE_DISABLED|has not been used/i.test(`${reason} ${message}`)) {
      return 'The Gmail API is turned off for your Google Cloud project. Turn it on under APIs & Services → Library → Gmail API, then try again.';
    }
    if (/invalid_client|unauthorized_client/.test(String(body?.error))) {
      return 'Google didn\'t recognise the Client ID or secret. Copy them again from Google Cloud (APIs & Services → Credentials).';
    }
    return null;
  },

  api: API,

  async email(get) {
    return (await get('/profile'))?.emailAddress ?? null;
  },

  // Unread count and the latest unread emails, newest first
  async inbox(get) {
    const headers = ['From', 'Subject'].map(h => `metadataHeaders=${h}`).join('&');
    const [inbox, list] = await Promise.all([
      get('/labels/INBOX'),
      get(`/messages?labelIds=INBOX&labelIds=UNREAD&maxResults=${LATEST}`),
    ]);
    const messages = await Promise.all((list?.messages ?? []).map(m => get(`/messages/${encodeURIComponent(m.id)}?format=metadata&${headers}`)));
    return { unread: inbox?.messagesUnread ?? 0, messages: messages.map(compactMessage) };
  },

  // Opens the email in Gmail, in the right account
  link: (email, message) => `https://mail.google.com/mail/?authuser=${encodeURIComponent(email ?? '')}#inbox/${encodeURIComponent(message.threadId ?? message.id)}`,
};

// "Sam Lee <sam@example.com>" → "Sam Lee"; a bare address stays as it is
function senderName(from) {
  const text = String(from ?? '').trim();
  const m = /^"?([^"<]+?)"?\s*<[^>]+>$/.exec(text);
  return (m ? m[1] : text.replace(/^<|>$/g, '')).trim() || 'Unknown sender';
}

function compactMessage(msg) {
  const header = (name) => (msg.payload?.headers ?? []).find(h => h.name?.toLowerCase() === name)?.value ?? '';
  const labels = msg.labelIds ?? [];
  return {
    id: msg.id,
    threadId: msg.threadId,
    from: senderName(header('from')),
    subject: header('subject').trim() || '(no subject)',
    at: msg.internalDate ? new Date(Number(msg.internalDate)).toISOString() : null,
    important: labels.includes('IMPORTANT') || labels.includes('STARRED'),
  };
}

module.exports.senderName = senderName;
