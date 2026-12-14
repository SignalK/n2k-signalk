import chai from 'chai'
chai.should()
chai.use(require('@signalk/signalk-schema').chaiModule)

const toNested = require('./testMapper').toNested

describe('127252_heave', function () {
  it('complete sentence converts', function () {
    const tree = toNested(
      JSON.parse(
        '{"timestamp":"2026-12-13-16:25:11.333Z","prio":3,"src":35,"dst":255,"pgn":127252,"description":"Heave","fields":{"SID":12,"Heave":0.37,"Delay":0.02,"Delay Source":"Factory Default"}}'
      )
    )
    tree.environment.heave.should.have.property('value', 0.37)
    tree.should.be.validSignalKVesselIgnoringIdentity
  })

  it('converts a downward heave', function () {
    const tree = toNested(
      JSON.parse(
        '{"timestamp":"2026-12-13-16:25:11.433Z","prio":3,"src":35,"dst":255,"pgn":127252,"description":"Heave","fields":{"SID":13,"Heave":-1.25}}'
      )
    )
    tree.environment.heave.should.have.property('value', -1.25)
    tree.should.be.validSignalKVesselIgnoringIdentity
  })
})
