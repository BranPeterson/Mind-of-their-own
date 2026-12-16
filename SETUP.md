# MOTO webcomic site: setup for Kyle

This replaces everything in the `Mind-of-their-own` repo. The old script, team, reviews and about sections are gone. Kept: the three posters, the animatic trailer (YouTube `H_GZV72ac9g`) and the logo.

## What is in here

| File | What it does |
|---|---|
| `index.html` | The public site: intro sequence, 3D hero, comic reader, chapters, 3D poster ring, screening room |
| `studio.html` | Bran's Creator Studio (only people with a login can get in) |
| `assets/reader.js`, `assets/reader.css` | The comic reader. Shared by the site and the Studio preview so they always match |
| `content/comic.json` | All chapters, pages, alignment and videos. The Studio edits this for you |
| `content/studio-keys.json` | Created by the Studio the first time you set up a login. Holds locked GitHub keys |
| `comic/` | Page images. The Studio uploads here |
| `assets/vendor/` | three.js r128 and GSAP 3.12.5, bundled so nothing depends on a CDN |
| `DESIGN.md`, `RESEARCH.md` | Design system and research notes |

## 1. Put it live (5 minutes)

1. In your local copy of the repo, delete the old `index.html`, `css/` and `images/` folders.
2. Copy everything from this folder into the repo root (keep the `.nojekyll` file).
3. Commit and push to `main`. GitHub Pages rebuilds in about a minute.
4. Open `https://kylewilson2402.github.io/Mind-of-their-own/`.

If the repo name or branch ever changes, edit the `CONFIG` block at the top of the script in `studio.html`.

## 2. Make Bran's login (once)

The Studio saves straight into the GitHub repo, so each login is a GitHub key locked with a password. Bran does not need a GitHub account.

1. Go to `https://kylewilson2402.github.io/Mind-of-their-own/studio.html` (also linked as "Creator login" in the footer).
2. The first time, it opens **Set up a login**. Follow the steps on screen to make a fine grained token:
   * Repository access: only `Mind-of-their-own`
   * Permissions: **Contents: Read and write**. Nothing else.
   * Expiry: up to a year. When it expires, Bran sees "Your login has expired". Make a new token and set up his login again with the same name.
3. Name: `Bran`. Pick a password of at least 10 characters and give it to him in person or by text.
4. Repeat with your own name and a second token for you.

Bran then opens the Studio, taps his name, types his password, done. "Keep me signed in" means he only does that once per computer.

**Why this is safe enough:** the key is encrypted in the browser (AES, 600,000 rounds of PBKDF2) before it is saved, and it can only touch this one repo's files. The password is the lock, so keep it long. If a password leaks, delete that token on GitHub and set the login up again.

## 3. How publishing works

* Everything Bran does is a draft saved on his computer until he presses **Publish**.
* Publish uploads new images, updates `content/comic.json`, and removes images nothing uses anymore, all in one commit (author shows as "Bran (MOTO Studio)").
* If you published in between, the Studio warns him and lets him load your version or keep his.
* The Studio waits for the site to rebuild and tells him when it is live.

## 4. Things you might want to change

* **Chapter 1 pages** are the six files from the redesign folder, including two roughs (`pg6rough`, `pg8rough`). Bran can replace or delete them in the Studio.
* **More videos:** Studio, Videos tab, paste a YouTube link.
* **Reading direction:** Studio, Settings. Left to right by default (the panelling bible's examples read that way).
* **Intro:** plays once per visit and can be skipped. "Replay intro" is in the footer.

## Tested

* Desktop 1440 wide and phone 390 wide, no sideways scrolling.
* Reader: arrows, drag to turn, strip mode, thumbnails, zoom, end of chapter card, resume where you left off.
* Studio against a simulated GitHub: login setup, password unlock, uploads sorted by file name, alignment drag, undo, phone previews, videos, publish with the right files in one commit.
* Not tested against the real GitHub account (needs your token). Do one test publish after setup.
