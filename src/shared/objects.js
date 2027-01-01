// The object registry: every weapon, prop and piece as data. Adding a line here (plus a model with
// the same id in src/world/models.js) is all a new object needs.
//
// O(id, name, class, [width, height, depth] m, kg, damage, hits it survives, material, extra)
//   grip   how it is held: handle | bottle | disc | pole | two | over | palm | gun
//   swing  slash | over | stab | push | spin | flail
//   fixed  hit points before it comes loose from its place
//   to     what it breaks into: [[id, count], ...] (ids that are objects can be picked up again)
//   fx     special effect, see EFFECTS at the bottom
//   set    collection set
export const OBJ = {}
export const OBJ_IDS = []
const GRIP = { light: 'handle', medium: 'handle', heavy: 'two', huge: 'over' }
const SWING = { light: 'slash', medium: 'slash', heavy: 'slash', huge: 'push' }
function O(id, name, cls, size, kg, dmg, dur, mat, x = {}) {
  OBJ[id] = { id, i: OBJ_IDS.length, name, cls, size, kg, dmg, dur, mat, grip: x.grip ?? GRIP[cls], swing: x.swing ?? SWING[cls], hands: x.hands ?? (cls === 'heavy' || cls === 'huge' ? 2 : 1), set: x.set ?? '', ...x }
  OBJ_IDS.push(id)
}

// --- Dining hall -----------------------------------------------------------------------------
const D = { set: 'dining' }
O('chair', 'Chair', 'heavy', [0.5, 0.95, 0.52], 7, 44, 5, 'wood', { ...D, to: [['chairleg', 2]], swing: 'over' })
O('stool', 'Stool', 'heavy', [0.42, 0.72, 0.42], 8, 42, 7, 'metal', { ...D })
O('table', 'Table', 'huge', [1.2, 0.78, 1.2], 24, 78, 4, 'wood', { ...D, to: [['tableleg', 1]] })
O('plate', 'Plate', 'light', [0.3, 0.035, 0.3], 0.5, 19, 1, 'ceramic', { ...D, grip: 'disc', trick: 'CLEAN PLATE!' })
O('fork', 'Fork', 'light', [0.05, 0.24, 0.02], 0.1, 18, 4, 'metal', { ...D, swing: 'stab' })
O('knife', 'Butter Knife', 'light', [0.04, 0.25, 0.02], 0.1, 18, 5, 'metal', { ...D, swing: 'stab' })
O('glass', 'Glass', 'light', [0.09, 0.17, 0.09], 0.3, 19, 1, 'glass', { ...D, grip: 'bottle' })
O('tray', 'Tray', 'light', [0.5, 0.03, 0.36], 0.7, 22, 7, 'plastic', { ...D, grip: 'disc' })
O('soda', 'Soda Bottle', 'light', [0.12, 0.32, 0.12], 0.8, 24, 1, 'glass', { ...D, grip: 'bottle', fx: 'soda', to: [['brokenbottle', 0]] })
O('ketchup', 'Ketchup', 'light', [0.12, 0.3, 0.12], 0.6, 18, 4, 'plastic', { ...D, grip: 'bottle', fx: 'blind', tint: '#e01f1f' })
O('mustard', 'Mustard', 'light', [0.12, 0.3, 0.12], 0.6, 18, 4, 'plastic', { ...D, grip: 'bottle', fx: 'blind', tint: '#f5c518' })
O('hotsauce', 'Hot Sauce', 'light', [0.1, 0.29, 0.1], 0.5, 20, 1, 'glass', { ...D, grip: 'bottle', fx: 'hot' })
O('coffeepot', 'Coffee Pot', 'light', [0.22, 0.24, 0.18], 1, 26, 2, 'glass', { ...D, fx: 'burn' })
O('napkins', 'Napkin Holder', 'light', [0.18, 0.15, 0.1], 0.8, 20, 4, 'metal', { ...D, grip: 'palm', fx: 'paper' })
O('salt', 'Salt Shaker', 'light', [0.06, 0.12, 0.06], 0.2, 18, 2, 'glass', { ...D, grip: 'bottle', fx: 'sneeze' })
O('burgerprop', 'Giant Burger', 'medium', [0.42, 0.34, 0.42], 1.6, 27, 3, 'food', { ...D, grip: 'palm', swing: 'push' })
O('milkshake', 'Milkshake', 'light', [0.13, 0.28, 0.13], 0.5, 20, 1, 'glass', { ...D, grip: 'bottle', fx: 'soda' })
O('menuboard', 'Menu Board', 'medium', [0.6, 0.9, 0.06], 3, 31, 5, 'wood', { ...D, hands: 2, grip: 'two' })
O('register', 'Cash Register', 'heavy', [0.5, 0.42, 0.46], 12, 58, 4, 'metal', { ...D, fx: 'coins', swing: 'over' })
O('gumball', 'Gumball Machine', 'heavy', [0.5, 0.95, 0.5], 12, 55, 3, 'glass', { ...D, fx: 'gumballs' })
O('lamp', 'Hanging Lamp', 'medium', [0.62, 0.42, 0.62], 3, 33, 3, 'metal', { ...D, fixed: 14, hang: true, fx: 'zap' })
O('fan', 'Ceiling Fan', 'heavy', [2.0, 0.42, 2.0], 9, 46, 9, 'metal', { ...D, fixed: 26, hang: true, fx: 'fan', swing: 'spin', to: [['fanblade', 4]] })
O('cushion', 'Booth Cushion', 'light', [0.5, 0.5, 0.18], 1, 18, 10, 'cloth', { ...D, hands: 2, grip: 'two', swing: 'push' })
O('hoststand', 'Host Stand', 'heavy', [0.7, 1.15, 0.5], 14, 54, 5, 'wood', { ...D })
O('wetfloor', 'Wet Floor Sign', 'medium', [0.34, 0.68, 0.3], 1.6, 27, 6, 'plastic', { ...D })
O('jukebox', 'Jukebox', 'huge', [1.05, 1.75, 0.65], 60, 92, 4, 'metal', { ...D, fx: 'juke' })
O('vending', 'Vending Machine', 'huge', [1.15, 2.0, 0.8], 70, 95, 4, 'metal', { ...D, fx: 'cans' })
O('trolley', 'Food Trolley', 'huge', [0.6, 0.95, 1.1], 20, 72, 5, 'metal', { ...D })

// --- Birthday party -----------------------------------------------------------------------------
const P = { set: 'party' }
O('cake', 'Birthday Cake', 'medium', [0.6, 0.45, 0.6], 3, 30, 1, 'food', { ...P, hands: 2, grip: 'palm', swing: 'push', fx: 'cake' })
O('cakeslice', 'Slice of Cake', 'light', [0.2, 0.14, 0.24], 0.3, 18, 1, 'food', { ...P, grip: 'palm', swing: 'push', fx: 'cake' })
O('cakeknife', 'Rubber Cake Knife', 'light', [0.07, 0.44, 0.03], 0.4, 23, 9, 'plastic', { ...P })
O('present', 'Present', 'medium', [0.42, 0.42, 0.42], 2.5, 28, 1, 'paper', { ...P, hands: 2, grip: 'two', fx: 'gift' })
O('balloon', 'Balloon', 'light', [0.42, 0.55, 0.42], 0.05, 18, 1, 'balloon', { ...P, fx: 'pop' })
O('partyhat', 'Party Hat', 'light', [0.24, 0.34, 0.24], 0.1, 18, 2, 'paper', { ...P, swing: 'stab' })
O('pinata', 'Pinata', 'heavy', [0.4, 0.7, 0.85], 5, 45, 2, 'paper', { ...P, fixed: 22, hang: true, fx: 'sweets' })
O('pinatastick', 'Pinata Stick', 'medium', [0.07, 1.1, 0.07], 1.2, 32, 9, 'wood', { ...P })
O('woodstool', 'Wooden Stool', 'heavy', [0.44, 0.6, 0.44], 5, 41, 4, 'wood', { ...P, to: [['chairleg', 2]] })
O('bunting', 'Bunting', 'medium', [1.6, 0.25, 0.05], 0.6, 26, 6, 'cloth', { ...P, fixed: 6, hang: true, swing: 'flail', fx: 'wrap' })
O('partyhorn', 'Party Horn', 'light', [0.07, 0.3, 0.07], 0.1, 18, 3, 'paper', { ...P, swing: 'stab', fx: 'toot' })
O('candle', 'Giant Candle', 'light', [0.09, 0.42, 0.09], 0.5, 21, 3, 'food', { ...P, fx: 'burn' })

// --- Stage ---------------------------------------------------------------------------------------
const S = { set: 'stage' }
O('guitar', 'Guitar', 'medium', [0.4, 1.1, 0.12], 3.5, 38, 4, 'wood', { ...S, hands: 2, swing: 'over', fx: 'twang', to: [['guitarneck', 1]] })
O('bass', 'Bass Guitar', 'medium', [0.4, 1.25, 0.12], 4, 40, 5, 'wood', { ...S, hands: 2, swing: 'over', fx: 'twang', to: [['guitarneck', 1]] })
O('drum', 'Drum', 'heavy', [0.42, 0.34, 0.42], 4, 43, 5, 'wood', { ...S, fx: 'boomdrum' })
O('bassdrum', 'Bass Drum', 'huge', [0.75, 0.75, 0.5], 14, 72, 5, 'wood', { ...S, fx: 'boomdrum' })
O('cymbal', 'Cymbal', 'light', [0.5, 0.05, 0.5], 1.5, 27, 7, 'metal', { ...S, grip: 'disc', fx: 'cymbal' })
O('drumstick', 'Drumstick', 'light', [0.03, 0.42, 0.03], 0.1, 18, 6, 'wood', { ...S })
O('micstand', 'Microphone Stand', 'medium', [0.34, 1.55, 0.34], 3, 35, 8, 'metal', { ...S, grip: 'pole', hands: 2, fx: 'feedback' })
O('keyboard', 'Keyboard', 'heavy', [1.15, 0.12, 0.36], 8, 50, 4, 'plastic', { ...S, fx: 'keys', to: [['pianokey', 5]] })
O('speaker', 'Speaker', 'heavy', [0.62, 1.05, 0.52], 15, 62, 5, 'wood', { ...S, fx: 'sonic', swing: 'push' })
O('curtainpole', 'Curtain Pole', 'heavy', [0.12, 2.4, 0.12], 6, 48, 8, 'metal', { ...S, fixed: 20, hang: true, grip: 'pole' })
O('stagelight', 'Stage Light', 'medium', [0.32, 0.4, 0.42], 4, 37, 3, 'metal', { ...S, fixed: 14, hang: true, fx: 'zap' })

// --- Kitchen ----------------------------------------------------------------------------------------
const K = { set: 'kitchen' }
O('pan', 'Frying Pan', 'medium', [0.34, 0.62, 0.08], 2.2, 36, 12, 'metal', { ...K, fx: 'bong' })
O('pot', 'Cooking Pot', 'medium', [0.4, 0.3, 0.34], 3, 34, 9, 'metal', { ...K, hands: 2, grip: 'two', fx: 'hat' })
O('rollingpin', 'Rolling Pin', 'medium', [0.1, 0.55, 0.1], 1.5, 32, 10, 'wood', { ...K })
O('ladle', 'Ladle', 'light', [0.12, 0.42, 0.12], 0.5, 23, 9, 'metal', { ...K })
O('spatula', 'Spatula', 'light', [0.1, 0.42, 0.04], 0.3, 21, 8, 'metal', { ...K })
O('whisk', 'Whisk', 'light', [0.1, 0.36, 0.1], 0.3, 20, 8, 'metal', { ...K })
O('cuttingboard', 'Cutting Board', 'medium', [0.34, 0.5, 0.04], 1.6, 29, 5, 'wood', { ...K })
O('mallet', 'Meat Mallet', 'medium', [0.13, 0.4, 0.13], 1.8, 37, 9, 'wood', { ...K, swing: 'over' })
O('cleaver', 'Rubber Cleaver', 'medium', [0.2, 0.4, 0.04], 1, 33, 8, 'plastic', { ...K, swing: 'over' })
O('chefknife', 'Rubber Knife', 'light', [0.07, 0.4, 0.03], 0.4, 24, 8, 'plastic', { ...K, swing: 'stab' })
O('fryerbasket', 'Fryer Basket', 'medium', [0.26, 0.6, 0.18], 1.6, 31, 6, 'metal', { ...K, fx: 'burn' })
O('flour', 'Sack of Flour', 'heavy', [0.46, 0.62, 0.32], 8, 40, 1, 'cloth', { ...K, fx: 'flour' })
O('extinguisher', 'Fire Extinguisher', 'heavy', [0.24, 0.66, 0.24], 9, 56, 5, 'metal', { ...K, fx: 'foam' })
O('gasbottle', 'Gas Bottle', 'heavy', [0.36, 0.85, 0.36], 16, 64, 3, 'metal', { ...K, fx: 'gas' })
O('ovendoor', 'Oven Door', 'heavy', [0.75, 0.5, 0.07], 8, 52, 8, 'metal', { ...K, fixed: 24 })
O('microwave', 'Microwave', 'heavy', [0.55, 0.34, 0.42], 10, 57, 3, 'metal', { ...K, fx: 'zap', swing: 'over' })
O('mixer', 'Stand Mixer', 'heavy', [0.28, 0.44, 0.42], 9, 53, 4, 'metal', { ...K, swing: 'over' })
O('toaster', 'Toaster', 'medium', [0.34, 0.24, 0.2], 2, 30, 4, 'metal', { ...K, grip: 'palm', fx: 'zap' })
O('cheese', 'Cheese Wheel', 'medium', [0.4, 0.18, 0.4], 4, 34, 5, 'food', { ...K, hands: 2, grip: 'disc' })
O('oil', 'Cooking Oil', 'light', [0.14, 0.34, 0.14], 1, 22, 1, 'plastic', { ...K, grip: 'bottle', fx: 'oil' })

// --- Freezer --------------------------------------------------------------------------------------
const F = { set: 'freezer' }
O('fish', 'Frozen Fish', 'medium', [0.16, 0.75, 0.26], 3, 39, 8, 'food', { ...F, fx: 'slap' })
O('ham', 'Giant Ham', 'heavy', [0.44, 0.85, 0.44], 11, 60, 7, 'food', { ...F, swing: 'over' })
O('iceblock', 'Ice Block', 'heavy', [0.42, 0.42, 0.42], 12, 48, 2, 'ice', { ...F, fx: 'freeze' })
O('icicle', 'Icicle', 'light', [0.1, 0.6, 0.1], 0.8, 26, 1, 'ice', { ...F, fixed: 5, hang: true, swing: 'stab', fx: 'chill' })
O('meat', 'Hanging Meat', 'heavy', [0.42, 1.25, 0.36], 18, 58, 6, 'food', { ...F, fixed: 18, hang: true, fx: 'swinghook' })
O('icecream', 'Ice Cream Tub', 'medium', [0.32, 0.32, 0.32], 3, 32, 2, 'plastic', { ...F, grip: 'palm', fx: 'chill' })
O('peas', 'Bag of Peas', 'light', [0.26, 0.32, 0.12], 1, 22, 1, 'cloth', { ...F, grip: 'palm', fx: 'marbles' })
O('sausages', 'Sausage Chain', 'medium', [0.1, 1.1, 0.1], 2, 30, 7, 'food', { ...F, swing: 'flail' })

// --- Storeroom --------------------------------------------------------------------------------------
const R = { set: 'store' }
O('box', 'Cardboard Box', 'medium', [0.52, 0.44, 0.46], 2, 27, 2, 'paper', { ...R, hands: 2, grip: 'two' })
O('crate', 'Wooden Crate', 'heavy', [0.6, 0.55, 0.6], 11, 52, 3, 'wood', { ...R, to: [['plank', 2]] })
O('can', 'Tin Can', 'light', [0.11, 0.15, 0.11], 0.6, 21, 6, 'metal', { ...R, grip: 'bottle' })
O('barrel', 'Barrel', 'huge', [0.62, 0.9, 0.62], 28, 76, 4, 'wood', { ...R, fx: 'roll', to: [['plank', 3]] })
O('broom', 'Broom', 'medium', [0.36, 1.5, 0.1], 1.2, 30, 6, 'wood', { ...R, grip: 'pole', hands: 2 })
O('mop', 'Mop', 'medium', [0.26, 1.5, 0.26], 1.6, 31, 7, 'wood', { ...R, grip: 'pole', hands: 2, fx: 'wet' })
O('bucket', 'Bucket', 'medium', [0.32, 0.32, 0.32], 1.2, 28, 7, 'metal', { ...R, fx: 'hat' })
O('ladder', 'Ladder', 'huge', [0.5, 2.3, 0.12], 11, 70, 7, 'metal', { ...R, grip: 'pole', swing: 'slash' })
O('handtruck', 'Hand Truck', 'heavy', [0.5, 1.25, 0.45], 12, 56, 7, 'metal', { ...R })
O('shelf', 'Storage Shelf', 'huge', [0.6, 2.0, 2.4], 50, 88, 5, 'metal', { ...R, fixed: 30, fx: 'topple' })
O('tyre', 'Spare Tyre', 'heavy', [0.6, 0.6, 0.2], 8, 45, 12, 'rubber', { ...R, fx: 'roll' })

// --- Toilets ------------------------------------------------------------------------------------------
const T = { set: 'toilets' }
O('plunger', 'Plunger', 'medium', [0.16, 0.58, 0.16], 0.7, 28, 8, 'rubber', { ...T, fx: 'stick' })
O('toiletseat', 'Toilet Seat', 'medium', [0.38, 0.46, 0.05], 1.6, 31, 7, 'ceramic', { ...T, fx: 'collar' })
O('toiletbrush', 'Toilet Brush', 'light', [0.1, 0.44, 0.1], 0.4, 20, 8, 'plastic', { ...T, fx: 'yuck' })
O('toilet', 'Toilet', 'huge', [0.44, 0.82, 0.7], 26, 82, 3, 'ceramic', { ...T, fixed: 34, fx: 'burst' })
O('sink', 'Sink', 'heavy', [0.56, 0.3, 0.46], 14, 60, 3, 'ceramic', { ...T, fixed: 26, fx: 'burst' })
O('handdryer', 'Hand Dryer', 'medium', [0.3, 0.34, 0.24], 3, 35, 5, 'metal', { ...T, fixed: 14, fx: 'zap' })
O('mirror', 'Mirror', 'medium', [0.6, 0.8, 0.04], 4, 36, 1, 'glass', { ...T, fixed: 8, hands: 2, grip: 'two' })
O('cubicledoor', 'Cubicle Door', 'huge', [0.85, 1.7, 0.06], 12, 74, 5, 'wood', { ...T, fixed: 24, swing: 'push' })
O('bin', 'Bin', 'heavy', [0.42, 0.62, 0.42], 5, 41, 6, 'metal', { ...T, fx: 'hat' })
O('pipe', 'Water Pipe', 'medium', [0.09, 1.0, 0.09], 3, 38, 12, 'metal', { ...T, fixed: 20, fx: 'burst' })
O('toiletroll', 'Toilet Roll', 'light', [0.13, 0.12, 0.13], 0.1, 18, 3, 'paper', { ...T, grip: 'palm', fx: 'wrap' })
O('soap', 'Soap Bottle', 'light', [0.1, 0.22, 0.1], 0.4, 19, 1, 'plastic', { ...T, grip: 'bottle', fx: 'soapy' })

// --- Manager's office --------------------------------------------------------------------------------------
const M = { set: 'office' }
O('desklamp', 'Desk Lamp', 'medium', [0.26, 0.5, 0.26], 2, 32, 4, 'metal', { ...M, fx: 'zap' })
O('typewriter', 'Typewriter', 'heavy', [0.42, 0.24, 0.38], 9, 59, 4, 'metal', { ...M, fx: 'keys', swing: 'over' })
O('trophy', 'Trophy', 'medium', [0.26, 0.5, 0.2], 3, 40, 8, 'metal', { ...M, swing: 'over' })
O('book', 'Heavy Book', 'light', [0.24, 0.32, 0.08], 1, 23, 7, 'paper', { ...M, grip: 'palm' })
O('drawer', 'Filing Drawer', 'heavy', [0.44, 0.3, 0.55], 7, 47, 5, 'metal', { ...M, fixed: 14, fx: 'paper' })
O('plant', 'Potted Plant', 'heavy', [0.46, 1.1, 0.46], 8, 45, 2, 'ceramic', { ...M, swing: 'over' })
O('painting', 'Painting', 'medium', [0.9, 0.7, 0.06], 3, 31, 1, 'wood', { ...M, fixed: 8, hands: 2, grip: 'two', fx: 'collar' })
O('officechair', 'Office Chair', 'heavy', [0.6, 1.05, 0.6], 10, 49, 6, 'metal', { ...M, fx: 'roll' })
O('golfclub', 'Golf Club', 'medium', [0.16, 1.05, 0.08], 1, 39, 9, 'metal', { ...M, hands: 2, swing: 'golf' })
O('monitor', 'Monitor', 'heavy', [0.62, 0.52, 0.24], 8, 51, 2, 'glass', { ...M, fx: 'zap', swing: 'over' })
O('phone', 'Telephone', 'light', [0.24, 0.14, 0.22], 1, 24, 6, 'plastic', { ...M, grip: 'palm', fx: 'ringring', swing: 'flail' })
O('globe', 'Globe', 'medium', [0.36, 0.48, 0.36], 2, 30, 4, 'plastic', { ...M, fx: 'bounce' })

// --- Pieces and ragdoll parts (never placed, made in fights) --------------------------------------------
const Z = { set: '', piece: true }
O('brokenbottle', 'Broken Bottle', 'light', [0.11, 0.2, 0.11], 0.4, 28, 1, 'glass', { ...Z, grip: 'bottle', swing: 'stab' })
O('fanblade', 'Fan Blade', 'medium', [0.2, 0.85, 0.03], 1, 33, 4, 'metal', { ...Z, fx: 'curve' })
O('chairleg', 'Chair Leg', 'light', [0.06, 0.46, 0.06], 0.6, 25, 5, 'wood', { ...Z })
O('tableleg', 'Table Leg', 'medium', [0.14, 0.74, 0.14], 4, 38, 7, 'metal', { ...Z })
O('guitarneck', 'Guitar Neck', 'light', [0.07, 0.6, 0.04], 0.8, 26, 4, 'wood', { ...Z })
O('pianokey', 'Piano Key', 'light', [0.05, 0.3, 0.05], 0.1, 19, 2, 'plastic', { ...Z, swing: 'stab' })
O('plank', 'Plank', 'medium', [0.12, 0.8, 0.03], 1.2, 30, 3, 'wood', { ...Z })
O('arm', 'Popped-off Arm', 'medium', [0.2, 0.8, 0.2], 2, 35, 9, 'body', { ...Z, fx: 'slap', trick: 'UNARMED!' })
O('leg', 'Popped-off Leg', 'medium', [0.24, 0.9, 0.3], 4, 37, 9, 'body', { ...Z, fx: 'slap', trick: 'LEG DAY!' })
O('head', 'Popped-off Head', 'medium', [0.42, 0.42, 0.42], 3, 39, 6, 'body', { ...Z, grip: 'palm', trick: 'HEADS UP!' })
O('bigdoor', 'Broken Door', 'huge', [1.1, 2.1, 0.08], 22, 76, 5, 'wood', { ...Z, swing: 'push', to: [['plank', 2]], trick: 'DOOR DELIVERY!' })
O('burner', 'Hot Burner', 'medium', [0.46, 0.06, 0.46], 2, 34, 6, 'metal', { ...Z, grip: 'disc', fx: 'burn' })
O('hotpipe', 'Hot Pipe', 'medium', [0.09, 0.95, 0.09], 2.5, 37, 9, 'metal', { ...Z, fx: 'burn' })
O('fridgedoor', 'Fridge Door', 'heavy', [0.8, 1.3, 0.1], 11, 58, 8, 'metal', { ...Z, swing: 'push', grip: 'two' })
O('record', 'Record', 'light', [0.34, 0.02, 0.34], 0.2, 24, 2, 'plastic', { ...Z, grip: 'disc', fx: 'curve', trick: 'TOP OF THE CHARTS!' })
O('cable', 'Live Cable', 'medium', [0.09, 1.1, 0.09], 1.5, 31, 12, 'rubber', { ...Z, swing: 'flail', fx: 'zap' })
O('ragdoll', 'Ragdoll', 'huge', [0.7, 1.8, 0.45], 45, 66, 5, 'body', { ...Z, swing: 'slash', trick: 'HUMAN CLUB!' })

// --- Owned weapons (slot 1) ---------------------------------------------------------------------------
const W = { set: '', owned: true }
O('nunchucks', 'Nunchucks', 'medium', [0.3, 0.62, 0.08], 1, 27, 26, 'wood', { ...W, swing: 'flail' })
O('hammer', 'Giant Hammer', 'heavy', [0.62, 1.3, 0.4], 12, 52, 14, 'metal', { ...W, swing: 'over', fx: 'quake' })
O('freezeray', 'Freeze Ray', 'medium', [0.16, 0.34, 0.7], 3, 24, 24, 'metal', { ...W, grip: 'gun', fx: 'freezeray' })
O('spikedclub', 'Spiked Club', 'heavy', [0.32, 0.95, 0.32], 7, 54, 20, 'wood', { ...W, swing: 'slash' })
O('flamethrower', 'Flamethrower', 'medium', [0.2, 0.36, 0.8], 5, 9, 90, 'metal', { ...W, grip: 'gun', fx: 'flames' })

// --- The School (new kinds always go here, at the end: saves and messages know the older ones by number) -----
const C = { set: 'class', map: 'school' }
const Q = { set: 'sports', map: 'school' }
const E = { set: 'canteen', map: 'school' }
const L = { set: 'lab', map: 'school' }
O('bookcase', 'Bookcase', 'huge', [0.5, 2.2, 2.2], 55, 88, 5, 'wood', { ...C, fixed: 30, fx: 'tall', spill: [['book', 6]], to: [['plank', 2]] })
O('dodgeball', 'Dodgeball', 'light', [0.26, 0.26, 0.26], 0.6, 24, 20, 'rubber', { ...Q, grip: 'palm', fx: 'ball', trick: 'DODGE THIS!' })
O('traystack', 'Stack of Trays', 'medium', [0.5, 0.3, 0.36], 4, 34, 3, 'plastic', { ...E, hands: 2, grip: 'two', swing: 'push', to: [['tray', 4]] })
O('schooldesk', 'School Desk', 'huge', [1.3, 0.76, 0.7], 22, 74, 4, 'wood', { ...C, to: [['deskleg', 2], ['desklid', 1]] })
O('locker', 'Locker Block', 'huge', [2.4, 2.0, 0.55], 65, 90, 5, 'metal', { ...C, fixed: 34, fx: 'tall', wall: true, spill: [['lockerdoor', 1], ['book', 3]] })
O('whiteboard', 'Whiteboard', 'huge', [3.4, 1.5, 0.08], 18, 70, 2, 'wood', { ...C, fixed: 16, fx: 'collar', to: [['boardframe', 2]], trick: 'CLEAN SLATE!' })
O('ruler', 'Rubber Ruler', 'light', [0.06, 0.6, 0.02], 0.2, 22, 7, 'rubber', { ...C, fx: 'twang' })
O('pencil', 'Giant Pencil', 'medium', [0.1, 1.15, 0.1], 1, 31, 4, 'wood', { ...C, swing: 'stab', to: [['shortpencil', 2]], trick: 'SHARP!' })
O('duster', 'Chalk Duster', 'light', [0.18, 0.08, 0.09], 0.2, 19, 3, 'cloth', { ...C, grip: 'palm', swing: 'push', fx: 'chalk' })
O('schoolbag', 'School Bag', 'medium', [0.4, 0.48, 0.24], 4, 33, 6, 'cloth', { ...C, swing: 'flail', fx: 'bag' })
O('projector', 'Projector', 'heavy', [0.62, 0.3, 0.5], 8, 50, 3, 'metal', { ...C, fixed: 16, hang: true, fx: 'zap', swing: 'over' })
O('schoolbell', 'School Bell', 'heavy', [0.5, 0.5, 0.5], 10, 52, 8, 'metal', { ...C, fixed: 20, hang: true, fx: 'bell', swing: 'over', trick: 'CLASS DISMISSED!' })
O('carddrawers', 'Card Drawers', 'heavy', [0.9, 1.1, 0.5], 14, 52, 4, 'wood', { ...C, fx: 'cards', swing: 'over' })
O('booktrolley', 'Book Trolley', 'huge', [1.1, 0.9, 0.55], 24, 74, 6, 'metal', { ...C, fx: 'rolling', to: [['book', 4]] })
O('trophycase', 'Trophy Case', 'huge', [1.7, 2.0, 0.5], 40, 84, 1, 'glass', { ...C, fixed: 14, shatter: true, to: [['trophy', 4]] })
O('grandpiano', 'Grand Piano', 'huge', [1.5, 1.05, 1.7], 80, 96, 6, 'wood', { ...C, fixed: 30, fx: 'tall', spill: [['pianokey', 4], ['pianolid', 1]], trick: 'GRAND FINALE!' })
O('flaskgreen', 'Green Flask', 'light', [0.14, 0.26, 0.14], 0.4, 20, 1, 'glass', { ...L, grip: 'bottle', fx: 'slime', flask: 'green', tint: '#6be03a' })
O('flaskorange', 'Orange Flask', 'light', [0.14, 0.26, 0.14], 0.4, 22, 1, 'glass', { ...L, grip: 'bottle', fx: 'flame', flask: 'orange', tint: '#ff8a1f' })
O('flaskpurple', 'Purple Flask', 'light', [0.14, 0.26, 0.14], 0.4, 20, 1, 'glass', { ...L, grip: 'bottle', fx: 'bubbles', flask: 'purple', tint: '#c07bff' })
O('microscope', 'Microscope', 'heavy', [0.26, 0.42, 0.34], 6, 54, 5, 'metal', { ...L, swing: 'over' })
O('bunsen', 'Bunsen Burner', 'light', [0.12, 0.3, 0.12], 0.7, 23, 6, 'metal', { ...L, fx: 'burn' })
O('skeleton', 'Skeleton Model', 'heavy', [0.55, 1.75, 0.45], 7, 44, 3, 'plastic', { ...L, to: [['skull', 1], ['bone', 2]], swing: 'slash', trick: 'BONE TO PICK!' })
O('fumecupboard', 'Fume Cupboard', 'huge', [1.7, 2.1, 0.85], 60, 90, 1, 'glass', { ...L, fixed: 16, shatter: true, fx: 'gasleak' })
O('basketball', 'Basketball', 'medium', [0.28, 0.28, 0.28], 0.8, 30, 20, 'rubber', { ...Q, grip: 'palm', fx: 'bigball' })
O('bowlingball', 'Bowling Ball', 'heavy', [0.26, 0.26, 0.26], 7, 56, 20, 'rubber', { ...Q, grip: 'palm', fx: 'bowl', swing: 'over', trick: 'STRIKE!' })
O('dumbbell', 'Dumbbell', 'heavy', [0.18, 0.5, 0.18], 12, 60, 20, 'metal', { ...Q, swing: 'over' })
O('hockeystick', 'Hockey Stick', 'medium', [0.2, 1.05, 0.06], 0.9, 35, 8, 'wood', { ...Q, hands: 2, swing: 'golf', to: [['hockeyhalf', 2]] })
O('gymmat', 'Gym Mat', 'heavy', [1.2, 0.26, 1.9], 9, 36, 20, 'cloth', { ...Q, swing: 'push', grip: 'two' })
O('vaultingbox', 'Vaulting Box', 'huge', [1.5, 1.05, 0.7], 34, 82, 4, 'wood', { ...Q, to: [['plank', 3]] })
O('hoop', 'Basketball Hoop', 'huge', [1.6, 1.2, 0.8], 20, 72, 4, 'metal', { ...Q, fixed: 30, hang: true, trick: 'NOTHING BUT NECK!' })
O('climbrope', 'Climbing Rope', 'medium', [0.08, 1.7, 0.08], 2, 31, 8, 'cloth', { ...Q, fixed: 12, hang: true, swing: 'flail', fx: 'wrap' })
O('jelly', 'Bowl of Jelly', 'light', [0.26, 0.2, 0.26], 0.6, 18, 1, 'food', { ...E, grip: 'palm', swing: 'push', fx: 'jelly', tint: '#ff4d7a', cook: true })
O('gravypot', 'Gravy Pot', 'heavy', [0.4, 0.36, 0.4], 9, 50, 3, 'metal', { ...E, swing: 'over', fx: 'gravy', cook: true })
O('milkcrate', 'Milk Crate', 'heavy', [0.5, 0.33, 0.4], 9, 46, 3, 'plastic', { ...E, swing: 'push', fx: 'milk', to: [['milkcarton', 3]] })
O('milkcarton', 'Milk Carton', 'light', [0.1, 0.24, 0.1], 0.5, 19, 1, 'paper', { ...E, grip: 'bottle', fx: 'milk', cook: true })
O('cleaningtrolley', 'Cleaning Trolley', 'huge', [0.6, 1.05, 1.1], 24, 74, 6, 'plastic', { ...E, fx: 'soaptrail', to: [['mop', 1], ['bucket', 1]] })
O('polisher', 'Floor Polisher', 'heavy', [0.5, 1.15, 0.55], 12, 50, 6, 'metal', { ...E, fx: 'polish' })
O('deskleg', 'Desk Leg', 'light', [0.05, 0.7, 0.05], 0.8, 26, 6, 'metal', { ...Z })
O('desklid', 'Desk Lid', 'medium', [0.7, 0.9, 0.04], 3, 32, 6, 'wood', { ...Z, hands: 2, grip: 'two', swing: 'push' })
O('lockerdoor', 'Locker Door', 'heavy', [0.5, 1.6, 0.05], 8, 52, 8, 'metal', { ...Z, grip: 'two', swing: 'push' })
O('boardframe', 'Board Frame', 'medium', [0.08, 1.3, 0.04], 1.2, 30, 5, 'metal', { ...Z })
O('shortpencil', 'Short Pencil', 'light', [0.09, 0.55, 0.09], 0.4, 22, 3, 'wood', { ...Z, swing: 'stab' })
O('skull', 'Plastic Skull', 'light', [0.22, 0.26, 0.26], 0.6, 25, 6, 'plastic', { ...Z, grip: 'palm', fx: 'bounce', trick: 'HEADS UP!' })
O('bone', 'Plastic Bone', 'light', [0.1, 0.5, 0.06], 0.5, 24, 6, 'plastic', { ...Z, trick: 'BONE TO PICK!' })
O('hockeyhalf', 'Half a Stick', 'light', [0.06, 0.5, 0.05], 0.4, 24, 4, 'wood', { ...Z, swing: 'stab' })
O('pianolid', 'Piano Lid', 'huge', [1.3, 0.06, 1.1], 14, 74, 5, 'wood', { ...Z, swing: 'push' })

// --- Infinity Tower ------------------------------------------------------------------------------------
const A = { set: 'desk', map: 'tower' }
const B = { set: 'tech', map: 'tower' }
const G = { set: 'hotel', map: 'tower' }
const J = { set: 'penthouse', map: 'tower' }
O('stanchion', 'Rope Post', 'medium', [0.32, 1.0, 0.32], 4, 35, 8, 'metal', { ...J, fx: 'wrap' })
O('gate', 'Security Gate', 'huge', [1.1, 2.1, 0.4], 30, 78, 4, 'metal', { ...J, fixed: 24, fx: 'zap', to: [['metalbar', 2]] })
O('parcel', 'Parcel', 'medium', [0.42, 0.34, 0.36], 2.4, 29, 1, 'paper', { ...J, hands: 2, grip: 'two', fx: 'gift' })
O('mailsack', 'Mail Sack', 'heavy', [0.6, 0.85, 0.6], 9, 46, 3, 'cloth', { ...J, fx: 'letters' })
O('luggagetrolley', 'Luggage Trolley', 'huge', [0.7, 1.7, 1.1], 26, 76, 6, 'metal', { ...G, fx: 'rolling', to: [['metalbar', 1]] })
O('statue', 'Statue', 'huge', [0.9, 2.3, 0.9], 90, 96, 5, 'ceramic', { ...J, fixed: 32, fx: 'tall', to: [['statuehead', 1], ['statuearm', 1]], trick: 'MODERN ART!' })
O('chandelier', 'Chandelier', 'huge', [1.6, 1.0, 1.6], 30, 84, 3, 'glass', { ...J, fixed: 22, hang: true, fx: 'crash', to: [['crystal', 5]], trick: 'LIGHTS OUT!' })
O('pckeys', 'Computer Keyboard', 'medium', [0.46, 0.04, 0.17], 0.8, 30, 2, 'plastic', { ...A, swing: 'over', fx: 'keys', trick: 'CTRL ALT DEFEAT!' })
O('laptop', 'Laptop', 'medium', [0.36, 0.26, 0.26], 1.6, 31, 3, 'plastic', { ...A, grip: 'palm', swing: 'push', fx: 'snap' })
O('stapler', 'Stapler', 'light', [0.07, 0.07, 0.2], 0.4, 23, 12, 'metal', { ...A, grip: 'palm', swing: 'stab', fx: 'keys' })
O('watercooler', 'Water Cooler', 'huge', [0.42, 1.35, 0.42], 30, 74, 3, 'plastic', { ...A, fx: 'cooler' })
O('copier', 'Copier', 'huge', [1.4, 1.05, 0.8], 60, 88, 4, 'plastic', { ...A, fx: 'toner' })
O('cubewall', 'Cubicle Wall', 'huge', [3.4, 1.5, 0.08], 24, 76, 3, 'cloth', { ...A, fixed: 18, fx: 'tall', to: [['panelpiece', 2]] })
O('coffeemachine', 'Coffee Machine', 'heavy', [0.36, 0.5, 0.42], 9, 52, 3, 'metal', { ...A, swing: 'over', fx: 'coffee', cook: true })
O('serverrack', 'Server Rack', 'huge', [0.8, 2.1, 1.0], 70, 92, 5, 'metal', { ...B, fixed: 30, fx: 'rack', spill: [['serverunit', 3]], trick: 'SYSTEM DOWN!' })
O('serverunit', 'Server Unit', 'heavy', [0.5, 0.16, 0.62], 10, 54, 3, 'metal', { ...B, grip: 'two', swing: 'push', fx: 'zap' })
O('battery', 'Battery', 'heavy', [0.36, 0.3, 0.22], 9, 50, 2, 'plastic', { ...B, grip: 'two', swing: 'over', fx: 'battery' })
O('robot', 'Cleaning Robot', 'heavy', [0.5, 0.2, 0.5], 6, 46, 6, 'plastic', { ...B, grip: 'disc', fx: 'polish', to: [['wheel', 1]], trick: 'BEEP BEEP!' })
O('drone', 'Small Drone', 'medium', [0.5, 0.16, 0.5], 1.4, 31, 3, 'plastic', { ...B, grip: 'disc', fx: 'bounce', to: [['rotor', 4]] })
O('coolant', 'Coolant Canister', 'heavy', [0.24, 0.62, 0.24], 9, 48, 1, 'metal', { ...B, swing: 'over', fx: 'coolant', trick: 'CHILL!' })
O('floppy', 'Giant Floppy Disk', 'light', [0.36, 0.36, 0.03], 0.3, 22, 6, 'plastic', { ...B, grip: 'disc', fx: 'curve', trick: 'SAVED!' })
O('pillow', 'Pillow', 'light', [0.55, 0.16, 0.38], 0.6, 18, 3, 'cloth', { ...G, hands: 2, grip: 'two', swing: 'slash', fx: 'feathers' })
O('mattress', 'Mattress', 'huge', [1.9, 0.26, 2.0], 16, 60, 20, 'cloth', { ...G })
O('suitcase', 'Suitcase', 'heavy', [0.5, 0.62, 0.24], 9, 50, 4, 'plastic', { ...G, grip: 'handle', hands: 1, swing: 'flail', fx: 'clothes' })
O('champagne', 'Champagne Bottle', 'light', [0.11, 0.36, 0.11], 1.2, 27, 1, 'glass', { ...G, grip: 'bottle', fx: 'fizz', to: [['brokenbottle', 1]], trick: 'POP!' })
O('dome', 'Room Service Dome', 'medium', [0.42, 0.28, 0.42], 1.4, 31, 6, 'metal', { ...G, grip: 'disc', fx: 'hat' })
O('hotstone', 'Hot Stone', 'medium', [0.22, 0.14, 0.18], 2.4, 36, 20, 'ceramic', { ...G, grip: 'palm', swing: 'over', fx: 'burn' })
O('bathbomb', 'Bath Bomb', 'light', [0.16, 0.16, 0.16], 0.3, 19, 1, 'food', { ...G, grip: 'palm', fx: 'bathbomb' })
O('flamingo', 'Inflatable Flamingo', 'heavy', [1.0, 1.15, 1.1], 2, 38, 2, 'balloon', { ...G, fx: 'bounce', trick: 'FLAMIN-GO!' })
O('goldbar', 'Gold Bar', 'heavy', [0.3, 0.12, 0.16], 12, 64, 20, 'metal', { ...J, grip: 'palm', swing: 'over', fx: 'gold', trick: 'GOLDEN HANDSHAKE!' })
O('giantsafe', 'Giant Safe', 'huge', [1.4, 1.9, 1.2], 160, 100, 6, 'metal', { ...J, fixed: 40, fx: 'safe', trick: 'SAFE!' })
O('satdish', 'Satellite Dish', 'huge', [1.5, 1.7, 1.2], 30, 82, 4, 'metal', { ...J, fixed: 24, fx: 'curve', trick: 'GOOD RECEPTION!' })
O('patioheater', 'Patio Heater', 'huge', [0.7, 2.2, 0.7], 24, 76, 3, 'metal', { ...J, fx: 'heater' })
O('lounger', 'Sun Lounger', 'huge', [0.7, 0.7, 1.8], 14, 68, 4, 'wood', { ...J, to: [['plank', 2]] })
O('metalbar', 'Metal Bar', 'medium', [0.06, 1.1, 0.06], 2, 34, 8, 'metal', { ...Z })
O('statuehead', 'Statue Head', 'heavy', [0.36, 0.42, 0.36], 9, 54, 3, 'ceramic', { ...Z, grip: 'palm', swing: 'over', trick: 'HEADS UP!' })
O('statuearm', 'Statue Arm', 'medium', [0.16, 0.8, 0.16], 4, 36, 3, 'ceramic', { ...Z, trick: 'UNARMED!' })
O('crystal', 'Crystal', 'light', [0.08, 0.24, 0.08], 0.2, 22, 1, 'glass', { ...Z, swing: 'stab' })
O('waterbottle', 'Water Bottle', 'heavy', [0.3, 0.52, 0.3], 8, 46, 2, 'plastic', { ...Z, fx: 'roll' })
O('panelpiece', 'Wall Panel', 'medium', [0.7, 1.1, 0.06], 3, 31, 3, 'cloth', { ...Z, hands: 2, grip: 'two', swing: 'push' })
O('wheel', 'Little Wheel', 'light', [0.14, 0.14, 0.05], 0.2, 21, 6, 'rubber', { ...Z, grip: 'disc', fx: 'bounce' })
O('rotor', 'Rotor Blade', 'light', [0.05, 0.32, 0.02], 0.1, 21, 3, 'plastic', { ...Z, fx: 'curve' })

export const PLACEABLE = OBJ_IDS.filter((id) => !OBJ[id].piece && !OBJ[id].owned)
export const SETS = {
  dining: 'Dining Hall', party: 'Birthday Party', stage: 'The Stage', kitchen: 'Kitchen', freezer: 'Freezer', store: 'Storeroom', toilets: 'Toilets', office: "Manager's Office",
  class: 'Classroom', sports: 'Sports', canteen: 'Canteen', lab: 'Science Lab',
  desk: 'Office', tech: 'Data Centre', hotel: 'Hotel and Spa', penthouse: 'Lobby and Penthouse',
}
// Sets of a map that is not open yet are not shown in the book.
export const SET_MAP = { class: 'school', sports: 'school', canteen: 'school', lab: 'school', desk: 'tower', tech: 'tower', hotel: 'tower', penthouse: 'tower' }
export const setItems = (set) => PLACEABLE.filter((id) => OBJ[id].set === set)

// What each `fx` does to the ragdoll it hits. `st` is a status with a time in seconds, `zone` leaves
// something on the floor, `aoe` hurts everybody near. The browser adds the look and the sound.
export const EFFECTS = {
  soda: { zone: ['slip', 1.3, 14] },
  oil: { zone: ['slip', 1.6, 20] },
  soapy: { zone: ['slip', 1.2, 14] },
  wet: { zone: ['slip', 0.9, 8] },
  marbles: { zone: ['slip', 1.4, 12] },
  gumballs: { zone: ['slip', 1.9, 14], onBreak: true },
  blind: { st: ['blind', 4], head: true },
  flour: { st: ['blind', 3.5], zone: ['smoke', 2.4, 7], aoe: [2.2, 10, 3] },
  sneeze: { st: ['blind', 1.8] },
  hot: { st: ['burn', 5], breathe: true },
  burn: { st: ['burn', 2.2] },
  cake: { st: ['blind', 4.2] },
  stick: { st: ['blind', 5], head: true, wear: true },
  hat: { st: ['blind', 5], head: true, wear: true },
  collar: { st: ['dizzy', 3], head: true, wear: true },
  wrap: { st: ['dizzy', 3] },
  yuck: { st: ['dizzy', 2] },
  freeze: { st: ['frozen', 4.5] },
  chill: { st: ['frozen', 2.2] },
  freezeray: { st: ['frozen', 5] },
  flames: { st: ['burn', 3] },
  zap: { st: ['shock', 1.4], shock: true },
  feedback: { st: ['dizzy', 1.6] },
  sonic: { aoe: [3.4, 26, 8], onThrow: true, music: true },
  boomdrum: { aoe: [2.2, 8, 5] },
  cymbal: { bounce: 3 },
  bounce: { bounce: 3 },
  gas: { aoe: [4.2, 62, 12], zone: ['fire', 1.6, 4], onBreak: true, fly: 1.6 },
  foam: { zone: ['foam', 2, 9], aoe: [3, 34, 9], onBreak: true, st: ['blind', 2.5] },
  gift: { surprise: true },
  sweets: { food: 2, onBreak: true },
  coins: { cash: 60, onBreak: true },
  cans: { drop: [['can', 5]], onBreak: true },
  burst: { zone: ['water', 2.8, 26] },
  fan: { fall: 40, curve: true },
  topple: { aoe: [2.6, 46, 6], onLoose: true },
  tall: { aoe: [2.4, 42, 6], onLoose: true }, // falls onto the next one
  ball: { bounce: 4, ball: true }, // from one ragdoll to the next
  bigball: { bounce: 3, ball: true },
  bowl: { through: 8 },
  rolling: { through: 6 },
  polish: { through: 5, st: ['dizzy', 1.6] },
  soaptrail: { through: 6, zone: ['slip', 1.4, 14] },
  chalk: { st: ['blind', 3.4], zone: ['smoke', 1.1, 3] },
  bell: { st: ['dizzy', 2.6], daze: 3.2, fall: 26 }, // daze: everybody that near is dizzy too
  cards: { zone: ['slip', 1.6, 12], onBreak: true },
  bag: { surprise: 'bag', onBreak: true },
  slime: { zone: ['slip', 1.7, 18] },
  flame: { zone: ['fire', 1.25, 6], st: ['burn', 2.5] },
  bubbles: { st: ['dizzy', 3.2], daze: 2.3 },
  gasleak: { zone: ['gas', 2.8, 14], onBreak: true },
  jelly: { st: ['blind', 4.5] },
  gravy: { st: ['scald', 3], zone: ['slip', 1.6, 16] },
  milk: { zone: ['slip', 1.1, 12] },
  letters: { st: ['blind', 3] },
  crash: { fall: 46, wide: 3 },
  snap: { st: ['dizzy', 1.6] },
  cooler: { zone: ['water', 2.4, 22], onBreak: true, drop: [['waterbottle', 1]] },
  toner: { zone: ['smoke', 2.4, 8], onBreak: true, st: ['blind', 2.5] },
  coffee: { st: ['scald', 2.6] },
  rack: { aoe: [2.4, 44, 6], onLoose: true, shock: true },
  battery: { aoe: [3, 46, 10], onBreak: true, st: ['shock', 1.2], shock: true },
  coolant: { chill: 2.1, onBreak: true },
  curve: { curve: true },
  feathers: { st: ['blind', 2.8] },
  clothes: { st: ['blind', 3.6], drop: [['pillow', 1]], onBreak: true },
  fizz: { zone: ['foam', 1.5, 9], st: ['blind', 1.6] },
  bathbomb: { zone: ['slip', 1.5, 13], st: ['dizzy', 2.2] },
  gold: { first: 40 },
  safe: { aoe: [2.2, 70, 8], onLoose: true, loot: 150 },
  heater: { zone: ['fire', 1.6, 7], onBreak: true, st: ['burn', 2] },
  quake: { aoe: [2.6, 20, 7] },
  roll: { through: 4 },
  pop: { st: ['dizzy', 0.8] },
  boom: { aoe: [2.6, 40, 9] },
}
