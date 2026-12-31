// The maps of the start window. A new map is one more entry here, plus its layout in venue.js.
// ready: false = shown with a lock and "COMING SOON", never started.
export const MAPS = [
  { id: 'restaurant', name: 'THE RESTAURANT', ready: true },
  { id: 'school', name: 'THE SCHOOL', ready: false },
  { id: 'tower', name: 'INFINITY TOWER', ready: false },
]
export const mapReady = (id) => MAPS.some((m) => m.id === id && m.ready)
export const SIZES = [1, 2, 3, 4, 6] // players of a fight
