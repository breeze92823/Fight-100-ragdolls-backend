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

export const PLACEABLE = OBJ_IDS.filter((id) => !OBJ[id].piece && !OBJ[id].owned)
export const SETS = {
  dining: 'Dining Hall', party: 'Birthday Party', stage: 'The Stage', kitchen: 'Kitchen', freezer: 'Freezer', store: 'Storeroom', toilets: 'Toilets', office: "Manager's Office",
}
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
  quake: { aoe: [2.6, 20, 7] },
  roll: { through: 4 },
  pop: { st: ['dizzy', 0.8] },
  boom: { aoe: [2.6, 40, 9] },
}
