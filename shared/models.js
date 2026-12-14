// Desert Ant Labs candidate models. These entries describe intent, not a
// verified integration contract. A model is only downloadable once an
// official, redistributable, Portal-compatible build URL has been verified.
//
// Fill `downloadUrl`, `license` and `runtime` only after checking the vendor's
// current documentation and testing the artifact on Android 10 / ARM64.
export const MODEL_REGISTRY = [
  {
    id: 'emo',
    name: 'Emo',
    purpose: 'Turn commit-message content into emoji reactions.',
    runtime: 'on-device',
    downloadUrl: '',
    license: '',
    verified: false,
    fallback: 'Deterministic keyword → emoji mapping',
  },
  {
    id: 'shapes',
    name: 'Shapes',
    purpose: 'Recognize drawn hearts, circles and stars.',
    runtime: 'on-device',
    downloadUrl: '',
    license: '',
    verified: false,
    fallback: 'Geometric stroke recognizer',
  },
  {
    id: 'voz',
    name: 'Voz',
    purpose: 'Spoken commands for pet interactions.',
    runtime: 'on-device',
    downloadUrl: '',
    license: '',
    verified: false,
    fallback: 'Web Speech when available, otherwise command buttons',
  },
  {
    id: 'eye',
    name: 'Eye',
    purpose: 'React to objects shown to the camera.',
    runtime: 'on-device',
    downloadUrl: '',
    license: '',
    verified: false,
    fallback: 'Not integrated',
  },
  {
    id: 'face',
    name: 'Face',
    purpose: 'Opt-in owner greeting with local enrollment.',
    runtime: 'on-device',
    downloadUrl: '',
    license: '',
    verified: false,
    fallback: 'Not integrated',
  },
  {
    id: 'title',
    name: 'Title',
    purpose: 'Short diary titles from development activity.',
    runtime: 'on-device',
    downloadUrl: '',
    license: '',
    verified: false,
    fallback: 'Template diary text',
  },
  {
    id: 'uhm',
    name: 'Uhm',
    purpose: 'Optional filler-word counting mini-game.',
    runtime: 'on-device',
    downloadUrl: '',
    license: '',
    verified: false,
    fallback: 'Not integrated',
  },
];

export function findModel(id) {
  return MODEL_REGISTRY.find((model) => model.id === id) ?? null;
}

export function publicModel(model) {
  return {
    id: model.id,
    name: model.name,
    purpose: model.purpose,
    runtime: model.runtime,
    license: model.license || null,
    verified: Boolean(model.verified),
    available: Boolean(model.downloadUrl),
    fallback: model.fallback,
  };
}
