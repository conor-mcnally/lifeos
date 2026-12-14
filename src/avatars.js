// Profile pictures: animals to pick from, or your own photo.
// Saved as hero.avatar:
//   { animal: 'fox' }         one of ANIMALS
//   { photo: 'data:image/…' } your own, shrunk to PHOTO_SIZE square
//   missing                   the first letter of your name

export const ANIMALS = [
  { id: 'fox',     emoji: '🦊', name: 'Fox',     bg: '#FFE3CC' },
  { id: 'panda',   emoji: '🐼', name: 'Panda',   bg: '#E4E7EC' },
  { id: 'koala',   emoji: '🐨', name: 'Koala',   bg: '#DCE6F2' },
  { id: 'tiger',   emoji: '🐯', name: 'Tiger',   bg: '#FFE9B8' },
  { id: 'lion',    emoji: '🦁', name: 'Lion',    bg: '#FCEBC4' },
  { id: 'frog',    emoji: '🐸', name: 'Frog',    bg: '#D8F2D0' },
  { id: 'octopus', emoji: '🐙', name: 'Octopus', bg: '#F9D9E6' },
  { id: 'owl',     emoji: '🦉', name: 'Owl',     bg: '#EADFD3' },
  { id: 'penguin', emoji: '🐧', name: 'Penguin', bg: '#D6EEF8' },
  { id: 'rabbit',  emoji: '🐰', name: 'Rabbit',  bg: '#F6E1F0' },
  { id: 'bear',    emoji: '🐻', name: 'Bear',    bg: '#EBDCCB' },
  { id: 'dog',     emoji: '🐶', name: 'Dog',     bg: '#F3E6D2' },
  { id: 'cat',     emoji: '🐱', name: 'Cat',     bg: '#FBEFCF' },
  { id: 'otter',   emoji: '🦦', name: 'Otter',   bg: '#E3DCD2' },
  { id: 'turtle',  emoji: '🐢', name: 'Turtle',  bg: '#DDF0DA' },
  { id: 'whale',   emoji: '🐳', name: 'Whale',   bg: '#D3E8F7' },
  { id: 'hedgehog', emoji: '🦔', name: 'Hedgehog', bg: '#EFE2D6' },
  { id: 'monkey',  emoji: '🐵', name: 'Monkey',  bg: '#F2E0CC' },
];

export const animalById = (id) => ANIMALS.find(a => a.id === id) ?? null;

export const PHOTO_SIZE = 256;

// Your photo as a small square JPEG (cropped to the middle), so it's a few
// tens of KB in your data rather than megabytes.
export function shrinkPhoto(file, size = PHOTO_SIZE) {
  return new Promise((resolve, reject) => {
    if (!file?.type?.startsWith('image/')) {
      reject(new Error('That isn\'t a picture. Choose a JPG or PNG.'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, size, size);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Couldn\'t open that picture. Try a JPG or PNG.'));
    };
    img.src = url;
  });
}
