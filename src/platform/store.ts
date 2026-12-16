import { config } from '../core/config'
import { isMapId } from '../core/level'
import type { Profile } from '../core/model'
import { fresh, restoreProfile } from '../core/profile'

export interface StoragePort {
  read(key: string): string | null
  write(key: string, value: string): void
}

function crc32(text: string) {
  const utf8 = encodeURIComponent(text)
  let crc = -1
  for (let i = 0; i < utf8.length; i++) {
    let byte = utf8.charCodeAt(i)
    if (byte === 37) {
      byte = parseInt(utf8.slice(i + 1, i + 3), 16)
      i += 2
    }
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ -1) >>> 0
}

type Snapshot = { revision: number; time: number; profile: Profile }
function decode(raw: string): Snapshot | undefined {
  const { payload, checksum } = JSON.parse(raw)
  if (typeof payload !== 'string' || crc32(payload) !== checksum) return
  const snapshot: Snapshot = JSON.parse(payload)
  const p = snapshot.profile
  if (!Number.isInteger(snapshot.revision) || p.schema !== config.save.schemaVersion) return
  if (p.run && ![config.designVersion, '0.2', '0.3', '0.4'].includes(p.run.version)) return
  if (p.run?.version === config.designVersion && !isMapId(p.run.mapId)) return
  return snapshot
}

export class Store {
  private revision = 0
  private target = 0
  private pending?: string
  constructor(private port: StoragePort) {}

  load() {
    let latest: Snapshot | undefined
    let damaged = false
    for (const [i, key] of config.save.keys.entries()) {
      const raw = this.port.read(key)
      if (!raw) continue
      let snapshot: Snapshot | undefined
      try {
        snapshot = decode(raw)
      } catch {
        /* The other slot can still be valid. */
      }
      if (!snapshot) {
        damaged = true
        continue
      }
      if (!latest || snapshot.revision > latest.revision) {
        latest = snapshot
        this.target = 1 - i
      }
    }
    this.revision = latest?.revision ?? 0
    const profile = latest?.profile ?? fresh()
    restoreProfile(profile)
    return { profile, corrupt: damaged && !latest, recovered: damaged ? latest?.time : undefined }
  }

  save(profile: Profile) {
    if (!this.pending) {
      const payload = JSON.stringify({ revision: this.revision + 1, time: Date.now(), profile })
      this.pending = JSON.stringify({ payload, checksum: crc32(payload) })
    }
    const key = config.save.keys[this.target]
    try {
      this.port.write(key, this.pending)
      const copy = this.port.read(key)
      if (copy !== this.pending || decode(copy)?.revision !== this.revision + 1) return false
    } catch {
      return false
    }
    this.pending = undefined
    this.revision++
    this.target = 1 - this.target
    return true
  }
}
