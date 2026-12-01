// Fotos reais do elenco (do documento, sem metadados): avatares no celular e nos diálogos e os
// quadros da sala do CEO. Ficam em public/photos.
const BASE = import.meta.env?.BASE_URL || '/';

export const AVATARS = new Set(['suminsky', 'stein', 'whisky', 'giovani', 'caletti', 'alisson', 'felipe', 'pereira', 'luiz', 'lucas', 'rabelinni']);

export const PHOTOS = {
  luiza: `${BASE}photos/luiza.jpg`,
  time: `${BASE}photos/time.jpg`,
};

export function avatarURL(id) {
  return AVATARS.has(id) ? `${BASE}photos/avatars/${id}.jpg` : null;
}

/** Foto redonda do personagem quando existe; senão o emoji. */
export function avatarHTML(id, emoji = '👤', cls = 'av') {
  const u = avatarURL(id);
  return u ? `<img class="${cls}" src="${u}" alt="" draggable="false">` : emoji;
}
