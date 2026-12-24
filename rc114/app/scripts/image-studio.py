"""Local raster processing. No remote inference. Optional rembg CPU model."""
import io, os, sys, warnings, json
from pathlib import Path
from collections import deque


def fail(code):
    print(code, file=sys.stderr)
    raise SystemExit(2)

try:
    from PIL import Image, ImageOps, ImageFilter
except ImportError:
    fail('IMAGE_ENGINE_UNAVAILABLE')
Image.MAX_IMAGE_PIXELS = 16_000_000
warnings.simplefilter('error', Image.DecompressionBombWarning)


def read_image(raw):
    with Image.open(io.BytesIO(raw)) as src:
        if src.format not in ('JPEG', 'PNG', 'WEBP') or getattr(src, 'n_frames', 1) != 1:
            fail('INVALID_IMAGE')
        if src.width * src.height > 16_000_000 or min(src.size) < 32:
            fail('INVALID_IMAGE')
        src.load()
        im = ImageOps.exif_transpose(src).convert('RGBA')
    im.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    return im


def flat_background(im):
    # Conservative flood-fill: only similar pixels connected to a border,
    # never delete matching colours surrounded by the foreground.
    im = im.copy()
    im.thumbnail((768, 768), Image.Resampling.LANCZOS)
    w, h = im.size
    pixels = im.load()
    corners = [pixels[x,y] for x,y in ((0,0),(w-1,0),(0,h-1),(w-1,h-1))]
    bg = tuple(sorted(p[i] for p in corners)[1] for i in range(3))
    if any(max(abs(p[i]-bg[i]) for i in range(3)) > 32 for p in corners):
        fail('FLAT_BACKGROUND_UNSUITABLE')
    visited = bytearray(w*h)
    queue = deque([(x,y) for x in range(w) for y in (0,h-1)] + [(x,y) for y in range(h) for x in (0,w-1)])
    while queue:
        x,y = queue.popleft(); idx = y*w+x
        if visited[idx]: continue
        visited[idx]=1
        p=pixels[x,y]
        if max(abs(p[i]-bg[i]) for i in range(3)) > 28: continue
        pixels[x,y]=(p[0],p[1],p[2],0)
        for nx,ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
            if 0<=nx<w and 0<=ny<h and not visited[ny*w+nx]: queue.append((nx,ny))
    return im


def framing(raw):
    if raw is None: return {'scale':90,'x':0,'y':0,'shadow':False}
    if not isinstance(raw,dict) or set(raw)!={'scale','x','y','shadow'}: fail('INVALID_FRAMING')
    if type(raw['scale']) is not int or not 50<=raw['scale']<=90 or any(type(raw[k]) is not int or not -30<=raw[k]<=30 for k in ('x','y')) or type(raw['shadow']) is not bool: fail('INVALID_FRAMING')
    return raw


def frame(im, cutout=False, settings=None):
    settings=framing(settings)
    if cutout:
        mask=im.getchannel('A').point(lambda a: 255 if a>=20 else 0)
        bbox=mask.getbbox()
        if not bbox or mask.histogram()[255] < im.width*im.height*.01:
            fail('EMPTY_SUBJECT')
        im=im.crop(bbox)
    if cutout:
        scale=round(768*settings['scale']/100)/max(im.size)
        im=im.resize(tuple(max(1,round(v*scale)) for v in im.size),Image.Resampling.LANCZOS)
    else:
        im.thumbnail((768,768),Image.Resampling.LANCZOS)
    canvas=Image.new('RGBA',(768,768),(0,0,0,0))
    x=(768-im.width)//2; y=(768-im.height)//2
    if cutout:
        x+=round((768-im.width)*settings['x']/60)
        y+=round((768-im.height)*settings['y']/60)
        if settings['shadow']:
            shadow_mask=Image.new('L',(768,768),0)
            shadow_mask.paste(im.getchannel('A'),(x,y+10))
            shadow_mask=shadow_mask.filter(ImageFilter.GaussianBlur(14)).point(lambda a:round(a*.22))
            shadow=Image.new('RGBA',(768,768),(0,0,0,0)); shadow.putalpha(shadow_mask)
            canvas.alpha_composite(shadow)
    canvas.alpha_composite(im,(x,y))
    return canvas


def main():
    mode,source,folder=sys.argv[1:4]
    settings=framing(json.loads(sys.argv[4]) if len(sys.argv)>4 else None)
    original=read_image(Path(source).read_bytes()); target=Path(folder)
    if mode=='logo':
        original.thumbnail((512,512),Image.Resampling.LANCZOS)
        original.save(target/'original.webp','WEBP',quality=90,method=4)
        print(json.dumps({'method':'logo','cutout':False}))
        return
    frame(original).save(target/'original.webp','WEBP',quality=88,method=4)
    transparent=original.getchannel('A').getextrema()[0]<255
    result=None; method='original'
    if transparent and mode!='original':
        result=original; method='existing-alpha'
    elif mode=='flat':
        result=flat_background(original); method='flat'
    elif mode=='ai':
        # Only use explicitly prepared local model. Never download at request time.
        model_dir=Path(os.environ['U2NET_HOME'])
        if not (model_dir/'u2netp.onnx').is_file(): fail('AI_MODEL_NOT_READY')
        try:
            from rembg import remove,new_session
        except ImportError: fail('AI_ENGINE_UNAVAILABLE')
        # Verify pinned upstream weight checksum before inference; disallow redownload.
        import hashlib
        if hashlib.md5((model_dir/'u2netp.onnx').read_bytes()).hexdigest()!='8e83ca70e441ab06c318d82300c84806':
            fail('AI_MODEL_INVALID')
        # Prevent the library from fetching any files during a user's request.
        import pooch
        def local_model(url, *args, **kwargs):
            if url!='https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx':
                fail('AI_MODEL_INVALID')
            return str(model_dir/'u2netp.onnx')
        pooch.retrieve=local_model
        session=new_session('u2netp',providers=['CPUExecutionProvider'])
        result=remove(original.convert('RGB'),session=session).convert('RGBA');method='u2netp'
    if result is not None:
        if result.getchannel('A').getextrema()[0]==255: fail('BACKGROUND_NOT_REMOVED')
        frame(result,True,settings).save(target/'cutout.webp','WEBP',quality=88,method=4)
    print(json.dumps({'method':method,'cutout':result is not None}))

def probe():
    import hashlib, importlib.util
    model=Path(os.environ['U2NET_HOME'])/'u2netp.onnx'
    state='MODEL_MISSING'
    if model.is_file():
        if model.stat().st_size>16*1024*1024 or hashlib.md5(model.read_bytes()).hexdigest()!='8e83ca70e441ab06c318d82300c84806': state='MODEL_INVALID'
        elif any(importlib.util.find_spec(m) is None for m in ('rembg','onnxruntime','pooch')): state='DEPENDENCY_MISSING'
        else: state='FILES_PRESENT_UNVERIFIED'
    print(json.dumps({'raster':True,'ai':state}))

if __name__=='__main__':
    try: probe() if sys.argv[1:]==['--probe'] else main()
    except (OSError,ValueError,Image.DecompressionBombError,Image.DecompressionBombWarning): fail('INVALID_IMAGE')
    except Exception: fail('IMAGE_PROCESSING_FAILED')
