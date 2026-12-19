process.env.LOGIN_ENTRY_ONLY='1';
process.env.V2_URL??='http://127.0.0.1:5174/';
await import('./run-online-browser.mjs');
