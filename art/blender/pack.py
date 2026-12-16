"""out/*.png -> src/assets/ring/*.webp + hero loops. Run from art/blender after all.sh."""
import os, subprocess, sys
from PIL import Image
D = "../../src/assets/ring"; os.makedirs(D, exist_ok=True)
def w(src, dst, size, crop=True, q=82):
    if not os.path.exists(f"out/{src}.png"): print("missing", src); return
    i = Image.open(f"out/{src}.png")
    if crop and i.mode == "RGBA": b = i.getchannel("A").point(lambda v: 255 if v > 6 else 0).getbbox(); i = i.crop(b)
    i.thumbnail((size, size), Image.LANCZOS); i.save(f"{D}/{dst}.webp", quality=q, method=6); print(dst, i.size, os.path.getsize(f"{D}/{dst}.webp") // 1024, "KB")
for s in ("votes", "combo", "ko", "share"): w("f_" + s, s, 1100)
w("end", "end", 1300)
for s in ("rules", "faq", "streamers", "winners", "about", "song"): w("pose_" + s, "pose_" + s, 720)
w("icon_party", "party", 300); w("icon_bracket", "bracket", 300)
for c in ("orange",): w("btn_" + c, "btn-" + c, 600, False, 90)  # 2x the drawn size: a bigger source shows seams at the slices
os.makedirs(f"{D}/kit", exist_ok=True); tot = 0
for f in sorted(os.listdir("out/kit")):                    # flat art: lossless is smaller than lossy, and the masks must be exact
    i = Image.open(f"out/kit/{f}"); i = i if "shade" in f else i.convert("RGB"); p = f"{D}/kit/{f[:-4]}.webp"; i.save(p, lossless=True, quality=70, method=4); tot += os.path.getsize(p)
print("kit", tot // 1024, "KB for", len(os.listdir("out/kit")))
w("frame", "frame", 600, False, 88)
for d, n, still in (("hero", "hero", "hero_14"), ("herom", "hero-m", "herom_3")):
    f = [f"out/{d}/{i:04d}.png" for i in range(48)]
    if all(map(os.path.exists, f)):
        Image.open(f[0]).convert("RGB").save(f"{D}/{n}.webp", quality=80, method=6)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-framerate", "24", "-i", f"out/{d}/%04d.png", "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-crf", "21", "-preset", "veryslow", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", "-an", f"{D}/{n}.mp4"], check=True)
        print(n, "loop", os.path.getsize(f"{D}/{n}.mp4") // 1024, "KB")
    else:
        Image.open(f"out/{still}.png").convert("RGB").save(f"{D}/{n}.webp", quality=80)
        if not os.path.exists(f"{D}/{n}.mp4"): subprocess.run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-i", f"out/{still}.png", "-t", "1", "-pix_fmt", "yuv420p", f"{D}/{n}.mp4"], check=True)
        print(n, "still only,", sum(map(os.path.exists, f)), "/48 frames")
