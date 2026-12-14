// Voz adapter: explicit, press-to-talk speech commands only.
// Never records continuously. Falls back to command buttons when the
// WebView has no SpeechRecognition implementation.
const COMMANDS = ['dance', 'sleep', 'eat', 'play', 'pet', 'wake'];

export function createVozAdapter(win = globalThis) {
  const SpeechRecognition = win?.SpeechRecognition ?? win?.webkitSpeechRecognition ?? null;

  return {
    id: 'voz',
    label: 'Voz',
    status: SpeechRecognition ? 'web-speech' : 'fallback',
    detail: SpeechRecognition
      ? 'Press-to-talk uses the WebView SpeechRecognition. No continuous listening.'
      : 'SpeechRecognition is unavailable in this WebView. Use the command buttons instead.',
    commands: COMMANDS,
    parse(transcript = '') {
      const text = String(transcript).toLowerCase();
      return COMMANDS.find((cmd) => text.includes(cmd)) ?? null;
    },
    listenOnce({ onResult, onError, onEnd } = {}) {
      if (!SpeechRecognition) {
        onError?.(new Error('Speech recognition unavailable'));
        return null;
      }
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? '';
        onResult?.(transcript);
      };
      recognition.onerror = (event) => onError?.(new Error(event.error ?? 'speech error'));
      recognition.onend = () => onEnd?.();
      recognition.start();
      return recognition;
    },
  };
}
