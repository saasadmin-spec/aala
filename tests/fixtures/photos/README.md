# Fotoğraf değerlendirme seti

`gercek/` klasörü git'e girmez (küpe, fatura ve defter fotoğrafları kişisel veri içerebilir).

1. Fotoğrafları `tests/fixtures/photos/gercek/` içine `.jpg` olarak koyun.
2. Aynı klasörde `photos.local.json` oluşturun:

```json
[
  { "file": "kupe1.jpg", "kind": "ear_tag", "expected": { "earTag": "TR340000000001" } },
  { "file": "fatura1.jpg", "kind": "invoice", "expected": { "total": 1250.5 } }
]
```

`kind`: `ear_tag`, `invoice`, `equipment`, `health`, `notebook`.

3. `pnpm eval:photo` (ücretli model çağrısı yapar).
