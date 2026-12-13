const fs = require('node:fs');
const code = fs.readFileSync('scripts/inbox.inc','utf8');
const css = fs.readFileSync('scripts/inbox.css','utf8');
const html = fs.readFileSync('admin.html','utf8');
const start = html.indexOf('      async function openInboxDetail');
const end = html.indexOf('      async function applyDashRouteFromPath', start);
if (start < 0 || end < start) throw new Error('Inbox source changed');
const output = (html.slice(0,start) + code + '\n' + html.slice(end))
  .replace('inbox.filter(m => !m.replied)', 'mailThreads(inbox).filter(m => !m.replied)')
  .replace('</head>', '<style>' + css + '</style></head>');
fs.writeFileSync('admin.html',output);
