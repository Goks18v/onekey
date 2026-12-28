// Everyday sentences, follow-ups, several requests at once, and sentences that must not do anything.
import { parse, sure } from './intents.js';
import { amount, plain } from './say.js';
let n = 0, bad = 0; const now = new Date(2026, 11, 28, 13), eq = (k, a, b) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('FAIL', k, '\n  got ', JSON.stringify(a), '\n  want', JSON.stringify(b)); } };
// a short form of an action: type, then what matters
const sh = a => { const { t, ...r } = a; return t + ':' + (t === 'remind' ? r.text || (r.timer ? 'timer' : '') : t === 'site' ? r.q ? 'yt ' + r.q : r.k : [r.d, r.v, r.k, r.n, r.q, r.text].filter(x => x !== undefined && x !== '').join(' ')); }, got = (s, last) => parse(s, now, last).map(sh).join(' + ');
for (const line of `
bright +|it's too dark in here|I can't see the screen|the screen is so dark|could you make the screen a bit brighter please|画面が暗くて見えない|画面が暗い|もう少し画面を明るくして
bright -|the screen is too bright|my eyes hurt, dim it a bit|まぶしい|ちょっと暗くして|画面が明るすぎる|目が痛い|my eyes are getting tired|目が疲れてきた
bright 70|set brightness to seventy|明るさを70%にして|brightness 70 percent|画面の明るさを七十にして
bright 100|make the brightness maximum|明るさを最大にして
volup|can you make it louder|I can't hear anything|the sound is too low|音をもっと大きくして|音が小さい|聞こえない|turn the volume up a bit please|音量を上げてもらえますか
voldown|it's too loud|the music is too loud|音がうるさい|音が大きすぎる|turn down the volume
volume 30|set the volume to 30|volume thirty|音量を30にして|音量を三十にして|音量を32して|put the volume at 30 percent|音量30
volume 50|音量を半分にして|set volume to fifty percent
volume 100|音量を最大にして|full volume
volby -10|turn the volume down by 10|音量を10下げて
volby +20|音量を20上げて|increase the volume by 20
mute|mute|mute the sound|ミュートにして|音を消して|turn the sound off|please mute my laptop
unmute|unmute|unmute the sound|ミュートを解除して|音を出して|turn the sound back on
shot|take a picture of the screen|capture my screen|take a screenshot for me|画面を撮って|スクショ撮って
lock|lock my computer|パソコンにロックをかけて`.trim().split('\n')) { const [w, ...l] = line.split('|'); for (const s of l) eq(s, got(s), 'pc:' + w); }
for (const line of `
is:cam|is the camera on|is my webcam enabled?|カメラはオンになってる？|カメラはオンですか
is:mode|what mode am I in|which mode is it in|今のモードは？|今のモードを教えて
is:vol|what's the volume|how loud is it|音量はいくつ？|今の音量は？
is:pad|is the touchpad working|タッチパッドは使える？
date:|what day is it|what's the date today|今日は何日|今日は何曜日？
ask:time|tell me the time|what time is it now|今何時ですか
ask:bat|how's my battery doing|how long will the battery last|what's the battery at|am I running low on battery|is it charging|バッテリーあとどのくらい|電池は大丈夫|バッテリーは足りる？
ask:temp|my laptop is getting really hot|is my pc overheating|パソコンが熱い
scene:focus|I need to concentrate for a while|help me focus|集中したいんだよね
hw:cam false|switch the camera off please|could you disable my webcam|カメラを使えないようにして|カメラをオフにしてください
hw:cam true|can you turn on the camera|カメラをオンにしてほしい
mode:quiet|put it in quiet mode|性音モードにして|静かにして|静音モードにしてもらえますか
mode:perf|I need more power|もっと速くして|can you switch to performance mode
mode:balance|go back to normal mode|普通のモードに戻して
app:word|open up Word for me|could you open word please
app:エクセル|エクセルを立ち上げて|エクセルを開いてください|エクセルを開いてもらえますか
close:excel|close excel|can you close Excel please|quit Excel
close:エクセル|エクセルを閉じて|エクセルを終了して
front:chrome|switch to chrome|go back to Chrome
site:youtube|open youtube|go to YouTube|ユーチューブを開いて|YouTubeを見せて
site:gmail|open my gmail|Gmailを開いて
site:google.com|go to google.com|open google.com please
site:yt cats|search youtube for cats|find cats on youtube|play cats on YouTube
site:yt 猫|YouTubeで猫を検索して|ユーチューブで猫の動画を見せて
web:台北のホテル|グーグルで台北のホテルを検索して|台北のホテルを検索して
web:laptops|search the web for laptops|search for laptops on google
folder:downloads|open my downloads|open the downloads folder|ダウンロードフォルダを開いて|ダウンロードを開いて
folder:trash|open the recycle bin|ごみ箱を開いて
setting:main|open the settings|go to settings|設定を開いて|Windowsの設定を開いて
setting:wifi|open wifi settings|Wi-Fiの設定を開いて|connect to wifi
setting:bluetooth|turn on bluetooth|ブルートゥースをオンにして
setting:background|change my wallpaper|壁紙を変えて
list:todos|show me the to do list|what do I have to do today|今日のやることは？|what's left to do
brief:|what's on my schedule today|今日の予定は？
todo:buy milk|add buy milk to my list|add buy milk
todo:牛乳を買う|牛乳を買うを追加して|牛乳を買うをリストに入れて
remind:call Ken|remind me to call Ken at 5|could you remind me to call Ken at 5
remind:田中さんに電話|5時に田中さんに電話ってリマインドして
remind:timer|set a timer for ten minutes|10分タイマー
remind:wake|7時に起こして|wake me up at 7 am
media:play|play some music|pause|pause the music|音楽をかけて|一時停止
media:track|next song|skip|次の曲にして|スキップして
media:desktop|minimize all windows|show desktop|デスクトップを見せて
view:brain|go to my brain|マイブレインを開いて
twin:open|open my twin|マイツインを開いて
view:live|open live tools|ライブツールを見せて
view:key|go to key settings|キー設定を開いて
view:plan|show me the roadmap page
view:home|show the control page|ホームに戻って
twin:away|I'm going to lunch|I'll be right back|ちょっとお昼に行ってきます|席を外します
scroll:down|scroll down|下にスクロールして
scroll:up|scroll up a bit|上にスクロール
color:#2f6bff|change the colour to blue|キーボードの色を青にして
color:#000000|turn off the keyboard light|キーボードのライトを消して
caption:start|translate this meeting|会議を翻訳して
help:|help me|what can I say|使い方を教えて`.trim().split('\n')) { const [w, ...l] = line.split('|'); for (const s of l) { const g = got(s).replace(/^twin:away$/, 'twin:away').replace(/^caption:start.*/, 'caption:start').replace(/ $/, ''); eq(s, g.toLowerCase() === w.toLowerCase() ? w : g, w); } }
// follow-ups
const P = (v, k) => ({ t: 'pc', v, ...(k !== undefined ? { n: k } : {}) });
for (const [s, last, w] of [['a bit more', P('volup'), 'pc:volup'], ['more', P('voldown'), 'pc:voldown'], ['a bit more', P('volume', 30), 'pc:volup'], ['もっと', P('bright', '-'), 'pc:bright -'], ['turn it down a little', P('bright', '+'), 'pc:bright -'], ['turn it up', null, 'pc:volup'], ['turn it down', P('volume', 80), 'pc:voldown'], ['too much', P('volup'), 'pc:voldown'], ['もう少し明るくして', null, 'pc:bright +'], ['again', { t: 'media', v: 'track' }, 'media:track'], ['more', null, ''], ['もう一回', P('bright', '+'), 'pc:bright +']]) eq(s + ' after ' + JSON.stringify(last), got(s, last), w);
// several at once
for (const [s, w] of [['open Excel and turn the volume down', 'app:Excel + pc:voldown'], ['mute the sound and then lock my computer', 'pc:mute + pc:lock'], ['エクセルを開いて音量を下げて', 'app:エクセル + pc:voldown'], ['静音モードにして、明るさを40%にして、カメラをオフにして', 'mode:quiet + pc:bright 40 + hw:cam false'], ['set the volume to 20, open YouTube and dim the screen', 'pc:volume 20 + site:youtube + pc:bright -'], ['remind me to buy milk and call Ken at 5', 'remind:buy milk and call Ken'], ['search for cats and dogs', 'web:cats and dogs'], ['quiet mode and remind me at 5 to call Ken', 'mode:quiet + remind:call Ken']]) eq(s, got(s), w);
// nothing, or not a change
for (const s of ["don't mute the sound", 'カメラをオフにしないで', "don't close Excel"]) eq(s, ['', 'none:'].includes(got(s)), true);
for (const s of ['the weather is nice today', 'I like cats and dogs', 'did you see the football', '今日は天気がいいですね', 'write a poem about a dark screen', 'my friend is too loud on the phone in the office', 'tell me a story about a bright day', 'show me some cat videos', 'the sound of rain is nice', '昨日の会議は長かった']) { const g = got(s); eq(s, /^(|req:0|twin:.*)$/.test(g) || g, true); }
for (const [s, w] of [['thirty five', 35], ['三十五', 35], ['十', 10], ['半分', 50], ['max', 100], ['zero percent', 0], ['a lot', null], ['250', 100]]) eq('amount ' + s, amount(s), w);
for (const [s, w] of [['Could you please open Word for me?', 'open Word'], ['えっと、カメラをオフにしてもらえますか？', 'カメラをオフにして'], ['すみません、メモ帳を開いてください', 'メモ帳を開いて'], ['Soft music', 'Soft music'], ['Justice', 'Justice']]) eq('plain ' + s, plain(s), w);
for (const [s, w] of [['quiet mode', true], ['please switch my computer to quiet mode', true], ['everything is so quiet that I miss half of what they say', false], ['could you make things less noisy and show me some cat videos', false], ['静音モードにして', true], ['昨日はとても静かだったけど今日の会議はどうなるんだろうと思って', false], ['quiet mode and turn off the camera', true], ['set the volume to 20, open YouTube and dim the screen', true], ["I'm in a meeting", true]]) eq('sure ' + s, sure(s, parse(s, now)), w);
console.log(`say: ${n - bad}/${n}`); process.exit(bad ? 1 : 0);
