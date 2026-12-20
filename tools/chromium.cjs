const fs = require('node:fs');
const {chromium} = require('playwright');
const executablePath = [process.env.PLUMOUSE_CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].find(p => p && fs.existsSync(p));
module.exports = () => chromium.launch({headless: true, executablePath, args: ['--disable-background-networking','--no-default-browser-check']});
