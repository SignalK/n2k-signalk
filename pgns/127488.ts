import { PGN_127488 } from '@canboat/ts-pgns'
import { instancePrefix, SourceState } from '../instanceGroups.js'

module.exports = [
  {
    // Revolutions per second (Hz). A gateway goes on sending an engine whose
    // speed it can't read: null, so that the last speed doesn't stay.
    allowNull: true,
    node: (n2k: PGN_127488, state?: SourceState) =>
      `${instancePrefix(n2k, state)}.revolutions`,
    value: (n2k: PGN_127488) => n2k.fields.speed ?? null
  },
  {
    // A ratio: 1 is fully trimmed out.
    source: 'tiltTrim',
    node: (n2k: PGN_127488, state?: SourceState) =>
      `${instancePrefix(n2k, state)}.drive.trimState`
  },
  {
    source: 'boostPressure',
    node: (n2k: PGN_127488, state?: SourceState) =>
      `${instancePrefix(n2k, state)}.boostPressure`
  }
]
