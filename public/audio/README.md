# public/audio — أصوات المشهد الحقيقية

ضع ملفاتك هنا ثم اكتب مسارها في `src/motion/config/sounds.ts` (أو من الهاتف: تبويب «الأصول»).

## المجلدات
| المجلد | ماذا يوضع فيه | الصيغ |
|---|---|---|
| `music/` | موسيقى وأجواء لكل مسار في `config/audio.ts` | mp3, m4a, ogg, wav |
| `sfx/` | خطوة، طلقة، مدفع، صاروخ، انفجار، زجاج، لكمة | wav, mp3, ogg |
| `voice/` | حوار مسجّل لكل شخصية، لكن الأفضل من تبويب «الأصول» | mp3, m4a |

## أسماء المؤثرات المتاحة (المفتاح في `sounds.ts` ← `sfx`)
`footstep · footstep_run · punch · kick · gunshot · gunshot_heavy · cannon · missile · explosion · glass · sparks · flare`

## مثال
```ts
// src/motion/config/sounds.ts
export const AUDIO_FILES: AudioFilesConfig = {
  master: 0.85,
  music: {
    epic_tension: "/audio/music/epic-tension.mp3",
    oud_melody: "/audio/music/oud.mp3",
  },
  sfx: {
    explosion: "/audio/sfx/explosion.wav",
    gunshot: "/audio/sfx/rifle.wav",
  },
};
```

أي مفتاح تتركه فارغًا يبقى بصوته المولَّد داخل المتصفح.
