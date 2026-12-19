import { buildings } from '../dashboard/portfolio'
import { loadRecords, minorUnits, rowCurrency } from '../records/recordData'
import type { DemoRecord } from '../records/recordCatalog'

export function propertyProfile(row: DemoRecord) {
  const index = buildings.findIndex((_, position) => row.id === String(position + 1))
  const seed = buildings[index]
  const fields = row.fields ?? {}
  const units = /^\d+$/.test(row.value) ? Number(row.value) : seed?.units ?? 0
  const recordedOccupancy = fields.occupied === '' || fields.occupied === undefined ? seed?.occupied : Number(fields.occupied)
  const occupied = recordedOccupancy === undefined ? null : Math.max(0, Math.min(units, recordedOccupancy))
  const currency = rowCurrency(row)
  const rent = fields.monthlyRent ? minorUnits(fields.monthlyRent) : currency === 'BDT' && seed ? seed.rent * 100 : null
  return {
    id: row.id, name: row.name, location: row.detail, type: fields.assetClass || seed?.type || 'Unclassified',
    address: fields.address, code: fields.code, owner: fields.owner, market: fields.market, notes: fields.notes,
    units, occupied, rent, currency, floors: Number(fields.floors) || seed?.floors || 1,
    seed, photo: index,
  }
}

export function loadProperties() {
  return loadRecords('properties').map(propertyProfile)
}
