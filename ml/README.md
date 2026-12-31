# Photo checks

One small model looks at every submitted photo and gives moderators hints. It never approves,
rejects or awards anything.

## How it works

`models/photo-checks.onnx` (6 MB) runs inside the app with ONNX Runtime, about 30 ms per photo on
one processor core. No photo leaves the app. One pass gives:

| Output       | Used for                                                                         |
| ------------ | -------------------------------------------------------------------------------- |
| `appearance` | 960 numbers about what is in the photo. Stored as one bit each                   |
| `layout`     | 1792 numbers about what is where. Stored as one bit each                         |
| `cells`      | A 20 × 20 grid that describes each part of the photo. Compared, then thrown away |
| `types`      | How well the photo fits each action type                                         |

- **Copied photos:** Postgres counts how many fingerprint bits differ between two photos.
- **Same place:** matching grid cells of a before and an after photo should all have moved in the
  same direction, because only the camera moved.
- **One photo used twice:** real work changes at least a small part of the picture.
- **Action type:** the model only says when a claim looks unlikely. It never names the type, because
  it gets that right for only about 60% of photos.

`src/lib/review-flags.ts` turns the results into messages and a risk score.

## Results

Measured by `npm run checks:evaluate` with the app's own code, on photos that were not used for
training.

| Check                                               | Result     |
| --------------------------------------------------- | ---------- |
| Copy found after heavy compression                  | 94 of 94   |
| Copy found after cropping to 90%                    | 94 of 94   |
| Copy found after cropping to 75%                    | 89 of 94   |
| Copy found after mirroring                          | 94 of 94   |
| Copy found after making it brighter or darker       | 188 of 188 |
| Copy found after adding black bars                  | 87 of 94   |
| Copy found after rotating by 4 degrees              | 94 of 94   |
| Different photos wrongly called copies              | 1 of 4371  |
| Wrong action type doubted                           | 137 of 296 |
| Unrelated photo doubted                             | 34 of 100  |
| Right action type wrongly doubted                   | 0 of 74    |
| Before and after of one place recognised            | 13 of 14   |
| Before and after of different places noticed        | 181 of 182 |
| One photo used as before and after, compressed      | 91 of 94   |
| One photo used as before and after, cropped to 90%  | 53 of 94   |
| Real before and after wrongly called the same photo | 0 of 14    |

## Limits

- **The numbers come from a small set:** 138 training photos, 94 test photos and 14 pairs, mostly
  from India. Three of the pairs are AI-generated. Measure again with real submissions before
  relying on the results.
- **The limits for pairs were chosen on the same 14 pairs,** so those results are optimistic. Most
  pairs show cleanups. Planting and water work are barely covered.
- **Two actions photographed from the same spot can look like copies,** for example a weekly cleanup.
  The moderator gets a link to compare them.
- **More than half of wrong action types go unnoticed.** No flag doesn't mean that a photo is fine.
- **It can't spot edited or AI-generated photos.**

## Build it again

```bash
git clone https://github.com/d-li14/mobilenetv3.pytorch ../mobilenetv3.pytorch
pip install -r ml/requirements.txt
python ml/train.py --backbone ../mobilenetv3.pytorch --photos ../photos
npm run checks:evaluate -- ../photos
```

Then raise `MODEL_VERSION` in `src/lib/photo-checks.ts`. The next deployment checks every stored
photo again.

```
photos/train/<action type or "other">/*
photos/test/<action type or "other">/*
photos/pairs/<name>-before.jpg, <name>-after.jpg
```

The photos behind this version came from web searches and belong to their owners, so they are not in
this repository. Replace them with submissions whose authors agreed to it before a commercial launch.

The backbone is MobileNetV3-Large, trained on ImageNet by Duo Li and released under the MIT license.
The license is in `models/LICENSE-mobilenetv3.txt`.
