# 手元動画エディタ用「顔の動きのデータ」を作る
#  使い方: python3 track.py 入力.mp4 出力.json [--seed t,x,y,w,h] [--fix t,x,y ...] [--sheet 確認.jpg]
#  x,y は顔の中心（画面に対する割合 0〜1）、w,h は顔の大きさ（割合）
import cv2, json, sys, argparse, numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--seed', help='t,x,y,w,h 最初に顔がある場所（無ければ自動で探す）')
ap.add_argument('--fix', nargs='*', default=[], help='t,x,y 外れた所の正しい位置（その時刻から追い直す）')
ap.add_argument('--sheet', help='確認用の一覧画像')
ap.add_argument('--every', type=float, default=2.0, help='確認画像の間隔（秒）')
ap.add_argument('--nodetect', action='store_true', help='顔を探して合わせ直すのをやめ、見た目だけで追いかける')
ap.add_argument('--size', help='w,h 出力するモザイクの大きさ（割合）。頭全体を隠す大きさにする')
ap.add_argument('--off', help='dx,dy 追いかけた場所からのずらし（割合）')
a = ap.parse_args()

M = '/home/claude/track/models/'
front = cv2.CascadeClassifier(M + 'haarcascade_frontalface_default.xml')
prof = cv2.CascadeClassifier(M + 'haarcascade_profileface.xml')

cap = cv2.VideoCapture(a.src)
fps = cap.get(cv2.CAP_PROP_FPS) or 15
W = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)); H = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
N = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

def detect(gray, roi=None):
    x0 = y0 = 0; g = gray
    if roi is not None:
        x, y, w, h = [int(v) for v in roi]
        x0, y0 = max(0, x), max(0, y); g = gray[y0:min(H, y + h), x0:min(W, x + w)]
        if g.size == 0: return []
    g = cv2.equalizeHist(g); out = []
    mn = max(24, int(min(W, H) * 0.08))
    for casc, flip in ((front, False), (prof, False), (prof, True)):
        gg = cv2.flip(g, 1) if flip else g
        try:
            r, _, wts = casc.detectMultiScale3(gg, 1.08, 4, minSize=(mn, mn), outputRejectLevels=True)
        except Exception:
            continue
        for (x, y, w, h), s in zip(r, wts):
            if flip: x = gg.shape[1] - x - w
            out.append((x + x0, y + y0, w, h, float(s)))
    return out

def iou(a, b):
    ax, ay, aw, ah = a[:4]; bx, by, bw, bh = b[:4]
    ix = max(0, min(ax + aw, bx + bw) - max(ax, bx)); iy = max(0, min(ay + ah, by + bh) - max(ay, by))
    u = aw * ah + bw * bh - ix * iy
    return ix * iy / u if u > 0 else 0

def to_box(t, x, y, w, h): return (x * W - w * W / 2, y * H - h * H / 2, w * W, h * H)

seed = [float(v) for v in a.seed.split(',')] if a.seed else None
fixes = sorted([[float(v) for v in f.split(',')] for f in a.fix])

tracker = None; box = None; boxes = []; frames_for_sheet = {}
sheet_ts = set(round(i * a.every * fps) for i in range(int(N / fps / a.every) + 1))
last_size = None
for i in range(N):
    ok, fr = cap.read()
    if not ok: break
    t = i / fps; gray = cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY)
    # 直し（指定の時刻で、指定の位置から追い直す）
    while fixes and fixes[0][0] <= t + 1e-6:
        fx = fixes.pop(0)
        bw, bh = (last_size or (W * 0.15, H * 0.3))
        box = (fx[1] * W - bw / 2, fx[2] * H - bh / 2, bw, bh); tracker = None
    if box is None:
        if seed and t + 1e-6 >= seed[0]: box = to_box(*seed)
        elif not seed and i % 3 == 0:
            d = detect(gray)
            if d: box = max(d, key=lambda r: r[4] * r[2] * r[3])[:4]
    if box is not None and tracker is None:
        tracker = cv2.TrackerCSRT_create(); tracker.init(fr, tuple(int(v) for v in box))
    elif tracker is not None:
        ok2, b = tracker.update(fr)
        if ok2: box = tuple(float(v) for v in b)
        # ときどき顔を探して、近くにあれば合わせ直す（追いかけのずれを防ぐ）
        if i % 5 == 0 and not a.nodetect:
            x, y, w, h = box
            d = detect(gray, (x - w, y - h, w * 3, h * 3))
            near = [r for r in d if iou(r, box) > 0.15]
            if near:
                r = max(near, key=lambda r: iou(r, box) + r[4] * 0.02)
                box = tuple(0.5 * box[k] + 0.5 * r[k] for k in range(4))
                tracker = cv2.TrackerCSRT_create(); tracker.init(fr, tuple(int(v) for v in box))
    if box is not None: last_size = (box[2], box[3])
    boxes.append((t, box))
    if i in sheet_ts: frames_for_sheet[i] = fr.copy()
cap.release()

# なめらかにする（前後の平均）。顔が見つかる前は書かない
ts = [b[0] for b in boxes if b[1] is not None]
arr = np.array([[b[1][0] + b[1][2] / 2, b[1][1] + b[1][3] / 2, b[1][2], b[1][3]] for b in boxes if b[1] is not None], float)
if len(arr) < 2: sys.exit('顔が見つかりませんでした（--seed で場所を教えてください）')
k = max(1, int(fps * 0.4))
ker = np.ones(2 * k + 1) / (2 * k + 1)
sm = np.stack([np.convolve(np.pad(arr[:, j], k, mode='edge'), ker, mode='valid') for j in range(4)], 1)
# サイズはぶれないよう、もっと長い範囲で
k2 = int(fps * 2); ker2 = np.ones(2 * k2 + 1) / (2 * k2 + 1)
for j in (2, 3): sm[:, j] = np.convolve(np.pad(arr[:, j], k2, mode='edge'), ker2, mode='valid')
if a.off:
    dx, dy = [float(v) for v in a.off.split(',')]; sm[:, 0] += dx * W; sm[:, 1] += dy * H
if a.size:
    sw_, sh_ = [float(v) for v in a.size.split(',')]; sm[:, 2] = sw_ * W; sm[:, 3] = sh_ * H
step = max(1, int(round(fps / 10)))  # 1秒に約10点
keys = [[round(ts[i], 3), round(sm[i, 0] / W, 4), round(sm[i, 1] / H, 4), round(sm[i, 2] / W, 4), round(sm[i, 3] / H, 4)] for i in range(0, len(ts), step)]
if keys[-1][0] != round(ts[-1], 3):
    i = len(ts) - 1; keys.append([round(ts[i], 3), round(sm[i, 0] / W, 4), round(sm[i, 1] / H, 4), round(sm[i, 2] / W, 4), round(sm[i, 3] / H, 4)])
json.dump({'type': 'handcam-face-track', 'v': 1, 'dur': round(N / fps, 3), 'w': W, 'h': H, 'keys': keys}, open(a.out, 'w'), separators=(',', ':'))
print('keys', len(keys), 'from', keys[0][0], 'to', keys[-1][0])

if a.sheet and frames_for_sheet:
    tiles = []
    tsel = {round(t * fps): (sm[j], t) for j, t in enumerate(ts)}
    for i in sorted(frames_for_sheet):
        fr = frames_for_sheet[i]
        if i in tsel:
            (cx, cy, w, h), t = tsel[i]
            cv2.ellipse(fr, (int(cx), int(cy)), (int(w * 0.575), int(h * 0.575)), 0, 0, 360, (0, 255, 0), 2)
        cv2.putText(fr, '%.1fs' % (i / fps), (6, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 255), 2)
        tiles.append(cv2.resize(fr, (320, int(320 * H / W))))
    cols = 5; th = tiles[0].shape[0]
    while len(tiles) % cols: tiles.append(np.zeros_like(tiles[0]))
    rows = [np.hstack(tiles[r * cols:(r + 1) * cols]) for r in range(len(tiles) // cols)]
    cv2.imwrite(a.sheet, np.vstack(rows))
