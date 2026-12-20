import chai from 'chai'
chai.should()
chai.use(require('@signalk/signalk-schema').chaiModule)

import { FromPgn } from '@canboat/canboatjs'

const toNested = require('./testMapper').toNested

// Frames from a Furuno SCX-20 satellite compass, in canboat's
// samples/scx20.raw (recorded 2021-01-27).
const parser = new FromPgn({ useCamel: true })
const captured = (line: string) => toNested(parser.parseString(line))

describe('127252_heave', function () {
  it('converts an upward heave', function () {
    const tree = captured(
      '2021-01-27T23:33:54.936Z,3,127252,1,255,8,ff,02,00,ff,ff,ff,ff,ff'
    )
    tree.environment.heave.should.have.property('value', 0.02)
    tree.should.be.validSignalKVesselIgnoringIdentity
  })

  it('converts a downward heave', function () {
    const tree = captured(
      '2021-01-27T23:33:53.529Z,3,127252,1,255,8,ff,fc,ff,ff,ff,ff,ff,ff'
    )
    tree.environment.heave.should.have.property('value', -0.04)
    tree.should.be.validSignalKVesselIgnoringIdentity
  })

  it('converts a heave of zero', function () {
    const tree = captured(
      '2021-01-27T23:33:54.437Z,3,127252,1,255,8,ff,00,00,ff,ff,ff,ff,ff'
    )
    tree.environment.heave.should.have.property('value', 0)
    tree.should.be.validSignalKVesselIgnoringIdentity
  })
})
