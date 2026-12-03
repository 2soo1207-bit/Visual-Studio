export const RIDES = [
  { id: 'carousel', name: '회전목마', x: -8, z: -4, seats: 8, color: '#f5bd75', boarding: { x: -8, z: .1 } },
  { id: 'viking', name: '바이킹', x: 8, z: -4, seats: 8, color: '#97ced2', boarding: { x: 8, z: .1 } },
  { id: 'cups', name: '회전컵', x: 0, z: 7.6, seats: 12, color: '#e7acc2', boarding: { x: 0, z: 11.8 } },
] as const
export const SHOP = { x: -7, z: 5, entrance: { x: -7, z: 7.2 } } as const
export const CUP_MAX_SPEED = 20
export type RideId = typeof RIDES[number]['id']
export type Outfit = { skin: number; shirt: number; trousers: number; hair: number; style: number; hat: number; accessory: number }
export type ParkPlayer = { id: string; nickname: string; outfit: Outfit; x: number; z: number; facing: number; moving: boolean; ride: RideId | null; seat: number; npc?: boolean; activity?: 'sit' | 'watch' | 'walk' | 'pause' | 'staff' }
export type ParkSnapshot = { now: number; players: ParkPlayer[]; npcs?: ParkPlayer[]; messages?: ParkMessage[]; cups?: { spins: { angle: number; speed: number }[]; orbit: number } }
export const SHIRTS = ['#efa05f', '#83b7a3', '#a998d2', '#81b5d7', '#e7a0ae', '#e3c461', '#7392b0', '#b6c779']
export const HAIR = ['#3b3030', '#694933', '#a5794b', '#d6b178', '#54423e']
export const SKIN = ['#f2cfaa', '#e6b38b', '#cc946c', '#a56f51']
export const TROUSERS = ['#446579', '#747265', '#e3d7b8', '#785a58']
export function randomOutfit(random = Math.random): Outfit {
  const pick = (count: number) => Math.floor(random() * count)
  return { skin: pick(SKIN.length), shirt: pick(SHIRTS.length), trousers: pick(TROUSERS.length), hair: pick(HAIR.length), style: pick(3), hat: pick(4), accessory: -1 }
}
export function validNickname(value: unknown) {
  if (typeof value !== 'string') return null
  const name = value.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '').trim()
  return [...name].length >= 1 && [...name].length <= 12 ? name : null
}
export function movePlayer(player: ParkPlayer, input: { x: number; z: number }, dt: number) {
  if (player.ride) { player.moving = false; return }
  const magnitude = Math.hypot(input.x, input.z)
  player.moving = magnitude > .08
  if (!player.moving) return
  const scale = Math.min(1, magnitude) / magnitude
  let x = Math.max(-15.4, Math.min(15.4, player.x + input.x * scale * dt * 4.1))
  let z = Math.max(-12.2, Math.min(13.2, player.z + input.z * scale * dt * 4.1))
  for (const ride of RIDES) {
    const dx = x - ride.x, dz = z - ride.z, distance = Math.hypot(dx, dz)
    if (distance < 3.55) {
      const angle = distance > .001 ? Math.atan2(dz, dx) : 0
      x = ride.x + Math.cos(angle) * 3.55; z = ride.z + Math.sin(angle) * 3.55
    }
  }
  if(Math.abs(x-SHOP.x)<1.8 && z>SHOP.z-1.1 && z<SHOP.z+1.2){
    const edges=[{distance:x-(SHOP.x-1.8),x:SHOP.x-1.8,z},{distance:SHOP.x+1.8-x,x:SHOP.x+1.8,z},{distance:z-(SHOP.z-1.1),x,z:SHOP.z-1.1},{distance:SHOP.z+1.2-z,x,z:SHOP.z+1.2}]
    const edge=edges.sort((a,b)=>a.distance-b.distance)[0]!;x=edge.x;z=edge.z
  }
  player.x = x; player.z = z; player.facing = Math.atan2(input.x, input.z)
}
export function nearestRide(player: Pick<ParkPlayer, 'x' | 'z'>) {
  return RIDES.map(ride => ({ ride, distance: Math.hypot(player.x - ride.boarding.x, player.z - ride.boarding.z) })).sort((a, b) => a.distance - b.distance)[0]!
}
export type ParkMessage = { id: number; playerId: string; nickname: string; text: string; time: number }
export function parkLighting(now: number) {
  const interval = 3 * 60 * 60 * 1000, korea = now + 9 * 60 * 60 * 1000
  return { night: Math.floor(korea / interval) % 2 === 0, nextChange: (Math.floor(korea / interval) + 1) * interval - 9 * 60 * 60 * 1000 }
}
/** Physical 3D seat coordinates, shared by the rides, passengers and first-person camera. */
export function rideSeatPose(ride: RideId, seat: number, seconds: number, cupAngle = seconds * 1.15, cupOrbit = seconds * .5) {
  if (ride === 'carousel') {
    const angle = seconds * .58 + seat / 8 * Math.PI * 2
    return { x: Math.cos(angle) * 2.45, y: 1.22 + Math.sin(seconds * 2.1 + seat) * .18, z: Math.sin(angle) * 2.45, yaw: -angle, roll: 0 }
  }
  if (ride === 'viking') {
    const roll = Math.sin(seconds * .92) * .66
    const x = (seat % 4 - 1.5) * .8, y = -3.7
    return { x: x * Math.cos(roll) - y * Math.sin(roll), y: 5.4 + x * Math.sin(roll) + y * Math.cos(roll), z: (Math.floor(seat / 4) - .5) * .85, yaw: x < 0 ? Math.PI / 2 : -Math.PI / 2, roll }
  }
  const cup = Math.floor(seat / 3), angle = cupOrbit + cup * Math.PI / 2
  const spin = -cupAngle + seat % 3 / 3 * Math.PI * 2
  return { x: Math.cos(angle) * 2.15 + Math.cos(spin) * .44, y: .83, z: Math.sin(angle) * 2.15 + Math.sin(spin) * .44, yaw: -spin - Math.PI / 2, roll: 0 }
}
