// ============================================================
//  Mail provider: Outlook (Microsoft accounts: Outlook.com and Hotmail,
//  and work or school Microsoft 365 accounts).
//
//  Uses Mail.ReadBasic: senders, subjects, dates and unread counts, without
//  the email bodies. It can't send, change or delete anything.
//
//  Each person registers a free app in Microsoft Entra (portal.azure.com →
//  App registrations), for "Accounts in any organizational directory and
//  personal Microsoft accounts", with a "Mobile and desktop applications"
//  redirect URI of http://127.0.0.1/mail/callback (Microsoft ignores the
//  port on 127.0.0.1). It's a public client: PKCE, no secret.
//  Some workplaces only allow apps an admin has approved; then a work
//  account can't be connected without asking IT.
// ============================================================

const API = 'https://graph.microsoft.com/v1.0/me';
const SCOPES = ['offline_access', 'User.Read', 'Mail.ReadBasic'];
const LATEST = 8;

module.exports = {
  id: 'outlook',
  name: 'Outlook',
  authorizeUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize',
  tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
  revokeUrl: null, // Microsoft has no revoke call; remove it at account.microsoft.com → Privacy → Apps
  scope: SCOPES.join(' '),
  authorizeExtras: { response_mode: 'query', prompt: 'select_account' },
  hasScope: (granted) => /Mail\.ReadBasic|Mail\.Read\b/i.test(String(granted ?? '')),
  signedOutHint: '',

  checkApp({ clientId } = {}) {
    const id = String(clientId ?? '').trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new Error('The Application (client) ID looks like 1a2b3c4d-…: five groups of letters and numbers. Copy it from your app\'s Overview page.');
    }
    return { clientId: id };
  },
  tokenParams: (app) => ({ client_id: app.clientId, scope: SCOPES.join(' ') }),

  errorText(status, body) {
    const code = body?.error?.code || body?.error;
    const message = body?.error_description || body?.error?.message || '';
    if (status === 429) return 'Microsoft says too many requests. LifeOS will try again in a few minutes.';
    if (/AADSTS65001|consent/i.test(message) && /admin/i.test(message)) {
      return 'Your workplace only allows apps an admin has approved. Ask your IT team to approve it, or connect a personal account.';
    }
    if (/AADSTS700016|AADSTS7000218|invalid_client|unauthorized_client/.test(`${code} ${message}`)) {
      return 'Microsoft didn\'t recognise the app. Check the Application (client) ID, that it allows personal and work accounts, and that "Allow public client flows" is on.';
    }
    if (/AADSTS50011|redirect/i.test(message)) {
      return 'Microsoft didn\'t accept the redirect URI. Add http://127.0.0.1/mail/callback under Authentication → Mobile and desktop applications.';
    }
    if (/MailboxNotEnabledForRESTAPI|MailboxNotFound/.test(String(code))) {
      return 'This Microsoft account doesn\'t have an Outlook mailbox LifeOS can read.';
    }
    return null;
  },

  api: API,

  async email(get) {
    const me = await get('');
    return me?.mail || me?.userPrincipalName || null;
  },

  async inbox(get) {
    const select = '$select=from,subject,receivedDateTime,importance,flag,webLink,conversationId';
    // Graph wants the sort field in the filter too, hence the "since forever"
    const filter = encodeURIComponent('receivedDateTime ge 1900-01-01T00:00:00Z and isRead eq false');
    const [inbox, list] = await Promise.all([
      get('/mailFolders/inbox?$select=unreadItemCount'),
      get(`/mailFolders/inbox/messages?$filter=${filter}&$orderby=receivedDateTime%20desc&$top=${LATEST}&${select}`),
    ]);
    return { unread: inbox?.unreadItemCount ?? 0, messages: (list?.value ?? []).map(compactMessage) };
  },

  link: (email, message) => message.webLink || 'https://outlook.live.com/mail/0/inbox',
};

function compactMessage(m) {
  const from = m.from?.emailAddress ?? {};
  return {
    id: m.id,
    threadId: m.conversationId ?? null,
    from: (from.name || from.address || 'Unknown sender').trim(),
    subject: (m.subject ?? '').trim() || '(no subject)',
    at: m.receivedDateTime ?? null,
    important: m.importance === 'high' || m.flag?.flagStatus === 'flagged',
    webLink: m.webLink ?? null,
  };
}
