// Each collection is a selection across sessions, not a private delivery gallery.
export const albums = {
  weddings: {
    title: 'Weddings',
    more: 'gallery-a',
    next: 'couples',
    photos: [
      ['vows.jpg', 'Newlyweds looking at each other in black and white', 1500, 2250],
      ['wave.jpg', 'A newly married couple showing their rings', 1000, 1500],
      ['detail.jpg', 'Fruit and cheese at the reception', 1000, 1500],
      ['table.jpg', 'Laughter at the head table', 1000, 667],
      ['photo-16.webp', 'A kiss on a garden path', 1088, 1800],
    ],
  },
  couples: {
    title: 'Couples',
    more: 'portfolio',
    next: 'portraits',
    photos: [
      ['photo-03.webp', 'Running hand in hand through a field at dusk'],
      ['photo-12.webp', 'A kiss in the winter woods'],
      ['photo-14.webp', 'Dancing on a city street'],
      ['photo-07.webp', 'A black-and-white portrait of a couple leaning together'],
      ['photo-19.webp', 'Looking back on a walk in the meadow'],
      ['photo-01.webp', 'A quiet moment in the afternoon sun'],
    ],
  },
  portraits: {
    title: 'Portraits',
    more: 'gallery-b',
    next: 'weddings',
    photos: [
      ['photo-15.webp', 'A woman in black crossing a city street'],
      ['photo-08.webp', 'A woman in a red blouse in a garden'],
      ['photo-22.webp', 'Hands resting in the folds of a pink dress'],
      ['photo-20.webp', 'A graduate on the steps of a brick building'],
      ['photo-05.webp', 'A woman leaning against a sunlit wall'],
      ['photo-06.webp', 'An evening portrait in a red dress'],
    ],
  },
}

export function albumPage(key) {
  const { title, photos, more, next } = albums[key]
  return `<section class="album">
    <a href="/portfolio/">← all albums</a>
    <h1>${title}</h1>
    <div class="prints">
      ${photos.map(([name, alt, width = 1200, height = 1800], i) =>
        `<button type="button" aria-label="Enlarge photograph: ${alt}">
          <img src="/images/${name}" alt="${alt}" width="${width}" height="${height}" loading="${i < 2 ? 'eager' : 'lazy'}">
        </button>`).join('\n')}
    </div>
    <nav aria-label="More photographs">
      <a href="https://evelynvphotography.mypixieset.com/${more}/">${key === 'couples' ? 'browse the portfolio' : 'more ' + key} on Pixieset ↗</a>
      <a href="/portfolio/${next}/">next album · ${next} →</a>
    </nav>
    {{viewer}}
  </section>`
}
