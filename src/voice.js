export const HANDS_FREE_LISTEN_DELAY_MS = 450;
export const HANDS_FREE_SILENCE_MS = 3000;

export function normalizeForSpeech(text) {
  if (typeof text !== "string") return "";

  return text
    .replace(/```[a-z]*\n?/gi, " ")
    .replace(/`/g, "")
    .replace(/\bC\+\+/g, "C plus plus")
    .replace(/->/g, " arrow ")
    .replace(/<=/g, " less than or equal to ")
    .replace(/>=/g, " greater than or equal to ")
    .replace(/!=/g, " not equal to ")
    .replace(/==/g, " equals ")
    .replace(/\+\+/g, " plus plus ")
    .replace(/--/g, " minus minus ")
    .replace(/\bO\(([^()]+)\)/g, "big O of $1")
    .replace(/\b([A-Za-z_]\w*)\[([^\]]+)\]/g, "$1 at index $2")
    .replace(/(\d+)\s*\^\s*(\d+)/g, "$1 to the power of $2")
    .replace(/(\d)%/g, "$1 percent")
    .replace(/\s\*\s/g, " times ")
    .replace(/\s\/\s/g, " divided by ")
    .replace(/\s\+\s/g, " plus ")
    .replace(/\s-\s/g, " minus ")
    .replace(/\s=\s/g, " equals ")
    .replace(/\s%\s/g, " modulo ")
    .replace(/\s*<\s*/g, " less than ")
    .replace(/\s*>\s*/g, " greater than ")
    .replace(/\s+/g, " ")
    .trim();
}

export function joinTranscript(current, addition) {
  const left = typeof current === "string" ? current.trimEnd() : "";
  const right = typeof addition === "string" ? addition.trim() : "";

  if (!left) return right;
  if (!right) return left;
  return `${left} ${right}`;
}

export function micErrorMessage(code) {
  switch (code) {
    case "aborted":
      return "";
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access was blocked. Allow the microphone for this site in your browser settings, or type your answer.";
    case "no-speech":
      return "I didn't hear anything. Press the microphone button and try again.";
    case "audio-capture":
      return "No microphone was found. Check that one is connected, or type your answer.";
    case "network":
      return "Speech recognition could not reach its service. Check your connection, or type your answer.";
    case "language-not-supported":
      return "Speech recognition does not support English in this browser. Type your answer instead.";
    default:
      return "Voice input stopped unexpectedly. Press the microphone button to try again, or type your answer.";
  }
}

function getRecognitionConstructor(scope) {
  return scope.SpeechRecognition || scope.webkitSpeechRecognition || null;
}

export function createSpeaker(scope = globalThis) {
  const synth = scope.speechSynthesis || null;
  const Utterance = scope.SpeechSynthesisUtterance || null;
  let current = null;

  return {
    get supported() {
      return Boolean(synth && Utterance);
    },
    speak(text, callbacks = {}) {
      if (!synth || !Utterance) return false;

      const spoken = normalizeForSpeech(text);
      if (!spoken) return false;

      current = null;
      try {
        synth.cancel();
      } catch {
        // Ignore synthesis cancel failures and still try to speak.
      }

      const utterance = new Utterance(spoken);
      utterance.lang = "en-US";
      utterance.rate = 1;
      utterance.onstart = () => {
        if (current !== utterance) return;
        callbacks.onStart?.();
      };
      utterance.onend = () => {
        if (current !== utterance) return;
        current = null;
        callbacks.onEnd?.();
      };
      utterance.onerror = (event) => {
        if (current !== utterance) return;
        current = null;
        callbacks.onError?.(event);
      };

      current = utterance;
      try {
        synth.speak(utterance);
      } catch (error) {
        current = null;
        callbacks.onError?.(error);
        return false;
      }

      return true;
    },
    stop() {
      current = null;
      if (!synth) return;
      try {
        synth.cancel();
      } catch {
        // Ignore synthesis cancel failures during cleanup.
      }
    },
  };
}

export function createDictation(scope = globalThis) {
  const Recognition = getRecognitionConstructor(scope);
  let recognition = null;
  let active = false;

  return {
    get supported() {
      return Boolean(Recognition);
    },
    get listening() {
      return active;
    },
    start(callbacks = {}) {
      if (!Recognition) return false;
      if (active && recognition) {
        recognition.__stopped = true;
        try {
          recognition.stop();
        } catch {
          // Ignore a stop failure before starting a fresh session.
        }
      }

      const instance = new Recognition();
      recognition = instance;
      instance.__stopped = false;
      instance.lang = "en-US";
      instance.continuous = true;
      instance.interimResults = true;

      instance.onstart = () => {
        if (recognition !== instance || instance.__stopped) return;
        active = true;
        callbacks.onStart?.();
      };
      instance.onresult = (event) => {
        if (recognition !== instance || instance.__stopped) return;
        let interim = "";
        let finalText = "";
        const results = event?.results || [];
        const startIndex = typeof event?.resultIndex === "number" ? event.resultIndex : 0;

        for (let index = startIndex; index < results.length; index += 1) {
          const result = results[index];
          const transcript = result?.[0]?.transcript || "";
          if (result?.isFinal) finalText += transcript;
          else interim += transcript;
        }

        callbacks.onResult?.({ finalText, interim });
      };
      instance.onerror = (event) => {
        if (recognition !== instance || instance.__stopped) return;
        active = false;
        callbacks.onError?.(event?.error || "unknown", event);
      };
      instance.onend = () => {
        if (recognition !== instance || instance.__stopped) return;
        active = false;
        instance.__stopped = true;
        callbacks.onEnd?.();
      };

      try {
        instance.start();
      } catch {
        active = false;
        callbacks.onError?.("start-failed");
        return false;
      }

      return true;
    },
    stop() {
      active = false;
      if (!recognition) return;
      recognition.__stopped = true;
      try {
        recognition.stop();
      } catch {
        // Recognition may already have ended.
      }
    },
  };
}
