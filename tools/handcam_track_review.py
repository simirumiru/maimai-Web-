# 追いかけデータの確認画像：指定の間隔で、左半分を大きめに切り出して楕円を描く
import cv2, json, sys, numpy as np
src, js, out, t0, t1, every = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5]), float(sys.argv[6])
crop = sys.argv[7] if len(sys.argv) > 7 else '0,0,0.55,1'
cx0, cy0, cx1, cy1 = [float(v) for v in crop.split(',')]
d = json.load(open(js)); K = np.array(d['keys'])
cap = cv2.VideoCapture(src); fps = cap.get(cv2.CAP_PROP_FPS); W = int(cap.get(3)); H = int(cap.get(4))
def at(t):
    if t <= K[0, 0]: return K[0]
    if t >= K[-1, 0]: return K[-1]
    i = np.searchsorted(K[:, 0], t); a, b = K[i - 1], K[i]; f = (t - a[0]) / (b[0] - a[0]); return a + (b - a) * f
tiles = []
t = t0
while t <= t1 + 1e-6:
    cap.set(cv2.CAP_PROP_POS_FRAMES, int(round(t * fps))); ok, fr = cap.read()
    if not ok: break
    k = at(t)
    cv2.ellipse(fr, (int(k[1] * W), int(k[2] * H)), (int(k[3] * W / 2), int(k[4] * H / 2)), 0, 0, 360, (0, 255, 0), 2)
    c = fr[int(cy0 * H):int(cy1 * H), int(cx0 * W):int(cx1 * W)].copy()
    cv2.putText(c, '%.0f' % t, (4, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 2)
    tiles.append(c); t += every
cols = 8
while len(tiles) % cols: tiles.append(np.zeros_like(tiles[0]))
rows = [np.hstack(tiles[r * cols:(r + 1) * cols]) for r in range(len(tiles) // cols)]
img = np.vstack(rows); s = min(1.0, 1600 / img.shape[1]); img = cv2.resize(img, None, fx=s, fy=s)
cv2.imwrite(out, img, [cv2.IMWRITE_JPEG_QUALITY, 85])
