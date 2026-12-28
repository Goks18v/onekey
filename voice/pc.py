"""Real readings and a short fixed list of real actions on this Windows PC. One PowerShell stays open; no admin rights, nothing leaves the PC."""
import base64, json, os, re, subprocess, threading, time
import keys
PORT = int(os.environ.get('ONEKEY_PORT', 8770))
WINDOW = {'browser': 'Edge', 'notepad': '', 'calc': '', 'settings': '', 'files': ''}  # actions that open a window
READ = r"""$o=Get-CimInstance Win32_OperatingSystem;$p=[Windows.Forms.SystemInformation]::PowerStatus;$c=(Get-CimInstance Win32_PerfFormattedData_PerfOS_Processor|?{$_.Name -eq '_Total'}).PercentProcessorTime;$g=(Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine -EA 0|?{$_.Name -like '*engtype_3D'}|Measure-Object UtilizationPercentage -Sum).Sum;$b=(Get-CimInstance -Namespace root/wmi WmiMonitorBrightness -EA 0|Select -First 1).CurrentBrightness;@{cpu=[int]$c;gpu=[int]$g;ram=[math]::Round(($o.TotalVisibleMemorySize-$o.FreePhysicalMemory)/1MB,1);ramMax=[math]::Round($o.TotalVisibleMemorySize/1MB);bat=[int]($p.BatteryLifePercent*100);hasBat=($p.BatteryChargeStatus -ne 'NoSystemBattery');ac=($p.PowerLineStatus -eq 'Online');bright=$b}|ConvertTo-Json -Compress"""
CHECK = r"""$d=Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'";$bad=@(Get-CimInstance Win32_PnPEntity -Filter "ConfigManagerErrorCode<>0"|?{$_.ConfigManagerErrorCode -notin 22,45}).Count;$n=[Net.NetworkInformation.NetworkInterface]::GetIsNetworkAvailable();@{diskFree=[math]::Round($d.FreeSpace/1GB);diskMax=[math]::Round($d.Size/1GB);badDev=$bad;net=$n}|ConvertTo-Json -Compress"""
KEY = "(New-Object -ComObject WScript.Shell).SendKeys([string][char]%d*%d)"
LIGHT = "Get-CimInstance -Namespace root/wmi WmiMonitorBrightnessMethods|Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{Timeout=[uint32]1;Brightness=[byte]%d}|Out-Null"
DO = {'browser': 'Start-Process msedge', 'notepad': 'Start-Process notepad', 'calc': 'Start-Process calc', 'settings': 'Start-Process ms-settings:', 'files': 'Start-Process explorer', 'shot': 'Start-Process ms-screenclip:',
      'lock': 'rundll32.exe user32.dll,LockWorkStation', 'volup': KEY % (175, 5), 'voldown': KEY % (174, 5), 'mute': KEY % (173, 1), 'play': KEY % (179, 1), 'track': KEY % (176, 1), 'back': KEY % (177, 1), 'desktop': '(New-Object -ComObject Shell.Application).ToggleDesktop()', 'pgdn': "[Windows.Forms.SendKeys]::SendWait('{PGDN}')", 'pgup': "[Windows.Forms.SendKeys]::SendWait('{PGUP}')"}
# A Windows notification. The text travels as base64, so nothing in it can run as a command.
TOAST = r"""[void][Windows.UI.Notifications.ToastNotificationManager,Windows.UI.Notifications,ContentType=WindowsRuntime];$x=[Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent(1);$n=$x.GetElementsByTagName('text');[void]$n.Item(0).AppendChild($x.CreateTextNode('OneKey'));[void]$n.Item(1).AppendChild($x.CreateTextNode([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('%s'))));[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe').Show([Windows.UI.Notifications.ToastNotification]::new($x))"""
# FRONT brings a window that was just opened to the front; Windows would leave it behind the browser.
# HOT: one key or shortcut for the whole of Windows. Windows tells us about this key only; while it is down we look at this key alone, to tell a press from a hold.
FRONT = r"""using System;using System.Text;using System.Collections.Generic;using System.Threading;using System.Runtime.InteropServices;
public class OkFront{
delegate bool E(IntPtr h,IntPtr l);
[DllImport("user32.dll")]static extern bool EnumWindows(E e,IntPtr l);[DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);[DllImport("user32.dll")]static extern bool IsIconic(IntPtr h);[DllImport("user32.dll")]static extern bool ShowWindow(IntPtr h,int n);
[DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr h,StringBuilder s,int n);[DllImport("user32.dll")]static extern IntPtr GetForegroundWindow();[DllImport("user32.dll")]static extern bool SetForegroundWindow(IntPtr h);
[DllImport("user32.dll")]static extern void keybd_event(byte k,byte s,uint f,UIntPtr e);[DllImport("user32.dll")]static extern bool AllowSetForegroundWindow(int p);[DllImport("dwmapi.dll")]static extern int DwmGetWindowAttribute(IntPtr h,int a,out int v,int s);
[DllImport("user32.dll")]static extern int GetWindowLong(IntPtr h,int i);
static string T(IntPtr h){var t=new StringBuilder(300);GetWindowText(h,t,300);return t.ToString();}
public static string Front(){return T(GetForegroundWindow());}
public static void Free(){keybd_event(0xFC,0,0,UIntPtr.Zero);keybd_event(0xFC,0,2,UIntPtr.Zero);AllowSetForegroundWindow(-1);}
public static string[] Seen(){var l=new List<string>();EnumWindows(delegate(IntPtr h,IntPtr x){int c=0;if(IsWindowVisible(h)&&DwmGetWindowAttribute(h,14,out c,4)==0&&c==0&&T(h).Length>0)l.Add(h.ToInt64()+"|"+T(h));return true;},IntPtr.Zero);return l.ToArray();}
static bool Top(IntPtr h){if(IsIconic(h))ShowWindow(h,9);for(int i=0;i<8&&GetForegroundWindow()!=h;i++){Free();SetForegroundWindow(h);Thread.Sleep(50);}return GetForegroundWindow()==h;}
static IntPtr H(string s){return new IntPtr(long.Parse(s.Substring(0,s.IndexOf('|'))));}
public static bool Raise(string[] was,string hint,int ms){var o=new HashSet<string>();foreach(string s in was)o.Add(s.Substring(0,s.IndexOf('|')));IntPtr f0=GetForegroundWindow();int t0=Environment.TickCount;while(Environment.TickCount-t0<ms){foreach(string s in Seen())if(!o.Contains(s.Substring(0,s.IndexOf('|')))&&H(s)!=f0)return Top(H(s));if(GetForegroundWindow()!=f0)return true;if(hint.Length>0&&Environment.TickCount-t0>900)foreach(string s in Seen())if(H(s)!=f0&&s.IndexOf(hint,StringComparison.OrdinalIgnoreCase)>0)return Top(H(s));Thread.Sleep(80);}return false;}
[DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint p);[DllImport("user32.dll")]static extern bool PostMessage(IntPtr h,int m,IntPtr w,IntPtr l);[DllImport("user32.dll")]static extern bool IsWindow(IntPtr h);
public static string[] Who(){var l=new List<string>();foreach(string s in Seen()){uint p;GetWindowThreadProcessId(H(s),out p);string n="";try{n=System.Diagnostics.Process.GetProcessById((int)p).ProcessName;}catch{}int i=s.IndexOf('|');l.Add(s.Substring(0,i)+"|"+n+"|"+s.Substring(i+1));}return l.ToArray();}
public static bool Go(long h){return Top(new IntPtr(h));}
public static string Shut(long w){IntPtr h=new IntPtr(w);PostMessage(h,0x10,IntPtr.Zero,IntPtr.Zero);for(int i=0;i<25;i++){Thread.Sleep(100);if(!IsWindow(h)||!IsWindowVisible(h))return "closed";}Top(h);return "asks";}
public static bool Page(){foreach(string s in Seen())if(s.IndexOf("|OneKey")>0&&(GetWindowLong(H(s),-20)&8)==0)return Top(H(s));return false;}
}"""
HOT = r"""using System.Windows.Forms;
public class OneKeyHot:NativeWindow{[DllImport("user32.dll")]static extern bool RegisterHotKey(IntPtr h,int i,uint m,uint k);[DllImport("user32.dll")]static extern bool UnregisterHotKey(IntPtr h,int i);[DllImport("user32.dll")]static extern short GetAsyncKeyState(int k);[DllImport("user32.dll")]static extern bool PostMessage(IntPtr h,int m,IntPtr w,IntPtr l);
int vk,n,tries;uint mod;bool down,ok;DateTime t;string front="",next;System.Windows.Forms.Timer g=new System.Windows.Forms.Timer(),p=new System.Windows.Forms.Timer();
static void Say(string s){try{Console.Out.WriteLine(s);Console.Out.Flush();}catch{Environment.Exit(0);}}
public OneKeyHot(){CreateHandle(new CreateParams());IntPtr me=Handle;g.Interval=25;g.Tick+=delegate{double ms=(DateTime.UtcNow-t).TotalMilliseconds;if(down){if((GetAsyncKeyState(vk)&0x8000)==0){down=false;t=DateTime.UtcNow;if(n>1)Send("double");}else if(ms>550)Send("hold");}else if(ms>300)Send("tap");};
p.Interval=3000;p.Tick+=delegate{Say(".");if(vk!=0&&!ok&&tries++<40)Try();};p.Start();
var r=new Thread(delegate(){while(true){string l=Console.In.ReadLine();if(l==null)Environment.Exit(0);if(l.StartsWith("SET ")){next=l;PostMessage(me,0x8001,IntPtr.Zero,IntPtr.Zero);}}});r.IsBackground=true;r.Start();Say("UP");}
void Try(){ok=RegisterHotKey(Handle,1,mod,(uint)vk);Say("READY "+ok);}
void Send(string w){g.Stop();n=0;down=false;int s=2;if(front.IndexOf(w)>=0)s=OkFront.Page()?1:0;Say("KEY "+w+" "+s);}
protected override void WndProc(ref Message m){if(m.Msg==0x8001){string[] a=next.Split(' ');uint mm=uint.Parse(a[1]);int k=int.Parse(a[2]);front=a.Length>3?a[3]:"";if(k!=vk||mm!=mod||!ok){if(ok)UnregisterHotKey(Handle,1);ok=false;vk=k;mod=mm;tries=0;Try();}else Say("READY True");}else if(m.Msg==0x312){n++;down=true;t=DateTime.UtcNow;g.Start();}base.WndProc(ref m);}}"""
# The loudspeaker volume of Windows: read it, set it exactly, mute it.
VOL = r"""using System;using System.Runtime.InteropServices;
public class OkVol{
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface IE{int a();[PreserveSig]int GetDefaultAudioEndpoint(int f,int r,out ID d);}
[Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface ID{[PreserveSig]int Activate(ref Guid i,int c,IntPtr p,[MarshalAs(UnmanagedType.IUnknown)]out object o);}
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface IV{int a();int b();int c();int d();[PreserveSig]int SetScalar(float v,ref Guid g);int e();[PreserveSig]int GetScalar(out float v);int f();int g();int h();int i();[PreserveSig]int SetMute([MarshalAs(UnmanagedType.Bool)]bool m,ref Guid g);[PreserveSig]int GetMute([MarshalAs(UnmanagedType.Bool)]out bool m);}
[ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]class En{}
static IV Get(){ID d;Marshal.ThrowExceptionForHR(((IE)new En()).GetDefaultAudioEndpoint(0,1,out d));Guid i=typeof(IV).GUID;object o;Marshal.ThrowExceptionForHR(d.Activate(ref i,23,IntPtr.Zero,out o));return (IV)o;}
static string S(IV v){float f;bool m;v.GetScalar(out f);v.GetMute(out m);return (int)Math.Round(f*100)+" "+(m?1:0);}
/// set: "read", "to 30", "by -10", "mute 1". Answers "before-level before-mute after-level after-mute".
public static string Do(string k,int n){IV v=Get();Guid g=Guid.Empty;string was=S(v);float f;v.GetScalar(out f);if(k=="to")f=n/100f;if(k=="by")f+=n/100f;f=Math.Max(0,Math.Min(1,f));if(k=="to"||k=="by"){v.SetScalar(f,ref g);if(f>0)v.SetMute(false,ref g);}if(k=="mute")v.SetMute(n==1,ref g);return was+" "+S(v);}}"""
FOLDER = {'downloads': 'Downloads', 'documents': 'Personal', 'desktop': 'Desktop', 'pictures': 'My Pictures', 'videos': 'My Video', 'music': 'My Music', 'trash': 'RecycleBinFolder'}
SETTING = {'main': '', 'wifi': 'network-wifi', 'bluetooth': 'bluetooth', 'display': 'display', 'sound': 'sound', 'power': 'powersleep', 'update': 'windowsupdate', 'apps': 'appsfeatures', 'printers': 'printers', 'background': 'personalization-background', 'language': 'regionlanguage', 'mouse': 'mousetouchpad', 'network': 'network-status', 'notifications': 'notifications', 'storage': 'storagesense', 'clock': 'dateandtime', 'privacy': 'privacy'}
def add(name, cs, refs=''): return "if(-not('%s' -as [type])){Add-Type %s -TypeDefinition ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('%s')))}" % (name, refs, base64.b64encode(cs.encode()).decode())
HOTKEY = add('OneKeyHot', '\n'.join(l for l in FRONT.splitlines() if l.startswith('using')) + '\n' + HOT + '\n' + '\n'.join(l for l in FRONT.splitlines() if not l.startswith('using')), '-ReferencedAssemblies System.Windows.Forms') + ';$h=New-Object OneKeyHot;[Windows.Forms.Application]::Run()'
URL = re.compile(r"https://www\.bing\.com/search\?q=[A-Za-z0-9%._~+-]{1,900}|https://www\.youtube\.com/results\?search_query=[A-Za-z0-9%._~+-]{1,900}|https://(?:[a-z0-9](?:[a-z0-9-]{0,62})\.)+[a-z]{2,8}/")
class PC:
    def __init__(self):
        self.lock, self.p, self.last, self.at, self.want, self.more = threading.Lock(), None, None, 0, 0, None
        self.presses, self.keyed, self.last_key, self.hot, self.up, self.pressed, self.way, self.set, self.closed = 0, 0, None, None, False, threading.Condition(), 'tap', keys.load(), False
        threading.Thread(target=self.loop, daemon=True).start(); threading.Thread(target=self.listen, daemon=True).start()
    def run(self, line):
        """One line of PowerShell; returns what it printed, or raises."""
        with self.lock:
            if self.p is None or self.p.poll() is not None:
                self.p = subprocess.Popen(['powershell.exe', '-NoLogo', '-NoProfile', '-Command', '-'], cwd='/mnt/c', stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, encoding='utf-8', errors='replace'); self.p.stdin.write('Add-Type -AssemblyName System.Windows.Forms\n')
            p = self.p; stop = threading.Timer(25, p.kill); stop.start()
            try:
                p.stdin.write(f"$e0=$Error.Count;{line};'##'+($Error.Count -gt $e0)\n"); p.stdin.flush(); out = []
                for l in p.stdout:
                    l = l.strip()
                    if l.startswith('##'): return ''.join(out), l == '##False'
                    out.append(l)
                raise RuntimeError('PowerShell closed')
            finally: stop.cancel()
    def loop(self):
        while True:
            if time.time() - self.want < 8:
                try: self.last, self.at = json.loads(self.run(READ)[0]), time.time()
                except Exception: self.last = None; time.sleep(5)
            time.sleep(2)
    def listen(self):
        """Waits for the key. Windows actions run here; for the others the page is woken, or opened. The same helper stays when the setup changes, so the key is never lost in between."""
        while not self.closed:
            try:
                p = subprocess.Popen(['powershell.exe', '-NoLogo', '-NoProfile', '-STA', '-Command', '-'], cwd='/mnt/c', stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, errors='replace'); self.hot_p = p; p.stdin.write(HOTKEY + '\n'); p.stdin.flush()
                for l in p.stdout:
                    l = l.strip()
                    if l == 'UP': self.up = True; self.tell()
                    elif l.startswith('READY'): self.hot = l.endswith('True')
                    elif l.startswith('KEY '): threading.Thread(target=self.key, args=l.split()[1:], daemon=True).start()
            except Exception as e: print('key:', type(e).__name__, flush=True)
            self.up = self.hot = False; time.sleep(3)
    def key(self, way, state):
        """The real key was pressed. 2 = Windows does it, 1 = our page is in front now, 0 = our page is not open."""
        act = self.set[way]
        with self.pressed: self.way, self.last_key = way, {'way': way, 'at': time.time()}; self.keyed += 1; self.presses += state == '1'; self.pressed.notify_all()
        if state == '2': self.do(act)
        elif state == '0': self.launch(f"Start-Process msedge '--app=http://localhost:{PORT}/?press={way}'", 'OneKey')
    def tell(self):
        c = self.set; front = ','.join(w for w in keys.WAYS if c[w] not in keys.DIRECT); mod, vk = keys.code(c['key'])
        if self.up:
            try: self.hot_p.stdin.write(f'SET {mod} {vk} {front}\n'); self.hot_p.stdin.flush()
            except OSError: pass
    def assign(self, c):
        """A new setup: saved, and used from the next press."""
        old, self.set = self.set, keys.save(c)
        if old['key'] != self.set['key']: self.hot = None
        self.tell(); end = time.time() + 3
        while self.up and self.hot is None and time.time() < end: time.sleep(.05)
        return self.set
    def launch(self, line, hint=''):
        """Starts something and brings its window to the front. True when Windows reported no problem."""
        h = base64.b64encode(hint.encode()).decode(); out, ok = self.run(add('OkFront', FRONT) + f";$okw=[OkFront]::Seen();$okg=$false;try{{{line};$okg=$?}}catch{{}};if($okg){{[void][OkFront]::Raise($okw,[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('{h}')),6000)}};'ok='+$okg"); return out.endswith('ok=True')
    def close(self):
        self.closed = True
        for p in (getattr(self, 'hot_p', None), self.p):
            if p and p.poll() is None: p.kill()
    def clip(self):
        """The text the user copied; read only when the user asks for it."""
        return base64.b64decode(self.run("$t=Get-Clipboard -Raw;if($t){[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($t.Substring(0,[math]::Min($t.Length,9000))))}")[0]).decode()
    def toast(self, text): return self.run(TOAST % base64.b64encode(text[:200].encode()).decode())[1]
    def read(self): self.want = time.time(); return self.last if time.time() - self.at < 15 else None
    def check(self): return json.loads(self.run(CHECK)[0])
    def level(self, k='read', n=0):
        """The loudspeaker: what it was and what it is now, read back from Windows."""
        out, ok = self.run(add('OkVol', VOL) + f";[OkVol]::Do('{k}',{int(n)})"); m = re.search(r'(\d+) ([01]) (\d+) ([01])\s*$', out)
        return {'ok': True, 'was': int(m[1]), 'wasMute': m[2] == '1', 'v': int(m[3]), 'mute': m[4] == '1'} if m else {'ok': False}
    def windows(self):
        """The open windows, front first: handle, program, title. Read only when the user asks to close or show one."""
        out, _ = self.run(add('OkFront', FRONT) + ";[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(([OkFront]::Who() -join \"`n\")))")
        return [w.split('|', 2) for w in base64.b64decode(out).decode('utf-8', 'replace').split('\n') if w.count('|') > 1]
    def window(self, h, shut): return self.run(add('OkFront', FRONT) + f";[OkFront]::{'Shut' if shut else 'Go'}({int(h)})")[0].strip()
    def do(self, act, v=None):
        if act == 'bright':
            now = max(10, min(100, int(v))); return {'ok': self.run(LIGHT % now)[1], 'v': now}
        if act in ('volume', 'volby', 'volup', 'voldown', 'mute', 'unmute', 'level'):
            k, n = {'volume': ('to', v), 'volby': ('by', v), 'volup': ('by', 10), 'voldown': ('by', -10), 'mute': ('mute', 1), 'unmute': ('mute', 0), 'level': ('read', 0)}[act]; return self.level(k, n)
        if act == 'folder': return str(v) in FOLDER and self.launch(f"Start-Process 'shell:{FOLDER[v]}'")
        if act == 'setting': return str(v) in SETTING and self.launch(f"Start-Process 'ms-settings:{SETTING[v]}'")
        if act == 'web': return bool(URL.fullmatch(str(v))) and self.launch(f"Start-Process '{v}'", 'Edge')
        if act == 'dial': n = max(-10, min(10, int(v))); return bool(n) and self.run(KEY % (175 if n > 0 else 174, abs(n)))[1]
        if act == 'toast': return self.toast(str(v))
        if act in WINDOW: return self.launch(DO[act], WINDOW[act])
        return self.run(DO[act])[1] if act in DO else False
