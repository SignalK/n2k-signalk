import chai from 'chai'
chai.should()
chai.use(require('@signalk/signalk-schema').chaiModule)

import { FromPgn } from '@canboat/canboatjs'
import { N2kMapper, toDelta } from '../dist/n2kMapper'

function values(n2k: any, mapper = new N2kMapper()): any[] {
  return mapper.toDelta(n2k)?.updates[0].values ?? []
}

// Alarms captured from Simrad equipment, from canboat's samples/, as
// canboat's analyzer decodes them (analyzer -json -camel). canboatjs
// 4.0.0-beta.6 decodes them the same, but leaves out the unset address.
const headingMissing = {
  timestamp: '2026-06-08T02:27:11.485Z',
  prio: 2,
  src: 22,
  dst: 255,
  pgn: 130850,
  description: 'Simnet: Alarm',
  fields: {
    manufacturerCode: 'Simrad',
    industryCode: 'Marine Industry',
    address: 255,
    networkGroup: 'Default',
    eventType: 'Alarm',
    command: 'Activate',
    alarmId: 'Heading missing',
    f: 1,
    g: 0
  }
} // nac3-operations.raw
const engineLowOilPressure = {
  timestamp: '2026-07-05T00:05:34.552Z',
  prio: 2,
  src: 19,
  dst: 255,
  pgn: 130850,
  description: 'Simnet: Alarm',
  fields: {
    manufacturerCode: 'Simrad',
    industryCode: 'Marine Industry',
    address: 255,
    networkGroup: 'Default',
    eventType: 'Alarm',
    command: 'Activate',
    alarmId: 'Engine low oil pressure',
    f: 3,
    g: 0
  }
} // ap48-tack.all
const xte = {
  timestamp: '2026-07-05T00:05:41.551Z',
  prio: 2,
  src: 19,
  dst: 255,
  pgn: 130850,
  description: 'Simnet: Alarm',
  fields: {
    manufacturerCode: 'Simrad',
    industryCode: 'Marine Industry',
    address: 255,
    networkGroup: 'Default',
    eventType: 'Alarm',
    command: 'Activate',
    alarmId: 'XTE',
    f: 2,
    g: 0
  }
} // ap48-tack.all

// The same alarm's later frames in nac3-operations.raw: a display (src 50)
// acknowledges it, and the device that raised it (src 22) deactivates it.
// Acknowledge is command 56 on the wire, Deactivate command 58.
function headingMissingWith(
  command: string,
  timestamp: string,
  src: number
): any {
  return {
    ...headingMissing,
    timestamp,
    src,
    fields: { ...headingMissing.fields, command }
  }
}

// Frames without an alarm ID, as canboat's analyzer decodes them
function noAlarmId(timestamp: string, src: number, command: string | number) {
  return {
    timestamp,
    prio: 2,
    src,
    dst: 255,
    pgn: 130850,
    description: 'Simnet: Alarm',
    fields: {
      manufacturerCode: 'Simrad',
      industryCode: 'Marine Industry',
      address: 255,
      eventType: 'Alarm',
      command
    }
  }
}

describe('130850 Simnet alarm', function () {
  it('writes an alarm as a notification named after it', function () {
    values(headingMissing).should.deep.equal([
      {
        path: 'notifications.headingMissing',
        value: {
          message: 'Heading missing',
          method: ['visual', 'sound'],
          state: 'alarm',
          timestamp: '2026-06-08T02:27:11.485Z'
        }
      }
    ])
    values(engineLowOilPressure)[0].path.should.equal(
      'notifications.engineLowOilPressure'
    )
    values(xte)[0].path.should.equal('notifications.xte')
  })

  it('writes an unnamed alarm as unknown<id>', function () {
    // No capture of an alarm id canboat does not name is available.
    const unnamed = JSON.parse(JSON.stringify(headingMissing))
    unnamed.fields.alarmId = 999
    values(unnamed).should.deep.equal([
      {
        path: 'notifications.unknown999',
        value: {
          message: 'Unknown Simnet Alarm 999',
          method: ['visual', 'sound'],
          state: 'alarm',
          timestamp: '2026-06-08T02:27:11.485Z'
        }
      }
    ])
  })

  it('writes a valid Signal K notification', function () {
    const delta = new N2kMapper().toDelta(headingMissing)!
    delta.context = 'vessels.urn:mrn:imo:mmsi:230099999'
    delta.should.be.validSignalKDelta
  })

  it('writes nothing for the other 130850 variants', function () {
    const parser = new FromPgn({ useCamel: true })
    ;[
      // AP change course (ap48-tack.all), AP standby
      // (ac42-commissioning.raw), a race timer (simrad_event_timer_start.raw)
      // and an AP command (nac3-operations.raw).
      '2026-07-05T00:06:03.902Z,2,130850,21,255,12,41,9f,13,ff,ff,0a,1a,00,03,ae,00,ff',
      '2026-06-08T01:55:23.519,2,130850,21,255,12,41,9f,0d,ff,ff,0a,06,00,ff,ff,ff,ff',
      '2026-06-25T13:13:47.979Z,2,130850,30,255,12,41,9f,ff,ff,01,17,3d,00,ff,ff,ff,ff',
      '2026-06-08T02:27:11.886,2,130850,20,255,12,41,9f,ff,ff,64,0a,2b,00,ff,00,00,00'
    ].forEach((line) => values(parser.parseString(line)).should.deep.equal([]))
  })

  it('keeps an acknowledged or silenced alarm, without sound', function () {
    const mapper = new N2kMapper()
    values(headingMissing, mapper)
    values(
      headingMissingWith('Acknowledge', '2026-06-08T02:27:11.886Z', 50),
      mapper
    ).should.deep.equal([
      {
        path: 'notifications.headingMissing',
        value: {
          message: 'Heading missing',
          method: ['visual'],
          state: 'alarm',
          timestamp: '2026-06-08T02:27:11.886Z'
        }
      }
    ])
    // No capture of Silence is available.
    const silenced = values(
      headingMissingWith('Silence', '2026-06-08T02:27:11.886Z', 50),
      mapper
    )
    silenced[0].value.should.include({ state: 'alarm' })
    silenced[0].value.method.should.deep.equal(['visual'])
  })

  it('clears an acknowledged alarm when its cause ends', function () {
    // nac3-operations.raw: src 22 raises Heading missing (0x39), a display
    // acknowledges it (0x38), and src 22 clears it (0x3A)
    const parser = new FromPgn({ useCamel: true })
    const mapper = new N2kMapper()
    const frames = [
      '2026-06-08T02:27:11.485,2,130850,22,255,12,41,9f,ff,ff,01,ff,39,00,16,00,01,00',
      '2026-06-08T02:27:11.886,2,130850,50,255,12,41,9f,ff,ff,01,ff,38,00,16,00,01,00',
      '2026-06-08T02:27:13.084,2,130850,22,255,12,41,9f,ff,ff,01,ff,3a,00,16,00,01,00'
    ].map((line) => parser.parseString(line)!)
    frames
      .map((frame: any) => frame.fields.command)
      .should.deep.equal(['Activate', 'Acknowledge', 'Deactivate'])
    frames
      .map((frame) => values(frame, mapper)[0].value)
      .should.deep.equal([
        {
          message: 'Heading missing',
          method: ['visual', 'sound'],
          state: 'alarm',
          timestamp: frames[0].timestamp
        },
        {
          message: 'Heading missing',
          method: ['visual'],
          state: 'alarm',
          timestamp: frames[1].timestamp
        },
        {
          message: 'Heading missing',
          method: [],
          state: 'normal',
          timestamp: frames[2].timestamp
        }
      ])
  })

  it('does not raise a cleared alarm again when it is acknowledged', function () {
    // A display may acknowledge an alarm after its cause ended. Simnet does
    // not repeat an alarm, so writing the Acknowledge would leave it raised.
    // No capture has this order.
    const mapper = new N2kMapper()
    values(headingMissing, mapper)[0].value.state.should.equal('alarm')
    values(
      headingMissingWith('Deactivate', '2026-06-08T02:27:13.084Z', 22),
      mapper
    )[0].value.state.should.equal('normal')
    values(
      headingMissingWith('Acknowledge', '2026-06-08T02:27:14.000Z', 50),
      mapper
    ).should.deep.equal([])
  })

  it('clears an alarm when every device tracking it sees its cause end', function () {
    // navico-source-selection.raw: src 32 raises No GPS fix, and once a GPS
    // source is selected, four devices, src 32 among them, deactivate it.
    // Wire 0x3A is command 58, Deactivate.
    const parser = new FromPgn({ useCamel: true })
    const mapper = new N2kMapper()
    const [activate, ...deactivates] = [
      '2026-06-08T07:43:02.770,2,130850,32,255,12,41,9f,ff,ff,01,ff,39,00,29,00,03,00',
      '2026-06-08T07:43:03.719,2,130850,48,255,12,41,9f,ff,ff,01,ff,3a,00,29,00,03,00',
      '2026-06-08T07:43:03.719,2,130850,49,255,12,41,9f,ff,ff,01,ff,3a,00,29,00,03,00',
      '2026-06-08T07:43:03.747,2,130850,50,255,12,41,9f,ff,ff,01,ff,3a,00,29,00,03,00',
      '2026-06-08T07:43:03.747,2,130850,32,255,12,41,9f,ff,ff,01,ff,3a,00,29,00,03,00'
    ].map((line) => parser.parseString(line)!)
    values(activate, mapper)[0].value.should.include({ state: 'alarm' })
    deactivates.forEach((frame) =>
      values(frame, mapper).should.deep.equal([
        {
          path: 'notifications.noGpsFix',
          value: {
            message: 'No GPS fix',
            method: [],
            state: 'normal',
            timestamp: frame.timestamp
          }
        }
      ])
    )
  })

  it('writes an Acknowledge for an alarm raised before the mapper started', function () {
    // Simnet does not repeat the Activate, so the alarm may still be active
    values(
      headingMissingWith('Acknowledge', '2026-06-08T02:27:11.886Z', 50)
    )[0].value.should.include({ state: 'alarm' })
  })

  it('writes nothing for an alarm command without an alarm ID', function () {
    const noId: any = JSON.parse(JSON.stringify(headingMissing))
    delete noId.fields.alarmId
    values(noId).should.deep.equal([])
    noId.fields.alarmId = null
    values(noId).should.deep.equal([])
  })

  it('writes an Acknowledge when called without state', function () {
    // Which alarms are active is then not known
    const value: any = toDelta(
      headingMissingWith('Acknowledge', '2026-06-08T02:27:11.886Z', 50)
    )!.updates[0].values[0].value
    value.should.include({ state: 'alarm' })
  })

  it('clears a deactivated alarm', function () {
    values(
      headingMissingWith('Deactivate', '2026-06-08T02:27:13.084Z', 22)
    ).should.deep.equal([
      {
        path: 'notifications.headingMissing',
        value: {
          message: 'Heading missing',
          method: [],
          state: 'normal',
          timestamp: '2026-06-08T02:27:13.084Z'
        }
      }
    ])
  })

  it('writes nothing for a command without an alarm', function () {
    ;[
      noAlarmId('2026-07-05T00:05:05.031Z', 21, 'Tack/Gybe Confirm'), // ap48-tack.all
      noAlarmId('2026-06-08T02:26:19.335Z', 21, 97), // nac3-operations.raw
      noAlarmId('2026-06-25T13:49:28.627Z', 30, 'MOB Activated'), // simrad_mob_quick.raw
      noAlarmId('2026-06-25T13:49:35.481Z', 30, 'MOB Cancelled') // simrad_mob_quick.raw
    ].forEach((n2k) => {
      const delta = new N2kMapper().toDelta(n2k)
      ;(delta?.updates[0]?.values ?? []).should.deep.equal([])
    })
  })
})
