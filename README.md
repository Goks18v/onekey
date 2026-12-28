# OneKey

One key on a laptop that opens everything: PC settings and status, a voice assistant, a personal brain, live translation and more. Japanese and English in one page. The brands shown (VELQORA, NORDLYN) are fictional.

## Start
1. In WSL (Ubuntu), run `voice/setup.sh` once. It downloads the speech models (about 1 GB with the packages).
2. Run `./start.sh`, or double-click `Start OneKey.cmd` in Windows. OneKey opens at http://localhost:8770.

`OneKey.html` can also be opened directly; everything works except the microphone and the live PC link.

## Folders
- `src/`: the page. `src/avatar/` is the animated assistant, `src/intents.js` and `src/say.js` understand the voice commands.
- `voice/`: the local server: speech recognition (Whisper), PC link, notes, free online AIs. `voice/face/` holds the face models: MediaPipe (Apache-2.0) and AnimeGANv2 face_paint_512_v2 (MIT, Bryan Lee; based on AnimeGANv2 by TachibanaYoshino). Photos are never stored, only the finished drawing, in the browser.

Change something: `npm install`, `npm test`, `npm run build`.

## The assistant figure
- A full 3D cartoon figure with the user's drawn face (or the built-in assistant): `src/figure.js` (body, head, poses), `src/cloth.js` (fabrics and shapes), `src/props.js` (hats, glasses, things to hold), `src/wardrobe.js` (24 outfits, 16 colours, the clothing phrases), `src/closet.js` (dressing room). The head is one closed shape: the photo on the front, cheek and temple colours taken from the photo beside it, hair and ears made by code. Everything is drawn by code; no models are downloaded. Without 3D graphics the page falls back to the flat portrait.
- Clothes change by themselves for Meeting, Focus, Game and other modes; the switch is in the dressing room under Shape and scene.
- Making an assistant from a photo is for adults (18 or over) using their own face.

## Live PC link
`voice/pc.py` keeps one PowerShell open (no admin rights) and gives real CPU, GPU, memory, battery, network, storage and driver readings, plus a fixed list of real actions: brightness, volume, screenshot, lock, and opening the browser, Notepad, Calculator, Settings or Explorer. Only the OneKey page can call it. Operating modes, fan speed, temperature, charge limit, lighting and hardware switches are still simulated: they need the PC maker's BIOS/EC functions. The "Live PC" button in the header switches to demo values.

`voice/models/small` (480 MB, optional) is a second, slower speech model, used only on mains power when the quick one did not understand.

## My Brain (personal assistant)
- Copied text: summary, translation, reply, simple explanation, correction or to-dos. The clipboard is read only on request and sent to the AI only after a Yes.
- Meeting notes: speech becomes text on this PC, line by line, in `brain.json`; no recording is kept. The AI summary is made only after a Yes, or when “Sum up with AI” is pressed. Tell everyone in the room before starting.
- Repeating reminders (every hour, day, weekday or week), a plan for the day, days until a date, and “Open in mail” for drafts.
- `src/brainwords.js` understands personal requests (memory, to-dos, reminders, timers, scenes, weather, money, sums) in Japanese and English; tests: `node src/brainwords.test.mjs`. `src/brain.js` is the screen and the actions.
- `voice/brain.py` keeps memories, to-dos and reminders in `~/.local/share/onekey/brain.json` (this PC only, readable by its owner only). Passwords and card numbers are refused. Reminders ring in the page and as a Windows notification. The guided demo and "Demo values" show made-up examples, never this file.
- `voice/cloud.py` pools free online AIs. No sign-up: OVHcloud, Kilo. Free account and pasted key: Groq, Google Gemini, SambaNova, Cloudflare (account ID and token), Mistral, Cohere, NVIDIA, Z.ai. Log in: OpenRouter. When one is busy, at its limit or silent, the next one answers. Kilo, OpenRouter and Z.ai are limited to their free models in the code. Keys are in `~/.local/share/onekey/keys.json` and never reach the page.
- Notes are sent only if the user switches that on; online speech recognition (Groq) is also off by default. Many free plans may use questions to improve the service: no confidential text. Use accounts without a payment method.
- Trial use only: NVIDIA and Cohere allow trial use, not a product. Shipping OneKey to customers needs a paid or agreed service. Left out on 2026-12-25: GitHub Models (closed), Ollama cloud, Hugging Face, Cerebras (no permanent free plan).
- No key needed: Open-Meteo (weather), Wikipedia, open.er-api.com (exchange rates), Nager.Date (holidays). Check each service's terms before commercial use.
- Key setup (`src/keys.js`, `voice/keys.py`): press once, press twice and hold each have their own action or any typed request, saved in `~/.local/share/onekey/keyset.json`. The key that stands in for the dedicated key is Ctrl+Alt+O, F8, F9, Pause, Scroll Lock or Insert; it works from any Windows app while the server runs, and only OneKey gets it then. Browser, snip, lock, mute, Calculator and Notepad run even when the page is closed. The server stays on while a reminder is due within a day.
- My twin (`src/twin.js`, `src/style.js`, `like_me` in `voice/brain.py`): learns ten answers about the owner, facts said aloud, up to 12 writing samples and corrected drafts; writes or answers like the owner through the connected AI; copies the face live from the camera; speaks at the owner's pitch and pace with an installed voice (not a voice copy); stands in while the owner is away. Saved in `~/.local/share/onekey/brain.json`. Pictures and recordings are never kept.
- What goes online: "Write as me" and "What would I say?" send the request, About me, the last facts and answers and the last 6 samples, only after a button or a yes. If the user lets the AI see their notes, About me and facts go with normal questions too. Stand in uses fixed sentences only, no AI, always says it is an AI, and is not a lock screen.

## Live tools
`src/live.js` (page and actions), `src/livewords.js` (phrases, hand and desk logic; tests: `node src/live.test.mjs`), `voice/win.py` (Windows side).
- Screen helper: reads the text of the first normal window behind OneKey with the text recognition built into Windows. The picture stays in memory. The text goes to the connected AI only after a button or a yes, and can be edited first.
- Interpreter: Japanese, English, Chinese (Taiwan), Korean. The language is detected and speech becomes text on this PC; only the text goes to the AI. A language without an installed voice is shown as large text.
- Hand control: MediaPipe gesture recognizer (Apache-2.0, `voice/face/gesture_recognizer.task`). Thumb up/down answers questions, pinch turns the volume, a swipe changes the page, or sends Page Up/Down when another app is in front. Four signs can be assigned.
- Desk guard: MediaPipe face detector (Apache-2.0, `voice/face/face_detector.tflite`). Counts down 10 seconds, then locks or lets the twin stand in; never while the keyboard or mouse is in use. Sees that someone is there, not who. Not a security product.
- Find and open: Windows search index and Start menu apps. Only results of the last search can be opened; programs and scripts are only shown in their folder.
- Automations: saved in `brain.json`, run while the page is open.

## Live translation
`src/captions.js` (page, pop-up, translating), `voice/sound.py` (the PC's own sound, WASAPI loopback). Live tools, "Live translation", "Start in a pop-up". The pop-up stays above other apps, also when OneKey is minimized. Source: PC sound (Teams, Zoom, videos), microphone, or both. Languages: Japanese, English, Chinese (Taiwan), Korean. Speech is recognised on this PC; Edge's built-in translator works on this PC after a one-time download per language (a few minutes). Text goes to a connected AI only when that switch is on. A browser opens the pop-up only after a click, so the voice command shows the button.

## Conversation
`src/voice.js`, `src/ear.js` (`CutIn`), `src/talk.js` (tests: `voice.test.mjs`). Press the microphone once: OneKey answers and listens again by itself. Talk over it and it stops and listens. After "uh-huh" it goes on from the same sentence. "That's all", 25 seconds of silence or another press ends it. Headphones make interrupting more reliable.

## To-do list
`src/todos.js` (words to day, time and star; tests: `todos.test.mjs`), My Brain, "To-do". "Call Ken tomorrow at 3pm !" sets the day, the time and the star. Steps by hand or by AI, undo, a notification when a timed task is due.

## AR
`src/ar.js` (tests: `ar.test.mjs`). "Place in AR": the laptop in the camera picture, moved by pinching or with the mouse. "3D window": the picture follows the head. Both use only the webcam; there is no VR headset mode.

## Key setup
"Press to choose" takes the next key pressed. The lamp shows each real press. F1 to F24, Pause, Scroll Lock and Insert work alone; other keys need two helper keys. A key used by another app is reported.

## Understanding spoken commands
Order: `src/say.js` (everyday sentences, "a bit more", questions, several requests in one sentence), then the fixed commands of `src/intents.js`, `livewords.js`, `brainwords.js`; what is still unclear goes to the connected AI, which answers with known commands (`voice/brain.py`, `messages`). Harmless ones are done at once, others (close, lock, delete, microphone, camera) ask first. A long sentence that only contains a command word is checked by the AI too (`sure`).
`src/acts.js` names each action; the card above the voice bar shows every step with its real result, a failure as a failure, and "Undo". Volume is set exactly and read back from Windows (`OkVol` in `voice/pc.py`).
Speech: Japanese or English is recognised whatever the language of the screen (`tongue` in `voice/hear.py`). The quick model hears 静音 as 性能, so for these words the larger one decides (`ALIKE`). Tests: `src/say.test.mjs`.

