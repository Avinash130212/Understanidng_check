import test from "node:test";
import assert from "node:assert/strict";
import {
  HANDS_FREE_LISTEN_DELAY_MS,
  HANDS_FREE_SILENCE_MS,
  createDictation,
  createSpeaker,
  joinTranscript,
  micErrorMessage,
  normalizeForSpeech,
} from "../src/voice.js";

test("normalizes code symbols into speakable words", () => {
  assert.equal(
    normalizeForSpeech("Walk through (pile + mid - 1) / mid on lines 7 through 9."),
    "Walk through (pile plus mid minus 1) divided by mid on lines 7 through 9.",
  );
  assert.equal(
    normalizeForSpeech("Why does nums[i] <= target - nums[j] work when i is 0?"),
    "Why does nums at index i less than or equal to target minus nums at index j work when i is 0?",
  );
  assert.equal(
    normalizeForSpeech("Explain O(n log M) time for answer[i] = prefix."),
    "Explain big O of n log M time for answer at index i equals prefix.",
  );
});

test("keeps ordinary hyphenated words while speaking powers and percentages", () => {
  assert.equal(
    normalizeForSpeech("For non-empty arrays up to 10^18 and 75% negatives, this edge-case works."),
    "For non-empty arrays up to 10 to the power of 18 and 75 percent negatives, this edge-case works.",
  );
  assert.equal(normalizeForSpeech("Use C++ and check `low < high`."), "Use C plus plus and check low less than high.");
});

test("returns an empty string for non-string speech input", () => {
  assert.equal(normalizeForSpeech(null), "");
  assert.equal(normalizeForSpeech(undefined), "");
});

test("joins spoken transcript fragments without doubling spaces", () => {
  assert.equal(joinTranscript("", "The first loop stores prefix."), "The first loop stores prefix.");
  assert.equal(joinTranscript("The first loop", "stores prefix."), "The first loop stores prefix.");
  assert.equal(joinTranscript("The first loop ", " stores prefix."), "The first loop stores prefix.");
  assert.equal(joinTranscript("Existing text.", "  "), "Existing text.");
  assert.equal(joinTranscript(null, "Fresh text."), "Fresh text.");
});

test("maps microphone error codes to actionable messages", () => {
  assert.match(micErrorMessage("not-allowed"), /blocked/i);
  assert.match(micErrorMessage("no-speech"), /didn't hear/i);
  assert.match(micErrorMessage("audio-capture"), /No microphone was found/i);
  assert.match(micErrorMessage("network"), /could not reach/i);
  assert.match(micErrorMessage("something-else"), /stopped unexpectedly/i);
  assert.equal(micErrorMessage("aborted"), "");
});

test("speaks normalized text and forwards start/end events", () => {
  const utterances = [];
  const calls = [];
  class FakeUtterance {
    constructor(text) {
      this.text = text;
      utterances.push(this);
    }
  }
  const scope = {
    SpeechSynthesisUtterance: FakeUtterance,
    speechSynthesis: {
      cancel: () => calls.push("cancel"),
      speak: (utterance) => calls.push(["speak", utterance.text]),
    },
  };
  const speaker = createSpeaker(scope);
  const events = [];

  assert.equal(speaker.supported, true);
  const started = speaker.speak("Explain nums[i] <= target.", {
    onStart: () => events.push("start"),
    onEnd: () => events.push("end"),
  });

  assert.equal(started, true);
  assert.deepEqual(calls, ["cancel", ["speak", "Explain nums at index i less than or equal to target."]]);
  assert.equal(utterances[0].lang, "en-US");

  utterances[0].onstart();
  utterances[0].onend();
  assert.deepEqual(events, ["start", "end"]);

  speaker.stop();
  assert.deepEqual(calls, ["cancel", ["speak", "Explain nums at index i less than or equal to target."], "cancel"]);
});

test("ignores callbacks from a superseded utterance", () => {
  const utterances = [];
  class FakeUtterance {
    constructor(text) {
      this.text = text;
      utterances.push(this);
    }
  }
  const speaker = createSpeaker({
    SpeechSynthesisUtterance: FakeUtterance,
    speechSynthesis: { cancel() {}, speak() {} },
  });
  const firstEvents = [];
  speaker.speak("First question", {
    onStart: () => firstEvents.push("start"),
    onEnd: () => firstEvents.push("end"),
    onError: () => firstEvents.push("error"),
  });
  speaker.speak("Second question", { onEnd: () => firstEvents.push("second-end") });

  utterances[0].onstart();
  utterances[0].onend();
  utterances[0].onerror(new Error("canceled"));
  assert.deepEqual(firstEvents, []);

  utterances[1].onend();
  assert.deepEqual(firstEvents, ["second-end"]);
});

test("exposes positive hands-free timings", () => {
  assert.ok(HANDS_FREE_LISTEN_DELAY_MS > 0);
  assert.ok(HANDS_FREE_SILENCE_MS > HANDS_FREE_LISTEN_DELAY_MS);
});

test("reports speech as unsupported and ignores empty text", () => {
  const speaker = createSpeaker({});
  assert.equal(speaker.supported, false);
  assert.equal(speaker.speak("Hello"), false);
  speaker.stop();

  let spoke = false;
  class FakeUtterance {}
  const supported = createSpeaker({
    SpeechSynthesisUtterance: FakeUtterance,
    speechSynthesis: { cancel() {}, speak() { spoke = true; } },
  });
  assert.equal(supported.speak("   "), false);
  assert.equal(spoke, false);
});

test("dictates interim and final transcripts through the recognition wrapper", () => {
  const instances = [];
  class FakeRecognition {
    constructor() {
      instances.push(this);
    }
    start() {
      this.started = true;
      this.onstart?.();
    }
    stop() {
      this.stopped = true;
      this.onend?.();
    }
  }
  const dictation = createDictation({ speechRecognition: undefined, webkitSpeechRecognition: FakeRecognition });
  const events = [];

  assert.equal(dictation.supported, true);
  assert.equal(dictation.start({
    onStart: () => events.push("start"),
    onResult: (result) => events.push(result),
    onEnd: () => events.push("end"),
  }), true);

  const recognition = instances[0];
  assert.equal(recognition.started, true);
  assert.equal(recognition.lang, "en-US");
  assert.equal(recognition.continuous, true);
  assert.equal(recognition.interimResults, true);
  assert.equal(dictation.listening, true);

  recognition.onresult({
    resultIndex: 0,
    results: [
      Object.assign([{ transcript: "hello" }], { isFinal: false }),
      Object.assign([{ transcript: "the prefix" }], { isFinal: true }),
    ],
  });
  assert.deepEqual(events[1], { finalText: "the prefix", interim: "hello" });

  dictation.stop();
  assert.equal(recognition.stopped, true);
  assert.equal(dictation.listening, false);

  const eventCount = events.length;
  recognition.onresult({
    resultIndex: 0,
    results: [Object.assign([{ transcript: "late words" }], { isFinal: true })],
  });
  recognition.onend();
  assert.equal(events.length, eventCount);
});

test("ends dictation when recognition stops on its own", () => {
  class EndingRecognition {
    start() {
      this.onstart?.();
      this.onend?.();
    }
    stop() {}
  }
  const dictation = createDictation({ SpeechRecognition: EndingRecognition });
  const events = [];
  assert.equal(dictation.start({
    onStart: () => events.push("start"),
    onEnd: () => events.push("end"),
  }), true);
  assert.deepEqual(events, ["start", "end"]);
  assert.equal(dictation.listening, false);
});

test("reports recognition errors and missing browser support", () => {
  const unsupported = createDictation({});
  assert.equal(unsupported.supported, false);
  assert.equal(unsupported.start(), false);

  class FailingRecognition {
    start() {
      this.onerror?.({ error: "no-speech" });
    }
    stop() {}
  }
  const dictation = createDictation({ SpeechRecognition: FailingRecognition });
  const errors = [];
  assert.equal(dictation.start({ onError: (code) => errors.push(code) }), true);
  assert.deepEqual(errors, ["no-speech"]);
  assert.equal(dictation.listening, false);
});
