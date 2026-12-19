export type Assumptions = {
  occupancy: number
  rentChange: number
  collection: number
  costChange: number
  months: number
}

export const baselineCollection = 95
export const baselineCostShare = .3

export function projection(units: number, occupied: number, rent: number, assumptions: Assumptions) {
  const potentialPerUnit = rent / Math.max(occupied, 1) / (baselineCollection / 100)
  const operating = rent * baselineCostShare
  return Array.from({ length: assumptions.months }, (_, index) => {
    const month = index + 1
    const progress = month / assumptions.months
    const occupiedUnits = Math.round(occupied + (units * assumptions.occupancy / 100 - occupied) * progress)
    const collections = Math.round(occupiedUnits * potentialPerUnit * (1 + assumptions.rentChange * progress / 100) * assumptions.collection / 100)
    const costs = Math.round(operating * (1 + assumptions.costChange * progress / 100))
    return { month, occupiedUnits, collections, costs, net: collections - costs, base: rent - Math.round(operating) }
  })
}

export function validAssumptions(value: unknown): value is Assumptions {
  if (!value || typeof value !== 'object') return false
  const { occupancy, rentChange, collection, costChange, months } = value as Assumptions
  return Number.isFinite(occupancy) && occupancy >= 0 && occupancy <= 100 &&
    Number.isFinite(rentChange) && rentChange >= -20 && rentChange <= 30 &&
    Number.isFinite(collection) && collection >= 50 && collection <= 100 &&
    Number.isFinite(costChange) && costChange >= -20 && costChange <= 50 &&
    [3, 6, 12].includes(months)
}
