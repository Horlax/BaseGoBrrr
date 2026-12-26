// BaseGoBrrr's ERC-8021 attribution. Applied only to Base mainnet transactions.
export const BUILDER_CODE = 'bc_xhiq6u3f'
const MARKER = '80218021802180218021802180218021'
const hex = text => Array.from(text, char => char.charCodeAt(0).toString(16).padStart(2, '0')).join('')
const bytes = hex(BUILDER_CODE)
// ERC-8021 schema 0: UTF-8 code, one-byte length, one-byte schema ID, 16-byte marker.
export const DATA_SUFFIX = '0x' + bytes + (bytes.length / 2).toString(16).padStart(2, '0') + '00' + MARKER
export function withBaseAttribution(request, chainId) {
  if (chainId !== 8453) return request
  if (typeof request.data !== 'string' || !/^0x(?:[0-9a-f]{2})*$/i.test(request.data)) throw Error('Invalid Base transaction calldata')
  return {...request, data: request.data + DATA_SUFFIX.slice(2)}
}
