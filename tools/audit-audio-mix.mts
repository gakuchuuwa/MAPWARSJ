/** npm test -- audio-mix。只模拟设备、时钟和语音请求，执行游戏实际的排队、预合成和混音逻辑。 */
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { audioManager as mix } from '../src/audio/AudioManager';
import { edgeTtsClient } from '../src/audio/EdgeTtsClient';
import { speechAnnouncer as speech } from '../src/audio/SpeechAnnouncer';
import { ClassicBattleBriefingRunner } from '../src/player/ClassicBattleBriefingRunner';
import { SubtitleBanner } from '../src/ui/SubtitleBanner';

mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 60000 });
mock.method(performance, 'now', () => Date.now());
const advance = (ms: number) => mock.timers.tick(ms);
const clips: TestAudio[] = [];
const requests: string[] = [];
class TestAudio extends EventTarget {
    volume = 1;
    duration = 10;
    paused = true;
    onplaying?: () => void;
    onended?: () => void;
    constructor(public src = '') { super(); }
    play() { this.paused = false; clips.push(this); return Promise.resolve(); }
    pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
    cloneNode() { return new TestAudio(this.src); }
}
Object.assign(globalThis, {
    window: globalThis, Audio: TestAudio, HTMLAudioElement: TestAudio,
    speechSynthesis: { cancel() {}, getVoices: () => [], addEventListener() {} },
    localStorage: { setItem() {} },
});
mock.method(SubtitleBanner, 'show', () => {});
mock.method(SubtitleBanner, 'hide', () => {});
mock.method(edgeTtsClient, 'synthesize', async (text: string) => {
    requests.push(text);
    return new Blob();
});

const runner = new ClassicBattleBriefingRunner(
    () => speech.announceBriefing.bind(speech), line => speech.prefetchBriefing(line));
runner.start('audio-test', ['A', 'B']);
await setImmediate();
assert.deepEqual(requests, ['A']);
clips[0].onplaying!();
await setImmediate();
assert.deepEqual(requests, ['A', 'B']);
assert.equal(clips.length, 1, '预合成不能提前播放');
clips[0].onended!();
advance(1800);
assert.ok(mix.isSpeechDucking(), '等下一段期间战场声不能抬头');
await setImmediate();
clips[1].onplaying!();
mix.setMasterVolume(0);
assert.equal(clips[1].volume, 0, '正在播的语音要跟随主音量');
speech.announceBriefing('C');
clips[1].onended!();
await setImmediate();
assert.equal(clips[2].volume, 0, '主音量为零时新语音也要静音');
mix.setMasterVolume(0.5);
assert.equal(clips[2].volume, 0.5);
clips[2].onplaying!();
advance(2500);
assert.ok(mix.getBgmDuckInfo().factor < 1, '前一段的定时器不能在排队段播出时释放音乐');
clips[2].onended!();
assert.ok(!mix.isSpeechDucking());
advance(1500);
assert.equal(mix.getBgmDuckInfo().factor, 1);

// 短句先念完，技能间隔后到。间隔结束后必须真正退出让位状态。
speech.announceSkillRelease({ side: 'attacker', ju: 'balance', sixSet: 'dizhan',
    generalName: 'X', skillDisplayName: 'Y', skillId: 'test', opponentHasGeneral: true });
await setImmediate();
clips[3].onplaying!();
advance(1000);
clips[3].onended!();
advance(2000);
assert.ok(speech.isSkillVoiceIdle() && !mix.isSpeechDucking());

const state = mix as any;
state.unlocked = true;
// 战略陆战、战术陆战和海战都要让位，收尾后恢复各自原先的音量。
for (const key of ['battle_loop', 'land_contact', 'naval_battle_loop']) {
    const loop = new TestAudio();
    loop.paused = false;
    state.loopCache.set(key, loop);
    state.wantedLoops.add(key);
    mix.setMasterVolume(0.5);
    const before = loop.volume;
    mix.setSpeechDucking(true);
    advance(600);
    assert.ok(loop.volume > 0 && loop.volume < before, key);
    mix.setSpeechDucking(false);
    advance(1000);
    assert.equal(loop.volume, before);
    state.stopLoop(key);
    advance(100);
    mix.setMasterVolume(0);
    assert.equal(loop.volume, 0);
    assert.ok(loop.paused);
    mix.setMasterVolume(0.5);
}

const oldTrack = new TestAudio();
oldTrack.paused = false;
state.setVolume(oldTrack, 0, 900, () => oldTrack.pause());
advance(100);
mix.setMasterVolume(0);
assert.ok(oldTrack.paused && oldTrack.volume === 0, '切歌时静音也要收掉旧曲');
mix.setMasterVolume(0.5);
advance(1000);
assert.equal(oldTrack.volume, 0);

for (const key of ['skill_hunzhan', 'skill_baizhan']) state.audioCache.set(key, [new TestAudio()]);
mix.playScene13SkillSfx('hunzhan');
const firstSkill = clips.at(-1)!;
const full = firstSkill.volume;
mix.setSpeechDucking(true);
advance(600);
assert.ok(firstSkill.volume > 0 && firstSkill.volume < full);
mix.playScene13SkillSfx('baizhan');
const nextSkill = clips.at(-1)!;
assert.equal(nextSkill.volume, firstSkill.volume);
advance(600);
mix.setSpeechDucking(false);
advance(1000);
assert.equal(firstSkill.volume, 0, '上一计的尾音不能在恢复音量时复活');
assert.equal(nextSkill.volume, full);

// 开口前取消，迟到的合成结果和下一段都不应播放或预取。
const past = clips.length;
speech.announceBriefing('cancel', undefined, () => speech.prefetchBriefing('obsolete'));
speech.stopBriefing();
await setImmediate();
assert.equal(clips.length, past);
assert.ok(!requests.includes('obsolete') && !mix.isSpeechDucking());

// 浏览器的系统语音可能只在入队时读音量，归零时结束这一句，避免继续出声或重复推进。
let native: SpeechSynthesisUtterance | undefined;
let finished = 0;
class TestUtterance { volume = 1; }
Object.assign(globalThis, { SpeechSynthesisUtterance: TestUtterance });
Object.assign(speechSynthesis, { speak: (u: SpeechSynthesisUtterance) => { native = u; } });
const offline = mock.method(edgeTtsClient, 'isTemporarilyDisabled', () => true);
speech.announceBriefing('native', () => { ++finished; }, () => speech.prefetchBriefing('offline'));
advance(50);
advance(450);
assert.ok(native);
offline.mock.restore();
native.onstart?.(new Event('start') as SpeechSynthesisEvent);
assert.equal(native.volume, 0.5);
assert.ok(!requests.includes('offline'));
mix.setMasterVolume(0);
assert.equal(native.volume, 0);
native.onend?.(new Event('end') as SpeechSynthesisEvent);
assert.equal(finished, 1);
assert.ok(!mix.isSpeechDucking());
mix.setMasterVolume(0.5);
mix.setEnabled(false);
assert.ok(nextSkill.paused);
speech.setEnabled(false);
speech.announceBriefing('D');
assert.equal(mix.getBgmDuckInfo().factor, 1);
assert.ok(!requests.includes('D'));
mock.reset();
console.log('✓ 连播、排队、预合成、静音、短句和六计交接通过');
