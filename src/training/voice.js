// Sprachausgabe des Geräts. Nur Stimmen, die auf dem Gerät selbst laufen: Online-Stimmen würden Texte an Dritte senden.
import { speechMs } from './coach.js';
import { nativeSpeech } from '../native/bridge.js';

const synth = nativeSpeech ?? globalThis.speechSynthesis, utterance = text => nativeSpeech ? { text } : new SpeechSynthesisUtterance(text);
export const localVoices = () => { try { return synth.getVoices().filter(v => v.localService && /^de([-_]|$)/i.test(v.lang)); } catch { return []; } };
try { synth?.getVoices(); } catch { /* manche Browser laden die Liste erst nach dem ersten Aufruf */ }

export function createVoice(options) {
  let until = 0, current = null, stopped = 0;
  return {
    busy: () => Date.now() < until,
    stop() { if (current || Date.now() < until) { try { synth.cancel(); } catch { /* keine Sprachausgabe */ } stopped = Date.now(); until = stopped + 80; } current = null; },
    say(text) {
      const { voice: wanted } = options(), list = localVoices(), voice = list.find(v => v.voiceURI === wanted) ?? list[0];
      if (!voice) return false;
      const u = utterance(text);
      Object.assign(u, { voice, lang: voice.lang, rate: 1.1 });
      u.onend = u.onerror = () => { if (current === u) { current = null; until = 0; } };
      current = u; until = Date.now() + speechMs(text) * 2; // falls der Browser kein Ende meldet
      const start = () => { if (current === u) try { synth.speak(u); } catch { current = null; until = 0; } };
      if (Date.now() - stopped < 80) setTimeout(start, 80); else start(); // direkt nach einem Abbruch verschlucken manche Browser den Text
      return true;
    },
    /** Muss beim Tippen laufen, sonst sperren manche Browser die Sprachausgabe. */
    unlock() { if (nativeSpeech) return; try { const u = utterance(' '); u.volume = 0; synth.speak(u); } catch { /* keine Sprachausgabe */ } }
  };
}
