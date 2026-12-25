type MmsiFrame = { fields: { userId?: number | string } }

// ITU-R M.585 numbers SART, MOB and EPIRB devices 97xxxxxxx; Signal K keeps
// them under `sar` rather than `vessels`.
const SAR_MMSI = /^97\d{7}$/

export function mmsiContext(mmsi: string) {
  const root = SAR_MMSI.test(mmsi) ? 'sar' : 'vessels'
  return `${root}.urn:mrn:imo:mmsi:${mmsi}`
}

export function getMmsiContext(n2k: MmsiFrame) {
  return n2k.fields.userId == null
    ? undefined
    : mmsiContext(n2k.fields.userId.toString())
}

export function padUserID(n2k: MmsiFrame) {
  let id = n2k.fields.userId
  if (typeof id !== 'undefined') {
    id = id.toString()
    return id != '0' ? id.padStart(9, '0') : id
  }
}
