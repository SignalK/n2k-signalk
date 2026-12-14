import { PGN_127252 } from '@canboat/ts-pgns'
import { isNumber } from '../utils.js'

module.exports = [
  {
    source: 'heave',
    node: 'environment.heave',
    filter: function (n2k: PGN_127252) {
      return isNumber(n2k.fields.heave)
    }
  }
]
