"""Fetch pinned open weights into the local, project-specific model directory."""
import concurrent.futures as cf, os, hashlib, threading, time
from pathlib import Path
import requests
root=Path(__file__).resolve().parents[1]/'local-ai'/'models'
asr='Systran/faster-whisper-large-v3'
mt='unsloth/Qwen3-4B-Instruct-2507-GGUF'
revisions={asr:'edaa852ec7e145841d8ffdb056a99866b5f0a478',mt:'a06e946bb6b655725eafa393f4a9745d460374c9'}
files=[(asr,'model.bin',3087284237,'69f74147e3334731bc3a76048724833325d2ec74642fb52620eda87352e3d4f1'),
(mt,'Qwen3-4B-Instruct-2507-Q4_K_M.gguf',2497281120,'3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597')]
def get(repo,f,n,digest=None):
    dest=root/('whisper' if repo==asr else 'qwen')/f
    dest.parent.mkdir(parents=True,exist_ok=True)
    source='https://huggingface.co/'+repo+'/resolve/'+revisions[repo]+'/'+f
    def verify(p):
        if not p.exists() or p.stat().st_size!=n:return False
        with p.open('rb') as r:return not digest or hashlib.file_digest(r,'sha256').hexdigest()==digest
    if verify(dest):return
    part=dest.with_suffix(dest.suffix+'.part')
    track=dest.with_suffix(dest.suffix+'.progress')
    step=16*1024*1024
    if not part.exists():
        with part.open('wb') as w:w.truncate(n)
        track.write_text('')
    done=set(track.read_text().splitlines()) if track.exists() else set()
    lock=threading.Lock()
    def chunk(i):
        if str(i) in done:return
        end=min(i+step,n)
        for attempt in range(6):
            try:
                h={'Range':f'bytes={i}-{end-1}'} if n>step else {}
                url=source if attempt%2==0 else source.replace('/'+revisions[repo]+'/','/main/')
                with requests.get(url,headers=h,stream=True,timeout=(18,65)) as r:
                    r.raise_for_status()
                    if n>step and r.headers.get('Content-Range')!=f'bytes {i}-{end-1}/{n}':raise ValueError('range')
                    raw=r.content
                    if len(raw)!=end-i:raise ValueError('size')
                with lock:
                    with part.open('r+b') as w:w.seek(i);w.write(raw)
                    with track.open('a') as w:w.write(str(i)+'\n')
                    done.add(str(i))
                    if len(done)%6==1:print(f,len(done), (n+step-1)//step,flush=True)
                return
            except Exception as e:
                print('retry',f,i,type(e).__name__,flush=True)
                time.sleep(attempt+1)
        raise RuntimeError((f,i))
    with cf.ThreadPoolExecutor(4) as pool:
        list(pool.map(chunk,range(0,n,step)))
    if not verify(part):raise RuntimeError(f+' integrity check failed')
    os.replace(part,dest)
    track.unlink(missing_ok=True)
    print('verified',dest.name,flush=True)
if __name__=='__main__':
    files += [(asr,f,n,None) for f,n in [('config.json',2394),('tokenizer.json',2480617),('preprocessor_config.json',340),('vocabulary.json',1068114)]]
    with cf.ThreadPoolExecutor(3) as pool:
        list(pool.map(lambda args:get(*args),files))
