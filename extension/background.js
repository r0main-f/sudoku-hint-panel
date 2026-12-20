// Sudoku Hint Panel — the toolbar button opens the "any grid" page.
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('solver.html') });
});
// A wait for a page in a background tab (pace.js sdkhSleep): Chrome slows a background tab's own
// timers to once a second, and after 5 minutes to once a minute; the extension's worker isn't slowed,
// and its answer wakes the page on time.
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || typeof m.sdkhSleep !== 'number') return false;
  setTimeout(() => reply(true), Math.max(0, Math.min(m.sdkhSleep, 25000)));
  return true;   // answer later
});
