export const hotelClasses = ['Standard','2-star','3-star','4-star','5-star','6-star','7-star'] as const
export type HotelClass = typeof hotelClasses[number]

// Operational presets only. Each property can tailor the list to its own services.
export function serviceTasks(tier: HotelClass) {
  const tasks = ['Fresh linen and towels','Bathroom and surfaces','Water and toiletries',
    'Room equipment check','Minibar inventory','Welcome amenities','Concierge requests','Butler handover']
  return tasks.slice(0,2 + Math.max(0,hotelClasses.indexOf(tier)))
}
