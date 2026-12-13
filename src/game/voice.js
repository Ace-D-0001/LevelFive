// Voice-over support. Every spoken line in the game has an ID below.
// To add a recording, save it as  assets/voice/<ID>.mp3  (for example
// assets/voice/f1_boy_play.mp3). If the file exists it plays with the
// subtitle; if not, the game just shows the subtitle as before.
//
// `text` must match what the game shows on screen (without HTML), so the
// game can find the line. Lines marked {dynamic} are looked up by ID.

export const SPEAKERS = {
  KENTA: 'Kenta Mori (player, 24)',
  NARRATOR: 'Narrator (Kenta, looking back)',
  BOY: 'The Boy in 103',
  SALARYMAN: 'The Salaryman in 204 (Mr. Ota)',
  LANDLADY: 'The Landlady (caretaker)',
  REFLECTION: 'The Reflection in 404 (Kenta\'s double)',
  SAYO: 'Sayo (9)',
};

const S = SPEAKERS;
const GHOST = { 1: S.BOY, 2: S.SALARYMAN, 3: S.LANDLADY, 4: S.REFLECTION, 5: S.SAYO };

// [id, floor/scene, speaker, text, tone and direction, japanese subtitle]
export const LINES = [
  // Opening
  ['intro_01', 'Intro: title cards', S.NARRATOR, 'December 13, 1999.', 'Quiet, tired voice-over. Cold night air. Slow.', '平成十一年 十二月十三日'],
  ['intro_02', 'Intro: title cards', S.NARRATOR, 'Three days ago, my sister Haruka stopped answering her phone.', 'Worried but controlled. A brother trying not to panic.', ''],
  ['intro_03', 'Intro: title cards', S.NARRATOR, 'She had just moved into Room 502 of Aoba Heights. The rent was almost nothing.', 'Uneasy. A small, bitter pause before "almost nothing".', ''],
  ['intro_04', 'Intro: title cards', S.NARRATOR, 'Her last message came at 2:13 AM.', 'Low and flat. Let the time hang.', ''],
  ['intro_05', 'Intro: outside the building', S.NARRATOR, 'It is 2:13 AM. I am standing in front of Aoba Heights.', 'Breath visible, rain. Quiet resolve.', ''],

  // Floor 1
  ['f1_arrive', 'Floor 1: arrival', S.KENTA, 'The stairs are chained. Haruka is on the fifth floor.', 'Frustrated whisper to himself.', '階段に鎖が…'],
  ['f1_locked', 'Floor 1: stairwell gate', S.KENTA, 'A chain and a padlock. I need a key.', 'Muttering, tugging at the chain.', ''],
  ['f1_hello', 'Floor 1: ball rolls out of 103', S.KENTA, '…Hello? Is someone there?', 'Nervous, calling softly down the corridor. Voice cracks a little.', ''],
  ['f1_board', 'Floor 1: inside 103', S.KENTA, 'A game board on the table. Four discs are missing.', 'Puzzled, close to the mic.', '駒が足りない'],
  ['f1_knock101', 'Floor 1: third disc found', S.KENTA, 'Something knocks from inside 101.', 'Startled whisper, holding breath.', ''],
  ['f1_music', 'Floor 1: all discs found', S.KENTA, 'Music is playing in 103.', 'Uneasy. Music box audible in background.', ''],
  ['f1_boy_play', 'Floor 1: duel start', S.BOY, '"Play with me."', 'Small boy, sweet at first, hollow at the end. Can be recorded in Japanese: "あそぼう".', 'あそぼう'],
  ['f1_boy_after', 'Floor 1: after winning', S.BOY, '"You play like her…"', 'Wistful, sad, fading away.', 'あの子みたい'],
  ['f1_key', 'Floor 1: after winning', S.KENTA, 'A rusty key fell where he was sitting.', 'Shaken, half relieved.', ''],

  // Floor 2
  ['f2_arrive', 'Floor 2: arrival', S.KENTA, 'Second floor. Every peephole is glowing.', 'Hushed, creeped out.', '覗き穴が光っている'],
  ['f2_door204', 'Floor 2: TVs off', S.KENTA, 'The door of 204 opened by itself.', 'Tense, quiet.', ''],
  ['f2_sal_turn', 'Floor 2: duel start', S.SALARYMAN, '"Turn it down. I can\'t hear myself think."', 'Middle-aged man, exhausted and irritated, mumbling over TV static.', 'うるさい…'],
  ['f2_sal_after', 'Floor 2: after winning', S.SALARYMAN, '"I heard her. I heard her knocking."', 'Guilty confession, voice breaking.', '聞こえていたんだ'],

  // Floor 3
  ['f3_arrive', 'Floor 3: arrival', S.KENTA, 'Keys jingling somewhere ahead.', 'Whisper, listening.', '鍵の音'],
  ['f3_patrol', 'Floor 3: stealth start', S.KENTA, 'She is patrolling. If she sees me…', 'Barely audible whisper, scared.', ''],
  ['f3_key', 'Floor 3: master key taken', S.KENTA, 'The master key. Now the office.', 'Quick, quiet, determined.', ''],
  ['f3_locked305', 'Floor 3: office door without key', S.KENTA, 'Locked. "CARETAKER" on the plate.', 'Muttering, reading the plate.', ''],
  ['f3_lady_caught', 'Floor 3: caught', S.LANDLADY, '"Who let you in?"', 'Old woman, sharp and hissing, right in your ear.', '誰だ'],
  ['f3_back', 'Floor 3: after being caught', S.KENTA, 'Back at the stairs. Keep the light off and duck into the open rooms.', 'Panting, steadying himself.', ''],
  ['f3_back_hint', 'Floor 3: caught twice (hint)', S.KENTA, 'Wait in 302 until she walks away, then run. Or press N to skip.', 'Gameplay hint. Optional to voice; if voiced, only the first sentence.', ''],
  ['f3_waiting', 'Floor 3: entering the office', S.KENTA, 'She is already here. Sitting. Waiting.', 'Dread. Slow.', '待っていた'],
  ['f3_lady_after', 'Floor 3: after winning', S.LANDLADY, '"Don\'t let her win again."', 'Remorseful, pleading, almost a sob.', 'あの子に勝たせないで'],

  // Floor 4
  ['f4_arrive', 'Floor 4: arrival', S.KENTA, 'Fourth floor. It\'s quiet. Too quiet.', 'Suspicious, very still.', '四階'],
  ['f4_looks', 'Floor 4: fake 404 duel', S.KENTA, 'He looks like me.', 'Disturbed whisper.', '僕…？'],
  ['f4_try_again', 'Floor 4: losing the fake duel', S.REFLECTION, 'It smiles. "Try again."', 'Kenta\'s own voice, too calm, a little delayed. Record only "Try again."', ''],
  ['f4_easy', 'Floor 4: fake win', S.KENTA, 'That was easy. The stairs are open. Finally.', 'Relieved, almost laughing. (It\'s a trap.)', ''],
  ['f4_loop_1', 'Floor 4: endless stairs', S.KENTA, '4F… ?', 'Confused.', '四階'],
  ['f4_loop_2', 'Floor 4: endless stairs', S.KENTA, '4F again.', 'Rising panic.', '四階'],
  ['f4_loop_3', 'Floor 4: endless stairs', S.KENTA, '4F. 4F. 4F.', 'Full panic, fast breathing.', '四階'],
  ['f4_arrive_again', 'Floor 4: after the fall', S.KENTA, '…I\'m still on the fourth floor.', 'Dazed, hurt, waking up.', 'まだ四階'],
  ['f4_mirror', 'Floor 4: touching the mirror', S.KENTA, 'My reflection moved a second after I did.', 'Slow realisation, whisper.', ''],
  ['f4_real', 'Floor 4: mirror broken', S.KENTA, 'The real 404 was behind the glass.', 'Awe and fear.', '本当の四〇四号室'],
  ['f4_refl_after', 'Floor 4: after winning', S.REFLECTION, '"You didn\'t believe me this time."', 'Kenta\'s voice, calm, approving, a little sad.', '今度は信じなかったね'],

  // Floor 5
  ['f5_arrive', 'Floor 5: arrival', S.KENTA, 'The fifth floor. It is burning, and it is 1987.', 'Overwhelmed. Fire crackling.', '五階'],
  ['f5_sayo_1', 'Floor 5: meeting Sayo', S.SAYO, '"You came all the way up. Nobody ever does."', 'Small girl, lonely, quiet joy. Not scary.', 'やっと来てくれた'],
  ['f5_sayo_2', 'Floor 5: meeting Sayo', S.SAYO, '"Finish the game with me. If you win, I will let her go."', 'Serious, childlike, a promise.', '最後まで遊んで'],
  ['f5_smile', 'Floor 5: final win', S.NARRATOR, 'Sayo smiles for the first time.', 'Soft, warm, relieved.', 'ありがとう'],

  // Duels (one take per ghost)
  ...[1, 2, 3, 4, 5].flatMap((n) => [
    [`duel_draw_f${n}`, `Floor ${n}: duel ends in a draw`, GHOST[n], 'A draw. "Again," it whispers.', 'Record only "Again." as a whisper.', 'もう一回'],
    [`duel_again_f${n}`, `Floor ${n}: after you lose`, GHOST[n], '{dynamic} "Again." (Games lost on this floor: N)', `Record only "Again." ${{ 1: 'Gleeful, hungry.', 2: 'Tired, bitter.', 3: 'Cold, satisfied.', 4: "Kenta's voice, smug.", 5: 'Happy, childlike, chilling.' }[n]}`, 'もう一回…'],
  ]),

  // Endings
  ['end_true_1', 'True ending', S.NARRATOR, 'The fire went out. The plywood fell away. Room 502 was just a room.', 'Calm, exhausted relief.', ''],
  ['end_true_2', 'True ending', S.NARRATOR, 'Haruka was asleep on the floor, holding a four-in-a-row board.', 'Gentle, close to tears.', ''],
  ['end_true_3', 'True ending', S.NARRATOR, 'Dawn came up over the town.', 'Warm, final.', ''],
  ['end_bad_1', 'Bad ending', S.NARRATOR, 'At 2:13 AM, a new tenant arrived at Aoba Heights.', 'Cold, detached, like a news report.', ''],
  ['end_bad_2', 'Bad ending', S.NARRATOR, 'In the window of Room 502, a man was watching. He looked a lot like Kenta.', 'Slow, ominous, last words almost whispered.', ''],

  // Easter eggs
  ['egg_duck', 'Any floor: rubber duck', S.KENTA, '{dynamic} A rubber duck. (N/5)', 'Amused despite himself. Record only "A rubber duck."', ''],
  ['egg_duck_all', 'Any floor: fifth duck', S.KENTA, 'Five ducks. Somewhere, a little girl laughs.', 'Soft, a little spooked.', 'ふふっ'],
  ['egg_vend_drink', 'Floor 1: vending machine', S.KENTA, '{dynamic} <drink>. Still warm, somehow.', 'Record only "Still warm, somehow." Puzzled.', ''],
  ['egg_vend_knock', 'Floor 1: vending machine, 7th try', S.KENTA, 'Something inside the machine knocks back.', 'Freaked out, stepping back.', 'コンコン'],
  ['egg_vend_sold', 'Floor 1: vending machine, after', S.KENTA, 'Sold out. Every button.', 'Dry, unnerved.', ''],
  ['egg_clock', 'Floor 3: alarm clock in 305', S.KENTA, '2:13 AM. It has said 2:13 all night.', 'Quiet, uneasy.', '二時十三分'],
  ['egg_konami', 'Title screen: secret code', S.SAYO, 'Kagome, kagome… who is standing right behind you?', 'Sing-song children\'s rhyme, slow, right behind the listener. Best recorded in Japanese: "かごめ かごめ… うしろの しょうめん だあれ？"', 'かごめ かごめ… うしろの しょうめん だあれ？'],
].map(([id, scene, speaker, text, tone, jp]) => ({ id, scene, speaker, text, tone, jp }));

const byText = new Map(LINES.filter((l) => !l.text.startsWith('{dynamic}')).map((l) => [norm(l.text), l.id]));
function norm(t) { return String(t).replace(/<small>.*$/s, '').replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); }

export class Voice {
  constructor(game) { this.game = game; this.missing = new Set(); this.current = null; }

  idFor(text) { return byText.get(norm(text)) ?? null; }

  // Plays the recording for a line if there is one. Resolves to its length in seconds (0 if none).
  play(idOrText) {
    const id = LINES.some((l) => l.id === idOrText) ? idOrText : this.idFor(idOrText);
    if (!id || this.missing.has(id)) return Promise.resolve(0);
    return new Promise((res) => {
      const a = new Audio(`assets/voice/${id}.mp3`);
      a.volume = Math.min(1, this.game.settings?.vol ?? 0.9);
      a.onloadedmetadata = () => { this.current?.pause(); this.current = a; a.play().catch(() => {}); res(a.duration || 0); };
      a.onerror = () => { this.missing.add(id); res(0); };
    });
  }

  // CSV of the whole script (also used for the spreadsheet).
  static csv() {
    const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
    return ['id,scene,speaker,line,tone,japanese_subtitle,file', ...LINES.map((l) => [l.id, l.scene, l.speaker, l.text, l.tone, l.jp, `assets/voice/${l.id}.mp3`].map(q).join(','))].join('\n');
  }
}
