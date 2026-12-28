"""What OneKey can see and open on this Windows PC: the text in the window behind it, installed apps, and files in the Windows search index. Pictures stay in memory; nothing leaves the PC from here."""
import base64, json, re, threading, time, unicodedata
b64 = lambda s: base64.b64encode(s.encode()).decode()
TEXT = "[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('%s'))"
OUT = "[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((%s)))"
# The first normal window behind OneKey, drawn into memory even when another window covers it.
CS = r"""using System;using System.Text;using System.Drawing;using System.Diagnostics;using System.Runtime.InteropServices;public class OkWin{[StructLayout(LayoutKind.Sequential)]public struct R{public int L,T,Rt,B;}[DllImport("user32.dll")]static extern IntPtr GetTopWindow(IntPtr h);[DllImport("user32.dll")]static extern IntPtr GetWindow(IntPtr h,uint c);[DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);[DllImport("user32.dll")]static extern bool IsIconic(IntPtr h);[DllImport("user32.dll")]static extern bool GetWindowRect(IntPtr h,out R r);[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr h,StringBuilder s,int n);[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr h,StringBuilder s,int n);[DllImport("user32.dll")]static extern bool PrintWindow(IntPtr h,IntPtr d,uint f);[DllImport("user32.dll")]static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);[DllImport("dwmapi.dll")]static extern int DwmGetWindowAttribute(IntPtr h,int a,out int v,int s);[DllImport("user32.dll")]static extern int GetWindowLong(IntPtr h,int i);static bool Blank(Bitmap b){int f=b.GetPixel(b.Width/2,b.Height/2).ToArgb(),n=0;for(int i=0;i<1500;i++)if(b.GetPixel((i*37+11)%b.Width,(i*53+40)%b.Height).ToArgb()!=f)n++;return n<4;}public static string Title="";public static Bitmap Shot(string only){IntPtr old=IntPtr.Zero;try{old=SetThreadDpiAwarenessContext(new IntPtr(-4));}catch{}try{Title="";for(IntPtr h=GetTopWindow(IntPtr.Zero);h!=IntPtr.Zero;h=GetWindow(h,2)){if(!IsWindowVisible(h)||IsIconic(h))continue;int c=0;DwmGetWindowAttribute(h,14,out c,4);if(c!=0)continue;var t=new StringBuilder(300);GetWindowText(h,t,300);string s=t.ToString();if(s.Length==0)continue;if(only.Length>0?s!=only:s.StartsWith("OneKey"))continue;var k=new StringBuilder(100);GetClassName(h,k,100);string n=k.ToString();if(n=="Progman"||n=="WorkerW"||n=="Shell_TrayWnd"||n=="ConsoleWindowClass"&&s.Contains("wsl.exe"))continue;R r;GetWindowRect(h,out r);int w=r.Rt-r.L,g=r.B-r.T;if(w<160||g<90||(GetWindowLong(h,-20)&0x080000A8)!=0&&only.Length==0)continue;var b=new Bitmap(w,g);using(var q=Graphics.FromImage(b)){IntPtr d=q.GetHdc();PrintWindow(h,d,2);q.ReleaseHdc(d);}if(Blank(b)&&only.Length==0){b.Dispose();continue;}Title=s;return b;}return null;}finally{if(old!=IntPtr.Zero)SetThreadDpiAwarenessContext(old);}}}"""
SETUP = "if(-not('OkWin' -as [type])){Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition (" + TEXT % b64(CS) + ");Add-Type -AssemblyName System.Drawing,System.Runtime.WindowsRuntime;[void][Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime];[void][Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics,ContentType=WindowsRuntime];[void][Windows.Graphics.Imaging.SoftwareBitmap,Windows.Graphics,ContentType=WindowsRuntime];[void][Windows.Globalization.Language,Windows.Foundation,ContentType=WindowsRuntime];$okAs=([WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0];function okWait($o,$t){$k=$okAs.MakeGenericMethod($t).Invoke($null,@($o));[void]$k.Wait(12000);$k.Result}}"
# Reads the picture with the recogniser of Windows itself, once for each language it has
SEE = SETUP + ";$b=[OkWin]::Shot(" + TEXT.replace("%s", "@@") + ");$j=@{title=[OkWin]::Title;w=0;read=@{}};if($b){$j.w=$b.Width;$z=[math]::Min(2,[math]::Min(4000/$b.Width,4000/$b.Height));if($z -gt 1.1){$c=New-Object Drawing.Bitmap ([int]($b.Width*$z)),([int]($b.Height*$z));$g=[Drawing.Graphics]::FromImage($c);$g.InterpolationMode='HighQualityBicubic';$g.DrawImage($b,0,0,$c.Width,$c.Height);$g.Dispose();$b.Dispose();$b=$c};$m=New-Object IO.MemoryStream;$b.Save($m,[Drawing.Imaging.ImageFormat]::Bmp);$b.Dispose();$m.Position=0;$s=[IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($m);$d=okWait ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($s)) ([Windows.Graphics.Imaging.BitmapDecoder]);$p=okWait ($d.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap]);foreach($l in 'ja','en'){$e=[Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages|?{$_.LanguageTag -like ($l+'*')}|Select -First 1;if($e){$o=okWait (([Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($e)).RecognizeAsync($p)) ([Windows.Media.Ocr.OcrResult]);$j.read[$l]=@($o.Lines|%{$_.Text})}};$p.Dispose();$m.Dispose()};" + OUT % "$j|ConvertTo-Json -Compress -Depth 4"
APPS = OUT % "@(Get-StartApps|%{@{n=$_.Name;i=$_.AppID}})|ConvertTo-Json -Compress"
FIND = "$c=New-Object -ComObject ADODB.Connection;$c.Open(\"Provider=Search.CollatorDSO;Extended Properties='Application=Windows';\");$a=@();foreach($q in (" + TEXT + ").Split([char]10)){$r=$c.Execute($q);while(-not $r.EOF){$a+=@{p=(([string]$r.Fields.Item(0).Value) -replace '^file:/*','' -replace '/','\\');d=([datetime]$r.Fields.Item(1).Value).ToString('s');s=[string]$r.Fields.Item(2).Value;f=[string]$r.Fields.Item(3).Value};$r.MoveNext()}};$c.Close();" + OUT % "ConvertTo-Json -Compress @($a)"
CJK = re.compile(r'[぀-ヿ㐀-鿿]')
def tidy(lines):
    """Windows puts a space between Japanese letters; takes those out and drops specks."""
    out = []
    for l in lines:
        l = re.sub(r'(?<=[぀-ヿ㐀-鿿、。・「」（）ー]) (?=[぀-ヿ㐀-鿿、。・「」（）ー])', '', l).strip()
        l = re.sub(r'(?<=[぀-ヿ㐀-鿿、。]) (?=[\dA-Za-z])|(?<=[\dA-Za-z%]) (?=[぀-ヿ㐀-鿿、。])', '', l)
        if len(re.sub(r'\W', '', l)) > 1: out.append(l)
    return '\n'.join(out)
def pick(read):
    """Japanese reading when there is Japanese on the screen, otherwise the English one, which spells better."""
    as_list = lambda v: v if isinstance(v, list) else [v] if v else []
    ja, en = tidy(as_list(read.get('ja'))), tidy(as_list(read.get('en'))); n = len(CJK.findall(ja))
    return ja if ja and (not en or n > max(4, len(ja) * .04)) else en
ALIAS = {'エクセル': 'excel', 'ワード': 'word', 'パワーポイント': 'powerpoint', 'パワポ': 'powerpoint', 'アウトルック': 'outlook', 'チームズ': 'teams', 'クローム': 'chrome', 'エッジ': 'edge', 'ズーム': 'zoom', 'スラック': 'slack', 'ライン': 'line', 'スポティファイ': 'spotify', 'ワンノート': 'onenote', 'ワンドライブ': 'onedrive', 'ペイント': 'paint', 'フォト': 'photos', 'スチーム': 'steam', 'ディスコード': 'discord', 'カメラ': 'camera', '電卓': 'calculator', '計算機': 'calculator', 'メモ帳': 'notepad', '設定': 'settings', 'メール': 'outlook', 'mail': 'outlook', 'email': 'outlook', 'ストア': 'store', 'カレンダー': 'calendar', '時計': 'clock', '付箋': 'sticky notes', 'タスクマネージャー': 'task manager', 'ターミナル': 'terminal', 'vs code': 'visual studio code', 'vscode': 'visual studio code'}
BACK = {'calculator': '電卓', 'notepad': 'メモ帳', 'settings': '設定', 'paint': 'ペイント', 'photos': 'フォト', 'camera': 'カメラ', 'calendar': 'カレンダー', 'clock': 'クロック', 'sticky notes': '付箋', 'task manager': 'タスク マネージャー', 'terminal': 'ターミナル', 'store': 'microsoft store'}
JUNK = re.compile(r'uninstall|アンインストール|readme|read me|release notes|documentation|manual|website|リリース ?ノート|オンライン ?ドキュメント', re.I)
flat = lambda s: re.sub(r'\s+', ' ', unicodedata.normalize('NFKC', str(s)).lower()).strip()
def match(q, apps):
    """The installed app the user means, or None: never a guess that shares only a few letters."""
    q = re.sub(r'^(the|my|microsoft) |( app| application|アプリ)$', '', flat(q)).strip(); best, top = None, 0
    if not q: return None
    for w in {q, ALIAS.get(q, q), BACK.get(ALIAS.get(q, q), q)}:
        for a in apps:
            n = flat(a['n'])
            if JUNK.search(n): continue
            v = 100 if n == w else 90 if n == 'microsoft ' + w else 80 if n.startswith(w + ' ') else 70 if w.isascii() and re.search(r'(?<![a-z0-9])' + re.escape(w) + r'(?![a-z0-9])', n) else 55 if len(w) > 3 and n.replace(' ', '').startswith(w.replace(' ', '')) else 50 if not w.isascii() and len(w) > 1 and w in n else 0
            v and (v := v - len(n) / 100)
            if v > top: best, top = a, v
    return best
PROG = {'excel': 'excel', 'word': 'winword', 'powerpoint': 'powerpnt', 'teams': 'ms-teams', 'edge': 'msedge', 'vs code': 'code', 'visual studio code': 'code', 'notepad': 'notepad', 'explorer': 'explorer', 'file explorer': 'explorer', 'エクスプローラー': 'explorer'}
KIND = {'pdf': ('.pdf',), 'excel': ('.xlsx', '.xls', '.xlsm', '.csv'), 'word': ('.docx', '.doc'), 'slides': ('.pptx', '.ppt'), 'photo': ('.jpg', '.jpeg', '.png', '.heic', '.webp'), 'video': ('.mp4', '.mov', '.avi', '.mkv')}
SAFE = {x for k in KIND.values() for x in k} | {'.txt', '.md', '.rtf', '.gif', '.bmp', '.mp3', '.wav', '.m4a', '.one', '.msg', '.eml', '.odt', '.ods'}  # opened directly; anything else is only shown in its folder
def queries(q, kind):
    """Search sentences for the Windows index: names first, then words inside files. Only letters and digits of the question get in."""
    words = [w for w in re.findall(r'\w+', unicodedata.normalize('NFKC', q)) if w.strip('_') and (len(w) > 1 or not w.isascii())][:5]; words = [w[:40].replace('_', '[_]') for w in words]
    ext = ' AND (' + ' OR '.join(f"System.FileExtension = '{e}'" for e in KIND[kind]) + ')' if kind in KIND else ''
    if not words and not ext: return []
    head = "SELECT TOP %d System.ItemUrl, System.DateModified, System.Size, System.ItemType FROM SYSTEMINDEX WHERE SCOPE='file:' AND NOT System.FileExtension = '.lnk'" + ext.replace('%', '%%'); tail = ' ORDER BY System.DateModified DESC'
    out = [head % 40 + ''.join(f" AND System.FileName LIKE '%{w}%'" for w in words) + tail]
    if words: out.append(head % 20 + ' AND CONTAINS(System.Search.Contents, \'' + ' AND '.join(f'"{w}"' for w in words if w != '[_]').replace('[_]', '_') + "')" + tail)
    return out
IDLE = "if(-not('OkIdle' -as [type])){Add-Type 'using System;using System.Runtime.InteropServices;public class OkIdle{struct L{public uint s,t;}[DllImport(\"user32.dll\")]static extern bool GetLastInputInfo(ref L l);public static int S(){var l=new L();l.s=8;GetLastInputInfo(ref l);return (int)(((uint)Environment.TickCount-l.t)/1000);}}'};[OkIdle]::S()"
class Win:
    def __init__(self, pc): self.pc, self.apps, self.at, self.found, self.lock = pc, [], 0, {}, threading.Lock()
    def ask(self, line):
        out = self.pc.run(line)[0]
        return json.loads(base64.b64decode(out)) if out else None
    def see(self, only=''):
        """The window behind OneKey: its title and the text in it."""
        d = self.ask(SEE.replace('@@', b64(only))) or {}; return {'title': (d.get('title') or '')[:120], 'text': pick(d.get('read') or {})[:9000]}
    def idle(self):
        """Seconds since the keyboard or mouse was last used."""
        return int(self.pc.run(IDLE)[0] or 0)
    def installed(self):
        with self.lock:
            if time.time() - self.at > 900:
                a = self.ask(APPS) or []; self.apps, self.at = a if isinstance(a, list) else [a], time.time()
            return self.apps
    def window(self, q, shut):
        """Closes or shows an open window of the named program. Closing is a normal close, so unsaved work is asked about. Never OneKey itself."""
        q = re.sub(r'^(the|my|microsoft) |( app| application|アプリ)$', '', flat(str(q)[:60])).strip(); names = {q, ALIAS.get(q, q), BACK.get(ALIAS.get(q, q), q)} - {''}; best, top = None, 0
        if 'browser' in names or 'ブラウザ' in q: names |= {'edge', 'chrome', 'firefox'}
        for h, prog, title in self.pc.windows():
            t, p = flat(title), prog.lower()
            if re.match(r'onekey\b', t) or title in ('Program Manager', 'Windows Input Experience', 'Windows 入力エクスペリエンス'): continue
            tail = re.split(r' [-–—|] ', t)[-1]
            v = max(((100 if PROG.get(w, w) == p or tail == w else 90 if re.search(r'(?<![a-z0-9])' + re.escape(w) + r'(?![a-z0-9])', tail) and w.isascii() else 85 if not w.isascii() and w in tail else 60 if len(w) > 3 and w in t else 0) for w in names), default=0)
            if v > top: best, top = (h, tail or title), v
        if not best: return {'app': None}
        r = self.pc.window(best[0], shut); name = next((w['n'] for w in [match(q, self.installed())] if w), best[1]); return {'app': name, 'ok': r in ('closed', 'True'), 'asks': r == 'asks'}
    def app(self, q, go=True):
        a = match(str(q)[:60], self.installed())
        if not a: return None
        if go and not self.pc.launch("Start-Process ('shell:AppsFolder\\'+(" + TEXT % b64(a['i']) + "))", a['n']): return None
        return a['n']
    def find(self, q, kind=None):
        sql = queries(str(q)[:80], kind); hits = (self.ask(FIND % b64('\n'.join(sql))) or []) if sql else []; seen, out = set(), []
        for h in hits if isinstance(hits, list) else [hits]:
            if h['p'] in seen or re.search(r'\\(AppData|node_modules|__pycache__|\$Recycle\.Bin|site-packages)\\', h['p'], re.I): continue
            seen.add(h['p']); folder, _, name = h['p'].rpartition('\\'); out.append({'id': str(len(out)), 'name': name, 'folder': folder, 'at': h['d'], 'size': int(h['s'] or 0), 'dir': h['f'] == 'Directory'})
        self.found = {f['id']: f for f in out[:12]}; return out[:12]
    def open(self, i, show=False):
        """Opens one of the files of the last search, and nothing else. Programs and scripts are only shown, never started."""
        f = self.found.get(str(i))
        if not f: return False
        path = f['folder'] + '\\' + f['name']; ext = '.' + path.rpartition('.')[2].lower()
        if not show and (f['dir'] or ext in SAFE): return self.pc.launch("Invoke-Item -LiteralPath (" + TEXT % b64(path) + ") -ErrorAction Stop", f['name'].rpartition('.')[0] or f['name'])
        return self.pc.launch("Start-Process explorer.exe -ArgumentList ('/select,\"'+(" + TEXT % b64(path) + ")+'\"')", f['folder'].rpartition('\\')[2])
