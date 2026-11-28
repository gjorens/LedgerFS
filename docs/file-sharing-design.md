# myLedger file handling and sharing design

Extract from a working app (myLedger, a single-file HTML ledger). One JSON data file lives in a cloud folder (iCloud Drive) and is opened and saved from a Mac (Brave/Chrome/Edge), an iPad and an iPhone (Safari and Home Screen app). No server, no database. Part A explains how this app stores, saves, backs up and keeps devices in step; Part B is the reusable code patterns with snippets; Part C lists gotchas. The data model sections that are specific to ledger numbers are left out.

---

# Part A: design (from DESIGN.md)

## 6. Storing and saving data

Three places hold data:

1. **The ledger file** (iCloud Drive `myLedger/ledger.json`; `ledger-test.json` for test data). This is the real data.
2. **A browser draft** in IndexedDB (database `ledger-test`, store `kv`, keys `draft`, `handle`, `dir`). The full ledger is written there after **every change** and when the page is hidden, blurred or closed. It is one copy that is overwritten each time. It exists to survive a crash or a lost file connection, not to give history. The app asks the browser for persistent storage.
3. Small preferences in localStorage (selected account, folder label).

**With the File System Access API (Chrome, Edge):**
- The app keeps a file handle (and optionally a folder handle) in IndexedDB. The browser may require re-approval of folder access; the app shows "Folder access needs re-approval" and the Save button re-asks.
- **Autosave** runs every 30 seconds while the page is visible and there are unsaved changes, and again when the page is hidden. A save rewrites the whole file with a new `savedAt`.
- **Conflict check before saving:** if the file on disk has a `savedAt` newer than the one this copy was loaded from, autosave stops and the user must choose (overwrite, or open the newer file).
- **Polling:** every 45 seconds, and whenever the app becomes visible, `refreshFromFile` reads the file. If it is newer and there are no unsaved changes, it is loaded automatically with a message. If there are unsaved changes, a banner offers "load newer file" or "keep mine".

**Without it (Brave, Safari, iPhone, iPad):** the file is opened through a file picker and saved with **Save file** (Mac download) or **Save to Files** (Web Share sheet on touch devices). Changes are unsaved until the user does this, and the app warns when closing with unsaved changes.

**Test data** is flagged `settings.testData` (orange stripe, "TEST DATA" tag, title "myLedger (test)"). Real and test data use different standard file names so they cannot be confused.

**Share-sheet saving (iPhone, iPad, Android; `exportFile`).** The file is passed to `navigator.share`; the operating system picks the starting folder and the page is told only that the sheet closed (or was cancelled), not where the file went. So after a successful share `confirmShared` asks the owner whether it was saved to the right folder and replaced; only a Yes sets `savedAt` / `baseSavedAt` and clears `dirty`. A No leaves the ledger flagged unsaved with a warning banner. The folder name shown in the reminders comes from the per-device setting `localStorage myLedger.saveLoc` (File window > Open and save); it is never written to the ledger file because each device differs (iCloud Drive, Google Drive, Dropbox...). The plain-download fallback (Mac Brave) is not asked, since the Automator folder action handles that file. The archive export has a similar share path that is not yet confirmed this way.

**Starting empty:** "Start a new ledger" creates an empty v5 file; one real ledger file is supported at a time (multiple ledgers are on the roadmap).

## 7. Backups and recovery

The app itself keeps **no versioned backups**. What exists:

- The overwritten-each-time **browser draft** (section 6).
- **Soft deletes**: deleted entries and rules can be restored until removed.
- **Unpost** returns a posted occurrence to the projection.
- **Archives** (section 8) are separate files, not backups.
- **iCloud Drive and Time Machine** keep older versions of `ledger.json` (Mac: File > Revert To > Browse All Versions). This is the practical recovery route.
- **Optional Mac Automator Folder Action** (script in `PATTERNS.md` section 9): moves downloaded ledger files from Downloads into the iCloud folder and keeps dated copies of each file it replaces in `myLedger/Backups` (newest 20 kept) and archive files in `myLedger/Archive`. It exists for Brave, which cannot write to the folder directly. It only runs on the Mac where it is installed, and only on files downloaded to Downloads, not on writes made directly by Chrome or Edge.

**One folder on a Mac.** The app does not read or use the Automator script's folder; the two are independent. The script's destination is hard-coded (`DEST` in the script, `iCloud Drive/<APP>`, here myLedger) and it only acts on files that arrive in `~/Downloads`. So: (a) with Brave, which cannot write to a folder, the user must open the file from the same folder the script writes to, or an old copy may be opened; (b) with Chrome or Edge folder mode the app writes directly into whichever folder was chosen and the script never runs, so those saves get no dated backups, and if the chosen folder differs from the script's, two copies can drift apart. Guidance for the owner: choose one folder, use it on every device, and point the script's `DEST` at it. This is explained in the in-app user guide (Saving).

Possible improvement: an automatic dated backup and a "Download backup" button (not built).


---

# Part B: reusable patterns and code (from PATTERNS.md)

## 2. Opening and saving files

Three environments behave differently. The app detects which one it is in (`FS`, `TOUCH`) and offers the right buttons.

| Environment | How it works |
|---|---|
| Chrome / Edge (desktop) | File System Access API: pick a file or folder once, keep the handle, autosave silently. |
| Brave (desktop) | The API is disabled by default (`brave://flags/#file-system-access-api` enables it). Falls back to the "manual" path: Open file uses a file input, Save downloads a file. |
| iPhone / iPad Safari and the installed PWA | No File System Access. Open via file input; Save via the Web Share sheet (Save to Files) or a download. |

### 2.1 Browser-side storage (draft copy and file handle)

IndexedDB holds two things: a **draft** (a copy of the data on every change, so a crash or closed tab loses nothing) and the **file/folder handle** (so the user does not have to pick the file again). Every call is wrapped so a blocked IndexedDB (private mode) just means "no draft", never an error.

```js
function idb() { return new Promise((res, rej) => { const r = indexedDB.open('APP', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function kvGet(k) { try { const db = await idb(); return await new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); } catch (e) { return undefined; } }
async function kvSet(k, v) { try { const db = await idb(); await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } catch (e) { /* storage unavailable */ } }
function persistDraft() {
  if (!state.data) return Promise.resolve();
  state.draftAt = new Date().toISOString();
  return kvSet('draft', { data:state.data, dirty:state.dirty, baseSavedAt:state.baseSavedAt, fileName:state.fileName, draftAt:state.draftAt });
}
```

### 2.2 Opening a file

- **FS path**: `showOpenFilePicker()` with **no file-type filter**. A filter greys out files the user wants (iCloud adds " (1)" suffixes, `.bak` copies, and so on). Keep the returned handle (`kvSet('handle', h)`) so later saves go straight to the same file.
- **Manual path**: a hidden `<input type="file" id="fileInput">`. On a computer, do **not** set `accept` (same greying problem). On touch devices set `accept=".json,.txt,application/json,text/plain"`, because without it iOS offers the Photo Library. Provide an **"Open any file"** button that removes the filter, as a fallback if the file is greyed out.
- After reading: `fileProblem(d)` for validation, then `adopt(d, name)`.

```js
const ACCEPT = '.json,.txt,application/json,text/plain';
function confirmDiscard() { return !state.dirty || ask({ ok:'Discard changes', danger:1 }, 'You have unsaved changes. Opening a file will replace them. Continue?'); }   // async: see section 6

async function openFile() {
  if (!await confirmDiscard()) return;
  if (FS) {
    try {
      const [h] = await window.showOpenFilePicker();
      const d = JSON.parse(await (await h.getFile()).text());
      const bad = fileProblem(d); if (bad) return setMsg(bad, 'err');
      state.handle = h; await kvSet('handle', h);
      adopt(d, h.name);
    } catch (e) { if (e.name !== 'AbortError') setMsg('Could not open file: ' + e.message, 'err'); }
  } else {
    if (TOUCH) $('fileInput').accept = ACCEPT; else $('fileInput').removeAttribute('accept');
    $('fileInput').click();
  }
}
async function openAnyFile() { if (!await confirmDiscard()) return; $('fileInput').removeAttribute('accept'); $('fileInput').click(); }

$('fileInput').addEventListener('change', async ev => {
  const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    const bad = fileProblem(d); if (bad) return setMsg(bad, 'err');
    // manual path cannot watch the file, so protect against loading an OLDER copy over a newer one
    if (state.data && state.baseSavedAt && d.savedAt && d.savedAt < state.baseSavedAt &&
        !await ask({ ok:'Load anyway' }, 'This file is OLDER than the version currently loaded.\n\nFile saved: ' + fmtTime(d.savedAt) + '\nLoaded version saved: ' + fmtTime(state.baseSavedAt) + '\n\nLoad it anyway?')) return;
    adopt(d, f.name);
  } catch (e) { setMsg('Could not read file: ' + e.message, 'err'); }
});

function adopt(d, name) {                    // make a loaded file the current document
  state.data = migrate(d); state.baseSavedAt = d.savedAt || null; state.dirty = false; state.msg = null;
  if (name) state.fileName = name;
  persistDraft(); render();
}
```

### 2.3 Saving, FS path (write to the same file)

Before overwriting, re-read the file; if its `savedAt` is newer than the one you loaded, someone (another device) saved since, so warn. Write with `createWritable()`; stamp `savedAt`; remember it as `baseSavedAt`.

```js
async function saveToHandle(auto) {
  if (saving || !state.handle || !state.data) return false;
  saving = true;
  try {
    const h = state.handle;
    let perm = await h.queryPermission({ mode:'readwrite' });
    if (perm !== 'granted') {                                   // permission can lapse; asking needs a user tap, so autosave only reports it
      if (auto) { setMsg('Folder access needs re-approval. Tap Save now.', 'warn'); return false; }
      perm = await h.requestPermission({ mode:'readwrite' });
      if (perm !== 'granted') return false;
    }
    if (state.baseSavedAt) {                                    // conflict check
      try {
        const t = await (await h.getFile()).text();
        if (t.trim()) {
          const disk = JSON.parse(t);
          if (disk.savedAt && disk.savedAt > state.baseSavedAt) {
            if (auto) { setMsg('The file on disk is newer (saved elsewhere). Tap Save now to decide.', 'warn'); return false; }
            if (!await ask({ ok:'Overwrite', danger:1 }, 'The file was saved more recently from another device (' + fmtTime(disk.savedAt) + ').\n\nOverwrite it with this version?')) return false;
          }
        }
      } catch (e) { /* unreadable or empty file: proceed */ }
    }
    const savedAt = new Date().toISOString();
    const w = await h.createWritable();
    await w.write(JSON.stringify({ ...state.data, savedAt }, null, 2));
    await w.close();
    state.data.savedAt = savedAt; state.baseSavedAt = savedAt; state.dirty = false; state.msg = null; state.needsReconnect = false;
    await persistDraft();
    return true;
  } catch (e) { setMsg('Save failed: ' + e.message, 'err'); return false; }
  finally { saving = false; render(); }
}
```

After a browser restart the saved handle needs a **tap** to regain permission (browsers only allow the permission prompt from a click). Show a "Reconnect" button (`needsReconnect`) that calls `h.requestPermission()`, then re-reads the file and adopts it if it is newer.

### 2.4 Saving, manual path (iPhone / iPad / Brave)

A function called directly from a button tap (iOS requires that). Touch devices try the Web Share sheet with the file only (adding a title or text makes iOS save a stray extra file); otherwise download.

```js
async function exportFile() {
  const savedAt = new Date().toISOString();
  const file = new File([JSON.stringify({ ...state.data, savedAt }, null, 2)], outName(), { type:'application/json' });
  let done = false;
  if (TOUCH && navigator.canShare && navigator.canShare({ files:[file] })) {
    try { await navigator.share({ files:[file] }); done = true; }
    catch (e) { if (e.name === 'AbortError') return; }          // user cancelled: not saved, stay dirty
  }
  if (!done) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); done = true;
  }
  state.data.savedAt = savedAt; state.baseSavedAt = savedAt; state.dirty = false; state.msg = null;
  await persistDraft(); render();
}
// Save under the name the file was opened with. Safari and Brave add " (1)", " (2)" to repeated downloads, so strip that.
function outName() {
  const n = (state.fileName || '').replace(/ \(\d+\)(?=\.json$)/i, '');
  return /^APPNAME[^\\\/]*\.json$/i.test(n) ? n : 'APPNAME.json';
}
function saveNow() { if (!state.data) return; if (FS && state.handle) saveToHandle(false); else if (FS) openSettings(); else exportFile(); }
const SAVE_LABEL = FS ? 'Save now' : (TOUCH ? 'Save to Files' : 'Save file');   // button text follows the environment
```

Note for Brave users: every manual save is a new download, and the browser names repeats "file (1).json". The Mac helper in section 9 files these away and keeps the standard name.

### 2.5 Choosing a cloud folder (FS path)

`showDirectoryPicker({ mode:'readwrite', id:'APP' })` lets the user pick iCloud Drive / Dropbox / OneDrive or any folder once; the app creates and autosaves its standard file there. Keep the directory handle in IndexedDB. When looking for the file inside the folder, try the exact standard name first, then a sensible look-alike (e.g. `APP (1).json`), skipping archive files:

```js
async function fileInDir(dir) {
  try { return await dir.getFileHandle(STD_NAME); } catch (e) { if (e.name !== 'NotFoundError') throw e; }
  const names = [];
  for await (const [n, h] of dir.entries()) if (h.kind === 'file' && /\.json$/i.test(n) && !/archive/i.test(n)) names.push(n);
  const best = names.filter(n => /APPNAME/i.test(n)).sort((a, b) => a.length - b.length)[0] || (names.length === 1 ? names[0] : null);
  return best ? await dir.getFileHandle(best) : null;
}
```

Guard against clobbering: if the app is about to create the standard file in a folder where it already exists (for example after "start a new, empty file"), ask before replacing it (`getFileHandle(name)` without `create`, catch `NotFoundError`).

### 2.6 Start a new, empty document

Clear `state` (data, handle, fileName, baseSavedAt, dirty, messages), clear the stored handle (`kvSet('handle', null)`), reset any test flag, then open the "create first item" dialog. The previously open file is not touched. Confirm with the user first (section 6).

### 2.7 Archive pattern (optional)

Old data can be moved to separate read-only archive files (`APP-archive-YYYY-MM.json`, with a `type:'APP-archive'` field so the main loader refuses them) while the main file keeps a short list of its archives, so totals stay unchanged. A separate read-only viewer opens one or several archive files. Only worth copying if the data grows without bound.

---

## 3. Keeping the file in step across devices

The same file is opened on a Mac, an iPad and a phone through iCloud. The rule: **`savedAt` inside the JSON decides what is newer**, not the file system's modified time (iCloud sync can change the file time without a real edit).

```js
async function refreshFromFile() {           // runs when the tab becomes visible, after reconnect, and every 45 s while open
  if (!state.handle || saving) return;
  try {
    if (await state.handle.queryPermission({ mode:'readwrite' }) !== 'granted') { if (!state.dirty) { state.needsReconnect = true; render(); } return; }
    state.needsReconnect = false;
    const d = JSON.parse(await (await state.handle.getFile()).text());
    if (fileProblem(d) || !d.savedAt) { render(); return; }
    const newer = !state.baseSavedAt || d.savedAt > state.baseSavedAt;
    if (!newer) { if (state.newerDisk) { state.newerDisk = null; render(); } return; }
    if (!state.dirty) { adopt(d); state.msg = 'Loaded a newer version of ' + state.fileName + ' (saved ' + fmtTime(d.savedAt) + ').'; state.msgKind = 'ok'; render(); return; }
    if (state.ignoreDisk === d.savedAt) return;                       // user already chose "Keep my version" for this one
    state.newerDisk = d.savedAt; state.newerData = d; render();       // unsaved edits here AND a newer file: let the user decide
  } catch (e) { /* ignore */ }
}
function loadNewerDisk() { const d = state.newerData; if (!d) return; ask({ ok:'Load newer file', danger:1 }, 'Load the newer file version? Your unsaved changes here will be replaced.').then(y => { if (y) { state.dirty = false; state.newerDisk = null; state.newerData = null; adopt(d); } }); }
function keepMine() { state.ignoreDisk = state.newerDisk; state.newerDisk = null; state.newerData = null; render(); }
setInterval(() => { if (document.visibilityState === 'visible' && FS && state.handle) refreshFromFile(); }, 45000);
```

Banner in `render()` when `state.newerDisk` is set: text "A newer version of FILE was saved elsewhere (time). You also have unsaved changes here." with buttons **Load newer file** (primary) and **Keep my version**.

The status banner has four states: green "All changes saved to FILE (time)", amber "Unsaved changes. Autosave in progress", amber "needs Reconnect", red errors. Keep the banner function in one place.

---

## 4. Safety nets

```js
function flush() { persistDraft(); if (FS && state.handle && state.dirty) saveToHandle(true); }
setInterval(() => { if (document.visibilityState === 'visible' && state.dirty && FS && state.handle) saveToHandle(true); }, 30000);   // autosave every 30 s
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else refreshFromFile(); });
window.addEventListener('pagehide', flush);
window.addEventListener('blur', flush);
window.addEventListener('beforeunload', ev => { if (state.dirty) { ev.preventDefault(); ev.returnValue = ''; } });   // browser's own "leave site?" prompt
```

Startup: restore the draft from IndexedDB first (so work in progress survives a reload), then load the saved handle, `render()`, then `await refreshFromFile()`.

```js
(async () => {
  if (navigator.storage && navigator.storage.persist) { try { await navigator.storage.persist(); } catch (e) {} }   // ask the browser not to evict our storage
  const draft = await kvGet('draft');
  if (draft && valid(draft.data)) { state.data = migrate(draft.data); state.dirty = !!draft.dirty; state.baseSavedAt = draft.baseSavedAt || null; state.fileName = draft.fileName || null; state.draftAt = draft.draftAt || null; }
  if (FS) { const h = await kvGet('handle'); if (h) { state.handle = h; state.fileName = h.name; } }
  render();
  await refreshFromFile();
})();
```

---


---

# Part C: gotchas learned the hard way

## 11. Gotchas learned the hard way

- A file-type filter on the open dialog greys out files with suffixes like " (1)" or `.bak`. Use no filter on desktop; filter only on touch; always offer "Open any file".
- iOS: file/share actions must run directly inside the tap handler; sharing with a title or text adds an extra file; the Photo Library appears unless the input has `accept`.
- Brave: File System Access is off by default; saves arrive as downloads named "x (1).json". Strip the suffix when naming, and use the Mac helper.
- Do not compare file modified times across devices; compare a `savedAt` stored inside the file.
- `queryPermission` is silent, `requestPermission` needs a tap. After a restart the first save needs a "Reconnect" tap.
- Native `confirm()` titles show the site name; use the in-app `ask()` and remember every caller is async.
- A handler that awaits must call `preventDefault()` before the first `await`.
- All of a user's GitHub Pages repos share one origin (`USER.github.io`), so IndexedDB and localStorage are shared between apps. **Prefix the IndexedDB database name and every localStorage key with the app name**, or two apps will overwrite each other's draft and file handle.
- Always show the version/build in the UI; it is the first thing to check when something "didn't change" (cached old file).
- Dark mode: re-check every colour on both themes; text on filled buttons needs its own dark override.

---
