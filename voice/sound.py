"""Live words from the sound this PC plays (a Teams or Zoom call, a video). Windows hands over a copy of what goes to the speakers; it is held in memory for a few seconds, turned into text on this PC and dropped."""
import base64, queue, subprocess, threading, time
import numpy as np
CS = r"""using System;using System.IO;using System.Threading;using System.Runtime.InteropServices;
[ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]class OkEnumC{}
[ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface OkEnum{int a();[PreserveSig]int GetDefaultAudioEndpoint(int flow,int role,out OkDev d);}
[ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface OkDev{[PreserveSig]int Activate(ref Guid id,int ctx,IntPtr p,[MarshalAs(UnmanagedType.IUnknown)]out object o);int b();[PreserveSig]int GetId([MarshalAs(UnmanagedType.LPWStr)]out string id);}
[ComImport,Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface OkAudio{[PreserveSig]int Initialize(int mode,int flags,long dur,long per,IntPtr f,IntPtr g);[PreserveSig]int GetBufferSize(out uint n);int c();int d();int e();[PreserveSig]int GetMixFormat(out IntPtr f);int g();[PreserveSig]int Start();[PreserveSig]int Stop();int h();int i();[PreserveSig]int GetService(ref Guid id,[MarshalAs(UnmanagedType.IUnknown)]out object o);}
[ComImport,Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]interface OkCap{[PreserveSig]int GetBuffer(out IntPtr p,out uint n,out uint flags,out long a,out long b);[PreserveSig]int ReleaseBuffer(uint n);[PreserveSig]int GetNextPacketSize(out uint n);}
public class OkLoop{static void T(int hr){if(hr<0)Marshal.ThrowExceptionForHR(hr);}
public static void Run(){Stream o=Console.OpenStandardOutput();byte[] ok=System.Text.Encoding.ASCII.GetBytes("SOUND\n");bool said=false;while(true){string id="";try{OkEnum en=(OkEnum)new OkEnumC();OkDev d;T(en.GetDefaultAudioEndpoint(0,0,out d));T(d.GetId(out id));object x;Guid ga=typeof(OkAudio).GUID,gc=typeof(OkCap).GUID;T(d.Activate(ref ga,23,IntPtr.Zero,out x));OkAudio a=(OkAudio)x;IntPtr f;T(a.GetMixFormat(out f));int ch=Marshal.ReadInt16(f,2),rate=Marshal.ReadInt32(f,4),bits=Marshal.ReadInt16(f,14);T(a.Initialize(0,0x20000,5000000,0,f,IntPtr.Zero));T(a.GetService(ref gc,out x));OkCap c=(OkCap)x;T(a.Start());if(!said){o.Write(ok,0,ok.Length);o.Flush();said=true;}
double pos=0,sum=0;int cnt=0;long sent=0;DateTime t0=DateTime.UtcNow,chk=t0;MemoryStream m=new MemoryStream();float[] buf=new float[0];short[] sb=new short[0];while(true){Thread.Sleep(40);uint n;T(c.GetNextPacketSize(out n));while(n>0){IntPtr p;uint k,fl;long q1,q2;T(c.GetBuffer(out p,out k,out fl,out q1,out q2));int tot=(int)k*ch;if(bits==32){if(buf.Length<tot)buf=new float[tot];Marshal.Copy(p,buf,0,tot);}else{if(sb.Length<tot)sb=new short[tot];Marshal.Copy(p,sb,0,tot);}for(int i=0;i<k;i++){double v=0;if((fl&2)==0)for(int j=0;j<ch;j++)v+=bits==32?buf[i*ch+j]:sb[i*ch+j]/32768.0;sum+=v/Math.Min(ch,2);cnt++;pos+=16000.0/rate;if(pos>=1){pos-=1;Put(m,sum/cnt);sum=0;cnt=0;sent++;}}T(c.ReleaseBuffer(k));T(c.GetNextPacketSize(out n));}
long due=(long)((DateTime.UtcNow-t0).TotalSeconds*16000)-4800;while(sent<due){Put(m,0);sent++;}if(sent>due+16000)sent=due;if(m.Length>0){byte[] b=m.ToArray();o.Write(b,0,b.Length);o.Flush();m.SetLength(0);}
if((DateTime.UtcNow-chk).TotalSeconds>2){chk=DateTime.UtcNow;OkDev e;string now;if(en.GetDefaultAudioEndpoint(0,0,out e)>=0&&e.GetId(out now)>=0&&now!=id){a.Stop();break;}}}}
catch(IOException){return;}catch(Exception){if(!said)return;byte[] z=new byte[16000];try{o.Write(z,0,z.Length);o.Flush();}catch{return;}Thread.Sleep(500);}}}
static void Put(MemoryStream m,double v){v=v>1?1:v<-1?-1:v;int s=(int)Math.Round(v*30000);m.WriteByte((byte)(s&255));m.WriteByte((byte)((s>>8)&255));}}"""
LINE = "Add-Type -TypeDefinition ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('%s')));[OkLoop]::Run()\n" % base64.b64encode(CS.encode()).decode()
RATE = 16000
INVENTED = {'ご視聴ありがとうございました', 'ご視聴ありがとうございます', 'チャンネル登録お願いします', 'thank you for watching', 'thanks for watching', 'subtitles by the amaraorg community', 'you'}  # what Whisper writes for music and silence
def spoken(text): return bool(text) and ''.join(c for c in text.lower() if c.isalnum() or c == ' ').strip() not in INVENTED
def louder(x):
    """Quiet calls are lifted to a normal level, never the noise of a silent line."""
    top = float(np.abs(x).max()) if len(x) else 0; return x * min(40, .5 / top) if .0008 < top < .4 else x
def cut(marks, n, longest=7.0):
    """Where to cut, from the voice marks in `n` samples: (from, to, keep from), or None to wait for more."""
    if not marks: return None
    a, b = marks[0]['start'], marks[-1]['end']
    if n - b > .55 * RATE: return a, b, b
    if n - a > longest * RATE:  # someone talks without a pause: cut in the longest gap
        gaps = [(q['start'] - p['end'], p['end'], q['start']) for p, q in zip(marks, marks[1:]) if p['end'] - a > 2 * RATE]
        if gaps: _, e, s = max(gaps); return a, e, s
        return a, n, n
    return None
class Sound:
    def __init__(self, ear, lock): self.ear, self.guard, self.p = ear, lock, None
    def stream(self, langs):
        """Yields {'on'}, {'l': level} about twice a second and {'text', 'lang'} for each phrase, until the caller stops."""
        from faster_whisper.vad import VadOptions, get_speech_timestamps
        p = subprocess.Popen(['powershell.exe', '-NoLogo', '-NoProfile', '-Command', '-'], cwd='/mnt/c', stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL); p.stdin.write(LINE.encode()); p.stdin.flush()
        out, todo, live = queue.Queue(), queue.Queue(), [True]
        def hear():
            while live[0]:
                x = todo.get()
                if x is None: return
                while not todo.empty() and len(x) < 14 * RATE:  # behind: take the next one along
                    y = todo.get()
                    if y is None: return
                    x = np.concatenate([x, np.zeros(RATE // 4, np.float32), y])
                try:
                    with self.guard: r = self.ear.words(louder(x), langs)
                    if spoken(r['text']): out.put({'text': r['text'], 'lang': r['lang']})
                except Exception as e: print('sound:', type(e).__name__, flush=True)
        def take():
            try:
                if p.stdout.readline().strip() != b'SOUND': out.put({'error': 'sound'}); return
                out.put({'on': True}); buf, new, o = np.zeros(0, np.float32), 0, VadOptions(threshold=.5, min_speech_duration_ms=200, min_silence_duration_ms=250, speech_pad_ms=80)
                while live[0]:
                    b = p.stdout.read(RATE)  # half a second
                    if len(b) < RATE: break
                    x = np.frombuffer(b, np.int16).astype(np.float32) / 32768; buf = np.concatenate([buf, x]); out.put({'l': round(min(1, float(np.sqrt((x * x).mean())) * 10), 2)})
                    marks = get_speech_timestamps(louder(buf), o) if np.abs(buf).max() > .0008 else []
                    c = cut(marks, len(buf))
                    if c: todo.put(buf[max(0, c[0] - 1600):c[1] + 1600].copy()); buf = buf[c[2]:]
                    elif not marks: buf = buf[-RATE // 2:]
                out.put(None)
            except Exception as e: print('sound:', type(e).__name__, flush=True); out.put(None)
        threading.Thread(target=hear, daemon=True).start(); threading.Thread(target=take, daemon=True).start()
        try:
            while True:
                d = out.get(timeout=20)
                if d is None: return
                yield d
                if 'error' in d: return
        except queue.Empty: return
        finally: live[0] = False; todo.put(None); p.kill()
