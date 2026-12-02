/**
 * TallerSeguro Pro — Hardware Tactile Sound & Haptic Synthesizer (Zero External Assets)
 * Inspired by Dieter Rams / Braun & Teenage Engineering instrument earcons.
 */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'ts_sound_enabled';
  var ctx = null;
  var enabled = true;

  try {
    var saved = global.localStorage.getItem(STORAGE_KEY);
    if (saved === 'false') enabled = false;
  } catch (e) {}

  function ensureContext() {
    if (!enabled) return null;
    try {
      var AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    } catch (err) {
      return null;
    }
  }

  function vibe(ms) {
    if (!enabled) return;
    try {
      if (global.navigator && typeof global.navigator.vibrate === 'function') {
        global.navigator.vibrate(ms);
      }
    } catch (e) {}
  }

  function playTone(opts) {
    if (!enabled) return;
    var ac = ensureContext();
    if (!ac) return;
    try {
      var now = ac.currentTime;
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = opts.type || 'triangle';
      osc.frequency.setValueAtTime(opts.freqStart || 520, now);
      if (opts.freqEnd) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.freqEnd), now + (opts.dur || 0.04));
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(opts.vol || 0.055, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (opts.dur || 0.04));
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + (opts.dur || 0.04) + 0.01);
    } catch (err) {}
  }

  var SoundFX = {
    isEnabled: function () {
      return enabled;
    },
    setEnabled: function (val) {
      enabled = !!val;
      try {
        global.localStorage.setItem(STORAGE_KEY, enabled ? 'true' : 'false');
      } catch (e) {}
      if (enabled) this.toggle();
      return enabled;
    },
    click: function () {
      playTone({ type: 'triangle', freqStart: 780, freqEnd: 290, dur: 0.022, vol: 0.045 });
      vibe(8);
    },
    pin: function () {
      playTone({ type: 'sine', freqStart: 980, freqEnd: 410, dur: 0.045, vol: 0.07 });
      vibe(14);
    },
    shutter: function () {
      playTone({ type: 'triangle', freqStart: 1240, freqEnd: 180, dur: 0.032, vol: 0.05 });
      setTimeout(function () {
        playTone({ type: 'sine', freqStart: 640, freqEnd: 320, dur: 0.032, vol: 0.04 });
      }, 28);
      vibe(12);
    },
    tick: function () {
      playTone({ type: 'sine', freqStart: 1120, freqEnd: 680, dur: 0.014, vol: 0.028 });
    },
    toggle: function () {
      playTone({ type: 'sine', freqStart: 440, freqEnd: 740, dur: 0.042, vol: 0.05 });
      vibe(10);
    },
    stamp: function () {
      playTone({ type: 'triangle', freqStart: 240, freqEnd: 95, dur: 0.075, vol: 0.08 });
      setTimeout(function () {
        playTone({ type: 'sine', freqStart: 523.25, freqEnd: 523.25, dur: 0.11, vol: 0.055 });
      }, 55);
      setTimeout(function () {
        playTone({ type: 'sine', freqStart: 659.25, freqEnd: 659.25, dur: 0.14, vol: 0.055 });
      }, 115);
      vibe([16, 25, 24]);
    }
  };

  global.SoundFX = SoundFX;
})(window);
