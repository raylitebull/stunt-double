// Public, finite vocabulary. No field value from a source session is accepted here.
export const cases = {
  air: {
    title: 'Boarding pass won’t scan', product: 'Kite Air', field: 'Passenger name',
    entry: 'Mobile check-in', submit: 'Get boarding pass', control: 'John Doe',
    names: {
      plain: 'John Doe', slim: 'Lili Ellis Littleton', broad: 'Mara Moon Winterwood',
      finch: 'Max Finch', winter: 'Maya Winterwood', west: 'Wren Westmore',
      reed: 'Felix Greenfield', bell: 'Vivi Bell', marlow: 'Willa Marlowe',
      north: 'Willow Northwood', meadow: 'Mara Meadowbrook', wood: 'Wes Wood',
      summit: 'Wren Winter Westwood', peak: 'Willow Winter Meadowbrook',
    },
    series: {
      shape: ['plain', 'slim', 'broad'],
      names: ['west','winter','reed','north','meadow','summit','peak'],
      short: ['bell','wood','finch','marlow'],
    },
    failure: 'qr-unreadable', pass: 'qr-readable',
    optional: ['details','alert','option'],
    action: 'Scan boarding pass', code: 'KT 218', wide: 460,
  },
  shop: {
    title: 'Receipt rejects a valid email', product: 'Pine & Post', field: 'Receipt email',
    entry: 'Gift checkout', submit: 'Place demo order', control: 'sam@example.test',
    names: {
      plain:'sam@example.test', dots:'s.a.m@example.test', dash:'sam-x@example.test',
      tag:'sam+x@example.test', short:'a+b@x.test', plus:'ash+gifts@pine.test',
      long:'willow.marlow@evergreen.test', other:'sam@pine.test', tiny:'a@x.test',
    },
    series: {punctuation:['dots','dash','tag'], domains:['other','long','plus'], size:['tiny','short','long']},
    failure: 'address-changed', pass: 'address-preserved',
    optional: ['details','alert','option'],
    action: 'Compare email', code: 'PP 062', wide:460,
  }
}
export const actions = ['details','alert','fill','option','submit']
export const viewports = [320, 340, 360, 375, 390, 412, 430, 460]
export const HEIGHT = 620
export const QR_VALUE = 'KT218-LHR-CPH-04'
export const steps = {
  air:{details:'View flight info',alert:'Enable reminders',fill:'Enter passenger',option:'Select seat',submit:'Get boarding pass'},
  shop:{details:'View gift details',alert:'Join mailing list',fill:'Enter email',option:'Gift wrap',submit:'Place order'},
}
export function lookup(id) {
  if (!Object.hasOwn(cases,id)) throw Error('Unsupported journey')
  return cases[id]
}
export function pick(id,key) {
  const {names}=lookup(id)
  if (!Object.hasOwn(names,key)) throw Error('Unknown synthetic identity')
  return names[key]
}
export function widthOf(value) {
  if(!viewports.includes(value)) throw Error('Choose a supported viewport')
  return value
}
