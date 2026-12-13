/**
 * أسماء الحركات داخل ملف GLB لشخصيات حقيقية.
 *
 * ملفات Mixamo والألعاب تسمّي الحركات بأسماء إنجليزية. لجنة المحرك
 * تبحث بهذا الجدول: كل فعل عربي/داخلي ← أسماء محتملة في الملف.
 * إن لم يجد المحرك اسمًا، يبقى هيكل الملف ساكنًا ويعمل الهيكل المولَّد —
 * فلا يتعطل المشهد أبدًا.
 */
export const MODEL_CLIPS: Record<string, string[]> = {
  idle: ["Idle", "idle", "Standing Idle", "Breathing Idle"],
  walk: ["Walk", "Walking", "walk", "WalkForward"],
  run: ["Run", "Running", "run", "Sprint"],
  sneak: ["Sneak", "CrouchWalk", "Sneaking"],
  crawl: ["Crawl", "Prone", "Crawling"],
  jump: ["Jump", "JumpStart", "JumpUp"],
  dodge: ["Dodge", "Roll", "DodgeForward"],
  crouch: ["Crouch", "CrouchIdle", "Kneel"],
  look_around: ["LookAround", "Scan", "Look"],
  aim: ["Aim", "Aiming", "RifleAim", "AimIdle"],
  fire: ["Fire", "Shoot", "Firing", "RifleFire"],
  punch: ["Punch", "Punching", "Jab", "Hook"],
  kick: ["Kick", "Kicking"],
  throw: ["Throw", "GrenadeThrow"],
  hit: ["Hit", "HitReact", "Damage", "TakeDamage"],
  fall: ["Fall", "Death", "DeathFall"],
  point: ["Point", "Pointing", "Order"],
  talk: ["Talk", "Talking", "Talking1", "Talking2"],
  wave: ["Wave", "Waving", "Hello"],
  salute: ["Salute", "MilitarySalute"],
  celebrate: ["Victory", "Celebrate", "Cheer"],
  clap: ["Clap", "Clapping", "Applaud"],
  bow: ["Bow", "Bowing"],
  shout: ["Shout", "Yell", "Scream"],
  laugh: ["Laugh", "Laughing"],
  cry: ["Cry", "Crying", "Sad"],
  think: ["Think", "Thinking"],
  sit: ["Sit", "Sitting", "SitDown"],
  kneel: ["Kneel", "Kneeling"],
  pray: ["Pray", "Praying", "Dua"],
  handshake: ["Handshake", "ShakeHands"],
  phone: ["Phone", "PhoneCall", "Calling"],
};
